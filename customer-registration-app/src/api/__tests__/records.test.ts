import {
  ApiError,
  deleteCustomer,
  getCustomer,
  listCustomers,
  toDisplayDate,
} from "../customers";

const mockFetch = jest.fn();

beforeEach(() => {
  mockFetch.mockReset();
  globalThis.fetch = mockFetch as unknown as typeof fetch;
});

function reply(status: number, body?: unknown) {
  mockFetch.mockResolvedValue({
    status,
    json: () => Promise.resolve(body),
  });
}

describe("toDisplayDate", () => {
  it("converts YYYY-MM-DD to DD/MM/YYYY", () => {
    expect(toDisplayDate("2026-10-29")).toBe("29/10/2026");
  });
});

describe("listCustomers", () => {
  const page = { items: [], total: 0, limit: 20, offset: 0 };

  it("requests the list without a query string by default", async () => {
    reply(200, page);

    await expect(listCustomers()).resolves.toEqual(page);

    const [url, options] = mockFetch.mock.calls[0];
    expect(url).toMatch(/\/api\/v1\/customers$/);
    expect(options.method).toBe("GET");
  });

  it("sends search and paging parameters", async () => {
    reply(200, page);

    await listCustomers({ q: "  asha  ", limit: 20, offset: 40 });

    const url = new URL(mockFetch.mock.calls[0][0]);
    expect(url.searchParams.get("q")).toBe("asha"); // trimmed
    expect(url.searchParams.get("limit")).toBe("20");
    expect(url.searchParams.get("offset")).toBe("40");
  });

  it("leaves out an empty search", async () => {
    reply(200, page);

    await listCustomers({ q: "   " });

    expect(mockFetch.mock.calls[0][0]).not.toContain("q=");
  });

  it("encodes special characters in the search", async () => {
    reply(200, page);

    await listCustomers({ q: "50% & more" });

    const url = new URL(mockFetch.mock.calls[0][0]);
    expect(url.searchParams.get("q")).toBe("50% & more");
  });
});

describe("getCustomer", () => {
  it("fetches one customer by id", async () => {
    reply(200, { id: "abc", full_name: "Asha" });

    await expect(getCustomer("abc")).resolves.toMatchObject({ id: "abc" });
    expect(mockFetch.mock.calls[0][0]).toMatch(/\/api\/v1\/customers\/abc$/);
  });

  it("explains a missing record", async () => {
    reply(404, { detail: "Customer not found" });

    await expect(getCustomer("abc")).rejects.toThrow(/not found/);
  });
});

describe("deleteCustomer", () => {
  it("sends DELETE and accepts an empty 204 response", async () => {
    reply(204);

    await expect(deleteCustomer("abc")).resolves.toBeUndefined();

    const [url, options] = mockFetch.mock.calls[0];
    expect(url).toMatch(/\/api\/v1\/customers\/abc$/);
    expect(options.method).toBe("DELETE");
  });

  it("reports an unreachable server", async () => {
    mockFetch.mockRejectedValue(new TypeError("Network request failed"));

    await expect(deleteCustomer("abc")).rejects.toThrow(ApiError);
  });
});
