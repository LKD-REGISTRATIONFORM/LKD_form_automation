/**
 * Reading and writing customers in the phone's local database.
 *
 * Screens call these functions and never write SQL themselves. Every change
 * made here marks the record `pending`, meaning "the server has not seen this
 * version yet"; the sync code (a later step) sends pending records and marks
 * them `synced`.
 */

import { Customer, CustomerPayload, toCustomerPayload } from "../api/customers";
import { CustomerFormData } from "../constants/formConstants";
import { CUSTOMER_FIELDS, SqlParam, SyncStatus } from "./schema";

/** The part of expo-sqlite's database object the repository uses. */
export interface CustomerDb {
  runAsync(source: string, params: SqlParam[]): Promise<{ changes: number }>;
  getAllAsync<T>(source: string, params: SqlParam[]): Promise<T[]>;
  getFirstAsync<T>(source: string, params: SqlParam[]): Promise<T | null>;
}

/** A customer as stored on the phone: the API shape plus sync information. */
export interface LocalCustomer extends Customer {
  deleted_at: string | null;
  sync_status: SyncStatus;
}

/** One row of the `customers` table, exactly as SQLite returns it. */
type CustomerRow = CustomerPayload & {
  id: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  sync_status: SyncStatus;
};

export interface CustomerPage {
  items: LocalCustomer[];
  total: number;
}

const ALL_COLUMNS = [
  "id",
  ...CUSTOMER_FIELDS,
  "created_at",
  "updated_at",
  "deleted_at",
  "sync_status",
].join(", ");

/** Age in full years from an ISO date (YYYY-MM-DD). Never stored: it changes. */
export function ageFromIsoDate(iso: string, today: Date = new Date()): number {
  const [year, month, day] = iso.split("-").map(Number);
  const hadBirthday =
    today.getMonth() + 1 > month ||
    (today.getMonth() + 1 === month && today.getDate() >= day);
  return today.getFullYear() - year - (hadBirthday ? 0 : 1);
}

function toLocalCustomer(row: CustomerRow): LocalCustomer {
  return { ...row, age: ageFromIsoDate(row.date_of_birth) };
}

/** Saves a new customer. `id` comes from newCustomerId(). */
export async function createCustomer(
  db: CustomerDb,
  id: string,
  form: CustomerFormData,
  now: Date = new Date()
): Promise<LocalCustomer> {
  const payload = toCustomerPayload(form);
  const stamp = now.toISOString();
  const columns = ["id", ...CUSTOMER_FIELDS, "created_at", "updated_at", "sync_status"];

  await db.runAsync(
    `INSERT INTO customers (${columns.join(", ")})
     VALUES (${columns.map(() => "?").join(", ")})`,
    [id, ...CUSTOMER_FIELDS.map((field) => payload[field]), stamp, stamp, "pending"]
  );

  return (await getCustomer(db, id))!;
}

/** One customer, or null if it does not exist or was deleted. */
export async function getCustomer(
  db: CustomerDb,
  id: string
): Promise<LocalCustomer | null> {
  const row = await db.getFirstAsync<CustomerRow>(
    `SELECT ${ALL_COLUMNS} FROM customers WHERE id = ? AND deleted_at IS NULL`,
    [id]
  );
  return row ? toLocalCustomer(row) : null;
}

/**
 * Customers, newest first, hiding deleted ones. `q` searches name, mobile
 * number and Sr. No. (same as the server). `total` counts every match.
 */
export async function listCustomers(
  db: CustomerDb,
  options: { q?: string; limit?: number; offset?: number } = {}
): Promise<CustomerPage> {
  const { q, limit = 20, offset = 0 } = options;

  let where = "deleted_at IS NULL";
  const params: SqlParam[] = [];
  if (q && q.trim()) {
    // Escape LIKE wildcards so a search for "50%" is taken literally.
    const text = q.trim().replace(/[\\%_]/g, (character) => `\\${character}`);
    where +=
      " AND (full_name LIKE ? ESCAPE '\\' OR mobile_no LIKE ? ESCAPE '\\'" +
      " OR sr_no LIKE ? ESCAPE '\\')";
    params.push(`%${text}%`, `%${text}%`, `%${text}%`);
  }

  const count = await db.getFirstAsync<{ total: number }>(
    `SELECT count(*) AS total FROM customers WHERE ${where}`,
    params
  );
  const rows = await db.getAllAsync<CustomerRow>(
    `SELECT ${ALL_COLUMNS} FROM customers WHERE ${where}
     ORDER BY created_at DESC, id LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  return { items: rows.map(toLocalCustomer), total: count?.total ?? 0 };
}

/**
 * Replaces a customer's details and marks it pending again (even if an
 * earlier send had failed). Returns null if it does not exist or was deleted.
 */
export async function updateCustomer(
  db: CustomerDb,
  id: string,
  form: CustomerFormData,
  now: Date = new Date()
): Promise<LocalCustomer | null> {
  const payload = toCustomerPayload(form);

  const result = await db.runAsync(
    `UPDATE customers
     SET ${CUSTOMER_FIELDS.map((field) => `${field} = ?`).join(", ")},
         updated_at = ?, sync_status = 'pending'
     WHERE id = ? AND deleted_at IS NULL`,
    [...CUSTOMER_FIELDS.map((field) => payload[field]), now.toISOString(), id]
  );

  return result.changes > 0 ? getCustomer(db, id) : null;
}

/**
 * Deletes a customer. The row is kept, marked deleted and pending, so the
 * server can be told later. Returns false if there was nothing to delete.
 */
export async function deleteCustomer(
  db: CustomerDb,
  id: string,
  now: Date = new Date()
): Promise<boolean> {
  const stamp = now.toISOString();
  const result = await db.runAsync(
    `UPDATE customers
     SET deleted_at = ?, updated_at = ?, sync_status = 'pending'
     WHERE id = ? AND deleted_at IS NULL`,
    [stamp, stamp, id]
  );
  return result.changes > 0;
}
