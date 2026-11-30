import { CustomerFormData } from "../../constants/formConstants";
import {
  ageFromIsoDate,
  createCustomer,
  deleteCustomer,
  getCustomer,
  listCustomers,
  updateCustomer,
} from "../customerRepository";
import { migrate } from "../schema";
import { createTestDatabase, TestDatabase } from "../testing/testDatabase";

const form: CustomerFormData = {
  camp_date: "29/10/2026",
  sr_no: "101",
  institution: "Dharampeth Science College",
  full_name: "Rahul Ramesh Deshmukh",
  date_of_birth: "05/09/2005",
  age: "21",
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
  consent: true,
};

const id = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
const at = (minute: number) => new Date(Date.UTC(2026, 10, 30, 10, minute));

let db: TestDatabase;

beforeEach(async () => {
  db = await createTestDatabase();
  await migrate(db);
});

describe("createCustomer", () => {
  it("stores the customer as pending, in the API's format", async () => {
    const saved = await createCustomer(db, id(1), form, at(0));

    expect(saved).toMatchObject({
      id: id(1),
      full_name: "Rahul Ramesh Deshmukh",
      camp_date: "2026-10-29", // ISO, like the API (the form uses DD/MM/YYYY)
      date_of_birth: "2005-09-05",
      sync_status: "pending",
      deleted_at: null,
      created_at: "2026-11-30T10:00:00.000Z",
      updated_at: "2026-11-30T10:00:00.000Z",
    });
    expect(typeof saved.age).toBe("number");
  });

  it("does not store age or consent", async () => {
    await createCustomer(db, id(1), form);

    const columns = db.all<{ name: string }>("PRAGMA table_info(customers)");
    expect(columns.map((column) => column.name)).not.toContain("age");
    expect(columns.map((column) => column.name)).not.toContain("consent");
  });

  it("refuses the same id twice", async () => {
    await createCustomer(db, id(1), form);

    await expect(createCustomer(db, id(1), form)).rejects.toThrow();
  });
});

describe("getCustomer", () => {
  it("finds a customer", async () => {
    await createCustomer(db, id(1), form);

    expect((await getCustomer(db, id(1)))?.full_name).toBe(form.full_name);
  });

  it("returns null for an unknown id", async () => {
    expect(await getCustomer(db, id(9))).toBeNull();
  });
});

describe("listCustomers", () => {
  it("is empty at first", async () => {
    expect(await listCustomers(db)).toEqual({ items: [], total: 0 });
  });

  it("lists newest first", async () => {
    await createCustomer(db, id(1), { ...form, full_name: "First" }, at(0));
    await createCustomer(db, id(2), { ...form, full_name: "Second" }, at(1));

    const { items, total } = await listCustomers(db);

    expect(items.map((c) => c.full_name)).toEqual(["Second", "First"]);
    expect(total).toBe(2);
  });

  it("pages, with total counting every match", async () => {
    for (let n = 1; n <= 5; n++) {
      await createCustomer(db, id(n), { ...form, sr_no: String(n) }, at(n));
    }

    const page = await listCustomers(db, { limit: 2, offset: 2 });

    expect(page.items).toHaveLength(2);
    expect(page.total).toBe(5);
  });

  describe("search", () => {
    beforeEach(async () => {
      await createCustomer(
        db, id(1), { ...form, full_name: "Asha Patil", mobile_no: "9123456780", sr_no: "A-10" }, at(0)
      );
      await createCustomer(
        db, id(2), { ...form, full_name: "Rahul Deshmukh", mobile_no: "9999999999", sr_no: "B-20" }, at(1)
      );
    });

    it("matches a name, ignoring case", async () => {
      const { items } = await listCustomers(db, { q: "asha" });
      expect(items.map((c) => c.full_name)).toEqual(["Asha Patil"]);
    });

    it("matches a mobile number or Sr. No.", async () => {
      expect((await listCustomers(db, { q: "9123" })).total).toBe(1);
      expect((await listCustomers(db, { q: "B-20" })).total).toBe(1);
    });

    it("treats % and _ literally", async () => {
      expect((await listCustomers(db, { q: "%" })).total).toBe(0);
      expect((await listCustomers(db, { q: "_" })).total).toBe(0);
    });

    it("ignores a blank search", async () => {
      expect((await listCustomers(db, { q: "   " })).total).toBe(2);
    });

    it("handles a quote safely (no SQL injection)", async () => {
      expect((await listCustomers(db, { q: "x' OR '1'='1" })).total).toBe(0);
      expect((await listCustomers(db)).total).toBe(2);
    });
  });
});

describe("updateCustomer", () => {
  it("changes the details, moves updated_at and marks it pending", async () => {
    await createCustomer(db, id(1), form, at(0));
    db.run("UPDATE customers SET sync_status = 'synced'");

    const updated = await updateCustomer(
      db, id(1), { ...form, district: "Pune" }, at(5)
    );

    expect(updated).toMatchObject({
      district: "Pune",
      sync_status: "pending",
      created_at: "2026-11-30T10:00:00.000Z",
      updated_at: "2026-11-30T10:05:00.000Z",
    });
  });

  it("puts a failed record back to pending", async () => {
    await createCustomer(db, id(1), form);
    db.run("UPDATE customers SET sync_status = 'failed'");

    expect((await updateCustomer(db, id(1), form))?.sync_status).toBe("pending");
  });

  it("returns null for an unknown or deleted customer", async () => {
    expect(await updateCustomer(db, id(9), form)).toBeNull();

    await createCustomer(db, id(1), form);
    await deleteCustomer(db, id(1));
    expect(await updateCustomer(db, id(1), form)).toBeNull();
  });

  it("rejects values the table does not allow", async () => {
    await createCustomer(db, id(1), form);

    await expect(
      updateCustomer(db, id(1), { ...form, gender: "Unknown" })
    ).rejects.toThrow();
  });
});

describe("deleteCustomer", () => {
  it("hides the customer but keeps the row, marked pending", async () => {
    await createCustomer(db, id(1), form, at(0));
    db.run("UPDATE customers SET sync_status = 'synced'");

    expect(await deleteCustomer(db, id(1), at(7))).toBe(true);

    expect(await getCustomer(db, id(1))).toBeNull();
    expect((await listCustomers(db)).total).toBe(0);
    expect(
      db.one("SELECT deleted_at, updated_at, sync_status FROM customers")
    ).toEqual({
      deleted_at: "2026-11-30T10:07:00.000Z",
      updated_at: "2026-11-30T10:07:00.000Z",
      sync_status: "pending",
    });
  });

  it("returns false for an unknown customer or a second delete", async () => {
    expect(await deleteCustomer(db, id(9))).toBe(false);

    await createCustomer(db, id(1), form);
    await deleteCustomer(db, id(1));
    expect(await deleteCustomer(db, id(1))).toBe(false);
  });
});

describe("ageFromIsoDate", () => {
  const today = new Date(2026, 10, 30); // 30 Nov 2026

  it("counts full years", () => {
    expect(ageFromIsoDate("2005-09-05", today)).toBe(21);
  });

  it("does not count a birthday that has not happened yet this year", () => {
    expect(ageFromIsoDate("2005-12-01", today)).toBe(20);
  });

  it("counts a birthday that is today", () => {
    expect(ageFromIsoDate("2005-11-30", today)).toBe(21);
  });
});
