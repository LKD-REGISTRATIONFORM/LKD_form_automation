import type { SQLiteDatabase } from "expo-sqlite";

/**
 * Web build: there is no local database.
 *
 * expo-sqlite needs extra bundler setup to run in a browser, and offline use
 * is only needed on the Android app. Metro picks this file instead of
 * database.ts for web, so the web build keeps working (online only).
 */
export const DATABASE_NAME = "customers.db";

export function getDatabase(): Promise<SQLiteDatabase> {
  return Promise.reject(
    new Error("The local database is not available in the web build.")
  );
}
