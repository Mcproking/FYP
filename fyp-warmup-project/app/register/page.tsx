"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { signInWithCustomToken } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { registerUser } from "@/lib/api";

export default function RegisterPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "");
    const password = String(form.get("password") ?? "");

    try {
      const { custom_token } = await registerUser(email, password);
      await signInWithCustomToken(auth, custom_token);
      router.push("/calibration?firstTime=true");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to register right now.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="bento-shell flex min-h-screen items-center justify-center px-4 py-8 sm:px-6 lg:px-8">
      <section className="bento-card bento-grid w-full max-w-lg rounded-[2rem] p-6 sm:p-8">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.22em] text-slate-500">
              Create Account
            </p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">
              Register for access
            </h1>
          </div>
          <Link href="/" className="bento-pill px-4 py-2 text-sm font-semibold text-slate-700">
            Back to Login
          </Link>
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
              autoComplete="new-password"
              required
              minLength={6}
              placeholder="At least 6 characters"
              className="rounded-2xl border border-slate-200 bg-white/85 px-4 py-3 text-base text-slate-950 shadow-sm outline-none transition focus:border-sky-400 focus:ring-4 focus:ring-sky-100"
            />
          </label>

          {error ? <p className="text-sm font-medium text-rose-600">{error}</p> : null}

          <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <button type="submit" disabled={submitting} className="bento-button w-full sm:w-auto disabled:cursor-not-allowed disabled:opacity-60">
              {submitting ? "Creating account..." : "Register"}
            </button>
            <p className="text-sm leading-6 text-slate-600">
              Already have an account?{" "}
              <Link href="/" className="font-semibold text-slate-950 underline decoration-sky-400 decoration-2 underline-offset-4">
                Login
              </Link>
            </p>
          </div>
        </form>
      </section>
    </main>
  );
}
