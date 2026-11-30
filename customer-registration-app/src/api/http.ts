import { clearSessionToken, getSessionToken } from "./authStorage";
import { API_BASE_URL, REQUEST_TIMEOUT_MS } from "./config";

/** An error whose message is safe to show to the person using the app. */
export class ApiError extends Error {}

// Called when the server says our login is no longer valid (HTTP 401).
// The Home route registers it so the app can go back to the login screen.
let onUnauthorized: (() => void) | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler;
}

/**
 * Turns FastAPI's 422 body into one readable line per problem, e.g.
 * { detail: [{ loc: ["body","mobile_no"], msg: "Value error, ..." }] }
 * becomes "mobile_no: Mobile number must be 10 digits ...".
 */
function describeValidationErrors(detail: unknown): string {
  if (!Array.isArray(detail)) {
    return "The server rejected the details. Please check the form.";
  }
  return detail
    .map((item) => {
      const field = Array.isArray(item?.loc) ? item.loc[item.loc.length - 1] : "";
      const message = String(item?.msg ?? "Invalid value").replace(
        /^Value error, /,
        ""
      );
      return field ? `${field}: ${message}` : message;
    })
    .join("\n");
}

/**
 * Sends one request to the backend and returns the parsed JSON
 * (or undefined for "204 No Content").
 *
 * Every failure is turned into an ApiError with a readable message, so
 * screens only need one `catch`.
 */
export async function request<T>(
  path: string,
  options: { method?: string; body?: unknown } = {}
): Promise<T> {
  // Every API call carries the login token (if there is one).
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const token = await getSessionToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: options.method ?? "GET",
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: controller.signal,
    });
  } catch {
    // fetch only throws when no response arrived at all (offline, wrong
    // address, server down, or our timeout).
    throw new ApiError(
      "Could not reach the server. Check your Wi-Fi connection and try again."
    );
  } finally {
    clearTimeout(timer);
  }

  if (response.status === 204) {
    return undefined as T;
  }
  if (response.status >= 200 && response.status < 300) {
    return response.json();
  }
  if (response.status === 401) {
    await clearSessionToken();
    onUnauthorized?.();
    throw new ApiError("Your session has expired. Please log in again.");
  }
  if (response.status === 404) {
    throw new ApiError("This record was not found. It may have been deleted.");
  }
  if (response.status === 422) {
    const body = await response.json().catch(() => null);
    throw new ApiError(describeValidationErrors(body?.detail));
  }
  throw new ApiError("The server had a problem. Please try again.");
}
