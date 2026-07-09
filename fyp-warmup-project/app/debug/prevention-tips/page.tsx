"use client";

import Link from "next/link";
import { RequireAuth } from "@/lib/require-auth";
import { wristPreventionTips } from "@/lib/prevention-tips";
import { PageHeader } from "@/app/components/PageHeader";

export default function PreventionTipsDebugPage() {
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
              Local prevention tips (lib/prevention-tips.ts)
            </p>
            <pre className="mt-4 max-h-[70vh] overflow-auto rounded-[1rem] bg-slate-50 p-4 text-xs leading-5">
              {JSON.stringify(wristPreventionTips, null, 2)}
            </pre>
          </article>
        </div>
      </main>
    </RequireAuth>
  );
}
