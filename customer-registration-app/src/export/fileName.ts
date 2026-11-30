import { Customer } from "../api/customers";

/**
 * A safe file name (without extension) such as "Customer_101_Rahul_Deshmukh".
 * Only letters, digits, "_" and "-" are kept, so the name works on every
 * phone and in every sharing app. A name written only in Marathi falls back to
 * the Sr. No. and the start of the record id.
 */
export function customerFileName(customer: Customer): string {
  const clean = (text: string) =>
    text
      .normalize("NFKD")
      .replace(/[^A-Za-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 40);

  const parts = [clean(customer.sr_no), clean(customer.full_name)].filter(Boolean);
  if (parts.length === 0) {
    parts.push(customer.id.slice(0, 8));
  }
  return `Customer_${parts.join("_")}`;
}
