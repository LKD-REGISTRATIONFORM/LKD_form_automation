/**
 * One customer as an Excel (.xlsx) workbook: a header row and one data row,
 * in the same order as the paper form. Pure function, easy to test.
 */

import * as XLSX from "xlsx";

import { Customer, toDisplayDate } from "../api/customers";

/** Dates and times in the sheet are text such as 29/10/2026, in local style. */
function displayDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}`
  );
}

interface Column {
  header: string;
  width: number;
  value: (customer: Customer) => string | number;
}

/**
 * The columns, in order. Everything is text except Age, so Excel never
 * "helps" by turning a 12-digit Aadhaar number into 1.23E+11 or dropping the
 * leading zero of a pincode.
 */
export const WORKBOOK_COLUMNS: readonly Column[] = [
  { header: "Date", width: 12, value: (c) => toDisplayDate(c.camp_date) },
  { header: "Sr. No.", width: 10, value: (c) => c.sr_no },
  { header: "School / College / Institution", width: 34, value: (c) => c.institution },
  { header: "Full Name", width: 28, value: (c) => c.full_name },
  { header: "Date of Birth", width: 14, value: (c) => toDisplayDate(c.date_of_birth) },
  { header: "Age", width: 6, value: (c) => c.age },
  { header: "Gender", width: 9, value: (c) => c.gender },
  { header: "Caste", width: 16, value: (c) => c.caste },
  { header: "Category", width: 10, value: (c) => c.category },
  { header: "Religion", width: 12, value: (c) => c.religion },
  { header: "Standard / Occupation", width: 22, value: (c) => c.standard_occupation },
  { header: "Mobile No.", width: 14, value: (c) => c.mobile_no },
  { header: "City / Town", width: 16, value: (c) => c.city_town },
  { header: "District", width: 14, value: (c) => c.district },
  { header: "Pincode", width: 10, value: (c) => c.pincode },
  { header: "Aadhaar No.", width: 16, value: (c) => c.aadhaar_number },
  { header: "Registered On", width: 18, value: (c) => displayDateTime(c.created_at) },
  { header: "Last Updated", width: 18, value: (c) => displayDateTime(c.updated_at) },
  { header: "Record ID", width: 38, value: (c) => c.id },
];

export const SHEET_NAME = "Customer";

/** The .xlsx file contents for one customer. */
export function buildCustomerWorkbook(customer: Customer): Uint8Array {
  const sheet = XLSX.utils.aoa_to_sheet([
    WORKBOOK_COLUMNS.map((column) => column.header),
    WORKBOOK_COLUMNS.map((column) => column.value(customer)),
  ]);
  sheet["!cols"] = WORKBOOK_COLUMNS.map((column) => ({ wch: column.width }));

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, SHEET_NAME);

  return new Uint8Array(XLSX.write(workbook, { bookType: "xlsx", type: "array" }));
}
