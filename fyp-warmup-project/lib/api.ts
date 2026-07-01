const API_BASE_URL = "http://localhost:8000";

export class ApiNotFoundError extends Error {
  constructor(path: string) {
    super(`The requested resource was not found on the server: ${path}`);
    this.name = "ApiNotFoundError";
  }
}

export async function authedFetch(path: string, idToken: string | null, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  headers.set("Content-Type", "application/json");
  if (idToken) {
    headers.set("Authorization", `Bearer ${idToken}`);
  }

  const response = await fetch(`${API_BASE_URL}${path}`, { ...init, headers });

  if (response.status === 404) {
    throw new ApiNotFoundError(path);
  }

  return response;
}

export async function fetchDailyStreak(userId: string, idToken: string | null) {
  return authedFetch(`/api/daily-streak/${userId}`, idToken);
}

export async function updateDailyStreak(idToken: string | null, timestamp?: number) {
  return authedFetch("/api/daily-streak/update", idToken, {
    method: "POST",
    body: JSON.stringify({ timestamp }),
  });
}

export async function resetDailyStreak(idToken: string | null) {
  return authedFetch("/api/daily-streak/reset", idToken, { method: "POST" });
}

export async function fetchPreventionTips(idToken: string | null) {
  return authedFetch("/api/prevention-tips", idToken);
}

export async function fetchPreventionTipsDebug(idToken: string | null) {
  return authedFetch("/api/debug/prevention-tips", idToken);
}
