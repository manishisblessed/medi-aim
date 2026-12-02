"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { canAccessArea } from "@/lib/auth/rbac";
import { audit } from "@/lib/audit";
import type { ActionState } from "@/lib/actions/auth";

async function requireInventoryStaff() {
  const user = await getCurrentUser();
  if (!user || !canAccessArea(user.role, "inventory")) return null;
  return user;
}

export async function adjustStock(input: {
  inventoryId: string;
  delta: number;
  note?: string;
}): Promise<ActionState> {
  const user = await requireInventoryStaff();
  if (!user) return { ok: false, message: "Not authorized." };

  const parsed = z
    .object({
      inventoryId: z.string().min(1),
      delta: z.coerce.number().int().min(-100000).max(100000),
      note: z.string().max(300).optional(),
    })
    .safeParse(input);
  if (!parsed.success || parsed.data.delta === 0) {
    return { ok: false, message: "Enter a non-zero adjustment." };
  }

  const inv = await db.inventory.findUnique({
    where: { id: parsed.data.inventoryId },
    include: { product: { select: { name: true } } },
  });
  if (!inv) return { ok: false, message: "Inventory row not found." };
  if (inv.quantity + parsed.data.delta < 0) {
    return { ok: false, message: `Cannot go below zero (current: ${inv.quantity}).` };
  }

  await db.$transaction([
    db.inventory.update({
      where: { id: inv.id },
      data: { quantity: { increment: parsed.data.delta } },
    }),
    db.stockMovement.create({
      data: {
        productId: inv.productId,
        variantId: inv.variantId,
        warehouseId: inv.warehouseId,
        type: "ADJUSTMENT",
        quantity: parsed.data.delta,
        note: parsed.data.note || "Manual adjustment",
        actorId: user.id,
      },
    }),
  ]);

  await audit({
    actorId: user.id,
    action: "inventory.adjust",
    entity: "inventory",
    entityId: inv.id,
    meta: { product: inv.product.name, delta: parsed.data.delta, note: parsed.data.note },
  });
  revalidatePath("/admin/inventory");
  return { ok: true, message: `Stock ${parsed.data.delta > 0 ? "+" : ""}${parsed.data.delta} applied.` };
}

export async function updateLowStockThreshold(inventoryId: string, lowStockAt: number): Promise<ActionState> {
  const user = await requireInventoryStaff();
  if (!user) return { ok: false, message: "Not authorized." };
  if (lowStockAt < 0 || lowStockAt > 100000) return { ok: false, message: "Invalid threshold." };
  await db.inventory.update({ where: { id: inventoryId }, data: { lowStockAt } });
  revalidatePath("/admin/inventory");
  return { ok: true, message: "Low-stock threshold updated." };
}

// ── Suppliers ─────────────────────────────────────────────────
const supplierSchema = z.object({
  name: z.string().trim().min(2).max(150),
  email: z.string().trim().email().optional().or(z.literal("")),
  phone: z.string().trim().max(15).optional().or(z.literal("")),
  gstin: z.string().trim().max(15).optional().or(z.literal("")),
  address: z.string().trim().max(300).optional().or(z.literal("")),
});

export async function saveSupplier(
  supplierId: string | null,
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const user = await requireInventoryStaff();
  if (!user) return { ok: false, message: "Not authorized." };

  const parsed = supplierSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, errors: parsed.error.flatten().fieldErrors };
  const d = parsed.data;
  const data = {
    name: d.name,
    email: d.email || null,
    phone: d.phone || null,
    gstin: d.gstin || null,
    address: d.address || null,
  };

  if (supplierId) await db.supplier.update({ where: { id: supplierId }, data });
  else await db.supplier.create({ data });

  revalidatePath("/admin/suppliers");
  return { ok: true, message: supplierId ? "Supplier updated." : "Supplier added." };
}

// ── Purchase entry (stock-in) ─────────────────────────────────
export async function createPurchaseEntry(input: {
  supplierId: string;
  invoiceNo?: string;
  note?: string;
  items: { productId: string; quantity: number; unitCostRupees: number }[];
}): Promise<ActionState> {
  const user = await requireInventoryStaff();
  if (!user) return { ok: false, message: "Not authorized." };

  const parsed = z
    .object({
      supplierId: z.string().min(1),
      invoiceNo: z.string().max(60).optional(),
      note: z.string().max(300).optional(),
      items: z
        .array(
          z.object({
            productId: z.string().min(1),
            quantity: z.coerce.number().int().min(1).max(100000),
            unitCostRupees: z.coerce.number().nonnegative(),
          })
        )
        .min(1),
    })
    .safeParse(input);
  if (!parsed.success) return { ok: false, message: "Add at least one valid line." };

  const warehouse =
    (await db.warehouse.findFirst({ where: { isDefault: true } })) ?? (await db.warehouse.findFirst());
  if (!warehouse) return { ok: false, message: "Create a warehouse first." };

  const products = await db.product.findMany({
    where: { id: { in: parsed.data.items.map((i) => i.productId) } },
    select: { id: true, name: true, sku: true },
  });
  const productMap = new Map(products.map((p) => [p.id, p]));
  const items = parsed.data.items.filter((i) => productMap.has(i.productId));
  if (items.length === 0) return { ok: false, message: "No valid products." };

  const totalAmount = items.reduce((n, i) => n + Math.round(i.unitCostRupees * 100) * i.quantity, 0);

  await db.$transaction(async (tx) => {
    const entry = await tx.purchaseEntry.create({
      data: {
        supplierId: parsed.data.supplierId,
        invoiceNo: parsed.data.invoiceNo || null,
        note: parsed.data.note || null,
        totalAmount,
        createdById: user.id,
        items: items.map((i) => ({
          productId: i.productId,
          sku: productMap.get(i.productId)!.sku,
          name: productMap.get(i.productId)!.name,
          qty: i.quantity,
          unitCost: Math.round(i.unitCostRupees * 100),
        })),
      },
    });

    for (const item of items) {
      const inv = await tx.inventory.findFirst({
        where: { productId: item.productId, variantId: null, warehouseId: warehouse.id },
      });
      if (inv) {
        await tx.inventory.update({
          where: { id: inv.id },
          data: { quantity: { increment: item.quantity } },
        });
      } else {
        await tx.inventory.create({
          data: { productId: item.productId, warehouseId: warehouse.id, quantity: item.quantity },
        });
      }
      await tx.stockMovement.create({
        data: {
          productId: item.productId,
          warehouseId: warehouse.id,
          type: "PURCHASE",
          quantity: item.quantity,
          reference: entry.id,
          note: parsed.data.invoiceNo ? `Purchase ${parsed.data.invoiceNo}` : "Purchase entry",
          actorId: user.id,
        },
      });
    }
  }, { timeout: 20000 });

  await audit({
    actorId: user.id,
    action: "inventory.purchase_entry",
    entity: "purchase_entry",
    meta: { supplier: parsed.data.supplierId, lines: items.length, totalAmount },
  });

  revalidatePath("/admin/inventory");
  revalidatePath("/admin/suppliers");
  return { ok: true, message: "Purchase recorded and stock updated." };
}
