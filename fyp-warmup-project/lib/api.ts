const API_BASE_URL = "http://localhost:8000";

export class ApiNotFoundError extends Error {
  constructor(path: string) {
    super(`The requested resource was not found on the server: ${path}`);
    this.name = "ApiNotFoundError";
  }
}

export class ApiOfflineError extends Error {
  constructor() {
    super("The server is currently unavailable. Please try again later.");
    this.name = "ApiOfflineError";
  }
}

async function apiFetch(path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  headers.set("Content-Type", "application/json");
  try {
    return await fetch(`${API_BASE_URL}${path}`, { ...init, headers });
  } catch {
    throw new ApiOfflineError();
  }
}

export async function authedFetch(path: string, idToken: string | null, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  headers.set("Content-Type", "application/json");
  if (idToken) {
    headers.set("Authorization", `Bearer ${idToken}`);
  }

  try {
    const response = await fetch(`${API_BASE_URL}${path}`, { ...init, headers });
    if (response.status === 404) throw new ApiNotFoundError(path);
    if (!response.ok) throw new Error(`Server error ${response.status} on ${path}`);
    return response;
  } catch (err) {
    if (err instanceof ApiNotFoundError) throw err;
    throw new ApiOfflineError();
  }
}

export async function loginUser(email: string, password: string) {
  const res = await apiFetch("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.detail ?? "Invalid email or password.");
  }
  return res.json() as Promise<{ custom_token: string }>;
}

export async function registerUser(email: string, password: string) {
  const res = await apiFetch("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    const detail: string = data.detail ?? "Could not create account.";
    throw new Error(detail === "EMAIL_EXISTS" ? "An account with that email already exists." : detail);
  }
  return res.json() as Promise<{ custom_token: string }>;
}

export async function changePassword(
  currentPassword: string,
  newPassword: string,
  idToken: string | null,
): Promise<{ message: string }> {
  const headers: Record<string, string> = {};
  if (idToken) headers["Authorization"] = `Bearer ${idToken}`;
  const res = await apiFetch("/api/auth/change-password", {
    method: "POST",
    headers,
    body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error((data as { detail?: string }).detail ?? "Failed to update password.");
  }
  return res.json() as Promise<{ message: string }>;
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

export async function fetchFirestoreSchema(idToken: string | null) {
  return authedFetch("/api/debug/firestore-schema", idToken);
}

export async function fetchProgression(userId: string, idToken: string | null) {
  return authedFetch(`/api/progression/${userId}`, idToken);
}

export async function updateProgressionTargets(targets: Record<string, number>, idToken: string | null) {
  return authedFetch("/api/progression/set", idToken, {
    method: "POST",
    body: JSON.stringify({ targets }),
  });
}

export type StretchSessionFilters = {
  exercise?: string;
  sessionType?: "full" | "individual";
  limit?: number;
};

export async function fetchStretchHistory(userId: string, idToken: string | null, filters: StretchSessionFilters = {}) {
  const params = new URLSearchParams();
  if (filters.exercise) params.set("exercise", filters.exercise);
  if (filters.sessionType) params.set("sessionType", filters.sessionType);
  if (filters.limit) params.set("limit", String(filters.limit));
  const query = params.toString();
  return authedFetch(`/api/stretch-sessions/${userId}${query ? `?${query}` : ""}`, idToken);
}
