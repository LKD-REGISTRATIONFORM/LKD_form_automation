import { checkSession, getCurrentSession, login, logout } from "../auth";
import {
  clearSessionToken,
  getSessionToken,
  getStoredEmployeeId,
  saveSessionToken,
} from "../authStorage";
import { ApiError } from "../customers";

describe("authStorage", () => {
  beforeEach(async () => {
    await clearSessionToken();
  });

  it("saves, retrieves, and clears session token and employee id", async () => {
    expect(await getSessionToken()).toBeNull();
    expect(await getStoredEmployeeId()).toBeNull();

    await saveSessionToken("test-token-123", "EMP101");

    expect(await getSessionToken()).toBe("test-token-123");
    expect(await getStoredEmployeeId()).toBe("EMP101");

    await clearSessionToken();

    expect(await getSessionToken()).toBeNull();
    expect(await getStoredEmployeeId()).toBeNull();
  });
});

describe("auth API", () => {
  const mockFetch = jest.fn();

  beforeEach(async () => {
    mockFetch.mockReset();
    globalThis.fetch = mockFetch as unknown as typeof fetch;
    await clearSessionToken();
  });

  function reply(status: number, body: unknown) {
    mockFetch.mockResolvedValue({
      status,
      json: () => Promise.resolve(body),
    });
  }

  describe("login", () => {
    it("logs in successfully and saves token", async () => {
      const loginResponse = {
        token: "tok-abc-123",
        employee_id: "EMP101",
        expires_at: "2026-11-29T20:00:00Z",
      };
      reply(200, loginResponse);

      const result = await login("EMP101", "LkdPass@101");

      expect(result).toEqual(loginResponse);
      expect(await getSessionToken()).toBe("tok-abc-123");
      expect(await getStoredEmployeeId()).toBe("EMP101");

      const [url, options] = mockFetch.mock.calls[0];
      expect(url).toMatch(/\/api\/v1\/auth\/login$/);
      expect(options.method).toBe("POST");
      expect(JSON.parse(options.body)).toEqual({
        employee_id: "EMP101",
        password: "LkdPass@101",
      });
    });

    it("throws ApiError on 401 invalid credentials", async () => {
      reply(401, { detail: "Invalid employee ID or password" });

      await expect(login("EMP101", "wrong")).rejects.toThrow(
        "Invalid Employee ID or password."
      );
      expect(await getSessionToken()).toBeNull();
    });

    it("throws ApiError on network error", async () => {
      mockFetch.mockRejectedValue(new TypeError("Network error"));

      await expect(login("EMP101", "pass")).rejects.toThrow(
        /Could not reach the server/
      );
    });
  });

  describe("logout", () => {
    it("calls logout endpoint and clears local session", async () => {
      await saveSessionToken("tok-xyz", "EMP102");
      reply(200, { message: "Logged out successfully" });

      await logout();

      expect(await getSessionToken()).toBeNull();
      expect(await getStoredEmployeeId()).toBeNull();

      const [url, options] = mockFetch.mock.calls[0];
      expect(url).toMatch(/\/api\/v1\/auth\/logout$/);
      expect(options.method).toBe("POST");
      expect(options.headers.Authorization).toBe("Bearer tok-xyz");
    });
  });

  describe("getCurrentSession", () => {
    it("returns null when no token is saved", async () => {
      const session = await getCurrentSession();
      expect(session).toBeNull();
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it("returns session details when token is valid", async () => {
      await saveSessionToken("tok-valid", "EMP103");
      const sessionData = {
        employee_id: "EMP103",
        created_at: "2026-11-29T12:00:00Z",
        expires_at: "2026-11-29T20:00:00Z",
      };
      reply(200, sessionData);

      const session = await getCurrentSession();
      expect(session).toEqual(sessionData);

      const [url, options] = mockFetch.mock.calls[0];
      expect(url).toMatch(/\/api\/v1\/auth\/session$/);
      expect(options.headers.Authorization).toBe("Bearer tok-valid");
    });

    it("clears token and returns null when session is expired (401)", async () => {
      await saveSessionToken("tok-expired", "EMP104");
      reply(401, { detail: "Invalid or expired session" });

      const session = await getCurrentSession();
      expect(session).toBeNull();
      expect(await getSessionToken()).toBeNull();
    });
  });
});

describe("checkSession (keeps you logged in when offline)", () => {
  const mockFetch = jest.fn();

  beforeEach(async () => {
    mockFetch.mockReset();
    globalThis.fetch = mockFetch as unknown as typeof fetch;
    await clearSessionToken();
    await saveSessionToken("tok-1", "EMP101");
  });

  it("is valid when the server accepts the login", async () => {
    mockFetch.mockResolvedValue({
      status: 200,
      json: () =>
        Promise.resolve({ employee_id: "EMP101", created_at: "x", expires_at: "y" }),
    });

    await expect(checkSession()).resolves.toEqual({
      state: "valid",
      employeeId: "EMP101",
    });
    expect(mockFetch.mock.calls[0][1].headers.Authorization).toBe("Bearer tok-1");
  });

  it("is expired, and forgets the token, when the server says 401", async () => {
    mockFetch.mockResolvedValue({ status: 401, json: () => Promise.resolve({}) });

    await expect(checkSession()).resolves.toEqual({ state: "expired" });
    expect(await getSessionToken()).toBeNull();
  });

  it("is expired when nobody is logged in", async () => {
    await clearSessionToken();

    await expect(checkSession()).resolves.toEqual({ state: "expired" });
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it("is unreachable, and keeps the token, when there is no network", async () => {
    mockFetch.mockRejectedValue(new TypeError("Network request failed"));

    await expect(checkSession()).resolves.toEqual({ state: "unreachable" });
    expect(await getSessionToken()).toBe("tok-1"); // still logged in
  });

  it("is unreachable, and keeps the token, on a server error", async () => {
    mockFetch.mockResolvedValue({ status: 500, json: () => Promise.resolve({}) });

    await expect(checkSession()).resolves.toEqual({ state: "unreachable" });
    expect(await getSessionToken()).toBe("tok-1");
  });
});
