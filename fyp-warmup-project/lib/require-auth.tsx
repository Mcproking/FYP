"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "./auth-context";

export const EXPLICIT_LOGOUT_KEY = "explicit-logout";

export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) {
      const isExplicitLogout = sessionStorage.getItem(EXPLICIT_LOGOUT_KEY) === "true";
      sessionStorage.removeItem(EXPLICIT_LOGOUT_KEY);

      router.replace(
        isExplicitLogout
          ? "/"
          : `/?error=${encodeURIComponent("You have been logged out. Please log in again to continue.")}`
      );
    }
  }, [loading, user, router]);

  if (loading || !user) {
    return (
      <main className="flex min-h-screen items-center justify-center px-4 text-sm text-slate-500">
        Checking your session...
      </main>
    );
  }

  return <>{children}</>;
}
