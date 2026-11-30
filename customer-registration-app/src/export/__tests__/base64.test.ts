import { base64ToBytes } from "../base64";

/** Encode bytes with the platform's own btoa, as an independent reference. */
function encode(bytes: number[]): string {
  return btoa(String.fromCharCode(...bytes));
}

describe("base64ToBytes", () => {
  it("decodes every padding length", () => {
    for (const length of [0, 1, 2, 3, 4, 5]) {
      const bytes = Array.from({ length }, (_, i) => 250 - i * 7);

      expect(Array.from(base64ToBytes(encode(bytes)))).toEqual(bytes);
    }
  });

  it("round-trips binary data including 0 and 255", () => {
    const bytes = Array.from({ length: 1000 }, (_, i) => (i * 37) % 256);

    expect(Array.from(base64ToBytes(encode(bytes)))).toEqual(bytes);
  });

  it("decodes a PDF header", () => {
    expect(Array.from(base64ToBytes("JVBERi0xLjQ="))).toEqual(
      Array.from("%PDF-1.4", (c) => c.charCodeAt(0))
    );
  });

  it("ignores line breaks", () => {
    expect(Array.from(base64ToBytes("YW Jj\nZA=="))).toEqual([97, 98, 99, 100]);
  });
});
