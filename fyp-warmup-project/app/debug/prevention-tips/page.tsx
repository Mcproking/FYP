"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import { fetchPreventionTipsDebug } from "@/lib/api";
import { RequireAuth } from "@/lib/require-auth";
import { PageHeader } from "@/app/components/PageHeader";

export default function PreventionTipsDebugPage() {
  const { idToken } = useAuth();
  const [data, setData] = useState<unknown>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!idToken) return;

    try {
      const response = await fetchPreventionTipsDebug(idToken);
      setData(await response.json());
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }, [idToken]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return (
    <RequireAuth>
      <main className="bento-shell min-h-screen px-4 py-4 sm:px-6 lg:px-8">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
          <PageHeader
            eyebrow="Debug"
            title="Prevention tips"
            actions={[
              <>
                <button
                  type="button"
                  onClick={() => void refresh()}
                  className="bento-pill px-4 py-2 text-sm font-semibold text-slate-700"
                >
                  Refresh
                </button>
                <Link href="/dashboard" className="bento-pill px-4 py-2 text-sm font-semibold text-slate-700">
                  Back to dashboard
                </Link>
              </>]
            }
          />

          <article className="bento-card bento-grid rounded-[2rem] p-6 sm:p-8">
            <p className="text-sm font-semibold uppercase tracking-[0.22em] text-slate-500">
              Raw Firestore documents (preventiontips collection)
            </p>
            {error ? <p className="mt-4 text-sm text-rose-600">{error}</p> : null}
            <pre className="mt-4 max-h-[70vh] overflow-auto rounded-[1rem] bg-slate-50 p-4 text-xs leading-5">
              {JSON.stringify(data, null, 2)}
            </pre>
          </article>
        </div>
      </main>
    </RequireAuth>
  );
}
