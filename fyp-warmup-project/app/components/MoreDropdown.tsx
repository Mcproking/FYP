"use client";

import { useRef, useState, useEffect } from "react";
import Link from "next/link";

export function MoreDropdown() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="bento-pill px-4 py-2 text-sm font-semibold text-slate-700"
      >
        More
      </button>
      {open && (
        <div className="absolute right-0 top-full z-20 mt-2 w-48 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lg">
          <Link
            href="/calibration"
            onClick={() => setOpen(false)}
            className="block px-4 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Calibration
          </Link>
          <Link
            href="/analysis"
            onClick={() => setOpen(false)}
            className="block px-4 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Analysis
          </Link>
          <Link
            href="/account"
            onClick={() => setOpen(false)}
            className="block px-4 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Account details
          </Link>
        </div>
      )}
    </div>
  );
}
