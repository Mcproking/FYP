"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { signOut } from "firebase/auth";
import { useAuth } from "@/lib/auth-context";
import { auth } from "@/lib/firebase";
import { fetchDailyStreak } from "@/lib/api";
import { wristPreventionTips } from "@/lib/prevention-tips";
import { EXPLICIT_LOGOUT_KEY, RequireAuth } from "@/lib/require-auth";
import { DailyStreakCard } from "@/app/components/DailyStreakCard";
import { PageHeader } from "@/app/components/PageHeader";
import { MoreDropdown } from "@/app/components/MoreDropdown";
import { StretchPicker } from "@/app/components/StretchPicker";

export default function DashboardPage() {
  const { user, idToken } = useAuth();
  const username = user?.displayName ?? user?.email ?? "";
  const searchParams = useSearchParams();
  const [showNewUserBanner, setShowNewUserBanner] = useState(() => searchParams.get("newUser") === "true");
  const [streak, setStreak] = useState<number | null>(null);
  const [lastCompletedDate, setLastCompletedDate] = useState<string | null>(null);
  const [tip] = useState(() => {
    const tips = wristPreventionTips.tips;
    const picked = tips[Math.floor(Math.random() * tips.length)];
    return { title: picked.tip, description: picked.desc, quickCheck: picked.quick };
  });

  useEffect(() => {
    if (!user || !idToken) {
      return;
    }

    let cancelled = false;

    fetchDailyStreak(user.uid, idToken)
      .then((response) => response.json())
      .then((data: { streak?: number; lastCompletedDate?: string | null }) => {
        if (!cancelled) {
          if (typeof data.streak === "number") {
            setStreak(data.streak);
          }
          setLastCompletedDate(data.lastCompletedDate ?? null);
        }
      })
      .catch((error) => console.log("daily streak fetch error", error));

    return () => {
      cancelled = true;
    };
  }, [user, idToken]);

  async function handleLogout() {
    sessionStorage.setItem(EXPLICIT_LOGOUT_KEY, "true");
    await signOut(auth);
  }

  return (
    <RequireAuth>
    <main className="bento-shell min-h-screen px-4 py-4 sm:px-6 lg:px-8">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
        <PageHeader
          eyebrow="Dashboard"
          title="Warm up today"
          sticky
          actions={[
            <>
              <span className="bento-pill px-4 py-2 text-sm font-semibold text-slate-700">
                {username}
              </span>
              <MoreDropdown />
              <button
                type="button"
                onClick={handleLogout}
                className="bento-pill px-4 py-2 text-sm font-semibold text-rose-600"
              >
                Logout
              </button>
            </>
            ]
          }
        />

        {showNewUserBanner && (
          <div className="flex items-start justify-between gap-4 rounded-[2rem] border border-amber-200 bg-amber-50 px-5 py-4">
            <p className="text-sm leading-6 text-amber-900">
              <span className="font-semibold">Heads up —</span> you haven&apos;t calibrated yet.
              Open <strong>Settings → Calibration</strong> to set up your hand profile before starting a warmup.
            </p>
            <button
              type="button"
              onClick={() => setShowNewUserBanner(false)}
              className="shrink-0 text-sm font-semibold text-amber-700 hover:text-amber-900"
            >
              Dismiss
            </button>
          </div>
        )}

        <section className="grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <DailyStreakCard streak={streak} lastCompletedDate={lastCompletedDate} />

          <article className="bento-card bento-grid rounded-[2rem] p-6 sm:p-8">
            <p className="text-sm font-semibold uppercase tracking-[0.22em] text-slate-500">
              Warmup session
            </p>

            <div className="mt-6">
              <Link
                href="/warmup"
                className="flex w-full flex-col items-center justify-center rounded-2xl bg-emerald-500 py-16 text-xl font-bold text-white shadow-[0_24px_48px_rgba(16,185,129,0.30)] transition hover:-translate-y-1 hover:bg-emerald-600 active:translate-y-0"
              >
                Start Warmup
              </Link>
            </div>
          </article>
        </section>

        <section className="grid gap-6">
          <StretchPicker />
        </section>

        <section className="grid gap-6">
          <article className="bento-card bento-grid rounded-[2rem] p-6 sm:p-8">
            <p className="text-sm font-semibold uppercase tracking-[0.22em] text-slate-500">
              Prevention tip
            </p>
            <div className="mt-5 grid gap-4 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] sm:items-end">
              <div>
                <h2 className="text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">
                  {tip.title}
                </h2>
                <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">
                  {tip.description}
                </p>
              </div>

              <div className="rounded-[1.5rem] border border-emerald-200 bg-emerald-50 px-4 py-4 text-sm text-emerald-950 shadow-[0_14px_30px_rgba(16,185,129,0.08)]">
                <p className="font-semibold uppercase tracking-[0.2em] text-emerald-700">
                  Quick check
                </p>
                <p className="mt-2 leading-6">
                  {tip.quickCheck}
                </p>
              </div>
            </div>
          </article>
        </section>
      </div>
    </main>
    </RequireAuth>
  );
}