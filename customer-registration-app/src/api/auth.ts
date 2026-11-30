import { API_BASE_URL, REQUEST_TIMEOUT_MS } from "./config";
import {
  clearSessionToken,
  getSessionToken,
  getStoredEmployeeId,
  saveSessionToken,
} from "./authStorage";
import { ApiError } from "./http";

export interface LoginResult {
  token: string;
  employee_id: string;
  expires_at: string;
}

export interface SessionInfo {
  employee_id: string;
  created_at: string;
  expires_at: string;
}

type AuthChangeCallback = (isAuthenticated: boolean) => void;
const authListeners = new Set<AuthChangeCallback>();

export function subscribeToAuthChanges(callback: AuthChangeCallback): () => void {
  authListeners.add(callback);
  return () => {
    authListeners.delete(callback);
  };
}

function notifyAuthChange(isAuthenticated: boolean) {
  authListeners.forEach((listener) => {
    try {
      listener(isAuthenticated);
    } catch {
      // Ignore listener error
    }
  });
}

/** Authenticate an employee with their ID and password. */
export async function login(
  employeeId: string,
  password: string
): Promise<LoginResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        employee_id: employeeId.trim(),
        password,
      }),
      signal: controller.signal,
    });
  } catch {
    throw new ApiError(
      "Could not reach the server. Check your connection and try again."
    );
  } finally {
    clearTimeout(timer);
  }

  if (response.status === 200) {
    const data: LoginResult = await response.json();
    await saveSessionToken(data.token, data.employee_id);
    notifyAuthChange(true);
    return data;
  }

  if (response.status === 401) {
    throw new ApiError("Invalid Employee ID or password.");
  }

  if (response.status === 422) {
    throw new ApiError("Please enter both Employee ID and password.");
  }

  throw new ApiError("Login failed. Please try again.");
}

/** Log out the current user, invalidate the session on backend, and clear local storage. */
export async function logout(): Promise<void> {
  const token = await getSessionToken();

  if (token) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      await fetch(`${API_BASE_URL}/api/v1/auth/logout`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        signal: controller.signal,
      });
    } catch {
      // Even if network fails, we must clear locally
    } finally {
      clearTimeout(timer);
    }
  }

  await clearSessionToken();
  notifyAuthChange(false);
}

/** Retrieve current session from backend if token exists. */
export async function getCurrentSession(): Promise<SessionInfo | null> {
  const token = await getSessionToken();
  if (!token) {
    return null;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(`${API_BASE_URL}/api/v1/auth/session`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
      },
      signal: controller.signal,
    });

    if (response.status === 200) {
      return (await response.json()) as SessionInfo;
    }

    if (response.status === 401) {
      await clearSessionToken();
      notifyAuthChange(false);
      return null;
    }
  } catch {
    // If server is unreachable but we have an employee ID stored locally,
    // we still keep the token or return null based on caller preference
  } finally {
    clearTimeout(timer);
  }

  return null;
}

/** The result of asking the server whether our saved login is still good. */
export type SessionCheck =
  | { state: "valid"; employeeId: string }
  | { state: "expired" } // no login saved, or the server rejected it (401)
  | { state: "unreachable" }; // server or network down: we cannot tell

/**
 * Checks the saved login without logging anyone out by mistake.
 *
 * Only a clear "no" from the server (401) means the login is gone. If the
 * server cannot be reached (no signal, server down) the answer is
 * "unreachable" and the caller must KEEP the user logged in, so the app keeps
 * working offline with the login saved on the phone.
 */
export async function checkSession(): Promise<SessionCheck> {
  const token = await getSessionToken();
  if (!token) {
    return { state: "expired" };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(`${API_BASE_URL}/api/v1/auth/session`, {
      method: "GET",
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal,
    });

    if (response.status === 200) {
      const info = (await response.json()) as SessionInfo;
      return { state: "valid", employeeId: info.employee_id };
    }
    if (response.status === 401) {
      await clearSessionToken();
      notifyAuthChange(false);
      return { state: "expired" };
    }
    // Any other answer (e.g. 500) is a server problem, not a rejected login.
    return { state: "unreachable" };
  } catch {
    return { state: "unreachable" };
  } finally {
    clearTimeout(timer);
  }
}
