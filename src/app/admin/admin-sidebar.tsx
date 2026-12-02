"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BadgeCheck,
  BarChart3,
  Box,
  Building2,
  ClipboardList,
  CreditCard,
  ExternalLink,
  FolderTree,
  LayoutDashboard,
  LayoutTemplate,
  LogOut,
  Menu,
  Package,
  ScrollText,
  Settings,
  Shield,
  Stethoscope,
  Ticket,
  Truck,
  Users,
  Warehouse,
  X,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { logoutAction } from "@/lib/actions/auth";

const ICONS: Record<string, LucideIcon> = {
  "layout-dashboard": LayoutDashboard,
  package: Package,
  box: Box,
  "folder-tree": FolderTree,
  "badge-check": BadgeCheck,
  warehouse: Warehouse,
  truck: Truck,
  users: Users,
  building: Building2,
  "clipboard-list": ClipboardList,
  ticket: Ticket,
  "credit-card": CreditCard,
  "bar-chart": BarChart3,
  "layout-template": LayoutTemplate,
  shield: Shield,
  settings: Settings,
  "scroll-text": ScrollText,
};

export interface NavItem {
  label: string;
  href: string;
  icon: string;
}

export function AdminSidebar({
  items,
  user,
}: {
  items: NavItem[];
  user: { name: string; role: string };
}) {
  const pathname = usePathname();
  const [open, setOpen] = React.useState(false);

  const nav = (
    <nav className="flex h-full flex-col">
      <Link href="/admin" className="flex items-center gap-2.5 px-5 py-5">
        <span className="flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-accent-500 text-white shadow-glow">
          <Stethoscope className="size-4.5" />
        </span>
        <span className="leading-tight">
          <span className="block text-sm font-extrabold tracking-tight text-white">Meditac Admin</span>
          <span className="block text-[10px] font-medium uppercase tracking-[0.15em] text-slate-500">
            Control Panel
          </span>
        </span>
      </Link>

      <div className="flex-1 space-y-0.5 overflow-y-auto px-3 pb-4">
        {items.map((item) => {
          const Icon = ICONS[item.icon] ?? Box;
          const active =
            item.href === "/admin" ? pathname === "/admin" : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setOpen(false)}
              className={cn(
                "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-semibold transition-all duration-200",
                active
                  ? "bg-gradient-to-r from-brand-600/90 to-brand-500/70 text-white shadow-soft"
                  : "text-slate-400 hover:bg-white/5 hover:text-white"
              )}
            >
              <Icon
                className={cn(
                  "size-4 transition-transform duration-200 group-hover:scale-110",
                  active ? "text-accent-300" : "text-slate-500 group-hover:text-accent-400"
                )}
              />
              {item.label}
            </Link>
          );
        })}
      </div>

      <div className="border-t border-white/5 p-3">
        <Link
          href="/"
          className="flex items-center gap-3 rounded-xl px-3 py-2 text-[13px] font-semibold text-slate-400 transition-colors hover:bg-white/5 hover:text-white"
        >
          <ExternalLink className="size-4 text-slate-500" /> View store
        </Link>
        <div className="mt-2 flex items-center gap-3 rounded-xl bg-white/5 p-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-accent-500 text-xs font-bold text-white">
            {user.name.charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-bold text-white">{user.name}</p>
            <p className="text-[10px] font-medium uppercase tracking-wider text-slate-500">
              {user.role.replaceAll("_", " ")}
            </p>
          </div>
          <form action={logoutAction}>
            <button
              aria-label="Log out"
              className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-white/10 hover:text-red-400"
            >
              <LogOut className="size-4" />
            </button>
          </form>
        </div>
      </div>
    </nav>
  );

  return (
    <>
      {/* Mobile toggle */}
      <button
        onClick={() => setOpen(true)}
        aria-label="Open admin menu"
        className="fixed bottom-5 left-5 z-40 flex size-12 items-center justify-center rounded-2xl bg-navy-900 text-white shadow-lift lg:hidden"
      >
        <Menu className="size-5" />
      </button>

      {/* Mobile drawer */}
      <div
        className={cn(
          "fixed inset-0 z-50 transition-opacity duration-300 lg:hidden",
          open ? "opacity-100" : "pointer-events-none opacity-0"
        )}
      >
        <div className="absolute inset-0 bg-navy-950/60 backdrop-blur-sm" onClick={() => setOpen(false)} />
        <aside
          className={cn(
            "absolute inset-y-0 left-0 w-72 bg-navy-950 transition-transform duration-300 ease-out",
            open ? "translate-x-0" : "-translate-x-full"
          )}
        >
          <button
            onClick={() => setOpen(false)}
            aria-label="Close menu"
            className="absolute right-3 top-5 rounded-lg p-1.5 text-slate-400 hover:bg-white/10"
          >
            <X className="size-5" />
          </button>
          {nav}
        </aside>
      </div>

      {/* Desktop */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 bg-navy-950 lg:block">{nav}</aside>
    </>
  );
}
