import { requireStaff, canAccessArea, type AdminArea } from "@/lib/auth/rbac";
import { AdminSidebar, type NavItem } from "./admin-sidebar";

const NAV: { area: AdminArea; label: string; href: string; icon: string }[] = [
  { area: "dashboard", label: "Dashboard", href: "/admin", icon: "layout-dashboard" },
  { area: "orders", label: "Orders", href: "/admin/orders", icon: "package" },
  { area: "products", label: "Products", href: "/admin/products", icon: "box" },
  { area: "products", label: "Categories", href: "/admin/categories", icon: "folder-tree" },
  { area: "products", label: "Brands", href: "/admin/brands", icon: "badge-check" },
  { area: "inventory", label: "Inventory", href: "/admin/inventory", icon: "warehouse" },
  { area: "inventory", label: "Suppliers", href: "/admin/suppliers", icon: "truck" },
  { area: "customers", label: "Customers", href: "/admin/customers", icon: "users" },
  { area: "b2b", label: "B2B Approvals", href: "/admin/b2b", icon: "building" },
  { area: "b2b", label: "Quotations", href: "/admin/quotes", icon: "clipboard-list" },
  { area: "pricing", label: "Coupons", href: "/admin/coupons", icon: "ticket" },
  { area: "payments", label: "Payments", href: "/admin/payments", icon: "credit-card" },
  { area: "reports", label: "Reports", href: "/admin/reports", icon: "bar-chart" },
  { area: "cms", label: "CMS", href: "/admin/cms", icon: "layout-template" },
  { area: "staff", label: "Staff", href: "/admin/staff", icon: "shield" },
  { area: "settings", label: "Settings", href: "/admin/settings", icon: "settings" },
  { area: "audit", label: "Audit Log", href: "/admin/audit", icon: "scroll-text" },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireStaff();

  const items: NavItem[] = NAV.filter((n) => canAccessArea(user.role, n.area)).map((n) => ({
    label: n.label,
    href: n.href,
    icon: n.icon,
  }));

  return (
    <div className="flex min-h-screen bg-slate-50">
      <AdminSidebar items={items} user={{ name: user.name, role: user.role }} />
      <main className="min-w-0 flex-1 px-5 py-6 lg:px-8">{children}</main>
    </div>
  );
}
