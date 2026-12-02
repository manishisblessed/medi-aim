import { describe, it, expect } from "vitest";
import {
  registerSchema,
  b2bRegisterSchema,
  loginSchema,
  couponSchema,
} from "@/lib/validation";

const validUser = {
  name: "Asha Verma",
  email: "Asha@Example.com ",
  phone: "9876543210",
  password: "secret123",
};

describe("registerSchema", () => {
  it("accepts a valid registration and normalises the email", () => {
    const r = registerSchema.safeParse(validUser);
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.email).toBe("asha@example.com");
  });

  it("rejects an invalid Indian mobile number", () => {
    for (const phone of ["12345", "1234567890", "98765432101", "abcdefghij"]) {
      expect(registerSchema.safeParse({ ...validUser, phone }).success).toBe(false);
    }
  });

  it("rejects weak passwords", () => {
    for (const password of ["short1", "onlyletters", "12345678"]) {
      expect(registerSchema.safeParse({ ...validUser, password }).success).toBe(false);
    }
  });
});

describe("b2bRegisterSchema", () => {
  const validB2B = {
    ...validUser,
    businessName: "City Hospital Supplies",
    businessType: "DISTRIBUTOR",
    gstin: "07abcde1234f1z5",
  };

  it("accepts a valid application and uppercases the GSTIN", () => {
    const r = b2bRegisterSchema.safeParse(validB2B);
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.gstin).toBe("07ABCDE1234F1Z5");
  });

  it("rejects malformed GSTINs", () => {
    for (const gstin of ["", "07ABCDE1234F1Z", "ABABCDE1234F1Z5", "07ABC4E1234F1Z55"]) {
      expect(b2bRegisterSchema.safeParse({ ...validB2B, gstin }).success).toBe(false);
    }
  });

  it("rejects unknown business types", () => {
    expect(b2bRegisterSchema.safeParse({ ...validB2B, businessType: "SHOP" }).success).toBe(false);
  });
});

describe("loginSchema", () => {
  it("requires both fields", () => {
    expect(loginSchema.safeParse({ email: "a@b.co", password: "" }).success).toBe(false);
    expect(loginSchema.safeParse({ email: "not-an-email", password: "x" }).success).toBe(false);
    expect(loginSchema.safeParse({ email: "a@b.co", password: "x" }).success).toBe(true);
  });
});

describe("couponSchema", () => {
  const valid = {
    code: "bulk5",
    type: "PERCENT",
    value: "5",
    minOrderValueRupees: "1000",
  };

  it("accepts a valid coupon and uppercases the code", () => {
    const r = couponSchema.safeParse(valid);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.code).toBe("BULK5");
      expect(r.data.value).toBe(5);
      expect(r.data.minOrderValueRupees).toBe(1000);
    }
  });

  it("rejects codes with invalid characters or length", () => {
    for (const code of ["ab", "HAS SPACE", "emoji🎉", "x".repeat(25)]) {
      expect(couponSchema.safeParse({ ...valid, code }).success).toBe(false);
    }
  });

  it("rejects non-positive discount values", () => {
    expect(couponSchema.safeParse({ ...valid, value: "0" }).success).toBe(false);
    expect(couponSchema.safeParse({ ...valid, value: "-5" }).success).toBe(false);
  });
});
