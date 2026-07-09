"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { changePassword, fetchProgression, updateProgressionTargets } from "@/lib/api";
import { WARMUP_STAGES } from "@/lib/stages";
import { RequireAuth } from "@/lib/require-auth";
import { PageHeader } from "@/app/components/PageHeader";
import { UserEmailBadge } from "@/app/components/UserEmailBadge";
import { BackToDashboardLink } from "@/app/components/BackToDashboardLink";

const TYPICAL_MIN_TARGET_REPS = 5;
const TYPICAL_MAX_TARGET_REPS = 15;

function ProfileCard() {
  const { user } = useAuth();

  const joinedDate = user?.metadata.creationTime
    ? new Date(user.metadata.creationTime).toLocaleDateString(undefined, {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : null;

  return (
    <div className="bento-card rounded-[2rem] p-6 sm:p-8">
      <p className="text-sm font-semibold uppercase tracking-[0.22em] text-slate-500">
        Account info
      </p>
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <div className="rounded-[1.5rem] bg-slate-50 px-5 py-4">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">Email</p>
          <p className="mt-1 text-sm font-semibold text-slate-950">{user?.email ?? "—"}</p>
        </div>
        <div className="rounded-[1.5rem] bg-slate-50 px-5 py-4">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">Member since</p>
          <p className="mt-1 text-sm font-semibold text-slate-950">{joinedDate ?? "—"}</p>
        </div>
      </div>
    </div>
  );
}

function ChangePasswordCard() {
  const { idToken } = useAuth();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    if (newPassword.length < 6) {
      setError("New password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("New password and confirmation do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const result = await changePassword(currentPassword, newPassword, idToken);
      setSuccess(result.message);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update password.");
    } finally {
      setSubmitting(false);
    }
  }

  const inputClass =
    "w-full rounded-[1rem] border border-slate-200 bg-white/85 px-4 py-3 text-sm text-slate-950 shadow-sm outline-none transition focus:border-sky-400 focus:ring-4 focus:ring-sky-100";

  return (
    <div className="bento-card rounded-[2rem] p-6 sm:p-8">
      <p className="text-sm font-semibold uppercase tracking-[0.22em] text-slate-500">
        Change password
      </p>

      <form className="mt-5 grid gap-4" onSubmit={handleSubmit}>
        <label className="grid gap-2 text-sm font-medium text-slate-700">
          Current password
          <input
            type="password"
            autoComplete="current-password"
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className={inputClass}
          />
        </label>

        <label className="grid gap-2 text-sm font-medium text-slate-700">
          New password
          <input
            type="password"
            autoComplete="new-password"
            required
            minLength={6}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className={inputClass}
          />
        </label>

        <label className="grid gap-2 text-sm font-medium text-slate-700">
          Confirm new password
          <input
            type="password"
            autoComplete="new-password"
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className={inputClass}
          />
        </label>

        {error ? (
          <p className="rounded-[1rem] border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
            {error}
          </p>
        ) : null}

        {success ? (
          <p className="rounded-[1rem] border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
            {success}
          </p>
        ) : null}

        <div className="mt-1">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center justify-center rounded-[1.25rem] bg-slate-950 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? "Updating…" : "Update password"}
          </button>
        </div>
      </form>
    </div>
  );
}

function TargetRepsCard() {
  const { user, idToken } = useAuth();
  const [targets, setTargets] = useState<Record<string, number>>(() =>
    Object.fromEntries(WARMUP_STAGES.map((stage) => [stage.exercise, stage.targetReps])),
  );
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!user || !idToken) {
      return;
    }

    let cancelled = false;

    fetchProgression(user.uid, idToken)
      .then((response) => response.json())
      .then((data: { progression?: Record<string, number> }) => {
        if (!cancelled && data.progression) {
          setTargets((current) => ({ ...current, ...data.progression }));
        }
      })
      .catch((err) => console.log("progression fetch error", err))
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [user, idToken]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    setSubmitting(true);

    try {
      const response = await updateProgressionTargets(targets, idToken);
      const data = await response.json();
      if (data?.progression) {
        setTargets((current) => ({ ...current, ...data.progression }));
      }
      setSuccess("Target reps updated.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update target reps.");
    } finally {
      setSubmitting(false);
    }
  }

  const inputClass =
    "w-full rounded-[1rem] border border-slate-200 bg-white/85 px-4 py-3 text-sm text-slate-950 shadow-sm outline-none transition focus:border-sky-400 focus:ring-4 focus:ring-sky-100";

  return (
    <div className="bento-card rounded-[2rem] p-6 sm:p-8">
      <p className="text-sm font-semibold uppercase tracking-[0.22em] text-slate-500">
        Target reps
      </p>
      <p className="mt-2 text-sm text-slate-600">
        Set how many reps you need to complete each stretch. This applies to both full warmups and individual stretches.
      </p>

      <form className="mt-5 grid gap-4" onSubmit={handleSubmit}>
        {WARMUP_STAGES.map((stage) => {
          const value = targets[stage.exercise] ?? stage.targetReps;
          const outOfRange = value < TYPICAL_MIN_TARGET_REPS || value > TYPICAL_MAX_TARGET_REPS;

          return (
            <label key={stage.exercise} className="grid gap-2 text-sm font-medium text-slate-700">
              {stage.title}
              <input
                type="number"
                min={1}
                value={value}
                disabled={loading}
                onChange={(e) =>
                  setTargets((current) => ({
                    ...current,
                    [stage.exercise]: Math.max(1, Number(e.target.value) || 1),
                  }))
                }
                className={inputClass}
              />
              {outOfRange ? (
                <span className="text-xs font-medium text-amber-600">
                  Outside the typical auto-leveled range ({TYPICAL_MIN_TARGET_REPS}–{TYPICAL_MAX_TARGET_REPS}).
                </span>
              ) : null}
            </label>
          );
        })}

        {error ? (
          <p className="rounded-[1rem] border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
            {error}
          </p>
        ) : null}

        {success ? (
          <p className="rounded-[1rem] border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
            {success}
          </p>
        ) : null}

        <div className="mt-1">
          <button
            type="submit"
            disabled={submitting || loading}
            className="inline-flex items-center justify-center rounded-[1.25rem] bg-slate-950 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? "Saving…" : "Save target reps"}
          </button>
        </div>
      </form>
    </div>
  );
}

export default function AccountPage() {
  return (
    <RequireAuth>
      <main className="bento-shell min-h-screen px-4 py-4 sm:px-6 lg:px-8">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
          <PageHeader
            eyebrow="Account"
            title="Account details"
            sticky
            actions={[<UserEmailBadge key="email" />, <BackToDashboardLink key="back" />]}
          />
          <ProfileCard />
          <ChangePasswordCard />
          <TargetRepsCard />
        </div>
      </main>
    </RequireAuth>
  );
}
