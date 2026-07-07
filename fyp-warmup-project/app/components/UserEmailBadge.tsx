"use client";

import { useAuth } from "@/lib/auth-context";

export function UserEmailBadge() {
  const { user } = useAuth();
  if (!user?.email) return null;
  return (
    <span className="bento-pill px-4 py-2 text-sm font-semibold text-slate-700">
      {user.email}
    </span>
  );
}
