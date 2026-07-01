"use client";

import { useRouter } from "next/navigation";
import { WARMUP_STAGES } from "@/lib/stages";

function GripSqueezeIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" className="h-7 w-7">
      <rect x="6" y="9" width="11" height="9" rx="4" className="stroke-sky-600" strokeWidth="1.6" />
      <path
        d="M9 9V6.5a2 2 0 0 1 4 0V9M13.5 9V6a2 2 0 0 1 4 0v3"
        className="stroke-sky-600"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

function FingerSpreadIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" className="h-7 w-7">
      <path
        d="M12 21c-3.3 0-5.5-2.3-5.5-5.4V13M12 21v-9.5M12 21c3.3 0 5.5-2.3 5.5-5.4V13M9 11.5V6a1.4 1.4 0 0 1 2.8 0v4M12.2 11V4.8a1.4 1.4 0 0 1 2.8 0V11M15.8 12V7a1.4 1.4 0 0 1 2.8 0v6"
        className="stroke-sky-600"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function FlexingFingerIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" className="h-7 w-7">
      <path
        d="M7 21c-3 0-4-2.7-4-5V12a1.4 1.4 0 0 1 2.8 0v2.5"
        className="stroke-sky-600"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M9 21v-3.5a1.4 1.4 0 0 1 2.8 0V18M11.8 18v-2a1.4 1.4 0 0 1 2.8 0v1M14.6 17.5c2-.5 3.4-2.4 3.4-4.5 0-2-1.2-3.8-3-5.3-1-.85-1.3-1.6-1.2-2.7"
        className="stroke-sky-600"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const STRETCH_ICONS: Record<string, () => React.ReactElement> = {
  grip_squeeze: GripSqueezeIcon,
  finger_spread: FingerSpreadIcon,
  flexing_finger: FlexingFingerIcon,
};

export function StretchPicker() {
  const router = useRouter();

  return (
    <article className="bento-card bento-grid rounded-[2rem] p-6 sm:p-8">
      <p className="text-sm font-semibold uppercase tracking-[0.22em] text-slate-500">
        Individual stretch
      </p>
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        {WARMUP_STAGES.map((stage) => {
          const Icon = STRETCH_ICONS[stage.exercise];
          return (
            <button
              key={stage.exercise}
              type="button"
              onClick={() => router.push(`/individualStretches?pose=${encodeURIComponent(stage.exercise)}`)}
              className="flex flex-col items-center gap-3 rounded-[1.4rem] border border-slate-200 bg-white px-5 py-6 text-center transition hover:-translate-y-0.5 hover:border-slate-300"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-sky-50">
                {Icon ? <Icon /> : null}
              </span>
              <span className="text-sm font-semibold text-slate-900">{stage.title}</span>
            </button>
          );
        })}
      </div>
    </article>
  );
}
