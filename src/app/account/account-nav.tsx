"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { User, Package, MapPin, Heart, Building2, LogOut } from "lucide-react";
import { cn } from "@/lib/utils";
import { logoutAction } from "@/lib/actions/auth";

const items = [
  { href: "/account", label: "Profile", icon: User, exact: true },
  { href: "/account/orders", label: "My Orders", icon: Package },
  { href: "/account/addresses", label: "Addresses", icon: MapPin },
  { href: "/wishlist", label: "Wishlist", icon: Heart },
];

export function AccountNav({ isB2B }: { isB2B?: boolean }) {
  const pathname = usePathname();

  return (
    <nav className="h-fit animate-fade-up rounded-2xl border border-slate-100 bg-white p-2.5 shadow-soft lg:sticky lg:top-36">
      <ul className="flex gap-1 overflow-x-auto lg:flex-col">
        {items.map((item) => {
          const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
          return (
            <li key={item.href} className="shrink-0">
              <Link
                href={item.href}
                className={cn(
                  "flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-all duration-200",
                  active
                    ? "bg-gradient-to-r from-brand-600 to-brand-500 text-white shadow-soft"
                    : "text-slate-600 hover:bg-brand-50 hover:text-brand-800"
                )}
              >
                <item.icon className="size-4" />
                {item.label}
              </Link>
            </li>
          );
        })}
        {isB2B && (
          <li className="shrink-0">
            <Link
              href="/b2b/dashboard"
              className={cn(
                "flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-all duration-200",
                pathname.startsWith("/b2b")
                  ? "bg-gradient-to-r from-brand-600 to-brand-500 text-white shadow-soft"
                  : "text-slate-600 hover:bg-brand-50 hover:text-brand-800"
              )}
            >
              <Building2 className="size-4" />
              Business
            </Link>
          </li>
        )}
        <li className="shrink-0 lg:mt-2 lg:border-t lg:border-slate-100 lg:pt-2">
          <form action={logoutAction}>
            <button className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-red-500 transition-colors hover:bg-red-50">
              <LogOut className="size-4" /> Log out
            </button>
          </form>
        </li>
      </ul>
    </nav>
  );
}
