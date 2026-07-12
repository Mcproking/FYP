"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { signInWithCustomToken } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { loginUser } from "@/lib/api";

export default function Home() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [error, setError] = useState<string | null>(() => searchParams.get("error"));
  const [submitting, setSubmitting] = useState(false);
  const [showResetInfo, setShowResetInfo] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "");
    const password = String(form.get("password") ?? "");

    try {
      const { custom_token } = await loginUser(email, password);
      await signInWithCustomToken(auth, custom_token);
      router.push("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to login right now.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="bento-shell flex min-h-screen items-center justify-center px-4 py-8 sm:px-6 lg:px-8">
      <section className="bento-card bento-grid w-full max-w-lg rounded-[2rem] p-6 sm:p-8">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.22em] text-slate-500">
            Account Access
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">
            Login to continue
          </h1>
        </div>

        <form className="mt-8 grid gap-4" onSubmit={handleSubmit}>
          <label className="grid gap-2 text-sm font-medium text-slate-700">
            Email
            <input
              type="email"
              name="email"
              autoComplete="email"
              required
              placeholder="you@example.com"
              className="rounded-2xl border border-slate-200 bg-white/85 px-4 py-3 text-base text-slate-950 shadow-sm outline-none transition focus:border-sky-400 focus:ring-4 focus:ring-sky-100"
            />
          </label>

          <label className="grid gap-2 text-sm font-medium text-slate-700">
            Password
            <input
              type="password"
              name="password"
              autoComplete="current-password"
              required
              placeholder="Enter your password"
              className="rounded-2xl border border-slate-200 bg-white/85 px-4 py-3 text-base text-slate-950 shadow-sm outline-none transition focus:border-sky-400 focus:ring-4 focus:ring-sky-100"
            />
          </label>

          {error ? <p className="text-sm font-medium text-rose-600">{error}</p> : null}

          <div>
            <button
              type="button"
              onClick={() => setShowResetInfo(true)}
              className="text-sm font-semibold text-slate-600 underline decoration-slate-300 decoration-2 underline-offset-4 hover:text-slate-950"
            >
              Reset password
            </button>
            {showResetInfo ? (
              <p className="mt-2 text-sm leading-6 text-slate-600">
                Please request an admin to reset your password.
              </p>
            ) : null}
          </div>

          <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <button type="submit" disabled={submitting} className="bento-button w-full sm:w-auto disabled:cursor-not-allowed disabled:opacity-60">
              {submitting ? "Logging in..." : "Login"}
            </button>
            <p className="text-sm leading-6 text-slate-600">
              Don’t have an account?{" "}
              <Link href="/register" className="font-semibold text-slate-950 underline decoration-sky-400 decoration-2 underline-offset-4">
                Register
              </Link>
            </p>
          </div>
        </form>
      </section>
    </main>
  );
}
