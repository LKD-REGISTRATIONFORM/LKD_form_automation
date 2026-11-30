import { clearSessionToken, saveSessionToken } from "../authStorage";
import { ApiError, request, setUnauthorizedHandler } from "../http";

const mockFetch = jest.fn();

beforeEach(async () => {
  mockFetch.mockReset();
  globalThis.fetch = mockFetch as unknown as typeof fetch;
  setUnauthorizedHandler(null);
  await clearSessionToken();
});

function reply(status: number, body?: unknown) {
  mockFetch.mockResolvedValue({ status, json: () => Promise.resolve(body) });
}

describe("request() and the login token", () => {
  it("sends the saved token as a Bearer header", async () => {
    await saveSessionToken("abc123", "EMP101");
    reply(200, {});

    await request("/api/v1/customers");

    expect(mockFetch.mock.calls[0][1].headers.Authorization).toBe("Bearer abc123");
  });

  it("sends no Authorization header when logged out", async () => {
    reply(200, {});

    await request("/api/v1/customers");

    expect(mockFetch.mock.calls[0][1].headers.Authorization).toBeUndefined();
  });

  it("on 401 clears the token, calls the handler and explains", async () => {
    await saveSessionToken("expired", "EMP101");
    const handler = jest.fn();
    setUnauthorizedHandler(handler);
    reply(401, { detail: "Invalid or expired session" });

    await expect(request("/api/v1/customers")).rejects.toThrow(/log in again/);

    expect(handler).toHaveBeenCalledTimes(1);
    // The dead token is gone, so the next request is sent without it.
    reply(200, {});
    await request("/api/v1/customers");
    expect(mockFetch.mock.calls[1][1].headers.Authorization).toBeUndefined();
  });

  it("still throws ApiError when no handler is registered", async () => {
    reply(401, {});
    await expect(request("/x")).rejects.toBeInstanceOf(ApiError);
  });
});
