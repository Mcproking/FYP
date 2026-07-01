"use client";

import Link from "next/link";
import { stopActiveCamera } from "@/lib/camera-control";

export function BackToDashboardLink({ label = "Back to dashboard" }: { label?: string }) {
  return (
    <Link
      href="/dashboard"
      onClick={() => stopActiveCamera()}
      className="bento-pill px-4 py-2 text-sm font-semibold text-slate-700"
    >
      {label}
    </Link>
  );
}
