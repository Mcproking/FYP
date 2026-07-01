"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import { fetchDailyStreak, resetDailyStreak, updateDailyStreak } from "@/lib/api";
import { RequireAuth } from "@/lib/require-auth";
import { DailyStreakCard } from "@/app/components/DailyStreakCard";
import { PageHeader } from "@/app/components/PageHeader";

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

export default function DailyStreakDebugPage() {
  const { user, idToken } = useAuth();
  const [streak, setStreak] = useState<number | null>(null);
  const [lastCompletedDate, setLastCompletedDate] = useState<string | null>(null);
  const [simulatedDate, setSimulatedDate] = useState(todayIso());
  const [busy, setBusy] = useState(false);
  const [log, setLog] = useState<string[]>([]);

  const appendLog = useCallback((line: string) => {
    setLog((previous) => [`${new Date().toLocaleTimeString()} — ${line}`, ...previous]);
  }, []);

  const refresh = useCallback(async () => {
    if (!user || !idToken) {
      return;
    }

    try {
      const response = await fetchDailyStreak(user.uid, idToken);
      const data = (await response.json()) as { streak?: number; lastCompletedDate?: string | null };
      setStreak(data.streak ?? 0);
      setLastCompletedDate(data.lastCompletedDate ?? null);
      appendLog(`GET streak -> ${JSON.stringify(data)}`);
    } catch (error) {
      appendLog(`GET streak failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }, [user, idToken, appendLog]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function handleSimulate() {
    if (!idToken) return;
    setBusy(true);
    try {
      const timestamp = Date.parse(`${simulatedDate}T12:00:00Z`) / 1000;
      const response = await updateDailyStreak(idToken, timestamp);
      const data = await response.json();
      appendLog(`POST update (${simulatedDate}) -> ${JSON.stringify(data)}`);
      await refresh();
    } catch (error) {
      appendLog(`POST update failed: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setBusy(false);
    }
  }

  async function handleReset() {
    if (!idToken) return;
    setBusy(true);
    try {
      const response = await resetDailyStreak(idToken);
      const data = await response.json();
      appendLog(`POST reset -> ${JSON.stringify(data)}`);
      await refresh();
    } catch (error) {
      appendLog(`POST reset failed: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <RequireAuth>
      <main className="bento-shell min-h-screen px-4 py-4 sm:px-6 lg:px-8">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
          <PageHeader
            eyebrow="Debug"
            title="Daily streak"
            actions={
              <Link href="/dashboard" className="bento-pill px-4 py-2 text-sm font-semibold text-slate-700">
                Back to dashboard
              </Link>
            }
          />

          <div className="relative">
            <DailyStreakCard streak={streak} lastCompletedDate={lastCompletedDate} />
            <button
              type="button"
              onClick={() => void refresh()}
              className="bento-pill absolute right-6 top-6 px-4 py-2 text-sm font-semibold text-slate-700 sm:right-8 sm:top-8"
            >
              Refresh
            </button>
          </div>
          <p className="text-sm leading-6 text-slate-600">
            Last completed: {lastCompletedDate ?? "none"}
          </p>

          <article className="bento-card bento-grid rounded-[2rem] p-6 sm:p-8">
            <p className="text-sm font-semibold uppercase tracking-[0.22em] text-slate-500">
              Simulate a completion
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <input
                type="date"
                value={simulatedDate}
                onChange={(event) => setSimulatedDate(event.target.value)}
                className="bento-button rounded-[1rem] px-4 py-2.5 text-sm"
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSimulate()}
                className="inline-flex items-center justify-center rounded-[1.25rem] bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-emerald-600 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Simulate completion on this date
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleReset()}
                className="inline-flex items-center justify-center rounded-[1.25rem] border border-rose-200 bg-white px-5 py-2.5 text-sm font-semibold text-rose-600 transition hover:-translate-y-0.5 hover:border-rose-300 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Reset streak
              </button>
            </div>
            <p className="mt-3 text-sm leading-6 text-slate-600">
              Try the same date twice (no-op), then the next consecutive date (increments), then a date a
              few days later (resets to 1).
            </p>
          </article>

          <article className="bento-card bento-grid rounded-[2rem] p-6 sm:p-8">
            <p className="text-sm font-semibold uppercase tracking-[0.22em] text-slate-500">Log</p>
            <ul className="mt-4 flex flex-col gap-2 text-sm leading-6 text-slate-700">
              {log.length === 0 ? <li className="text-slate-400">No actions yet.</li> : null}
              {log.map((line, index) => (
                <li key={index} className="rounded-[0.9rem] bg-slate-50 px-3 py-2 font-mono text-xs">
                  {line}
                </li>
              ))}
            </ul>
          </article>
        </div>
      </main>
    </RequireAuth>
  );
}
