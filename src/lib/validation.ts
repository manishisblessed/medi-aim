import { z } from "zod";

// ── Auth ──────────────────────────────────────────────────────
export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(100),
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  phone: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(72)
    .regex(/[a-zA-Z]/, "Password must contain a letter")
    .regex(/\d/, "Password must contain a number"),
});

export const b2bRegisterSchema = registerSchema.extend({
  businessName: z.string().trim().min(2, "Business name is required").max(200),
  businessType: z.enum([
    "HOSPITAL",
    "CLINIC",
    "DIAGNOSTIC_CENTRE",
    "PHARMACY",
    "DISTRIBUTOR",
    "OTHER",
  ]),
  gstin: z
    .string()
    .trim()
    .toUpperCase()
    .regex(
      /^\d{2}[A-Z]{5}\d{4}[A-Z]\d[A-Z\d][A-Z\d]$/,
      "Enter a valid 15-character GSTIN"
    ),
  contactPerson: z.string().trim().max(100).optional().or(z.literal("")),
  drugLicenseNo: z.string().trim().max(60).optional().or(z.literal("")),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  password: z.string().min(1, "Password is required"),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(10),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(72)
    .regex(/[a-zA-Z]/, "Password must contain a letter")
    .regex(/\d/, "Password must contain a number"),
});

// ── Address ───────────────────────────────────────────────────
export const addressSchema = z.object({
  label: z.string().trim().max(40).default("Home"),
  fullName: z.string().trim().min(2, "Full name is required").max(100),
  phone: z.string().trim().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit mobile number"),
  line1: z.string().trim().min(3, "Address line is required").max(200),
  line2: z.string().trim().max(200).optional().or(z.literal("")),
  landmark: z.string().trim().max(100).optional().or(z.literal("")),
  city: z.string().trim().min(2, "City is required").max(80),
  state: z.string().trim().min(2, "State is required").max(80),
  pincode: z.string().trim().regex(/^[1-9]\d{5}$/, "Enter a valid 6-digit pincode"),
  type: z.enum(["SHIPPING", "BILLING"]).default("SHIPPING"),
  isDefault: z.coerce.boolean().default(false),
});

// ── Product (admin) ───────────────────────────────────────────
export const productSchema = z.object({
  name: z.string().trim().min(3, "Product name is required").max(200),
  sku: z.string().trim().min(2, "SKU is required").max(60),
  barcode: z.string().trim().max(60).optional().or(z.literal("")),
  description: z.string().trim().min(10, "Description is required"),
  shortDescription: z.string().trim().max(300).optional().or(z.literal("")),
  categoryId: z.string().min(1, "Category is required"),
  brandId: z.string().optional().or(z.literal("")),
  mrpRupees: z.coerce.number().positive("MRP must be positive"),
  sellingPriceRupees: z.coerce.number().positive("Selling price must be positive"),
  wholesalePriceRupees: z.coerce.number().nonnegative().optional(),
  gstRate: z.coerce.number().min(0).max(28),
  hsnCode: z.string().trim().max(10).optional().or(z.literal("")),
  minOrderQty: z.coerce.number().int().min(1).default(1),
  b2bMinOrderQty: z.coerce.number().int().min(1).default(1),
  maxOrderQty: z.coerce.number().int().min(1).optional(),
  weightGrams: z.coerce.number().int().min(1).default(500),
  status: z.enum(["DRAFT", "ACTIVE", "INACTIVE", "COMPLIANCE_HOLD"]),
  complianceClass: z.enum(["GENERAL", "MEDICAL_DEVICE", "SCHEDULE_DRUG", "OTC_DRUG"]),
  requiresRx: z.coerce.boolean().default(false),
  complianceNote: z.string().trim().max(500).optional().or(z.literal("")),
  manufacturer: z.string().trim().max(150).optional().or(z.literal("")),
  isFeatured: z.coerce.boolean().default(false),
  isBestseller: z.coerce.boolean().default(false),
  isNewArrival: z.coerce.boolean().default(false),
  searchKeywords: z.string().trim().max(500).optional().or(z.literal("")),
});

export const categorySchema = z.object({
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(500).optional().or(z.literal("")),
  parentId: z.string().optional().or(z.literal("")),
  icon: z.string().trim().max(50).optional().or(z.literal("")),
  imageUrl: z.string().trim().url().optional().or(z.literal("")),
  isActive: z.coerce.boolean().default(true),
  sortOrder: z.coerce.number().int().default(0),
});

export const brandSchema = z.object({
  name: z.string().trim().min(2).max(100),
  logoUrl: z.string().trim().url().optional().or(z.literal("")),
  isActive: z.coerce.boolean().default(true),
  featured: z.coerce.boolean().default(false),
});

export const couponSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9_-]{3,24}$/, "3-24 chars: letters, numbers, - or _"),
  description: z.string().trim().max(200).optional().or(z.literal("")),
  type: z.enum(["PERCENT", "FIXED"]),
  value: z.coerce.number().positive(),
  minOrderValueRupees: z.coerce.number().nonnegative().default(0),
  maxDiscountRupees: z.coerce.number().positive().optional(),
  usageLimit: z.coerce.number().int().positive().optional(),
  perUserLimit: z.coerce.number().int().positive().optional(),
  b2bOnly: z.coerce.boolean().default(false),
  b2cOnly: z.coerce.boolean().default(false),
  isActive: z.coerce.boolean().default(true),
  expiresAt: z.string().optional().or(z.literal("")),
});

// ── Misc ──────────────────────────────────────────────────────
export const contactSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().toLowerCase().email(),
  phone: z.string().trim().max(15).optional().or(z.literal("")),
  subject: z.string().trim().max(150).optional().or(z.literal("")),
  message: z.string().trim().min(10, "Message is too short").max(3000),
});

export const reviewSchema = z.object({
  rating: z.coerce.number().int().min(1).max(5),
  title: z.string().trim().max(120).optional().or(z.literal("")),
  comment: z.string().trim().max(2000).optional().or(z.literal("")),
});

export const checkoutSchema = z.object({
  addressId: z.string().min(1, "Select a delivery address"),
  billingAddressId: z.string().optional().or(z.literal("")),
  paymentMethod: z.enum(["RAZORPAY", "COD"]),
  customerNote: z.string().trim().max(500).optional().or(z.literal("")),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type B2BRegisterInput = z.infer<typeof b2bRegisterSchema>;
export type AddressInput = z.infer<typeof addressSchema>;
export type ProductInput = z.infer<typeof productSchema>;
