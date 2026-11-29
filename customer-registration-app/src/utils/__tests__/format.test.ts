import { maskAadhaar } from "../format";

describe("maskAadhaar", () => {
  it("keeps only the last 4 digits", () => {
    expect(maskAadhaar("123456789012")).toBe("XXXX-XXXX-9012");
  });
});
