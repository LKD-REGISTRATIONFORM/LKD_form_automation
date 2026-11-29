/** Hides all but the last 4 digits of an Aadhaar number, e.g. XXXX-XXXX-9012. */
export function maskAadhaar(aadhaar: string): string {
  return `XXXX-XXXX-${aadhaar.slice(-4)}`;
}
