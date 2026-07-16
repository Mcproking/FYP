"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { DrawingUtils, FilesetResolver, HandLandmarker } from "@mediapipe/tasks-vision";
import { useAuth } from "@/lib/auth-context";
import { ApiNotFoundError, authedFetch } from "@/lib/api";
import { registerActiveCameraStop } from "@/lib/camera-control";
import { RequireAuth } from "@/lib/require-auth";
import { WARMUP_STAGES } from "@/lib/stages";
import StretchVideo from "@/app/components/StretchVideo";
import { PageHeader } from "@/app/components/PageHeader";
import { BackToDashboardLink } from "../components/BackToDashboardLink";
import { UserEmailBadge } from "../components/UserEmailBadge";

const CAPTURE_SECONDS = 5;
const SAMPLE_INTERVAL_MS = 150;
const INTRO_DURATION_MS = 8000;
const AUTO_ADVANCE_DELAY_MS = 3000;
const CALIBRATABLE_STAGES = WARMUP_STAGES;

type CalibrationRecord = {
  measurement: number;
  threshold: number;
  metric: string;
  capturedAt: number;
};

type CalibrationMap = Record<string, CalibrationRecord>;

type LandmarkPoint = { x: number; y: number; z: number };

type CalibrationPayload = {
  user_id: string;
  timestamp: number;
  landmarksWindow: LandmarkPoint[][];
};

type CaptureStatus = "idle" | "counting" | "saving" | "saved";
type CalibrationPhase = "intro" | "capturing";

function CalibrationContent() {
  const { user, idToken } = useAuth();
  const userId = user?.uid ?? "";
  const router = useRouter();
  const searchParams = useSearchParams();
  const isFirstTime = searchParams.get("firstTime") === "true";
  const [cameraReady, setCameraReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [backendUnavailable, setBackendUnavailable] = useState(false);
  const [calibrations, setCalibrations] = useState<CalibrationMap>({});
  const [message, setMessage] = useState<string | null>(null);
  const [activeStageIndex, setActiveStageIndex] = useState(0);
  const [captureStatus, setCaptureStatus] = useState<CaptureStatus>("idle");
  const [countdownSeconds, setCountdownSeconds] = useState<number | null>(null);
  const [phase, setPhase] = useState<CalibrationPhase>("intro");
  const [autoAdvanceSecondsLeft, setAutoAdvanceSecondsLeft] = useState<number | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const currentLandmarksRef = useRef<LandmarkPoint[] | null>(null);
  const capturedFramesRef = useRef<LandmarkPoint[][]>([]);
  const countdownStartRef = useRef<number | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const handLandmarkerRef = useRef<HandLandmarker | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const neverCalibratedRef = useRef<boolean | null>(null);
  const autoAdvanceIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const existingCalibrations = useMemo(() => Object.entries(calibrations), [calibrations]);
  const activeStage = CALIBRATABLE_STAGES[activeStageIndex];
  const selectedExercise = activeStage.exercise;
  const selectedExerciseRef = useRef(selectedExercise);
  useEffect(() => {
    selectedExerciseRef.current = selectedExercise;
  }, [selectedExercise]);

  const armExercise = (exercise: string, calibrationMap: CalibrationMap) => {
    setCaptureStatus(calibrationMap[exercise] ? "saved" : "idle");
    setCountdownSeconds(null);
    setMessage(null);
    capturedFramesRef.current = [];
    countdownStartRef.current = null;
  };

  const goToStage = (index: number) => {
    if (autoAdvanceIntervalRef.current !== null) {
      clearInterval(autoAdvanceIntervalRef.current);
      autoAdvanceIntervalRef.current = null;
    }
    setAutoAdvanceSecondsLeft(null);
    const clamped = Math.max(0, Math.min(CALIBRATABLE_STAGES.length - 1, index));
    setActiveStageIndex(clamped);
    armExercise(CALIBRATABLE_STAGES[clamped].exercise, calibrations);
  };

  const goToPrevStage = () => goToStage(activeStageIndex - 1);
  const goToNextStage = () => goToStage(activeStageIndex + 1);

  useEffect(() => {
    setPhase("intro");
    const timeout = setTimeout(() => setPhase("capturing"), INTRO_DURATION_MS);
    return () => clearTimeout(timeout);
  }, [activeStageIndex]);

  const loadCalibrations = useCallback(async () => {
    if (!userId) {
      return;
    }

    setLoading(true);
    setBackendUnavailable(false);

    try {
      const response = await authedFetch(`/api/calibration/${userId}`, idToken);
      const data = await response.json();
      console.log("calibration load response", { status: response.status, data });
      const calibrationMap = (data?.calibrations ?? {}) as CalibrationMap;
      if (neverCalibratedRef.current === null) {
        neverCalibratedRef.current = Object.keys(calibrationMap).length === 0;
      }
      setCalibrations(calibrationMap);
      armExercise(selectedExerciseRef.current, calibrationMap);
    } catch (error) {
      console.log("calibration load error", error);
      setBackendUnavailable(true);

      if (error instanceof ApiNotFoundError) {
        setMessage("Could not reach the calibration service on the server (404 Not Found). Make sure the backend is running.");
      } else {
        setMessage("Could not reach the backend server. Calibration has been stopped.");
      }
    } finally {
      setLoading(false);
    }
  }, [userId, idToken]);

  useEffect(() => {
    void loadCalibrations();
  }, [loadCalibrations]);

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
    registerActiveCameraStop(stopCamera);
    return () => registerActiveCameraStop(null);
  }, [stopCamera]);

  useEffect(() => {
    if (loading || backendUnavailable) {
      return;
    }

    const startCamera = async () => {
      try {
        const vision = await FilesetResolver.forVisionTasks(
          "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/wasm",
        );
        const handLandmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: "/models/hand_landmarker.task", delegate: "GPU" },
          runningMode: "VIDEO",
          numHands: 2,
        });
        handLandmarkerRef.current = handLandmarker;

        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false });
        streamRef.current = stream;

        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          await video.play();
        }
        const canvas = canvasRef.current;
        if (canvas && video) {
          const ctx = canvas.getContext("2d");
          if (ctx) {
            const draw = new DrawingUtils(ctx);
            const render = () => {
              canvas.width = video.videoWidth;
              canvas.height = video.videoHeight;
              const results = handLandmarker.detectForVideo(video, performance.now());
              ctx.clearRect(0, 0, canvas.width, canvas.height);
              if (results.landmarks?.length) {
                const landmarks = results.landmarks[0];
                currentLandmarksRef.current = landmarks.map((point) => ({ x: point.x, y: point.y, z: point.z }));
                draw.drawLandmarks(landmarks, { color: "#f97316", lineWidth: 1 });
                draw.drawConnectors(landmarks, HandLandmarker.HAND_CONNECTIONS, { color: "#0f172a", lineWidth: 3 });
              } else {
                currentLandmarksRef.current = null;
              }
              animationFrameRef.current = requestAnimationFrame(render);
            };
            animationFrameRef.current = requestAnimationFrame(render);
          }
        }
        setCameraReady(true);
      } catch (error) {
        console.log("calibration camera error", error);
        setMessage("Camera access is required for calibration.");
      }
    };

    void startCamera();

    return () => {
      stopCamera();
    };
  }, [loading, backendUnavailable, stopCamera]);

  const saveCalibration = async () => {
    setCaptureStatus("saving");
    setMessage(null);

    try {
      const payload: CalibrationPayload = {
        user_id: userId,
        timestamp: Date.now() / 1000,
        landmarksWindow: capturedFramesRef.current,
      };

      const response = await authedFetch(`/api/calibration/${selectedExercise}`, idToken, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      console.log("calibration save response", { status: response.status, data });

      if (!response.ok) {
        throw new Error(data?.detail ?? `Calibration failed with ${response.status}`);
      }

      setCalibrations((current) => ({ ...current, [selectedExercise]: data }));
      setCaptureStatus("saved");
      setMessage(`Saved calibration for ${activeStage.title}.`);

      if (neverCalibratedRef.current && activeStageIndex < CALIBRATABLE_STAGES.length - 1) {
        let secondsLeft = AUTO_ADVANCE_DELAY_MS / 1000;
        setAutoAdvanceSecondsLeft(secondsLeft);
        autoAdvanceIntervalRef.current = setInterval(() => {
          secondsLeft -= 1;
          if (secondsLeft <= 0) {
            if (autoAdvanceIntervalRef.current !== null) {
              clearInterval(autoAdvanceIntervalRef.current);
              autoAdvanceIntervalRef.current = null;
            }
            setAutoAdvanceSecondsLeft(null);
            goToNextStage();
          } else {
            setAutoAdvanceSecondsLeft(secondsLeft);
          }
        }, 1000);
      }
    } catch (error) {
      console.log("calibration save error", error);
      setCaptureStatus("idle");

      if (error instanceof ApiNotFoundError) {
        setBackendUnavailable(true);
        setMessage("Could not reach the calibration service on the server (404 Not Found). Make sure the backend is running.");
      } else {
        setMessage(error instanceof Error ? error.message : "Calibration could not be saved. Hold the pose steady and try again.");
      }
    }
  };

  useEffect(() => {
    if (loading || !cameraReady || backendUnavailable || phase !== "capturing") {
      return;
    }

    const intervalId = setInterval(() => {
      const landmarks = currentLandmarksRef.current;

      if (!landmarks || landmarks.length === 0) {
        if (captureStatus === "counting") {
          setCaptureStatus("idle");
          setCountdownSeconds(null);
          capturedFramesRef.current = [];
          countdownStartRef.current = null;
          setMessage("Hand lost. Hold the pose steady in frame to retry.");
        }
        return;
      }

      if (captureStatus === "idle") {
        setCaptureStatus("counting");
        countdownStartRef.current = performance.now();
        capturedFramesRef.current = [landmarks];
        setCountdownSeconds(CAPTURE_SECONDS);
        setMessage(null);
        return;
      }

      if (captureStatus === "counting" && countdownStartRef.current !== null) {
        const now = performance.now();
        const elapsedMs = now - countdownStartRef.current;
        capturedFramesRef.current.push(landmarks);

        const secondsLeft = Math.max(0, Math.ceil((CAPTURE_SECONDS * 1000 - elapsedMs) / 1000));
        setCountdownSeconds((current) => (current === secondsLeft ? current : secondsLeft));

        if (elapsedMs >= CAPTURE_SECONDS * 1000) {
          countdownStartRef.current = null;
          void saveCalibration();
        }
      }
    }, SAMPLE_INTERVAL_MS);

    return () => clearInterval(intervalId);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- saveCalibration intentionally not in deps to avoid re-arming the interval every render
  }, [loading, cameraReady, backendUnavailable, captureStatus, phase]);

  const recalibrate = () => {
    if (autoAdvanceIntervalRef.current !== null) {
      clearInterval(autoAdvanceIntervalRef.current);
      autoAdvanceIntervalRef.current = null;
    }
    setAutoAdvanceSecondsLeft(null);
    setCaptureStatus("idle");
    setMessage(null);
  };

  useEffect(() => {
    return () => {
      if (autoAdvanceIntervalRef.current !== null) {
        clearInterval(autoAdvanceIntervalRef.current);
      }
    };
  }, []);

  const hasExistingCalibration = Boolean(calibrations[selectedExercise]);

  const statusHeading =
    captureStatus === "counting"
      ? `Hold the pose... ${countdownSeconds}`
      : captureStatus === "saving"
        ? "Saving calibration..."
        : captureStatus === "saved"
          ? autoAdvanceSecondsLeft !== null
            ? `Calibration saved. Next stretch in ${autoAdvanceSecondsLeft}...`
            : "Calibration saved."
          : "Show your hand to begin calibration.";

  const topBarStatus = phase === "intro" ? "Watch the demo" : statusHeading;

  if (!loading && backendUnavailable) {
    return (
      <main className="flex min-h-screen items-center justify-center px-4 py-8">
        <section className="w-full max-w-lg rounded-[2rem] border border-slate-200 bg-white p-6 text-center shadow-[0_24px_70px_rgba(15,23,42,0.08)] sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-rose-700">Calibration stopped</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">
            Can&apos;t reach the calibration service
          </h1>
          <p className="mt-3 text-sm leading-6 text-slate-600">
            {message ?? "The backend server could not be reached. Calibration has been stopped."}
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={() => void loadCalibrations()}
              className="inline-flex items-center justify-center rounded-[1.25rem] bg-slate-950 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-800"
            >
              Retry
            </button>
            <Link href="/dashboard" className="bento-pill px-5 py-3 text-sm font-semibold text-slate-700">
              Back to dashboard
            </Link>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="bento-shell min-h-screen px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
        <PageHeader
          eyebrow="Calibration"
          title="Hold the pose, calibration captures automatically"
          description={`Pick a stretch, hold the correct pose in frame for ${CAPTURE_SECONDS} seconds, and the baseline saves itself. No button needed.`}
          actions={[<UserEmailBadge/>, <BackToDashboardLink />]}
        />

        {isFirstTime && (
          <div className="rounded-[2rem] border border-amber-200 bg-amber-50 p-5 sm:p-6">
            <p className="text-sm font-semibold uppercase tracking-[0.22em] text-amber-700">Welcome</p>
            <h2 className="mt-1 text-xl font-semibold tracking-tight text-slate-950">
              Let&apos;s calibrate your hand before your first warmup.
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Calibration takes about 30 seconds per exercise and helps the app measure your personal range of motion.
              You can always come back to recalibrate from <strong>More → Calibration</strong>.
            </p>
            <button
              type="button"
              onClick={() => router.push("/dashboard?newUser=true")}
              className="mt-4 bento-pill px-4 py-2 text-sm font-semibold text-slate-700"
            >
              Skip for now
            </button>
          </div>
        )}

        <div className="bento-card flex flex-wrap items-center justify-between gap-3 rounded-[2rem] px-5 py-4 sm:px-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-emerald-700">Calibration</p>
            <p className="mt-1 text-sm text-slate-500">{activeStage.title}</p>
          </div>
          <div className="flex items-center gap-3">
            <div className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">{topBarStatus}</div>
            <div className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
              {activeStageIndex + 1}/{CALIBRATABLE_STAGES.length}
            </div>
          </div>
        </div>

        <div className="relative aspect-video w-full overflow-hidden rounded-[2rem] border border-slate-200 bg-slate-950 shadow-[0_24px_70px_rgba(15,23,42,0.08)]">
          {/* Camera feed */}
          <video ref={videoRef} autoPlay playsInline muted className="h-full w-full object-cover opacity-95" />
          <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />

          {/* Gradient + status card — fade in when capturing */}
          <div className={`absolute inset-0 bg-[linear-gradient(180deg,rgba(2,6,23,0.08),rgba(2,6,23,0.42))] transition-opacity duration-700 ${phase === "capturing" ? "opacity-100" : "opacity-0"}`} />
          <div className={`absolute inset-0 flex items-end p-5 transition-opacity duration-700 sm:p-6 ${phase === "capturing" ? "opacity-100" : "opacity-0"}`}>
            <div className="w-full rounded-[1.5rem] border border-white/15 bg-slate-950/55 p-4 text-white backdrop-blur-md">
              <p className="text-sm font-semibold uppercase tracking-[0.2em] text-emerald-300">
                {cameraReady ? "Camera ready" : "Preparing camera"}
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">{statusHeading}</h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-200 sm:text-base">
                {message ?? activeStage.calibration}
              </p>
            </div>
          </div>

          {/* Demo video overlay — full size during intro, PiP corner during capturing */}
          <div className={`absolute overflow-hidden transition-all duration-700 ease-in-out ${
            phase === "intro"
              ? "inset-0 rounded-[2rem]"
              : "top-4 right-4 w-40 rounded-[1rem] shadow-[0_8px_32px_rgba(0,0,0,0.4)] ring-1 ring-white/20"
          }`}>
            <StretchVideo stage={activeStage} videoSrc={activeStage.calibrationVideoSrc ?? activeStage.videoSrc} className="h-full w-full object-cover" />
            <div className={`absolute inset-0 flex items-end p-3 transition-opacity duration-500 ${phase === "intro" ? "opacity-100" : "opacity-0"}`}>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-white/80">Watch the demo</p>
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="bento-card rounded-[1.5rem] p-4">
            {loading ? <p className="text-sm text-slate-500">Loading calibration data...</p> : null}

            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">Your calibration data</p>

            {existingCalibrations.length > 0 ? (
              <div className="mt-3 grid gap-2 text-sm text-slate-950">
                {existingCalibrations.map(([exercise, record]) => (
                  <div key={exercise} className="flex items-center justify-between gap-3 rounded-xl bg-emerald-50 px-3 py-2">
                    <span className="font-medium capitalize">{exercise.replace(/_/g, " ")}</span>
                    <span>{Number(record.measurement).toFixed(2)}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="mt-3 rounded-[1.1rem] border border-dashed border-slate-300 bg-slate-50 p-4 text-sm text-slate-600">
                No calibration data found for this user.
              </div>
            )}
          </div>

          <div className="bento-card rounded-[1.5rem] p-4">
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">Stretch</p>
            <p className="mt-1 text-lg font-semibold text-slate-950">{activeStage.title}</p>

            <div className="mt-3 flex items-center gap-3">
              <button
                type="button"
                onClick={goToPrevStage}
                disabled={activeStageIndex === 0}
                className="inline-flex items-center justify-center rounded-[1.1rem] border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 transition hover:-translate-y-0.5 hover:border-slate-300 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0"
              >
                Previous
              </button>
              <button
                type="button"
                onClick={goToNextStage}
                disabled={activeStageIndex === CALIBRATABLE_STAGES.length - 1}
                className="inline-flex items-center justify-center rounded-[1.1rem] bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next
              </button>
            </div>

            {hasExistingCalibration && captureStatus !== "counting" && captureStatus !== "saving" ? (
              <button
                type="button"
                onClick={recalibrate}
                disabled={captureStatus === "idle"}
                className="mt-3 inline-flex items-center justify-center rounded-[1.25rem] bg-amber-500 px-4 py-3 text-sm font-semibold text-white transition hover:bg-amber-600 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Recalibrate selected stretch
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </main>
  );
}

export default function CalibrationPage() {
  return (
    <RequireAuth>
      <CalibrationContent />
    </RequireAuth>
  );
}
