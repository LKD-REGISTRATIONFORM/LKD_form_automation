import { CustomerFormData } from "../constants/formConstants";
import { parseDateString } from "../utils/validation";
import { ApiError, request } from "./http";

// Screens import ApiError from here, so keep it available.
export { ApiError };

/** The JSON body the backend expects (see docs/api-contract.md). */
export interface CustomerPayload {
  camp_date: string; // YYYY-MM-DD
  sr_no: string;
  institution: string;
  full_name: string;
  date_of_birth: string; // YYYY-MM-DD
  gender: string;
  caste: string;
  category: string;
  religion: string;
  standard_occupation: string;
  mobile_no: string;
  city_town: string;
  district: string;
  pincode: string;
  aadhaar_number: string;
}

/** What the backend returns after a customer is created. */
export interface CreatedCustomer {
  id: string;
  full_name: string;
  age: number;
  created_at: string;
}

/** Converts DD/MM/YYYY (what the form uses) to YYYY-MM-DD (what the API uses). */
export function toIsoDate(ddmmyyyy: string): string {
  const date = parseDateString(ddmmyyyy.trim());
  if (!date) {
    throw new ApiError(`Invalid date: ${ddmmyyyy}`);
  }
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

/**
 * Builds the API request from the form state.
 *
 * `age` is left out because the server calculates it, and `consent` because
 * we do not store it. Everything else is trimmed.
 */
export function toCustomerPayload(form: CustomerFormData): CustomerPayload {
  return {
    camp_date: toIsoDate(form.camp_date),
    sr_no: form.sr_no.trim(),
    institution: form.institution.trim(),
    full_name: form.full_name.trim(),
    date_of_birth: toIsoDate(form.date_of_birth),
    gender: form.gender,
    caste: form.caste.trim(),
    category: form.category,
    religion: form.religion,
    standard_occupation: form.standard_occupation.trim(),
    mobile_no: form.mobile_no.trim(),
    city_town: form.city_town.trim(),
    district: form.district.trim(),
    pincode: form.pincode.trim(),
    aadhaar_number: form.aadhaar_number.trim(),
  };
}

/** Converts YYYY-MM-DD (from the API) to DD/MM/YYYY (shown to people). */
export function toDisplayDate(iso: string): string {
  const [year, month, day] = iso.split("-");
  return `${day}/${month}/${year}`;
}

/** A customer as the server returns it when reading records. */
export interface Customer extends CustomerPayload {
  id: string;
  age: number; // calculated by the server
  created_at: string;
  updated_at: string;
}

/** One page of customers, plus how many match in total. */
export interface CustomerPage {
  items: Customer[];
  total: number;
  limit: number;
  offset: number;
}

const CUSTOMERS_PATH = "/api/v1/customers";

/** Saves a new customer on the server. */
export function createCustomer(form: CustomerFormData): Promise<CreatedCustomer> {
  return request<CreatedCustomer>(CUSTOMERS_PATH, {
    method: "POST",
    body: toCustomerPayload(form),
  });
}

/** Lists customers (newest first). `q` searches name, mobile and Sr. No. */
export function listCustomers(
  params: { q?: string; limit?: number; offset?: number } = {}
): Promise<CustomerPage> {
  const query = new URLSearchParams();
  if (params.q?.trim()) {
    query.set("q", params.q.trim());
  }
  if (params.limit !== undefined) {
    query.set("limit", String(params.limit));
  }
  if (params.offset !== undefined) {
    query.set("offset", String(params.offset));
  }
  const suffix = query.toString() ? `?${query.toString()}` : "";
  return request<CustomerPage>(`${CUSTOMERS_PATH}${suffix}`);
}

/** Gets one customer by id. */
export function getCustomer(id: string): Promise<Customer> {
  return request<Customer>(`${CUSTOMERS_PATH}/${encodeURIComponent(id)}`);
}

/** Permanently deletes a customer. */
export function deleteCustomer(id: string): Promise<void> {
  return request<void>(`${CUSTOMERS_PATH}/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

/** Replaces a customer's details. Sends every field, validated like a new one. */
export function updateCustomer(
  id: string,
  form: CustomerFormData
): Promise<Customer> {
  return request<Customer>(`${CUSTOMERS_PATH}/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: toCustomerPayload(form),
  });
}

/**
 * Turns a saved customer back into form values for editing
 * (dates become DD/MM/YYYY, the age is shown as text).
 *
 * `consent` is not stored on the server. It was given when the person
 * registered, so an edit starts with it already ticked.
 */
export function toFormData(customer: Customer): CustomerFormData {
  return {
    camp_date: toDisplayDate(customer.camp_date),
    sr_no: customer.sr_no,
    institution: customer.institution,
    full_name: customer.full_name,
    date_of_birth: toDisplayDate(customer.date_of_birth),
    age: String(customer.age),
    gender: customer.gender,
    caste: customer.caste,
    category: customer.category,
    religion: customer.religion,
    standard_occupation: customer.standard_occupation,
    mobile_no: customer.mobile_no,
    city_town: customer.city_town,
    district: customer.district,
    pincode: customer.pincode,
    aadhaar_number: customer.aadhaar_number,
    consent: true,
  };
}
