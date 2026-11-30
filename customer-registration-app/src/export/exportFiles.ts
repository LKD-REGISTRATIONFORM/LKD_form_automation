import { File, Paths } from "expo-file-system";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { Platform } from "react-native";

import { Customer } from "../api/customers";
import { buildCustomerPdfHtml, PDF_PAGE } from "./customerPdfHtml";
import { base64ToBytes } from "./base64";
import { buildCustomerWorkbook } from "./customerWorkbook";
import { customerFileName } from "./fileName";

/** An error whose message can be shown to the person using the app. */
export class ExportError extends Error {}

const XLSX_MIME =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/** Opens the phone's share sheet (save to Drive/Files, WhatsApp, print, ...). */
async function share(uri: string, mimeType: string, uti: string) {
  if (!(await Sharing.isAvailableAsync())) {
    throw new ExportError("Sharing is not available on this device.");
  }
  await Sharing.shareAsync(uri, {
    mimeType,
    UTI: uti,
    dialogTitle: "Customer record",
  });
}

/** Creates the customer's PDF and opens the share sheet. */
export async function exportCustomerPdf(customer: Customer): Promise<void> {
  const html = buildCustomerPdfHtml(customer);

  if (Platform.OS === "web") {
    // Browsers have no share sheet; the print dialog can "Save as PDF".
    await Print.printAsync({ html });
    return;
  }

  let uri: string;
  try {
    // Ask for the PDF as base64 and write it ourselves under a readable name.
    // (Moving the file expo-print makes is not allowed: the app has no READ
    // permission on that location.)
    const { base64 } = await Print.printToFileAsync({
      html,
      width: PDF_PAGE.width,
      height: PDF_PAGE.height,
      base64: true,
    });
    const file = new File(Paths.cache, `${customerFileName(customer)}.pdf`);
    file.create({ overwrite: true });
    file.write(base64ToBytes(base64 ?? ""));
    uri = file.uri;
  } catch {
    throw new ExportError("Could not create the PDF. Please try again.");
  }

  await share(uri, "application/pdf", "com.adobe.pdf");
}

/** Creates the customer's Excel file and opens the share sheet. */
export async function exportCustomerExcel(customer: Customer): Promise<void> {
  if (Platform.OS === "web") {
    throw new ExportError("Excel export is available in the Android app.");
  }

  let uri: string;
  try {
    const file = new File(Paths.cache, `${customerFileName(customer)}.xlsx`);
    file.create({ overwrite: true });
    file.write(buildCustomerWorkbook(customer));
    uri = file.uri;
  } catch {
    throw new ExportError("Could not create the Excel file. Please try again.");
  }

  await share(uri, XLSX_MIME, "org.openxmlformats.spreadsheetml.sheet");
}
