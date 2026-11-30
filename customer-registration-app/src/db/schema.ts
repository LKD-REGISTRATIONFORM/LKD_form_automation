/**
 * The phone's local database layout and the code that upgrades it.
 *
 * This file has no dependency on expo-sqlite (it only needs the small
 * `SqlDatabase` shape below), so the real SQL can be tested in Jest.
 */

/** A value that can be passed to a query as a `?` parameter. */
export type SqlParam = string | number | null;

/** The part of expo-sqlite's database object that migrations use. */
export interface SqlDatabase {
  execAsync(source: string): Promise<void>;
  getFirstAsync<T>(source: string, params: SqlParam[]): Promise<T | null>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}

/**
 * The customer fields we store, named exactly as in the server API
 * (docs/api-contract.md). Dates are kept as ISO text (YYYY-MM-DD) like the
 * API, so a record can be sent to the server without conversion.
 */
export const CUSTOMER_FIELDS = [
  "camp_date",
  "sr_no",
  "institution",
  "full_name",
  "date_of_birth",
  "gender",
  "caste",
  "category",
  "religion",
  "standard_occupation",
  "mobile_no",
  "city_town",
  "district",
  "pincode",
  "aadhaar_number",
] as const;

/**
 * Where a local record stands compared with the server:
 *  - pending: created, edited or deleted on this phone, not sent yet
 *  - synced:  the server has this version
 *  - failed:  the server refused it; it needs attention
 */
export const SYNC_STATUSES = ["pending", "synced", "failed"] as const;
export type SyncStatus = (typeof SYNC_STATUSES)[number];

/** An ISO-8601 UTC timestamp such as 2026-11-30T10:15:30.123Z. */
const NOW_SQL = "(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))";

/**
 * The list of schema versions. Entry N upgrades the database from version N
 * to N + 1. **Never edit an entry once the app has shipped**: add a new one
 * at the end instead, because phones in the field are already past it.
 */
export const MIGRATIONS: readonly string[] = [
  // Version 1: the customers table.
  `
  CREATE TABLE customers (
    -- Same UUID the server uses. Created on the phone, so offline works.
    id TEXT PRIMARY KEY NOT NULL CHECK (length(id) = 36),

    camp_date TEXT NOT NULL,
    sr_no TEXT NOT NULL,
    institution TEXT NOT NULL,
    full_name TEXT NOT NULL,
    date_of_birth TEXT NOT NULL,
    gender TEXT NOT NULL CHECK (gender IN ('Male', 'Female', 'Other')),
    caste TEXT NOT NULL,
    category TEXT NOT NULL CHECK (
      category IN ('SC', 'ST', 'OBC', 'NT', 'SBC', 'VJ', 'General')
    ),
    religion TEXT NOT NULL,
    standard_occupation TEXT NOT NULL,
    mobile_no TEXT NOT NULL,
    city_town TEXT NOT NULL,
    district TEXT NOT NULL,
    pincode TEXT NOT NULL,
    aadhaar_number TEXT NOT NULL,

    created_at TEXT NOT NULL DEFAULT ${NOW_SQL},
    updated_at TEXT NOT NULL DEFAULT ${NOW_SQL},
    -- Set when deleted on the phone; the row stays until the server knows.
    deleted_at TEXT,

    -- Defaults to 'pending' so a record can never be forgotten by accident.
    sync_status TEXT NOT NULL DEFAULT 'pending' CHECK (
      sync_status IN ('pending', 'synced', 'failed')
    )
  );
  `,
];

/**
 * Brings the database up to date. Safe to call every time the app starts:
 * it only runs the migrations the database has not seen yet.
 *
 * SQLite's built-in `user_version` number remembers how many were applied.
 * Each migration and its version bump happen in one transaction, so a failure
 * leaves the database exactly as it was.
 */
export async function migrate(
  db: SqlDatabase,
  migrations: readonly string[] = MIGRATIONS
): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>(
    "PRAGMA user_version",
    []
  );
  const current = row?.user_version ?? 0;

  if (current > migrations.length) {
    // The database was written by a newer version of the app.
    throw new Error(
      `Local database is version ${current}, but this app only knows up to ` +
        `${migrations.length}. Update the app.`
    );
  }

  for (let version = current; version < migrations.length; version++) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(migrations[version]);
      // PRAGMA cannot take bound parameters; the number is ours, not user input.
      await db.execAsync(`PRAGMA user_version = ${version + 1}`);
    });
  }
}
