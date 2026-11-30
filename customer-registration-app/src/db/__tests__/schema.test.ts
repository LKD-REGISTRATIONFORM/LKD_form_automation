import type { SqlValue } from "sql.js";

import { toCustomerPayload } from "../../api/customers";
import { INITIAL_FORM_DATA } from "../../constants/formConstants";
import { CUSTOMER_FIELDS, MIGRATIONS, migrate, SYNC_STATUSES } from "../schema";
import { createTestDatabase, TestDatabase } from "../testing/testDatabase";

const ID = "e4b3f917-51e7-45a6-8109-aecb8a7b7d5a";

const valid = {
  id: ID,
  camp_date: "2026-10-29",
  sr_no: "101",
  institution: "Dharampeth Science College",
  full_name: "Rahul Ramesh Deshmukh",
  date_of_birth: "2005-09-05",
  gender: "Male",
  caste: "Maratha",
  category: "General",
  religion: "Hindu",
  standard_occupation: "12th Science",
  mobile_no: "9876543210",
  city_town: "Nagpur",
  district: "Nagpur",
  pincode: "440025",
  aadhaar_number: "123456789012",
};

function insert(db: TestDatabase, overrides: Record<string, SqlValue> = {}) {
  const row: Record<string, SqlValue> = { ...valid, ...overrides };
  const columns = Object.keys(row);
  db.run(
    `INSERT INTO customers (${columns.join(", ")})
     VALUES (${columns.map(() => "?").join(", ")})`,
    Object.values(row)
  );
}

function version(db: TestDatabase): number {
  return db.one<{ user_version: number }>("PRAGMA user_version")!.user_version;
}

function columnNames(db: TestDatabase): string[] {
  return db.all<{ name: string }>("PRAGMA table_info(customers)").map(
    (column) => column.name
  );
}

function rowCount(db: TestDatabase): number {
  return db.one<{ n: number }>("SELECT count(*) AS n FROM customers")!.n;
}

let db: TestDatabase;

beforeEach(async () => {
  db = await createTestDatabase();
  await migrate(db);
});

describe("migrate", () => {
  it("creates the customers table on a new database", () => {
    expect(version(db)).toBe(MIGRATIONS.length);
    expect(columnNames(db)).toEqual(
      expect.arrayContaining(["id", ...CUSTOMER_FIELDS])
    );
  });

  it("can run again without changing anything", async () => {
    insert(db);

    await migrate(db);
    await migrate(db);

    expect(version(db)).toBe(MIGRATIONS.length);
    expect(rowCount(db)).toBe(1);
  });

  it("applies only the new migrations and keeps existing data", async () => {
    insert(db);
    const extra = "ALTER TABLE customers ADD COLUMN note TEXT";

    await migrate(db, [...MIGRATIONS, extra]);

    expect(version(db)).toBe(MIGRATIONS.length + 1);
    expect(columnNames(db)).toContain("note");
    expect(db.one("SELECT full_name FROM customers")).toEqual({
      full_name: valid.full_name,
    });
  });

  it("undoes a migration that fails halfway", async () => {
    const broken = "CREATE TABLE half_done (x TEXT); THIS IS NOT SQL;";

    await expect(migrate(db, [...MIGRATIONS, broken])).rejects.toThrow();

    expect(version(db)).toBe(MIGRATIONS.length); // version not bumped
    const leftover = db.one(
      "SELECT name FROM sqlite_master WHERE name = 'half_done'"
    );
    expect(leftover).toBeUndefined(); // nothing half-applied
  });

  it("refuses a database written by a newer app", async () => {
    db.run(`PRAGMA user_version = ${MIGRATIONS.length + 5}`);

    await expect(migrate(db)).rejects.toThrow(/Update the app/);
  });
});

describe("local table matches the server", () => {
  it("stores exactly the fields the API accepts", () => {
    const apiFields = Object.keys(toCustomerPayload(sampleForm()));

    expect([...CUSTOMER_FIELDS].sort()).toEqual(apiFields.sort());
  });

  it("has a column for each field plus the sync columns", () => {
    expect(columnNames(db).sort()).toEqual(
      [
        "id",
        ...CUSTOMER_FIELDS,
        "created_at",
        "updated_at",
        "deleted_at",
        "sync_status",
      ].sort()
    );
  });
});

describe("customers table rules", () => {
  it("accepts a valid customer and fills in the defaults", () => {
    insert(db);

    const row = db.one<Record<string, string | null>>("SELECT * FROM customers")!;
    expect(row.sync_status).toBe("pending");
    expect(row.deleted_at).toBeNull();
    expect(row.created_at).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/);
    expect(row.updated_at).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/);
  });

  it("accepts every sync status", () => {
    SYNC_STATUSES.forEach((status, index) => {
      insert(db, {
        id: `00000000-0000-0000-0000-00000000000${index}`,
        sync_status: status,
      });
    });

    expect(rowCount(db)).toBe(SYNC_STATUSES.length);
  });

  it.each([
    ["an unknown gender", { gender: "Unknown" }],
    ["an unknown category", { category: "XYZ" }],
    ["an unknown sync status", { sync_status: "done" }],
    ["an id that is not 36 characters", { id: "123" }],
    ["a missing full name", { full_name: null }],
    ["a missing aadhaar number", { aadhaar_number: null }],
  ])("rejects %s", (_label, overrides) => {
    expect(() => insert(db, overrides)).toThrow();
  });

  it("rejects the same id twice", () => {
    insert(db);

    expect(() => insert(db)).toThrow(/UNIQUE|PRIMARY/i);
  });
});

function sampleForm() {
  return {
    ...INITIAL_FORM_DATA,
    camp_date: "29/10/2026",
    date_of_birth: "05/09/2005",
  };
}
