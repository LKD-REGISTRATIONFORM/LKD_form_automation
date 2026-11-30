import { buildCustomerPdfHtml, escapeHtml } from "../customerPdfHtml";
import { sampleCustomer } from "../testing/testCustomer";

const html = buildCustomerPdfHtml(sampleCustomer);

/** The digits of a boxed row, e.g. ["0","5","0","9",...]. */
function boxDigits(page: string): string[] {
  return [...page.matchAll(/<span class="box">(.*?)<\/span>/g)].map((m) => m[1]);
}

describe("buildCustomerPdfHtml", () => {
  it("shows every detail of the customer", () => {
    for (const text of [
      "29/10/2026", // camp date, DD/MM/YYYY
      "101",
      "Dharampeth Science College",
      "Rahul Ramesh Deshmukh",
      "Maratha",
      "Hindu",
      "12th Science",
      "Nagpur",
    ]) {
      expect(html).toContain(text);
    }
    expect(html).toContain(">21<"); // age
  });

  it("puts the date of birth, mobile, pincode and Aadhaar in boxes, in order", () => {
    expect(boxDigits(html).join("")).toBe(
      "05092005" + "9876543210" + "440025" + "123456789012"
    );
  });

  it("leaves unused boxes empty instead of dropping them", () => {
    const short = buildCustomerPdfHtml({ ...sampleCustomer, mobile_no: "98765" });

    expect(boxDigits(short).join("")).toContain("98765");
    expect([...short.matchAll(/class="box empty"/g)]).toHaveLength(5);
  });

  it("circles the chosen gender and category only", () => {
    const selected = [...html.matchAll(/class="opt selected">(.*?)</g)].map((m) => m[1]);

    expect(selected).toEqual(["Male", "OBC"]);
  });

  it("lists all gender and category options", () => {
    for (const option of ["Male", "Female", "Other", "SC", "ST", "OBC", "NT", "SBC", "VJ", "General"]) {
      expect(html).toContain(`>${option}<`);
    }
  });

  it("has the form's headings, in English and Marathi", () => {
    for (const text of [
      "Free Blood Testing Camp",
      "स्वस्थ युवा - स्वस्थ भारत",
      "LOKKALYAN DIAGNOSTICS",
      "SUSHRUTA",
      "Western Coalfields Limited",
      "(पूर्ण नाव)",
      "(जन्मतारीख)",
      "(आधार नं.)",
      "Sign / सही",
      "I hereby voluntarily consent to collect blood sample",
      "Vyankatesh Nagar, Khamla, Nagpur - 25.",
      "Home Sample Collection Facility Available",
    ]) {
      expect(html).toContain(text);
    }
  });

  it("cannot be broken by HTML characters in the data", () => {
    const evil = buildCustomerPdfHtml({
      ...sampleCustomer,
      full_name: `<script>alert(1)</script> & "quotes" 'single'`,
      institution: "</div><h1>x</h1>",
    });

    expect(evil).not.toContain("<script>alert(1)");
    expect(evil).not.toContain("<h1>x</h1>");
    expect(evil).toContain("&lt;script&gt;alert(1)&lt;/script&gt; &amp; &quot;quotes&quot; &#39;single&#39;");
  });

  it("keeps Marathi text from the data", () => {
    const marathi = buildCustomerPdfHtml({ ...sampleCustomer, full_name: "प्रिया पाटील", caste: "कुणबी" });

    expect(marathi).toContain("प्रिया पाटील");
    expect(marathi).toContain("कुणबी");
  });
});

describe("escapeHtml", () => {
  it("escapes & < > \" '", () => {
    expect(escapeHtml(`&<>"'`)).toBe("&amp;&lt;&gt;&quot;&#39;");
  });

  it("leaves normal text alone", () => {
    expect(escapeHtml("Rahul 123")).toBe("Rahul 123");
  });
});
