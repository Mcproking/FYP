"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DrawingUtils, FilesetResolver, HandLandmarker } from "@mediapipe/tasks-vision";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import { ApiNotFoundError, authedFetch, updateDailyStreak } from "@/lib/api";
import { registerActiveCameraStop } from "@/lib/camera-control";
import { WARMUP_STAGES as BASE_STAGES, type WarmupStage } from "@/lib/stages";
import StretchVideo from "@/app/components/StretchVideo";

type LandmarkPoint = {
  x: number;
  y: number;
  z: number;
};

type HandLandmarks = LandmarkPoint[];

type BackendResponse = {
  exercise?: string;
  correct?: boolean;
  feedback?: string;
  score?: number;
  repCount?: number;
  phase?: string;
  holdTime?: number;
  gestureCount?: number;
  count?: number;
  updated?: boolean;
  streak?: number;
  dailyStreak?: number;
  measurement?: number;
  fingerStatus?: boolean[];
};

type SessionStatus = "initializing" | "running" | "paused" | "complete" | "stopped" | "error";
type PauseReason = "no_hand" | "backend_error" | null;
type HandSide = "left" | "right" | "single";

const HAND_SIDES: HandSide[] = ["left", "right", "single"];
const FINGER_LABELS = ["Index", "Middle", "Ring", "Pinky"];

function getHandSide(categoryName: string | undefined): HandSide {
  const normalized = categoryName?.toLowerCase();
  if (normalized === "left") return "left";
  if (normalized === "right") return "right";
  return "single";
}

const SEND_INTERVAL_MS = 1000 / 6;

async function readResponseBody(response: Response) {
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    return (await response.json()) as BackendResponse;
  }
  return (await response.text()) as string;
}

type WarmupSessionProps = {
  stages?: WarmupStage[];
  returnTo?: string;
  sessionType?: "full" | "individual";
};

export default function WarmupSession({ stages = BASE_STAGES, returnTo = "/dashboard", sessionType = "full" }: WarmupSessionProps) {
  const { user, idToken } = useAuth();
  const userId = user?.uid ?? "anonymous";
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const handLandmarkerRef = useRef<HandLandmarker | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const isSendingRef = useRef<Record<HandSide, boolean>>({ left: false, right: false, single: false });
  const lastSendTimeRef = useRef(0);
  const streakSubmittedRef = useRef(false);
  const sessionStatusRef = useRef<SessionStatus>("initializing");
  const pauseReasonRef = useRef<PauseReason>(null);
  const activeStageIndexRef = useRef(0);
  const stageRepCountRef = useRef<Record<HandSide, number>>({ left: 0, right: 0, single: 0 });
  const stageAttemptsRef = useRef(0);
  const stageStartTimeRef = useRef<number | null>(null);
  const stageTargetsRef = useRef<Record<string, number>>({});
  const repCountBaselineRef = useRef<Record<HandSide, number | null>>({ left: null, right: null, single: null });
  const repCueRef = useRef<HTMLAudioElement | null>(null);
  const prevCorrectRef = useRef<Record<HandSide, boolean>>({ left: false, right: false, single: false });
  const [sessionStatus, setSessionStatus] = useState<SessionStatus>("initializing");
  const [pauseReason, setPauseReason] = useState<PauseReason>(null);
  const [activeStageIndex, setActiveStageIndex] = useState(0);
  const [stageRepCounts, setStageRepCounts] = useState<Record<HandSide, number>>({ left: 0, right: 0, single: 0 });
  const [totalCorrectReps, setTotalCorrectReps] = useState(0);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [backendMessage, setBackendMessage] = useState<string | null>(null);
  const [currentFeedback, setCurrentFeedback] = useState<string | null>(null);
  const [streakMessage, setStreakMessage] = useState<string | null>(null);
  const [streakSubmitting, setStreakSubmitting] = useState(false);
  const [stageTargets, setStageTargets] = useState<Record<string, number>>({});
  const [completedRepsByExercise, setCompletedRepsByExercise] = useState<Record<string, Record<HandSide, number>>>({});
  const [fingerStatusByHand, setFingerStatusByHand] = useState<Record<HandSide, boolean[] | null>>({ left: null, right: null, single: null });

  const activeStage = stages[activeStageIndex];
  const nextStage = stages[activeStageIndex + 1];
  const targetRepsFor = useCallback(
    (stage: WarmupStage) => stageTargets[stage.exercise] ?? stage.targetReps,
    [stageTargets],
  );
  const activeTargetReps = targetRepsFor(activeStage);
  const totalTargetReps = useMemo(
    () => stages.reduce((sum, stage) => sum + targetRepsFor(stage) * (stage.bilateral ? 2 : 1), 0),
    [targetRepsFor, stages],
  );
  const totalProgress = totalCorrectReps / totalTargetReps;
  const stageProgress = activeStage.bilateral
    ? Math.min(stageRepCounts.left, stageRepCounts.right) / activeTargetReps
    : stageRepCounts.single / activeTargetReps;
  const stretchesRemaining = sessionStatus === "complete" ? 0 : Math.max(stages.length - activeStageIndex, 0);
  const stretchesCompleted = stages.length - stretchesRemaining;
  const stretchCompletionPercent = Math.round((stretchesCompleted / stages.length) * 100);

  useEffect(() => {
    sessionStatusRef.current = sessionStatus;
  }, [sessionStatus]);

  useEffect(() => {
    pauseReasonRef.current = pauseReason;
  }, [pauseReason]);

  useEffect(() => {
    activeStageIndexRef.current = activeStageIndex;
  }, [activeStageIndex]);

  useEffect(() => {
    stageTargetsRef.current = stageTargets;
  }, [stageTargets]);

  useEffect(() => {
    if (!user) {
      return;
    }

    const loadProgression = async () => {
      try {
        const response = await authedFetch(`/api/progression/${user.uid}`, idToken);
        const data = await response.json();
        console.log("progression load response", { status: response.status, data });
        if (data?.progression) {
          setStageTargets(data.progression as Record<string, number>);
        }
      } catch (error) {
        console.log("progression load error", error);
      }
    };

    void loadProgression();
  }, [user, idToken]);

  const stopCamera = useCallback(() => {
    if (animationFrameRef.current !== null) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }

    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;

    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }

    try {
      handLandmarkerRef.current?.close();
    } catch (error) {
      console.log("handLandmarker close error", error);
    }
    handLandmarkerRef.current = null;
  }, []);

  useEffect(() => {
    repCueRef.current = new Audio("/sounds/correctRep_cue.mp3");
    repCueRef.current.preload = "auto";
    return () => {
      repCueRef.current = null;
    };
  }, []);

  useEffect(() => {
    registerActiveCameraStop(stopCamera);
    return () => registerActiveCameraStop(null);
  }, [stopCamera]);

  // Camera Start with Vision Model
  useEffect(() => {
    const startCamera = async () => {
      try {
        const vision = await FilesetResolver.forVisionTasks(
          "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/wasm",
        );

        const handLandmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: "/models/hand_landmarker.task",
            delegate: "GPU",
          },
          runningMode: "VIDEO",
          numHands: 2,
        });

        handLandmarkerRef.current = handLandmarker;

        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user" },
          audio: false,
        });

        streamRef.current = stream;

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }

        stageStartTimeRef.current = performance.now();
        setSessionStatus("running");
      } catch (error) {
        setSessionStatus("error");
        setCameraError(error instanceof Error ? error.message : "Camera initialization failed.");
      }
    };

    void startCamera();

    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const restartWarmup = () => {
    streakSubmittedRef.current = false;
    stageAttemptsRef.current = 0;
    stageStartTimeRef.current = performance.now();
    repCountBaselineRef.current = { left: null, right: null, single: null };
    stageRepCountRef.current = { left: 0, right: 0, single: 0 };
    prevCorrectRef.current = { left: false, right: false, single: false };
    setSessionStatus("running");
    setPauseReason(null);
    setActiveStageIndex(0);
    setStageRepCounts({ left: 0, right: 0, single: 0 });
    setFingerStatusByHand({ left: null, right: null, single: null });
    setTotalCorrectReps(0);
    setBackendMessage(null);
    setCurrentFeedback(null);
    setStreakMessage(null);
    setCompletedRepsByExercise({});
  };

  const stopWarmup = () => {
    setSessionStatus("stopped");
    setPauseReason(null);
    setBackendMessage(null);
    setCurrentFeedback("Warmup stopped by the user.");
  };

  const skipToEnd = () => {
    const fakeCompleted: Record<string, Record<HandSide, number>> = {};
    for (const stage of stages) {
      const target = stageTargetsRef.current[stage.exercise] ?? stage.targetReps;
      fakeCompleted[stage.exercise] = stage.bilateral
        ? { left: target, right: target, single: 0 }
        : { left: 0, right: 0, single: target };
    }
    setCompletedRepsByExercise(fakeCompleted);
    setTotalCorrectReps(totalTargetReps);
    setSessionStatus("complete");
  };

  const handleNoHandDetected = () => {
    if (sessionStatusRef.current === "stopped" || sessionStatusRef.current === "complete") {
      return;
    }

    setPauseReason("no_hand");
    setBackendMessage("No hand detected. Hold your hand in frame to continue.");
    if (sessionStatusRef.current === "running") {
      setSessionStatus("paused");
    }
  };

  const handleBackendFailure = (message: string) => {
    setSessionStatus("paused");
    setPauseReason("backend_error");
    setBackendMessage(message);
  };

  const reportStageProgression = useCallback(async (stage: WarmupStage, repsCompleted: number, repsAttempted: number) => {
    try {
      const response = await authedFetch("/api/progression/complete-stage", idToken, {
        method: "POST",
        body: JSON.stringify({
          exercise: stage.exercise,
          repsCompleted,
          repsAttempted,
        }),
      });
      const data = await response.json();
      console.log("progression update", { stage: stage.title, status: response.status, data });
      if (typeof data?.targetReps === "number") {
        setStageTargets((current) => ({ ...current, [stage.exercise]: data.targetReps }));
      }
    } catch (error) {
      console.log("progression update error", error);
    }
  }, [idToken]);

  const reportStretchCompletion = useCallback(async (
    stage: WarmupStage,
    repsCompleted: number,
    repsAttempted: number,
    durationSeconds: number,
  ) => {
    try {
      const target = stageTargetsRef.current[stage.exercise] ?? stage.targetReps;
      const response = await authedFetch("/api/stretch-sessions", idToken, {
        method: "POST",
        body: JSON.stringify({
          exercise: stage.exercise,
          sessionType,
          stageIndex: activeStageIndexRef.current,
          stageCount: stages.length,
          repsCompleted,
          repsAttempted,
          durationSeconds,
          targetReps: target,
        }),
      });
      const data = await response.json();
      console.log("stretch session recorded", { stage: stage.title, status: response.status, data });
    } catch (error) {
      console.log("stretch session record error", error);
    }
  }, [idToken, sessionType, stages.length]);

  const finishStageIfNeeded = useCallback(() => {
    const currentStage = stages[activeStageIndexRef.current];
    const target = stageTargetsRef.current[currentStage.exercise] ?? currentStage.targetReps;
    const counts = stageRepCountRef.current;

    const isStageDone = currentStage.bilateral
      ? counts.left >= target && counts.right >= target
      : counts.single >= target;

    if (!isStageDone) {
      return;
    }

    const repsCompleted = currentStage.bilateral ? counts.left + counts.right : counts.single;
    const durationSeconds = stageStartTimeRef.current !== null
      ? (performance.now() - stageStartTimeRef.current) / 1000
      : 0;
    void reportStageProgression(currentStage, repsCompleted, stageAttemptsRef.current);
    void reportStretchCompletion(currentStage, repsCompleted, stageAttemptsRef.current, durationSeconds);
    stageAttemptsRef.current = 0;
    setCompletedRepsByExercise((current) => ({ ...current, [currentStage.exercise]: { ...counts } }));

    if (activeStageIndexRef.current >= stages.length - 1) {
      setSessionStatus("complete");
      return;
    }

    repCountBaselineRef.current = { left: null, right: null, single: null };
    stageRepCountRef.current = { left: 0, right: 0, single: 0 };
    prevCorrectRef.current = { left: false, right: false, single: false };
    stageStartTimeRef.current = performance.now();
    setActiveStageIndex((value) => value + 1);
    setStageRepCounts({ left: 0, right: 0, single: 0 });
    setFingerStatusByHand({ left: null, right: null, single: null });
    setBackendMessage(null);
    setCurrentFeedback(null);
  }, [reportStageProgression, reportStretchCompletion, stages]);

  const sendLandmarksToBackend = useCallback(async (stage: WarmupStage, handSide: HandSide, handPoints: HandLandmarks) => {
    if (isSendingRef.current[handSide]) {
      return;
    }

    if (sessionStatusRef.current === "stopped" || sessionStatusRef.current === "complete") {
      return;
    }

    if (!handPoints || handPoints.length === 0) {
      return;
    }

    isSendingRef.current[handSide] = true;
    stageAttemptsRef.current += 1;

    try {
      const payload: { user_id: string; timestamp: number; landmarks: LandmarkPoint[]; hand?: HandSide } = {
        user_id: userId,
        timestamp: Date.now() / 1000,
        landmarks: handPoints.map((point) => ({ x: point.x, y: point.y, z: point.z })),
      };

      if (handSide !== "single") {
        payload.hand = handSide;
      }

      const response = await fetch(`http://localhost:8000${stage.endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const responseBody = await readResponseBody(response);
      console.log("warmup backend response", {
        stage: stage.title,
        hand: handSide,
        endpoint: stage.endpoint,
        status: response.status,
        body: responseBody,
      });

      if (response.status === 404) {
        handleBackendFailure(`The ${stage.title} endpoint was not found on the server.`);
        return;
      }

      if (response.status === 500) {
        handleBackendFailure(`The backend returned 500 while checking ${stage.title}.`);
        return;
      }

      if (!response.ok) {
        handleBackendFailure(`Backend error ${response.status} while checking ${stage.title}.`);
        return;
      }

      const result = responseBody as BackendResponse;
      if (typeof result.feedback === "string") {
        setCurrentFeedback(result.feedback);
      }

      if (result.correct === true && prevCorrectRef.current[handSide] !== true) {
        if (repCueRef.current) {
          repCueRef.current.currentTime = 0;
          void repCueRef.current.play().catch(() => {});
        }
      }
      if (typeof result.correct === "boolean") {
        prevCorrectRef.current[handSide] = result.correct;
      }

      if (Array.isArray(result.fingerStatus)) {
        const fingerStatus = result.fingerStatus;
        setFingerStatusByHand((current) => ({ ...current, [handSide]: fingerStatus }));
      }

      if (typeof result.repCount === "number") {
        if (repCountBaselineRef.current[handSide] === null) {
          console.log("enter null");
          repCountBaselineRef.current[handSide] = result.repCount;
        } else {
          const baseline = repCountBaselineRef.current[handSide] as number;
          const repsThisStage = Math.max(0, result.repCount - baseline);
          console.log(handSide)
          console.log(repsThisStage)
          console.log(result.repCount)
          console.log(baseline)
          console.log(result.repCount - baseline) 
          console.log(repCountBaselineRef.current[handSide] as number)
          if (repsThisStage > stageRepCountRef.current[handSide]) {
            const newReps = repsThisStage - stageRepCountRef.current[handSide];
            console.log(stageRepCountRef);
            stageRepCountRef.current[handSide] = repsThisStage;
            setStageRepCounts((current) => ({ ...current, [handSide]: repsThisStage }));
            setTotalCorrectReps((count) => count + newReps);
          }
        }
      }

      setSessionStatus((currentStatus) => (currentStatus === "paused" && pauseReasonRef.current === "no_hand" ? "running" : currentStatus));
    } catch (error) {
      console.log("warmup backend error", error);
      handleBackendFailure(`Unable to reach the backend while checking ${stage.title}.`);
    } finally {
      isSendingRef.current[handSide] = false;
      finishStageIfNeeded();
    }
  }, [finishStageIfNeeded, userId]);

  useEffect(() => {
    const predictWebcam = () => {
      const canvasElement = canvasRef.current;
      const videoElement = videoRef.current;
      const handLandmarker = handLandmarkerRef.current;

      if (!canvasElement || !videoElement || !handLandmarker) {
        animationFrameRef.current = requestAnimationFrame(predictWebcam);
        return;
      }

      if (videoElement.videoWidth === 0 || videoElement.videoHeight === 0) {
        animationFrameRef.current = requestAnimationFrame(predictWebcam);
        return;
      }

      canvasElement.width = videoElement.videoWidth;
      canvasElement.height = videoElement.videoHeight;

      const canvasCtx = canvasElement.getContext("2d");
      if (!canvasCtx) {
        animationFrameRef.current = requestAnimationFrame(predictWebcam);
        return;
      }

      const drawingUtils = new DrawingUtils(canvasCtx);
      const results = handLandmarker.detectForVideo(videoElement, performance.now());

      canvasCtx.save();
      canvasCtx.clearRect(0, 0, canvasElement.width, canvasElement.height);

      if (results.landmarks && results.landmarks.length > 0) {
        for (const landmarks of results.landmarks) {
          drawingUtils.drawLandmarks(landmarks, { color: "#FF0000", lineWidth: 1 });
          drawingUtils.drawConnectors(landmarks, HandLandmarker.HAND_CONNECTIONS, {
            color: "#00FF00",
            lineWidth: 5,
          });
        }

        if (pauseReasonRef.current === "no_hand") {
          setPauseReason(null);
          setBackendMessage(null);
          if (sessionStatusRef.current === "paused") {
            setSessionStatus("running");
          }
        }

        const selectedStage = stages[activeStageIndexRef.current];
        const now = performance.now();
        if (now - lastSendTimeRef.current >= SEND_INTERVAL_MS) {
          lastSendTimeRef.current = now;
          if (selectedStage.bilateral) {
            results.landmarks.forEach((handPoints, index) => {
              const categoryName = results.handedness?.[index]?.[0]?.categoryName;
              const handSide = getHandSide(categoryName);
              void sendLandmarksToBackend(selectedStage, handSide, handPoints);
            });
          } else {
            void sendLandmarksToBackend(selectedStage, "single", results.landmarks[0]);
          }
        }
      } else {
        handleNoHandDetected();
      }

      canvasCtx.restore();
      animationFrameRef.current = requestAnimationFrame(predictWebcam);
    };

    animationFrameRef.current = requestAnimationFrame(predictWebcam);

    return () => {
      if (animationFrameRef.current !== null) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [sendLandmarksToBackend, stages]);

  useEffect(() => {
    if (sessionStatus !== "complete" || streakSubmittedRef.current) {
      return;
    }

    streakSubmittedRef.current = true;
    setStreakSubmitting(true);

    const updateStreak = async () => {
      try {
        const response = await updateDailyStreak(idToken, Date.now() / 1000);

        if (!response.ok) {
          throw new Error(`Daily streak update failed with ${response.status}`);
        }

        const data = (await response.json()) as { streak?: number };
        setStreakMessage(typeof data.streak === "number" ? `Daily streak updated to ${data.streak}.` : "Daily streak updated.");
      } catch (error) {
        setStreakMessage(
          error instanceof ApiNotFoundError
            ? "Daily streak endpoint was not found on the server."
            : error instanceof Error
              ? error.message
              : "Warmup complete, but the daily streak update failed."
        );
      } finally {
        setStreakSubmitting(false);
      }
    };

    void updateStreak();
  }, [sessionStatus, idToken]);

  const statusLabel =
    sessionStatus === "running"
      ? "Running"
      : sessionStatus === "paused"
        ? "Paused"
        : sessionStatus === "complete"
          ? "Complete"
          : sessionStatus === "stopped"
            ? "Stopped"
            : sessionStatus === "error"
              ? "Error"
              : "Starting";

  if (sessionStatus === "complete") {
    return (
      <div className="rounded-[2rem] border border-slate-200 bg-white p-6 shadow-[0_24px_70px_rgba(15,23,42,0.08)] sm:p-10">
        <p className="text-sm font-semibold uppercase tracking-[0.22em] text-emerald-600">Warmup complete</p>
        <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
          Great work — your hands will thank you later.
        </h2>
        <p className="mt-3 max-w-2xl text-base leading-7 text-slate-600">
          You completed {totalCorrectReps} reps across {stages.length} stretches.
          {streakSubmitting ? " Saving your streak..." : streakMessage ? ` ${streakMessage}` : ""}
        </p>

        <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {stages.map((stage) => {
            const counts = completedRepsByExercise[stage.exercise];
            return (
              <div key={stage.exercise} className="rounded-[1.5rem] bg-slate-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">{stage.title}</p>
                {stage.bilateral ? (
                  <p className="mt-1 text-lg font-semibold tabular-nums text-slate-950">L {counts?.left ?? 0} · R {counts?.right ?? 0}</p>
                ) : (
                  <p className="mt-1 text-lg font-semibold tabular-nums text-slate-950">{counts?.single ?? 0} reps</p>
                )}
              </div>
            );
          })}
        </div>

        <div className="mt-8">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">Launch a game to celebrate</p>
          <div className="mt-3 flex flex-wrap gap-3">
            <a href="steam://run/730" className="inline-flex items-center gap-2 rounded-[1.25rem] bg-slate-950 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-800">
              Play CS2
            </a>
            <a href="osu://" className="inline-flex items-center gap-2 rounded-[1.25rem] bg-pink-500 px-5 py-3 text-sm font-semibold text-white transition hover:bg-pink-600">
              Play Osu!
            </a>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={restartWarmup}
            className="inline-flex items-center justify-center rounded-[1.25rem] bg-slate-950 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-800"
          >
            Restart warmup
          </button>
          <Link
            href={returnTo}
            onClick={stopCamera}
            className="inline-flex items-center justify-center rounded-[1.25rem] border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-900 transition hover:border-slate-300"
          >
            Return to dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-6">
      {/* <div className="bento-card flex flex-wrap items-center justify-between gap-3 rounded-[2rem] px-5 py-4 sm:px-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-emerald-700">Camera warmup</p>
          <p className="mt-1 text-sm text-slate-500">Keep the hand in frame and follow the current stretch cue.</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">{statusLabel}</div>
          <div className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">{sessionStatus === "stopped" ? "Done" : `${activeStageIndex + 1}/${stages.length}`}</div>
        </div>
      </div> */}

      <div className="grid gap-6 md:grid-cols-2">
        <section className="relative aspect-[4/3] overflow-hidden rounded-[2rem] border border-slate-200 bg-slate-950 shadow-[0_30px_80px_rgba(15,23,42,0.12)]">
          <video ref={videoRef} autoPlay playsInline muted className="h-full w-full object-cover opacity-95" />
          <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(16,185,129,0.08),transparent_55%),linear-gradient(180deg,rgba(2,6,23,0.1),rgba(2,6,23,0.45))]" />

          <div className="absolute inset-0 flex items-end p-5 sm:p-6">
            <div className="w-full rounded-[1.5rem] border border-white/15 bg-slate-950/55 p-4 text-white backdrop-blur-md sm:p-5">
              {sessionStatus === "paused" ? (
                <div className="grid gap-2">
                  <p className="text-sm font-semibold uppercase tracking-[0.2em] text-amber-300">Warmup paused</p>
                  <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">{pauseReason === "backend_error" ? "The backend is having trouble right now." : "No hand detected."}</h2>
                  <p className="max-w-2xl text-sm leading-6 text-slate-200 sm:text-base">{backendMessage ?? "Put your hand back in frame to continue."}</p>
                </div>
              ) : sessionStatus === "stopped" ? (
                <div className="grid gap-2">
                  <p className="text-sm font-semibold uppercase tracking-[0.2em] text-slate-300">Warmup stopped</p>
                  <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">The session has been ended.</h2>
                  <p className="max-w-2xl text-sm leading-6 text-slate-200 sm:text-base">Restart when you want to begin the guided routine again.</p>
                </div>
              ) : sessionStatus === "error" ? (
                <div className="grid gap-2">
                  <p className="text-sm font-semibold uppercase tracking-[0.2em] text-rose-300">Camera error</p>
                  <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">The warmup cannot start without camera access.</h2>
                  <p className="max-w-2xl text-sm leading-6 text-slate-200 sm:text-base">{cameraError ?? "Please allow camera permissions and reload the page."}</p>
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-[minmax(0,1.2fr)_auto] sm:items-end">
                  <div>
                    <p className="text-sm font-semibold uppercase tracking-[0.2em] text-emerald-300">Stage {activeStageIndex + 1} of {stages.length}</p>
                    <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">{activeStage.title}</h2>
                    <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-200 sm:text-base">{currentFeedback ?? activeStage.instruction}</p>
                  </div>
                  <div className="rounded-[1.25rem] border border-white/15 bg-white/10 px-4 py-3 text-right">
                    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-300">Current reps</p>
                    {activeStage.bilateral ? (
                      <div className="mt-1 flex gap-4">
                        <span className="text-2xl font-semibold tabular-nums sm:text-3xl">L {stageRepCounts.left}/{activeTargetReps}</span>
                        <span className="text-2xl font-semibold tabular-nums sm:text-3xl">R {stageRepCounts.right}/{activeTargetReps}</span>
                      </div>
                    ) : (
                      <p className="mt-1 text-3xl font-semibold tabular-nums sm:text-4xl">{stageRepCounts.single}/{activeTargetReps}</p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        <section className="relative aspect-[4/3] overflow-hidden rounded-[2rem] border border-slate-200 bg-slate-900 shadow-[0_30px_80px_rgba(15,23,42,0.12)]">
          <div className="absolute left-5 top-5 z-10 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.24em] text-white backdrop-blur-md sm:left-6 sm:top-6">
            Video demo
          </div>
          <StretchVideo stage={activeStage} className="h-full w-full object-cover" />
        </section>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="bento-card rounded-[1.5rem] p-4">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">Session progress</p>
          <div className="mt-3 h-3 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 transition-all duration-500" style={{ width: `${Math.min(totalProgress * 100, 100)}%` }} />
          </div>
          <div className="mt-2 flex items-center justify-between text-sm text-slate-500">
            <span>{totalCorrectReps}/{totalTargetReps} correct reps</span>
            <span>{Math.round(totalProgress * 100)}% complete</span>
          </div>
          <div className="mt-6 h-2 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-slate-950 transition-all duration-500" style={{ width: `${Math.min(stretchCompletionPercent, 100)}%` }} />
          </div>
          <div className="mt-2 flex items-center justify-between text-xs font-medium text-slate-500">
            <span>{stretchesRemaining} stretch{stretchesRemaining === 1 ? "" : "es"} remaining</span>
            <span>{stretchCompletionPercent}% complete</span>
          </div>
        </div>

        <div className="bento-card rounded-[1.5rem] p-4">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">Current stretch</p>
          <p className="mt-2 text-lg font-semibold text-slate-950">{activeStage.title}</p>
          <p className="mt-1 text-sm leading-6 text-slate-600">{activeStage.instruction}</p>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-200">
            <div className="h-full rounded-full bg-slate-950 transition-all duration-500" style={{ width: `${Math.min(stageProgress * 100, 100)}%` }} />
          </div>
          <p className="mt-2 text-xs font-medium text-slate-500">
            {activeStage.bilateral
              ? `Left ${stageRepCounts.left}/${activeTargetReps} · Right ${stageRepCounts.right}/${activeTargetReps}`
              : `${stageRepCounts.single}/${activeTargetReps} reps completed`}
          </p>
        </div>

        <div className="bento-card grid gap-3 rounded-[1.5rem] p-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">Hand tracking</p>
            {fingerStatusByHand.left || fingerStatusByHand.right || fingerStatusByHand.single ? (
              <div className="mt-2 grid gap-2">
                {HAND_SIDES.filter((side) => fingerStatusByHand[side]).map((side) => (
                  <div key={side}>
                    {side !== "single" ? (
                      <p className="text-xs font-medium capitalize text-slate-500">{side} hand</p>
                    ) : null}
                    <div className="mt-1 flex gap-2">
                      {FINGER_LABELS.map((label, i) => (
                        <span
                          key={label}
                          className={`rounded-full px-2 py-1 text-xs font-semibold ${
                            fingerStatusByHand[side]?.[i] ? "bg-emerald-500 text-white" : "bg-slate-200 text-slate-500"
                          }`}
                        >
                          {label}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-2 text-sm text-slate-500">Waiting for hand detection…</p>
            )}
          </div>

          {backendMessage ? <div className="rounded-[1.1rem] border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-800">{backendMessage}</div> : null}
          {streakMessage ? <div className="rounded-[1.1rem] border border-emerald-200 bg-emerald-50 p-3 text-xs leading-5 text-emerald-800">{streakMessage}</div> : null}

          {process.env.NODE_ENV !== "production" && sessionStatus !== "stopped" ? (
            <button type="button" onClick={skipToEnd} className="inline-flex items-center justify-center rounded-[1rem] border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 transition hover:bg-amber-100">
              [Debug] Skip to end
            </button>
          ) : null}
        </div>
      </div>

      <div className="bento-card flex flex-wrap items-center justify-between gap-3 rounded-[2rem] px-5 py-4 sm:px-6">
        {sessionStatus !== "stopped" ? (
          <button type="button" onClick={stopWarmup} className="inline-flex items-center justify-center rounded-[1.25rem] bg-rose-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-rose-700">
            Stop warmup
          </button>
        ) : (
          <span />
        )}

        <Link href={returnTo} onClick={stopCamera} className="inline-flex items-center justify-center rounded-[1.25rem] border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-900 transition hover:-translate-y-0.5 hover:border-slate-300">
          Return to dashboard
        </Link>
      </div>
    </div>
  );
}
