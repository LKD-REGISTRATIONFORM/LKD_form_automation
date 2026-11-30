import { validateCustomerForm } from "../../utils/validation";
import {
  Customer,
  toCustomerPayload,
  toFormData,
  updateCustomer,
} from "../customers";

const customer: Customer = {
  id: "abc",
  camp_date: "2026-10-29",
  sr_no: "101",
  institution: "Dharampeth Science College",
  full_name: "Rahul Ramesh Deshmukh",
  date_of_birth: "2005-09-05",
  age: 21,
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
  created_at: "2026-10-29T10:00:00Z",
  updated_at: "2026-10-29T10:00:00Z",
};

describe("toFormData", () => {
  it("shows dates as DD/MM/YYYY and the age as text", () => {
    const form = toFormData(customer);

    expect(form.camp_date).toBe("29/10/2026");
    expect(form.date_of_birth).toBe("05/09/2005");
    expect(form.age).toBe("21");
  });

  it("starts with consent ticked because it is not stored", () => {
    expect(toFormData(customer).consent).toBe(true);
  });

  it("produces a form that passes validation unchanged", () => {
    expect(validateCustomerForm(toFormData(customer))).toEqual({});
  });

  it("round-trips back to the same API payload", () => {
    const { id, age, created_at, updated_at, ...expected } = customer;

    expect(toCustomerPayload(toFormData(customer))).toEqual(expected);
  });
});

describe("updateCustomer", () => {
  const mockFetch = jest.fn();

  beforeEach(() => {
    mockFetch.mockReset();
    globalThis.fetch = mockFetch as unknown as typeof fetch;
  });

  it("PUTs the mapped payload to the customer's URL", async () => {
    mockFetch.mockResolvedValue({
      status: 200,
      json: () => Promise.resolve(customer),
    });
    const form = { ...toFormData(customer), district: "Pune" };

    await expect(updateCustomer("abc", form)).resolves.toEqual(customer);

    const [url, options] = mockFetch.mock.calls[0];
    expect(url).toMatch(/\/api\/v1\/customers\/abc$/);
    expect(options.method).toBe("PUT");
    expect(JSON.parse(options.body).district).toBe("Pune");
    expect(JSON.parse(options.body)).not.toHaveProperty("consent");
  });

  it("explains a record that was deleted meanwhile", async () => {
    mockFetch.mockResolvedValue({ status: 404, json: () => Promise.resolve({}) });

    await expect(updateCustomer("abc", toFormData(customer))).rejects.toThrow(
      /not found/
    );
  });

  it("explains server-side validation errors", async () => {
    mockFetch.mockResolvedValue({
      status: 422,
      json: () =>
        Promise.resolve({
          detail: [{ loc: ["body", "pincode"], msg: "Value error, Pincode must contain exactly 6 digits" }],
        }),
    });

    await expect(updateCustomer("abc", toFormData(customer))).rejects.toThrow(
      "pincode: Pincode must contain exactly 6 digits"
    );
  });
});
