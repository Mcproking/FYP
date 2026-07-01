"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "./auth-context";
import { ApiNotFoundError, authedFetch } from "./api";

type Props = {
  requiredExercises: string[];
  children: React.ReactNode;
};

export function RequireCalibration({ requiredExercises, children }: Props) {
  const { user, idToken } = useAuth();
  const [loading, setLoading] = useState(true);
  const [backendUnavailable, setBackendUnavailable] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [missingExercises, setMissingExercises] = useState<string[]>([]);

  const checkCalibration = useCallback(async () => {
    if (!user) {
      return;
    }

    setLoading(true);
    setBackendUnavailable(false);

    try {
      const response = await authedFetch(`/api/calibration/${user.uid}`, idToken);
      const data = await response.json();
      const calibrations = (data?.calibrations ?? {}) as Record<string, unknown>;
      setMissingExercises(requiredExercises.filter((exercise) => !(exercise in calibrations)));
    } catch (error) {
      console.log("calibration check error", error);
      setBackendUnavailable(true);

      if (error instanceof ApiNotFoundError) {
        setMessage("Could not reach the calibration service on the server (404 Not Found). Make sure the backend is running.");
      } else {
        setMessage("Could not reach the backend server. Calibration check has been stopped.");
      }
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- requiredExercises is keyed by its content, not identity
  }, [user, idToken, requiredExercises.join(",")]);

  useEffect(() => {
    void checkCalibration();
  }, [checkCalibration]);

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center px-4 text-sm text-slate-500">
        Checking your calibration...
      </main>
    );
  }

  if (backendUnavailable) {
    return (
      <main className="flex min-h-screen items-center justify-center px-4 py-8">
        <section className="w-full max-w-lg rounded-[2rem] border border-slate-200 bg-white p-6 text-center shadow-[0_24px_70px_rgba(15,23,42,0.08)] sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-rose-700">Calibration check stopped</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">
            Can&apos;t reach the calibration service
          </h1>
          <p className="mt-3 text-sm leading-6 text-slate-600">
            {message ?? "The backend server could not be reached."}
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={() => void checkCalibration()}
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

  if (missingExercises.length > 0) {
    return (
      <main className="flex min-h-screen items-center justify-center px-4 py-8">
        <section className="w-full max-w-lg rounded-[2rem] border border-slate-200 bg-white p-6 text-center shadow-[0_24px_70px_rgba(15,23,42,0.08)] sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-amber-700">Calibration needed</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">
            You need to calibrate before starting this {requiredExercises.length > 1 ? "warmup" : "stretch"}.
          </h1>
          <p className="mt-3 text-sm leading-6 text-slate-600">
            Missing calibration for: {missingExercises.map((exercise) => exercise.replace(/_/g, " ")).join(", ")}.
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <Link href="/calibration" className="inline-flex items-center justify-center rounded-[1.25rem] bg-slate-950 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-800">
              Go to calibration
            </Link>
            <Link href="/dashboard" className="bento-pill px-5 py-3 text-sm font-semibold text-slate-700">
              Back to dashboard
            </Link>
          </div>
        </section>
      </main>
    );
  }

  return <>{children}</>;
}
