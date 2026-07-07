"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useAuth } from "@/lib/auth-context";
import { fetchStretchHistory } from "@/lib/api";
import { WARMUP_STAGES } from "@/lib/stages";

type StretchSessionRecord = {
  id: string;
  exercise: string;
  sessionType: "full" | "individual";
  stageIndex: number;
  stageCount: number;
  repsCompleted: number;
  repsAttempted: number;
  durationSeconds: number;
  targetReps: number;
  completedAt: number;
};

type ExerciseFilter = "all" | string;
type SessionTypeFilter = "full" | "individual";
type Metric = "duration" | "timePerRep";

const EXERCISE_OPTIONS = WARMUP_STAGES.map((stage) => ({ value: stage.exercise, label: stage.title }));

function formatDate(epochSeconds: number) {
  return new Date(epochSeconds * 1000).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export default function AnalysisClient() {
  const { user, idToken } = useAuth();
  const [sessions, setSessions] = useState<StretchSessionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exerciseFilter, setExerciseFilter] = useState<ExerciseFilter>("all");
  const [sessionTypeFilter, setSessionTypeFilter] = useState<SessionTypeFilter>("full");
  const [metric, setMetric] = useState<Metric>("duration");

  useEffect(() => {
    if (!user || !idToken) {
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    fetchStretchHistory(user.uid, idToken, {
      exercise: exerciseFilter === "all" ? undefined : exerciseFilter,
      sessionType: sessionTypeFilter,
    })
      .then((response) => response.json())
      .then((data: { sessions?: StretchSessionRecord[] }) => {
        if (!cancelled) {
          setSessions(data.sessions ?? []);
        }
      })
      .catch((err) => {
        console.log("stretch history fetch error", err);
        if (!cancelled) {
          setError("Could not load your stretch history right now.");
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [user, idToken, exerciseFilter, sessionTypeFilter]);

  const chartData = useMemo(() => {
    return [...sessions]
      .reverse()
      .map((session) => ({
        id: session.id,
        date: formatDate(session.completedAt),
        durationSeconds: Math.round(session.durationSeconds * 10) / 10,
        timePerRep: session.repsCompleted > 0 ? Math.round((session.durationSeconds / session.repsCompleted) * 10) / 10 : null,
      }));
  }, [sessions]);

  const summary = useMemo(() => {
    const total = sessions.length;
    if (total === 0) {
      return { total: 0, avgDuration: null as number | null, avgTimePerRep: null as number | null };
    }

    const totalDuration = sessions.reduce((sum, session) => sum + session.durationSeconds, 0);
    const repRates = sessions
      .filter((session) => session.repsCompleted > 0)
      .map((session) => session.durationSeconds / session.repsCompleted);
    const avgTimePerRep = repRates.length > 0 ? repRates.reduce((sum, value) => sum + value, 0) / repRates.length : null;

    return {
      total,
      avgDuration: totalDuration / total,
      avgTimePerRep,
    };
  }, [sessions]);

  return (
    <div className="grid gap-6">
      <section className="grid gap-4 sm:grid-cols-3">
        <article className="bento-card bento-grid rounded-[2rem] p-6">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">Total stretches logged</p>
          <p className="mt-3 text-4xl font-semibold tracking-tight text-slate-950">{summary.total}</p>
        </article>
        <article className="bento-card bento-grid rounded-[2rem] p-6">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">Avg duration</p>
          <p className="mt-3 text-4xl font-semibold tracking-tight text-slate-950">
            {summary.avgDuration !== null ? `${summary.avgDuration.toFixed(1)}s` : "—"}
          </p>
        </article>
        <article className="bento-card bento-grid rounded-[2rem] p-6">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">Avg time / rep</p>
          <p className="mt-3 text-4xl font-semibold tracking-tight text-slate-950">
            {summary.avgTimePerRep !== null ? `${summary.avgTimePerRep.toFixed(1)}s` : "—"}
          </p>
        </article>
      </section>

      <article className="bento-card bento-grid rounded-[2rem] p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="text-sm font-semibold uppercase tracking-[0.22em] text-slate-500">Progress over time</p>

          <div className="flex flex-wrap gap-3">
            <select
              value={exerciseFilter}
              onChange={(event) => setExerciseFilter(event.target.value)}
              className="rounded-[1rem] border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700"
            >
              <option value="all">All exercises</option>
              {EXERCISE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>

            <select
              value={sessionTypeFilter}
              onChange={(event) => setSessionTypeFilter(event.target.value as SessionTypeFilter)}
              className="rounded-[1rem] border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700"
            >
              <option value="full">Full warmup</option>
              <option value="individual">Individual stretch</option>
            </select>

            <select
              value={metric}
              onChange={(event) => setMetric(event.target.value as Metric)}
              className="rounded-[1rem] border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700"
            >
              <option value="duration">Duration (s)</option>
              <option value="timePerRep">Time per rep (s)</option>
            </select>
          </div>
        </div>

        <div className="mt-6 h-80">
          {loading ? (
            <div className="h-full w-full animate-pulse rounded-[1.5rem] bg-slate-100" />
          ) : error ? (
            <div className="flex h-full items-center justify-center rounded-[1.25rem] border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-800">
              {error}
            </div>
          ) : chartData.length === 0 ? (
            <div className="flex h-full items-center justify-center rounded-[1.5rem] bg-slate-50 p-4 text-sm text-slate-500">
              No stretch history yet — complete a warmup to see your progress here.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey={metric === "duration" ? "durationSeconds" : "timePerRep"}
                  stroke="#10b981"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                  connectNulls
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
      </article>
    </div>
  );
}
