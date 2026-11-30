import { openDatabaseAsync, SQLiteDatabase } from "expo-sqlite";

import { migrate } from "./schema";

/** The database file on the phone. */
export const DATABASE_NAME = "customers.db";

// The first caller starts opening the database; everyone else waits for the
// same promise, so it is opened and migrated exactly once.
let opening: Promise<SQLiteDatabase> | null = null;

async function openAndPrepare(): Promise<SQLiteDatabase> {
  const db = await openDatabaseAsync(DATABASE_NAME);
  try {
    // Write-ahead logging: recommended by expo-sqlite, faster and safer when
    // reading and writing at the same time.
    await db.execAsync("PRAGMA journal_mode = WAL");
    await migrate(db);
    return db;
  } catch (error) {
    await db.closeAsync().catch(() => undefined);
    throw error;
  }
}

/**
 * The phone's local database, ready to use (tables exist, up to date).
 * Call it whenever you need the database; it is cheap after the first time.
 */
export function getDatabase(): Promise<SQLiteDatabase> {
  if (!opening) {
    opening = openAndPrepare().catch((error) => {
      opening = null; // forget the failure so the next call can try again
      throw error;
    });
  }
  return opening;
}
