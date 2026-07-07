"use client";

import { useRouter } from "next/navigation";
import { WARMUP_STAGES } from "@/lib/stages";

function GripSqueezeIcon() {
  return (
    <img src="/icon/grip_squeezing_icon.svg" alt="" aria-hidden="true" className="h-7 w-7" />
  );
}

function FingerSpreadIcon() {
  return (
    <img src="/icon/finger_stretch_icon.svg" alt="" aria-hidden="true" className="h-7 w-7" />
  );
}

function FlexingFingerIcon() {
  return (
    <img src="/icon/flexing_finger_icon.svg" alt="" aria-hidden="true" className="h-7 w-7" />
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
