"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { DrawingUtils, FilesetResolver, HandLandmarker } from "@mediapipe/tasks-vision";
import { useAuth } from "@/lib/auth-context";
import { ApiNotFoundError, authedFetch } from "@/lib/api";
import { registerActiveCameraStop } from "@/lib/camera-control";
import { RequireAuth } from "@/lib/require-auth";
import { WARMUP_STAGES, findStageByExercise } from "@/lib/stages";
import StretchVideo from "@/app/components/StretchVideo";
import { PageHeader } from "@/app/components/PageHeader";
import { BackToDashboardLink } from "../components/BackToDashboardLink";
import { UserEmailBadge } from "../components/UserEmailBadge";

const CAPTURE_SECONDS = 5;
const SAMPLE_INTERVAL_MS = 150;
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
  const [selectedExercise, setSelectedExercise] = useState<string>(CALIBRATABLE_STAGES[0].exercise);
  const [captureStatus, setCaptureStatus] = useState<CaptureStatus>("idle");
  const [countdownSeconds, setCountdownSeconds] = useState<number | null>(null);

  const currentLandmarksRef = useRef<LandmarkPoint[] | null>(null);
  const capturedFramesRef = useRef<LandmarkPoint[][]>([]);
  const countdownStartRef = useRef<number | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const handLandmarkerRef = useRef<HandLandmarker | null>(null);
  const animationFrameRef = useRef<number | null>(null);

  const existingCalibrations = useMemo(() => Object.entries(calibrations), [calibrations]);
  const activeStage = findStageByExercise(selectedExercise) ?? CALIBRATABLE_STAGES[0];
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

  const handleExerciseChange = (exercise: string) => {
    setSelectedExercise(exercise);
    armExercise(exercise, calibrations);
  };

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

    const video = document.getElementById("calibration-video") as HTMLVideoElement | null;
    if (video) {
      video.srcObject = null;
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

        const video = document.getElementById("calibration-video") as HTMLVideoElement | null;
        if (video) {
          video.srcObject = stream;
          await video.play();
        }
        const canvas = document.getElementById("calibration-canvas") as HTMLCanvasElement | null;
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
    if (loading || !cameraReady || backendUnavailable) {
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
  }, [loading, cameraReady, backendUnavailable, captureStatus]);

  const recalibrate = () => {
    setCaptureStatus("idle");
    setMessage(null);
  };

  const hasExistingCalibration = Boolean(calibrations[selectedExercise]);

  const statusHeading =
    captureStatus === "counting"
      ? `Hold the pose... ${countdownSeconds}`
      : captureStatus === "saving"
        ? "Saving calibration..."
        : captureStatus === "saved"
          ? "Calibration saved."
          : "Show your hand to begin calibration.";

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
              You can always come back to recalibrate from <strong>Settings → Calibration</strong>.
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

        <section className="grid gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(320px,0.95fr)]">
          <article className="overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-[0_24px_70px_rgba(15,23,42,0.08)]">
            <div className="border-b border-slate-200 px-5 py-4 sm:px-6">
              <p className="text-sm font-semibold uppercase tracking-[0.22em] text-slate-500">Camera view</p>
              <p className="mt-1 text-sm text-slate-500">Move the selected stretch into frame and hold it steady.</p>
            </div>
            <div className="relative aspect-[4/3] bg-slate-950">
              <video id="calibration-video" autoPlay playsInline muted className="h-full w-full object-cover opacity-95" />
              <canvas id="calibration-canvas" className="absolute inset-0 h-full w-full" />
              <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(2,6,23,0.08),rgba(2,6,23,0.42))]" />
              <div className="absolute inset-0 flex items-end p-5 sm:p-6">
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
            </div>
          </article>

          <aside className="grid gap-4 rounded-[2rem] border border-slate-200 bg-white p-5 shadow-[0_24px_70px_rgba(15,23,42,0.08)] sm:p-6">
            {loading ? <p className="text-sm text-slate-500">Loading calibration data...</p> : null}

            {existingCalibrations.length > 0 ? (
              <div className="rounded-[1.5rem] border border-emerald-200 bg-emerald-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-emerald-700">Existing calibration</p>
                <div className="mt-3 grid gap-2 text-sm text-emerald-950">
                  {existingCalibrations.map(([exercise, record]) => (
                    <div key={exercise} className="flex items-center justify-between gap-3 rounded-xl bg-white/70 px-3 py-2">
                      <span className="font-medium capitalize">{exercise.replace(/_/g, " ")}</span>
                      <span>{Number(record.measurement).toFixed(2)}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="rounded-[1.5rem] border border-dashed border-slate-300 bg-slate-50 p-4 text-sm text-slate-600">
                No calibration data found for this user.
              </div>
            )}

            <div className="grid gap-3">
              <label className="text-sm font-medium text-slate-700">
                Stretch to calibrate
                <select
                  value={selectedExercise}
                  onChange={(event) => handleExerciseChange(event.target.value)}
                  className="mt-2 w-full rounded-[1.1rem] border border-slate-300 bg-white px-4 py-3 text-sm"
                >
                  {CALIBRATABLE_STAGES.map((stage) => (
                    <option key={stage.exercise} value={stage.exercise}>
                      {stage.title}
                    </option>
                  ))}
                </select>
              </label>

              {hasExistingCalibration && captureStatus !== "counting" && captureStatus !== "saving" ? (
                <button
                  type="button"
                  onClick={recalibrate}
                  disabled={captureStatus === "idle"}
                  className="inline-flex items-center justify-center rounded-[1.25rem] bg-slate-950 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Recalibrate selected stretch
                </button>
              ) : null}
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">Stretch demo</p>
              <div className="mt-2 overflow-hidden rounded-[1.5rem] border border-slate-200 bg-slate-900 p-4 text-white">
                <StretchVideo stage={activeStage} />
              </div>
            </div>
          </aside>
        </section>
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
