import "server-only";
import { redirect } from "next/navigation";
import type { Role } from "@prisma/client";
import { getCurrentUser } from "./session";

export const STAFF_ROLES: Role[] = [
  "SUPER_ADMIN",
  "ADMIN",
  "PRODUCT_MANAGER",
  "INVENTORY_MANAGER",
  "ORDER_MANAGER",
  "SUPPORT_EXECUTIVE",
];

/** Which admin areas each staff role may access. SUPER_ADMIN/ADMIN: everything. */
const AREA_ACCESS: Record<string, Role[]> = {
  dashboard: STAFF_ROLES,
  products: ["SUPER_ADMIN", "ADMIN", "PRODUCT_MANAGER"],
  inventory: ["SUPER_ADMIN", "ADMIN", "INVENTORY_MANAGER", "PRODUCT_MANAGER"],
  orders: ["SUPER_ADMIN", "ADMIN", "ORDER_MANAGER", "SUPPORT_EXECUTIVE"],
  customers: ["SUPER_ADMIN", "ADMIN", "SUPPORT_EXECUTIVE"],
  b2b: ["SUPER_ADMIN", "ADMIN"],
  pricing: ["SUPER_ADMIN", "ADMIN"],
  payments: ["SUPER_ADMIN", "ADMIN", "ORDER_MANAGER"],
  reports: ["SUPER_ADMIN", "ADMIN"],
  cms: ["SUPER_ADMIN", "ADMIN", "PRODUCT_MANAGER"],
  staff: ["SUPER_ADMIN"],
  settings: ["SUPER_ADMIN", "ADMIN"],
  audit: ["SUPER_ADMIN", "ADMIN"],
};

export function isStaff(role: Role): boolean {
  return STAFF_ROLES.includes(role);
}

export function canAccessArea(role: Role, area: keyof typeof AREA_ACCESS): boolean {
  const allowed = AREA_ACCESS[area];
  return allowed ? allowed.includes(role) : false;
}

/** Server-side guard for admin pages/actions. Redirects when unauthorized. */
export async function requireStaff(area?: keyof typeof AREA_ACCESS) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/admin");
  if (!isStaff(user.role)) redirect("/");
  if (area && !canAccessArea(user.role, area)) redirect("/admin");
  return user;
}

/** Guard for customer pages (any logged-in, non-suspended user). */
export async function requireUser(nextPath = "/account") {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  return user;
}

/** Guard for approved B2B customers. */
export async function requireApprovedB2B() {
  const user = await requireUser("/b2b/dashboard");
  if (user.role !== "B2B_CUSTOMER" || user.businessProfile?.status !== "APPROVED") {
    redirect("/b2b");
  }
  return user;
}

export type AdminArea = keyof typeof AREA_ACCESS;
