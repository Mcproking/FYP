function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

type DailyStreakCardProps = {
  streak: number | null;
  lastCompletedDate: string | null;
};

export function DailyStreakCard({ streak, lastCompletedDate }: DailyStreakCardProps) {
  const hasStreak = (streak ?? 0) > 0;
  const completedToday = lastCompletedDate === todayIso();

  const flameClassName = hasStreak
    ? completedToday
      ? "flame-lit"
      : "flame-muted"
    : "flame-off";

  const pill = completedToday
    ? { className: "border-emerald-200 bg-emerald-100/80 text-emerald-700", title: "Completed today", body: "Streak secured" }
    : hasStreak
      ? { className: "border-amber-200 bg-amber-100/80 text-amber-700", title: "Today", body: "Stretch today to keep it" }
      : { className: "border-slate-200 bg-slate-100/80 text-slate-600", title: "Get started", body: "Start your streak today" };

  const pillBodyClassName = completedToday
    ? "text-emerald-950"
    : hasStreak
      ? "text-amber-950"
      : "text-slate-900";

  return (
    <article className="bento-card bento-grid rounded-[2rem] p-6 sm:p-8">
      <p className="text-sm font-semibold uppercase tracking-[0.22em] text-slate-500">
        Daily streak
      </p>
      <div className="mt-6 flex items-end justify-between gap-4">
        <div className="flex items-center gap-4">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
            className={`h-16 w-16 shrink-0 sm:h-20 sm:w-20 ${flameClassName}`}
          >
            <path
              d="M12 2c1 3-2.5 4.2-2.5 7.2 0 1.4 1.1 2.3 2 2.3.5 0 1-.3 1-1 0-.6-.6-.8-.6-1.6 0-1 1.6-1.6 1.6-3.4C13.5 4.5 12.7 3 12 2Z"
              className="flame-inner"
            />
            <path
              d="M12 22c-4.4 0-7.5-2.9-7.5-7 0-3.8 2.6-5.9 3.6-8.4.3-.7 1.2-.8 1.6-.1.6 1 .4 2.4-.1 3.4-.6 1.2-1.1 2.1-1.1 3.4 0 1.9 1.5 3.4 3.5 3.4s3.5-1.6 3.5-3.6c0-1.1-.4-1.8-.8-2.6-.3-.6.3-1.2.9-.8 1.8 1.2 3.4 3.3 3.4 5.9 0 4-3.6 6.8-7 6.8Z"
              className="flame-outer"
            />
          </svg>
          <div>
            <p className="text-6xl font-semibold tracking-tight text-slate-950 sm:text-7xl">
              {streak ?? "—"}
            </p>
            <p className="mt-2 text-sm leading-6 text-slate-600">day streak</p>
          </div>
        </div>
        <div className={`rounded-[1.5rem] border px-4 py-3 text-right ${pill.className}`}>
          <p className="text-xs font-semibold uppercase tracking-[0.22em]">{pill.title}</p>
          <p className={`mt-1 text-lg font-semibold ${pillBodyClassName}`}>{pill.body}</p>
        </div>
      </div>
    </article>
  );
}
