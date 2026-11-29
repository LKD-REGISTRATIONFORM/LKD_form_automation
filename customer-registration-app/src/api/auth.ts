import { API_BASE_URL, REQUEST_TIMEOUT_MS } from "./config";
import {
  clearSessionToken,
  getSessionToken,
  getStoredEmployeeId,
  saveSessionToken,
} from "./authStorage";
import { ApiError } from "./customers";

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
