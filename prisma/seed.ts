/**
 * Seed script — idempotent. Run: npm run db:seed
 * Admin credentials: set SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD env vars,
 * otherwise a random password is generated and printed ONCE.
 */
import { PrismaClient, ComplianceClass, ProductStatus } from "@prisma/client";
import bcrypt from "bcryptjs";
import { randomBytes } from "crypto";

const db = new PrismaClient();

const slugify = (s: string) =>
  s.toLowerCase().trim().replace(/[^a-z0-9\s-]/g, "").replace(/[\s_]+/g, "-").replace(/-+/g, "-");

const img = (id: string) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=900&q=80`;

async function main() {
  console.log("Seeding database…");

  // ── Admin user ─────────────────────────────────────────────
  const adminEmail = process.env.SEED_ADMIN_EMAIL ?? "admin@meditac.local";
  const generated = randomBytes(9).toString("base64url");
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? `Aim-${generated}1`;
  const existingAdmin = await db.user.findUnique({ where: { email: adminEmail } });
  if (!existingAdmin) {
    await db.user.create({
      data: {
        email: adminEmail,
        name: "Platform Admin",
        passwordHash: await bcrypt.hash(adminPassword, 12),
        role: "SUPER_ADMIN",
        emailVerified: new Date(),
      },
    });
    console.log("──────────────────────────────────────────────");
    console.log(`  SUPER ADMIN created`);
    console.log(`  email:    ${adminEmail}`);
    console.log(`  password: ${adminPassword}`);
    console.log("  Change this password after first login.");
    console.log("──────────────────────────────────────────────");
  } else {
    console.log(`Admin ${adminEmail} already exists — skipped.`);
  }

  // ── Warehouse ──────────────────────────────────────────────
  const warehouse = await db.warehouse.upsert({
    where: { code: "DEL-01" },
    create: {
      name: "Main Warehouse — Delhi",
      code: "DEL-01",
      city: "New Delhi",
      state: "Delhi",
      pincode: "110001",
      isDefault: true,
    },
    update: {},
  });

  // ── Categories ─────────────────────────────────────────────
  const categoryDefs = [
    { name: "Surgical Instruments", icon: "scissors", description: "Forceps, scissors, clamps, retractors and precision surgical tools." },
    { name: "Medical Equipment", icon: "heart-pulse", description: "Monitors, pumps, therapy and treatment equipment for clinical care." },
    { name: "Hospital Equipment", icon: "building", description: "Beds, trolleys, OT lights and hospital infrastructure." },
    { name: "Diagnostic Equipment", icon: "microscope", description: "Analysers, imaging, scopes and point-of-care diagnostics." },
    { name: "Surgical Consumables", icon: "syringe", description: "Sutures, drapes, gloves and single-procedure supplies." },
    { name: "Disposable Medical Products", icon: "package", description: "Single-use PPE, syringes, tubing and disposables." },
    { name: "Medical Devices", icon: "cpu", description: "Regulated devices for monitoring, support and treatment." },
    { name: "Pharmaceutical Products", icon: "pill", description: "Medicines and drugs — subject to licensing and prescription rules." },
    { name: "Other Healthcare Products", icon: "boxes", description: "Wellness, mobility, home-care and allied products." },
  ];
  const categories: Record<string, string> = {};
  for (const [i, c] of categoryDefs.entries()) {
    const row = await db.category.upsert({
      where: { slug: slugify(c.name) },
      create: { name: c.name, slug: slugify(c.name), icon: c.icon, description: c.description, sortOrder: i },
      update: { icon: c.icon, description: c.description, sortOrder: i },
    });
    categories[c.name] = row.id;
  }

  // ── Brands ─────────────────────────────────────────────────
  const brandNames = ["MediTac Pro", "SurgiCraft", "VitalCare", "DiagnoMax", "SteriSafe", "HealWell"];
  const brands: Record<string, string> = {};
  for (const name of brandNames) {
    const row = await db.brand.upsert({
      where: { slug: slugify(name) },
      create: { name, slug: slugify(name), featured: true },
      update: {},
    });
    brands[name] = row.id;
  }

  // ── Products ───────────────────────────────────────────────
  interface SeedProduct {
    name: string;
    category: string;
    brand: string;
    mrp: number; // rupees
    price: number; // rupees
    wholesale?: number; // rupees
    gst: number;
    hsn?: string;
    stock: number;
    moq?: number;
    b2bMoq?: number;
    image: string;
    flags?: { featured?: boolean; bestseller?: boolean; newArrival?: boolean };
    compliance?: ComplianceClass;
    status?: ProductStatus;
    requiresRx?: boolean;
    short: string;
    specs?: { label: string; value: string }[];
    tiers?: { minQty: number; percent: number }[];
  }

  const products: SeedProduct[] = [
    {
      name: "Mayo Dissecting Scissors — Straight 170mm",
      category: "Surgical Instruments", brand: "SurgiCraft",
      mrp: 1450, price: 999, wholesale: 749, gst: 12, hsn: "9018", stock: 240,
      b2bMoq: 10, image: img("photo-1584308666744-24d5c474f2ae"),
      flags: { bestseller: true },
      short: "German stainless steel Mayo scissors with precision-ground blades, autoclavable.",
      specs: [
        { label: "Material", value: "SS 420 German stainless" },
        { label: "Length", value: "170 mm" },
        { label: "Sterilisable", value: "Autoclave up to 134°C" },
      ],
      tiers: [{ minQty: 10, percent: 5 }, { minQty: 50, percent: 12 }],
    },
    {
      name: "Adson Tissue Forceps 1x2 Teeth 120mm",
      category: "Surgical Instruments", brand: "SurgiCraft",
      mrp: 850, price: 599, wholesale: 449, gst: 12, hsn: "9018", stock: 320,
      b2bMoq: 10, image: img("photo-1551190822-a9333d879b1f"),
      flags: { newArrival: true },
      short: "Fine-point Adson forceps for delicate tissue handling, matte finish.",
      specs: [{ label: "Material", value: "SS 410" }, { label: "Length", value: "120 mm" }],
      tiers: [{ minQty: 20, percent: 8 }],
    },
    {
      name: "Digital BP Monitor — Upper Arm, Cuff 22–42cm",
      category: "Medical Equipment", brand: "VitalCare",
      mrp: 3499, price: 2299, wholesale: 1899, gst: 12, hsn: "9018", stock: 150,
      image: img("photo-1615486363973-f79d875780cf"),
      flags: { bestseller: true, featured: true },
      short: "Clinically validated oscillometric BP monitor with irregular-heartbeat detection.",
      specs: [
        { label: "Cuff range", value: "22–42 cm" },
        { label: "Memory", value: "2 × 120 readings" },
        { label: "Power", value: "4×AA / USB-C" },
        { label: "Warranty", value: "2 years" },
      ],
      tiers: [{ minQty: 5, percent: 5 }, { minQty: 25, percent: 10 }],
    },
    {
      name: "Fingertip Pulse Oximeter SpO2 + PR",
      category: "Medical Equipment", brand: "VitalCare",
      mrp: 1999, price: 1199, wholesale: 899, gst: 12, hsn: "9018", stock: 400,
      image: img("photo-1603398938378-e54eab446dde"),
      flags: { bestseller: true },
      short: "OLED dual-colour display, 8-second readout, auto power-off.",
      specs: [
        { label: "SpO2 range", value: "70–100% (±2%)" },
        { label: "Display", value: "Dual-colour OLED" },
      ],
      tiers: [{ minQty: 10, percent: 7 }, { minQty: 100, percent: 15 }],
    },
    {
      name: "Hospital Fowler Bed — Manual, ABS Panels",
      category: "Hospital Equipment", brand: "MediTac Pro",
      mrp: 42000, price: 32999, wholesale: 28500, gst: 18, hsn: "9402", stock: 18,
      b2bMoq: 2, image: img("photo-1586773860418-d37222d8fce3"),
      flags: { featured: true },
      short: "Two-function manual Fowler bed with collapsible side rails and castor wheels.",
      specs: [
        { label: "Size", value: "206 × 90 × 60 cm" },
        { label: "Load capacity", value: "180 kg" },
        { label: "Frame", value: "Epoxy-coated MS" },
      ],
    },
    {
      name: "OT Examination Light — LED 5-Reflector Mobile",
      category: "Hospital Equipment", brand: "MediTac Pro",
      mrp: 28500, price: 21999, wholesale: 18999, gst: 18, hsn: "9405", stock: 25,
      image: img("photo-1516549655169-df83a0774514"),
      short: "Shadowless mobile LED dome light, 60,000 lux at 1m, adjustable colour temperature.",
      specs: [
        { label: "Illumination", value: "60,000 lux @ 1 m" },
        { label: "LED life", value: "50,000 hrs" },
      ],
    },
    {
      name: "Digital Stethoscope — Dual Head, Noise Isolation",
      category: "Diagnostic Equipment", brand: "DiagnoMax",
      mrp: 4999, price: 3499, wholesale: 2899, gst: 12, hsn: "9018", stock: 90,
      flags: { newArrival: true, featured: true },
      image: img("photo-1584982751601-97dcc096659c"),
      short: "Acoustic + amplified modes, 24x amplification, tunable diaphragm.",
      specs: [
        { label: "Amplification", value: "Up to 24×" },
        { label: "Battery", value: "USB-C, 20 hrs" },
      ],
    },
    {
      name: "Infrared Thermometer — Non-Contact Clinical",
      category: "Diagnostic Equipment", brand: "DiagnoMax",
      mrp: 2499, price: 1499, wholesale: 1199, gst: 12, hsn: "9025", stock: 260,
      image: img("photo-1584362917165-526a968579e8"),
      short: "±0.2°C clinical accuracy, 1-second reading, fever alarm, 32-reading memory.",
      tiers: [{ minQty: 10, percent: 8 }],
    },
    {
      name: "Absorbable Surgical Sutures PGA 3-0 (Box of 12)",
      category: "Surgical Consumables", brand: "SteriSafe",
      mrp: 2160, price: 1699, wholesale: 1399, gst: 12, hsn: "3006", stock: 500,
      moq: 1, b2bMoq: 5, image: img("photo-1579154204601-01588f351e67"),
      flags: { bestseller: true },
      short: "Braided polyglycolic acid sutures with 3/8 reverse-cutting needle, EO sterilised.",
      specs: [
        { label: "USP size", value: "3-0" },
        { label: "Needle", value: "26 mm, 3/8 RC" },
        { label: "Box", value: "12 foils" },
      ],
      tiers: [{ minQty: 5, percent: 5 }, { minQty: 20, percent: 12 }],
    },
    {
      name: "Sterile Surgical Gloves — Latex Powder-Free (Box of 50 pairs)",
      category: "Surgical Consumables", brand: "SteriSafe",
      mrp: 1750, price: 1299, wholesale: 1049, gst: 12, hsn: "4015", stock: 800,
      b2bMoq: 4, image: img("photo-1584515933487-779824d29309"),
      short: "Micro-textured, anatomically curved, AQL 1.0, EO sterilised pairs.",
      tiers: [{ minQty: 4, percent: 5 }, { minQty: 20, percent: 10 }],
    },
    {
      name: "3-Ply Surgical Face Masks (Box of 100)",
      category: "Disposable Medical Products", brand: "SteriSafe",
      mrp: 499, price: 299, wholesale: 219, gst: 5, hsn: "6307", stock: 2000,
      b2bMoq: 10, image: img("photo-1586942593568-29361efcd571"),
      flags: { bestseller: true },
      short: "BFE ≥98%, nose clip, ultrasonically welded ear loops. IS 16289 compliant.",
      tiers: [{ minQty: 10, percent: 10 }, { minQty: 100, percent: 20 }],
    },
    {
      name: "Disposable Syringes 5ml with Needle (Box of 100)",
      category: "Disposable Medical Products", brand: "HealWell",
      mrp: 650, price: 449, wholesale: 349, gst: 12, hsn: "9018", stock: 1500,
      b2bMoq: 10, image: img("photo-1611689342806-0863700ce1e4"),
      short: "Sterile single-use luer-slip syringes with 24G needle, clear barrel graduations.",
      tiers: [{ minQty: 10, percent: 8 }, { minQty: 50, percent: 15 }],
    },
    {
      name: "Nebulizer Machine — Compressor Type, Pediatric & Adult Masks",
      category: "Medical Devices", brand: "HealWell",
      mrp: 2999, price: 1899, wholesale: 1599, gst: 12, hsn: "9019", stock: 120,
      flags: { featured: true },
      image: img("photo-1631549916768-4119b2e5f926"),
      short: "Low-noise piston compressor, 0.2ml/min nebulisation rate, full mask kit included.",
      specs: [
        { label: "Particle size", value: "MMAD ≤ 3 µm" },
        { label: "Noise", value: "≤ 55 dB" },
      ],
    },
    {
      name: "Oxygen Concentrator 5L — Dual Flow",
      category: "Medical Devices", brand: "MediTac Pro",
      mrp: 55000, price: 42999, wholesale: 38500, gst: 12, hsn: "9019", stock: 12,
      flags: { newArrival: true },
      image: img("photo-1612277795421-9bc7706a4a34"),
      short: "93±3% purity at 5 LPM, dual outlet, low-purity alarm, 24×7 duty cycle.",
      specs: [
        { label: "Flow", value: "0.5–5 LPM" },
        { label: "Purity", value: "93% ± 3%" },
        { label: "Warranty", value: "3 years compressor" },
      ],
    },
    {
      name: "Paracetamol 650mg Tablets (Strip of 15) — DEMO",
      category: "Pharmaceutical Products", brand: "HealWell",
      mrp: 45, price: 38, gst: 12, hsn: "3004", stock: 0,
      image: img("photo-1584308666744-24d5c474f2ae"),
      compliance: "SCHEDULE_DRUG", status: "COMPLIANCE_HOLD", requiresRx: true,
      short: "Pharmaceutical listing held until drug licensing and prescription workflow are verified.",
    },
    {
      name: "Wheelchair — Foldable Steel Frame with Safety Belt",
      category: "Other Healthcare Products", brand: "HealWell",
      mrp: 9500, price: 6999, wholesale: 5999, gst: 5, hsn: "8713", stock: 45,
      image: img("photo-1649277380722-1f8ecbbb9929"),
      short: "Powder-coated foldable frame, 100kg capacity, solid castor wheels.",
    },
    {
      name: "First Aid Kit — Industrial 98 Pieces Wall-Mount",
      category: "Other Healthcare Products", brand: "SteriSafe",
      mrp: 2199, price: 1549, wholesale: 1299, gst: 12, hsn: "3006", stock: 160,
      flags: { newArrival: true },
      image: img("photo-1603398938378-e54eab446dde"),
      short: "OSHA-aligned 98-piece kit in rugged wall-mountable ABS case.",
      tiers: [{ minQty: 5, percent: 7 }],
    },
    {
      name: "ECG Electrodes — Foam Adult (Pack of 50)",
      category: "Diagnostic Equipment", brand: "DiagnoMax",
      mrp: 550, price: 399, wholesale: 319, gst: 12, hsn: "9018", stock: 900,
      b2bMoq: 10, image: img("photo-1576091160550-2173dba999ef"),
      short: "Ag/AgCl wet-gel foam electrodes with strong stick and clean release.",
      tiers: [{ minQty: 10, percent: 8 }, { minQty: 50, percent: 15 }],
    },
  ];

  let skuCounter = 1000;
  for (const p of products) {
    const slug = slugify(p.name);
    const sku = `AIM-${String(++skuCounter)}`;
    const existing = await db.product.findUnique({ where: { slug } });
    if (existing) continue;

    const row = await db.product.create({
      data: {
        name: p.name,
        slug,
        sku,
        description:
          `${p.short}\n\nSupplied by ALL INDIA MEDITAC ENTERPRISES PRIVATE LIMITED through authorised channels. ` +
          `Every unit ships with a GST invoice and is covered by our quality-assurance checks. ` +
          `For bulk or institutional pricing, request a quote from your business dashboard.`,
        shortDescription: p.short,
        specifications: p.specs ?? [],
        categoryId: categories[p.category],
        brandId: brands[p.brand],
        mrp: p.mrp * 100,
        sellingPrice: p.price * 100,
        wholesalePrice: p.wholesale ? p.wholesale * 100 : null,
        gstRate: p.gst,
        hsnCode: p.hsn,
        minOrderQty: p.moq ?? 1,
        b2bMinOrderQty: p.b2bMoq ?? p.moq ?? 1,
        status: p.status ?? "ACTIVE",
        complianceClass: p.compliance ?? "GENERAL",
        requiresRx: p.requiresRx ?? false,
        complianceNote:
          p.compliance === "SCHEDULE_DRUG"
            ? "Scheduled drug — requires valid drug license & prescription. Disabled until compliance verified."
            : null,
        isFeatured: p.flags?.featured ?? false,
        isBestseller: p.flags?.bestseller ?? false,
        isNewArrival: p.flags?.newArrival ?? false,
        manufacturer: p.brand,
        soldCount: Math.floor(Math.random() * 400),
        avgRating: p.flags?.bestseller ? 4.6 : 4.2,
        reviewCount: p.flags?.bestseller ? 38 : 7,
        images: {
          create: [{ url: p.image, alt: p.name, isPrimary: true, sortOrder: 0 }],
        },
        inventory: {
          create: [{ warehouseId: warehouse.id, quantity: p.stock, lowStockAt: 20 }],
        },
        qtyDiscounts: p.tiers ? { create: p.tiers } : undefined,
      },
    });
    console.log(`  + product: ${row.name}`);
  }

  // ── Testimonials ───────────────────────────────────────────
  if ((await db.testimonial.count()) === 0) {
    await db.testimonial.createMany({
      data: [
        {
          name: "Dr. Anjali Mehra",
          title: "Director, CityCare Multispeciality Hospital",
          content:
            "Meditac has simplified our monthly consumables procurement. Wholesale slabs are honest and the GST invoicing is flawless.",
          rating: 5, sortOrder: 1,
        },
        {
          name: "Rakesh Gupta",
          title: "Owner, Gupta Medical Stores",
          content:
            "Reliable stock levels and quick dispatch. The RFQ feature gets us negotiated prices on bulk orders within a day.",
          rating: 5, sortOrder: 2,
        },
        {
          name: "Dr. S. Venkatesh",
          title: "Consultant Surgeon",
          content:
            "Instrument quality is consistently good — properly finished, autoclave-safe, and delivered well-packed.",
          rating: 4, sortOrder: 3,
        },
      ],
    });
  }

  // ── Coupons ────────────────────────────────────────────────
  await db.coupon.upsert({
    where: { code: "WELCOME10" },
    create: {
      code: "WELCOME10",
      description: "10% off your first retail order (max ₹500)",
      type: "PERCENT", value: 10, maxDiscount: 50000, minOrderValue: 99900,
      b2cOnly: true, perUserLimit: 1, isActive: true,
    },
    update: {},
  });
  await db.coupon.upsert({
    where: { code: "BULK5" },
    create: {
      code: "BULK5",
      description: "Extra 5% off B2B orders above ₹25,000",
      type: "PERCENT", value: 5, maxDiscount: 500000, minOrderValue: 2500000,
      b2bOnly: true, isActive: true,
    },
    update: {},
  });

  // ── Settings ───────────────────────────────────────────────
  for (const [key, value] of Object.entries({
    cod_enabled: "true",
    store_name: "All India Meditac",
    free_shipping_above: "2000",
  })) {
    await db.setting.upsert({ where: { key }, create: { key, value }, update: {} });
  }

  console.log("Seed complete ✔");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
