import type { ExerciseInfo } from "@/lib/exercise-info";
import type { WarmupStage } from "@/lib/stages";
import StretchVideo from "@/app/components/StretchVideo";

type ExerciseInfoCardProps = {
  info: ExerciseInfo;
  stage: WarmupStage;
};

export function ExerciseInfoCard({ info, stage }: ExerciseInfoCardProps) {
  return (
    <div className="bento-card rounded-[2rem] p-6 sm:p-8">
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(320px,0.55fr)]">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.22em] text-slate-500">
            About this exercise
          </p>
          <p className="mt-3 text-base leading-7 text-slate-700">{info.description}</p>

          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            <div className="rounded-[1.5rem] bg-slate-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
                Benefits
              </p>
              <ul className="mt-3 space-y-1.5">
                {info.benefits.map((item) => (
                  <li key={item} className="flex items-start gap-2 text-sm leading-6 text-slate-700">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-[1.5rem] bg-slate-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
                How to perform
              </p>
              <ol className="mt-3 space-y-1.5">
                {info.steps.map((step, i) => (
                  <li key={step} className="flex items-start gap-2 text-sm leading-6 text-slate-700">
                    <span className="mt-0.5 shrink-0 text-xs font-semibold tabular-nums text-emerald-600">
                      {i + 1}.
                    </span>
                    {step}
                  </li>
                ))}
              </ol>
            </div>

            <div className="rounded-[1.5rem] bg-slate-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Tips</p>
              <ul className="mt-3 space-y-1.5">
                {info.tips.map((tip) => (
                  <li key={tip} className="flex items-start gap-2 text-sm leading-6 text-slate-700">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-500" />
                    {tip}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
            Video demo
          </p>
          <div className="mt-3 overflow-hidden rounded-[1.5rem] border border-slate-200 bg-slate-900 p-3">
            <StretchVideo stage={stage} />
          </div>
        </div>
      </div>
    </div>
  );
}
