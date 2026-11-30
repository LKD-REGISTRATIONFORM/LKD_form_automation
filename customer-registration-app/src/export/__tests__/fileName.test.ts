import { customerFileName } from "../fileName";
import { sampleCustomer } from "../testing/testCustomer";

describe("customerFileName", () => {
  it("uses the Sr. No. and the name", () => {
    expect(customerFileName(sampleCustomer)).toBe("Customer_101_Rahul_Ramesh_Deshmukh");
  });

  it("removes characters that are unsafe in file names", () => {
    const name = customerFileName({ ...sampleCustomer, sr_no: "A/1", full_name: 'a:b*c?"d<e>f|g\\h' });

    expect(name).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it("falls back to the id when the name is only Marathi and there is no Sr. No.", () => {
    const name = customerFileName({ ...sampleCustomer, sr_no: "", full_name: "प्रिया पाटील" });

    expect(name).toBe("Customer_e4b3f917");
  });

  it("keeps the Sr. No. when the name is only Marathi", () => {
    expect(customerFileName({ ...sampleCustomer, full_name: "प्रिया" })).toBe("Customer_101");
  });

  it("limits very long names", () => {
    const name = customerFileName({ ...sampleCustomer, full_name: "x".repeat(300) });

    expect(name.length).toBeLessThan(70);
  });
});
