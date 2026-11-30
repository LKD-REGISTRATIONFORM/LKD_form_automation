/**
 * The printable customer form: an HTML page laid out like the paper
 * registration form (Lokkalyan Diagnostics / Project SUSHRUTA), filled in with
 * one customer's details. It is turned into a PDF by expo-print.
 *
 * Pure function: no phone APIs here, so it can be tested and previewed in a
 * browser.
 */

import { Customer, toDisplayDate } from "../api/customers";

/** A4 in points, the size expo-print is asked to produce. */
export const PDF_PAGE = { width: 595, height: 842 } as const;

const GENDERS = ["Male", "Female", "Other"] as const;
const CATEGORIES = ["SC", "ST", "OBC", "NT", "SBC", "VJ", "General"] as const;

/** Makes text safe to place inside HTML, so a name like "<b>" cannot break the page. */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** A row of single-character boxes, one per digit, like the paper form. */
function boxes(value: string, count: number, placeholder = ""): string {
  const cells = Array.from({ length: count }, (_, index) => {
    const character = value[index];
    return character
      ? `<span class="box">${escapeHtml(character)}</span>`
      : `<span class="box empty">${escapeHtml(placeholder)}</span>`;
  });
  return `<span class="boxes">${cells.join("")}</span>`;
}

/** "Male / Female / Other" with the chosen one circled. */
function options(all: readonly string[], chosen: string): string {
  return all
    .map(
      (name) =>
        `<span class="opt${name === chosen ? " selected" : ""}">${escapeHtml(name)}</span>`
    )
    .join('<span class="slash">/</span>');
}

function line(value: string): string {
  return `<span class="line">${escapeHtml(value)}</span>`;
}

/** English label with its Marathi translation underneath. */
function label(english: string, marathi: string): string {
  return `<div class="label"><div class="en">${english}</div><div class="mr">${marathi}</div></div>`;
}

const STYLES = `
  * { box-sizing: border-box; }
  @page { size: ${PDF_PAGE.width}px ${PDF_PAGE.height}px; margin: 0; }
  html, body { margin: 0; padding: 0; }
  body { font-family: Arial, 'Noto Sans', 'Noto Sans Devanagari', sans-serif; color: #1f1f1f;
         -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  /* A few points shorter than the page, so rounding on a phone can never push
     the content onto a second page. */
  .page { position: relative; width: ${PDF_PAGE.width}px; height: ${PDF_PAGE.height - 6}px; padding: 14px 16px;
          overflow: hidden; page-break-inside: avoid; }
  .form { border: 2px solid #b3262b; background: #fff; }
  .banner { display: flex; align-items: stretch; background: #c8242b; height: 34px; }
  .banner .camp { flex: 0 0 66%; background: #f3dcae; color: #2b2b2b; font-weight: 700; font-size: 9.5px;
         display: flex; align-items: center; padding-left: 12px; clip-path: polygon(0 0, 100% 0, 96% 100%, 0 100%); }
  .banner .camp .dot { color: #c8242b; margin: 0 4px; font-size: 12px; }
  .banner .slogan { flex: 1; color: #fff; font-weight: 800; font-size: 15px; display: flex;
         align-items: center; justify-content: center; }
  .brands { display: flex; align-items: center; justify-content: space-between; padding: 8px 12px 0; }
  .brand-left .tag { font-size: 6.5px; color: #1b2a63; font-weight: 700; }
  .brand-left .name { font-size: 15px; font-weight: 900; color: #1b2a63; letter-spacing: -0.3px; white-space: nowrap; }
  .brand-mid { text-align: center; }
  .brand-mid .project { font-size: 10px; font-weight: 700; color: #b3262b; }
  .brand-mid .project b { font-size: 15px; }
  .brand-mid .sub { font-size: 5.5px; color: #333; max-width: 150px; margin: 0 auto; }
  .brand-right { font-size: 13px; font-weight: 800; color: #1b2a63; white-space: nowrap; }
  .body { padding: 4px 14px 8px; }
  .row { display: flex; align-items: flex-end; margin-top: 7px; }
  .label { flex: 0 0 124px; line-height: 1.15; white-space: nowrap; }
  .label .en { font-weight: 700; font-size: 10.5px; }
  .label .mr { font-size: 9.5px; font-weight: 600; }
  .colon { flex: 0 0 8px; font-weight: 700; margin-bottom: 2px; }
  .line { display: block; flex: 1; border-bottom: 1px solid #555; min-height: 16px; padding: 0 4px 1px;
          font-size: 11.5px; font-weight: 700; color: #0b2a6f; }
  .grow { flex: 1; display: flex; align-items: flex-end; }
  .gap { flex: 0 0 10px; }
  .inline-label { font-weight: 700; font-size: 10.5px; margin-right: 4px; white-space: nowrap; line-height: 1.15; }
  .inline-label small { display: block; font-weight: 600; font-size: 9.5px; }
  .boxes { display: inline-flex; }
  .box { width: 18px; height: 22px; border: 1px solid #777; margin-left: -1px; text-align: center;
         line-height: 20px; font-size: 12px; font-weight: 700; color: #0b2a6f; }
  .box.empty { color: #c4c4c4; font-weight: 400; font-size: 10px; }
  .opt { font-size: 10px; font-weight: 600; padding: 1px 3px; }
  .opt.selected { border: 1.5px solid #c8242b; border-radius: 10px; font-weight: 800; color: #c8242b; }
  .slash { margin: 0 1px; color: #666; font-size: 10px; }
  .top { display: flex; justify-content: space-between; align-items: flex-end; padding: 0 14px; margin-top: 2px; }
  .top .field { display: flex; align-items: flex-end; width: 200px; font-weight: 700; font-size: 11px; }
  .contact { margin-top: 10px; font-size: 10.5px; }
  .contact div { display: flex; align-items: center; margin-top: 3px; font-weight: 600; }
  .contact .phones { font-weight: 800; }
  .ico { width: 11px; height: 11px; background: #c8242b; border-radius: 2px; margin-right: 7px; display: inline-block; }
  .sign { float: right; margin-top: -26px; width: 130px; text-align: left; font-size: 10.5px; font-weight: 600; }
  .sign .sign-line { border-bottom: 1px solid #555; height: 26px; margin-bottom: 2px; }
  .consent { background: #f3dcae; font-size: 8.5px; font-weight: 600; padding: 5px 12px; margin-top: 6px;
             clip-path: polygon(0 0, 70% 0, 72% 40%, 100% 40%, 100% 100%, 0 100%); padding-top: 9px; }
  .footer { position: absolute; left: 16px; right: 16px; bottom: 16px; border-top: 1.5px solid #c8242b;
            padding-top: 5px; display: flex; justify-content: space-between; font-size: 9.5px; font-weight: 600; }
`;

/**
 * The full HTML document for one customer.
 * `age` is shown as stored on the customer (the server/phone calculates it).
 */
export function buildCustomerPdfHtml(customer: Customer): string {
  const dobDigits = toDisplayDate(customer.date_of_birth).replace(/\//g, "");

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(customer.full_name)}</title>
<style>${STYLES}</style>
</head>
<body>
<div class="page">
  <div class="form">
    <div class="banner">
      <div class="camp"><span class="dot">&#9679;</span>Free Blood Testing Camp
        <span class="dot">&#9679;</span>To Screen Youth for any type of Anaemia</div>
      <div class="slogan">स्वस्थ युवा - स्वस्थ भारत</div>
    </div>

    <div class="brands">
      <div class="brand-left">
        <div class="tag">रा. स्व. संघ, लोक समस्या संशोधन और लोक कल्याण समिती का उपक्रम</div>
        <div class="name">LOKKALYAN DIAGNOSTICS</div>
      </div>
      <div class="brand-mid">
        <div class="project">Project <b>SUSHRUTA</b></div>
        <div class="sub">Survey, Understand &amp; Solve Healthcare issues in Rural, Underprivileged &amp; Tribal Areas</div>
      </div>
      <div class="brand-right">Western Coalfields Limited</div>
    </div>

    <div class="top">
      <div class="field"><span class="inline-label">Date :</span>${line(toDisplayDate(customer.camp_date))}</div>
      <div class="field"><span class="inline-label">Sr.No :</span>${line(customer.sr_no)}</div>
    </div>

    <div class="body">
      <div class="row">${label("School / College / Institution", "(शाळा / महाविद्यालय / संस्था)")}
        <span class="colon">:</span>${line(customer.institution)}</div>

      <div class="row">${label("Full Name", "(पूर्ण नाव)")}
        <span class="colon">:</span>${line(customer.full_name)}</div>

      <div class="row">${label("Date of Birth", "(जन्मतारीख)")}
        <span class="colon">:</span>${boxes(dobDigits, 8, "")}
        <span class="gap"></span>
        <span class="inline-label">Age (वय) :</span>
        <span style="width:34px;display:inline-block">${line(String(customer.age))}</span>
        <span class="gap"></span>
        <span class="inline-label">Gender :<small>(लिंग)</small></span>
        <span>${options(GENDERS, customer.gender)}</span>
      </div>

      <div class="row">${label("Caste", "(जात)")}
        <span class="colon">:</span>
        <span class="grow">${line(customer.caste)}</span>
        <span class="gap"></span>
        <span class="inline-label">Category :<small>(श्रेणी)</small></span>
        <span>${options(CATEGORIES, customer.category)}</span>
      </div>

      <div class="row">${label("Religion", "(धर्म)")}
        <span class="colon">:</span>
        <span class="grow">${line(customer.religion)}</span>
        <span class="gap"></span>
        <span class="inline-label">Standard / Occupation :<small>(वर्ग / व्यवसाय)</small></span>
        <span class="grow">${line(customer.standard_occupation)}</span>
      </div>

      <div class="row">${label("Mobile No.", "(मोबाईल क्र.)")}
        <span class="colon">:</span>${boxes(customer.mobile_no, 10)}</div>

      <div class="row">${label("City / Town", "(शहर/गाव)")}
        <span class="colon">:</span>
        <span class="grow">${line(customer.city_town)}</span>
        <span class="gap"></span>
        <span class="inline-label">Dist. :<small>(जिल्हा)</small></span>
        <span class="grow">${line(customer.district)}</span>
        <span class="gap"></span>
        <span class="inline-label">Pincode :<small>(पिन कोड)</small></span>
        ${boxes(customer.pincode, 6)}
      </div>

      <div class="row">${label("Aadhaar No.", "(आधार नं.)")}
        <span class="colon">:</span>${boxes(customer.aadhaar_number, 12)}</div>

      <div class="contact">
        <div><span class="ico"></span>Vyankatesh Nagar, Khamla, Nagpur - 25.</div>
        <div class="phones"><span class="ico"></span>9112315436 / 8421943915 / 8830039758</div>
      </div>

      <div class="sign"><div class="sign-line"></div>Sign / सही</div>
    </div>

    <div class="consent">I hereby voluntarily consent to collect blood sample for blood test CBC as a self referral</div>
  </div>

  <div class="footer">
    <span>Time : Mor. 7 am to 8 pm</span>
    <span>Home Sample Collection Facility Available</span>
    <span>8830039758, 9922111578, 9423101799</span>
  </div>
</div>
</body>
</html>`;
}
