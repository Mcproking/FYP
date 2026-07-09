"use client";

import { useState, type ReactNode } from "react";
import HandTrackerClient from "../warmup/HandTrackerClient";
import { RequireCalibration } from "@/lib/require-calibration";
import type { WarmupStage } from "@/lib/stages";

type IndividualStretchClientProps = {
  stage: WarmupStage;
  preSessionContent?: ReactNode;
};

export default function IndividualStretchClient({ stage, preSessionContent }: IndividualStretchClientProps) {
  const [reps, setReps] = useState(stage.targetReps);
  const [started, setStarted] = useState(false);

  if (!started) {
    return (
      <div className="grid gap-6">
        {preSessionContent}
        <div className="rounded-[2rem] border border-slate-200 bg-white p-6 shadow-[0_24px_70px_rgba(15,23,42,0.08)] sm:p-8">
          <label htmlFor="rep-count" className="text-sm font-semibold text-slate-950">
            How many reps would you like to do?
          </label>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <input
              id="rep-count"
              type="number"
              min={1}
              value={reps}
              onChange={(event) => setReps(Math.max(1, Number(event.target.value) || 1))}
              className="w-24 rounded-[1rem] border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-950"
            />
            <button
              type="button"
              onClick={() => setStarted(true)}
              className="inline-flex items-center justify-center rounded-[1.25rem] bg-emerald-500 px-5 py-3 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-emerald-600"
            >
              Start stretch
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <RequireCalibration requiredExercises={[stage.exercise]}>
      <HandTrackerClient stages={[{ ...stage, targetReps: reps }]} returnTo="/dashboard" sessionType="individual" />
    </RequireCalibration>
  );
}
