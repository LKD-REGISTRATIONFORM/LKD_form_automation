import * as XLSX from "xlsx";

import {
  buildCustomerWorkbook,
  SHEET_NAME,
  WORKBOOK_COLUMNS,
} from "../customerWorkbook";
import { sampleCustomer } from "../testing/testCustomer";

/** Open the generated file again, the way Excel would. */
function open(customer = sampleCustomer) {
  const workbook = XLSX.read(buildCustomerWorkbook(customer), { type: "array" });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  return { workbook, sheet };
}

/** The cell under a given header, in the data row (row 2). */
function cell(sheet: XLSX.WorkSheet, header: string): XLSX.CellObject {
  const index = WORKBOOK_COLUMNS.findIndex((column) => column.header === header);
  return sheet[XLSX.utils.encode_cell({ r: 1, c: index })];
}

describe("buildCustomerWorkbook", () => {
  it("makes a one-sheet workbook with a header row and one data row", () => {
    const { workbook, sheet } = open();

    expect(workbook.SheetNames).toEqual([SHEET_NAME]);
    const rows = XLSX.utils.sheet_to_json<string[]>(sheet, { header: 1 });
    expect(rows).toHaveLength(2);
    expect(rows[0]).toEqual(WORKBOOK_COLUMNS.map((column) => column.header));
  });

  it("contains every detail of the customer", () => {
    const { sheet } = open();
    const expected: Record<string, string | number> = {
      Date: "29/10/2026",
      "Sr. No.": "101",
      "School / College / Institution": "Dharampeth Science College",
      "Full Name": "Rahul Ramesh Deshmukh",
      "Date of Birth": "05/09/2005",
      Age: 21,
      Gender: "Male",
      Caste: "Maratha",
      Category: "OBC",
      Religion: "Hindu",
      "Standard / Occupation": "12th Science",
      "Mobile No.": "9876543210",
      "City / Town": "Nagpur",
      District: "Nagpur",
      Pincode: "440025",
      "Aadhaar No.": "123456789012",
      "Record ID": sampleCustomer.id,
    };

    for (const [header, value] of Object.entries(expected)) {
      expect(cell(sheet, header).v).toBe(value);
    }
  });

  it("keeps Aadhaar, mobile and pincode as text so Excel cannot mangle them", () => {
    const { sheet } = open({ ...sampleCustomer, pincode: "012345", aadhaar_number: "000123456789" });

    for (const header of ["Aadhaar No.", "Mobile No.", "Pincode", "Sr. No."]) {
      expect(cell(sheet, header).t).toBe("s"); // text, not number
    }
    expect(cell(sheet, "Pincode").v).toBe("012345"); // leading zero kept
    expect(cell(sheet, "Aadhaar No.").v).toBe("000123456789");
  });

  it("stores age as a number", () => {
    expect(cell(open().sheet, "Age").t).toBe("n");
  });

  it("never turns text into a formula", () => {
    const { sheet } = open({ ...sampleCustomer, full_name: "=1+1", caste: "@SUM(A1)" });

    expect(cell(sheet, "Full Name").t).toBe("s");
    expect(cell(sheet, "Full Name").v).toBe("=1+1");
    expect(cell(sheet, "Full Name").f).toBeUndefined();
  });

  it("keeps Marathi text", () => {
    const { sheet } = open({ ...sampleCustomer, full_name: "प्रिया पाटील" });

    expect(cell(sheet, "Full Name").v).toBe("प्रिया पाटील");
  });

  it("sets a width for every column", () => {
    // Widths are only read back when asked for.
    const workbook = XLSX.read(buildCustomerWorkbook(sampleCustomer), {
      type: "array",
      cellStyles: true,
    });
    const columns = workbook.Sheets[SHEET_NAME]["!cols"]!;

    expect(columns).toHaveLength(WORKBOOK_COLUMNS.length);
    expect(columns.every((column) => (column.wch ?? 0) > 0)).toBe(true);
  });
});
