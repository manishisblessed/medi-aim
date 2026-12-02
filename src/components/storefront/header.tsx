"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import {
  Search,
  ShoppingCart,
  Heart,
  User,
  Menu,
  X,
  ChevronDown,
  Stethoscope,
  LogOut,
  Package,
  LayoutDashboard,
  Building2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { logoutAction } from "@/lib/actions/auth";

interface HeaderProps {
  user: { name: string; role: string } | null;
  cartCount: number;
  categories: { name: string; slug: string }[];
}

export function Header({ user, cartCount, categories }: HeaderProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [query, setQuery] = React.useState("");
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [accountOpen, setAccountOpen] = React.useState(false);
  const [scrolled, setScrolled] = React.useState(false);
  const accountRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  React.useEffect(() => {
    setMobileOpen(false);
    setAccountOpen(false);
  }, [pathname]);

  React.useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) {
        setAccountOpen(false);
      }
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (q) router.push(`/search?q=${encodeURIComponent(q)}`);
  };

  const isStaff = user && !["B2C_CUSTOMER", "B2B_CUSTOMER"].includes(user.role);

  return (
    <header
      className={cn(
        "sticky top-0 z-50 w-full transition-all duration-500",
        scrolled ? "glass shadow-soft" : "bg-white"
      )}
    >
      {/* Top strip */}
      <div className="bg-hero-mesh">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-1.5 text-[11px] font-medium text-brand-100">
          <p className="hidden sm:block">
            🚚 Free shipping on orders above ₹2,000 · GST invoices on every order
          </p>
          <p className="sm:hidden">Free shipping above ₹2,000</p>
          <Link href="/b2b" className="link-underline text-accent-400">
            Hospital / Bulk buyer? Get wholesale pricing →
          </Link>
        </div>
      </div>

      {/* Main bar */}
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 lg:gap-6">
        <button
          className="rounded-lg p-2 text-navy-800 transition-colors hover:bg-slate-100 lg:hidden"
          onClick={() => setMobileOpen((v) => !v)}
          aria-label="Toggle menu"
        >
          {mobileOpen ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>

        <Link href="/" className="group flex shrink-0 items-center gap-2.5">
          <span className="flex size-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand-700 via-brand-600 to-accent-500 text-white shadow-soft transition-transform duration-300 group-hover:scale-105 group-hover:rotate-3">
            <Stethoscope className="size-5" />
          </span>
          <span className="leading-tight">
            <span className="block text-[15px] font-extrabold tracking-tight text-navy-900">
              All India <span className="text-gradient">Meditac</span>
            </span>
            <span className="block text-[10px] font-medium uppercase tracking-[0.18em] text-slate-400">
              Healthcare Supplies
            </span>
          </span>
        </Link>

        {/* Search */}
        <form onSubmit={submitSearch} className="relative hidden flex-1 md:block">
          <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search surgical instruments, equipment, consumables…"
            className="h-11 w-full rounded-full border border-slate-200 bg-slate-50/70 pl-11 pr-4 text-sm outline-none transition-all duration-300 placeholder:text-slate-400 hover:border-slate-300 focus:border-brand-400 focus:bg-white focus:ring-4 focus:ring-brand-100"
          />
        </form>

        {/* Actions */}
        <div className="ml-auto flex items-center gap-1 md:ml-0">
          <Link
            href="/wishlist"
            className="group relative hidden rounded-xl p-2.5 text-navy-800 transition-all hover:bg-rose-50 hover:text-rose-600 sm:block"
            aria-label="Wishlist"
          >
            <Heart className="size-5 transition-transform duration-300 group-hover:scale-110" />
          </Link>

          <Link
            href="/cart"
            className="group relative rounded-xl p-2.5 text-navy-800 transition-all hover:bg-brand-50 hover:text-brand-700"
            aria-label="Cart"
          >
            <ShoppingCart className="size-5 transition-transform duration-300 group-hover:scale-110" />
            {cartCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex size-5 animate-scale-in items-center justify-center rounded-full bg-gradient-to-br from-brand-600 to-accent-500 text-[10px] font-bold text-white shadow-soft">
                {cartCount > 99 ? "99+" : cartCount}
              </span>
            )}
          </Link>

          {user ? (
            <div className="relative" ref={accountRef}>
              <button
                onClick={() => setAccountOpen((v) => !v)}
                className="flex items-center gap-2 rounded-xl p-2 pl-2.5 text-sm font-semibold text-navy-800 transition-colors hover:bg-slate-100"
              >
                <span className="flex size-7 items-center justify-center rounded-full bg-gradient-to-br from-brand-600 to-accent-500 text-xs font-bold text-white">
                  {user.name.charAt(0).toUpperCase()}
                </span>
                <span className="hidden max-w-[90px] truncate lg:block">{user.name.split(" ")[0]}</span>
                <ChevronDown
                  className={cn("size-3.5 text-slate-400 transition-transform duration-300", accountOpen && "rotate-180")}
                />
              </button>
              {accountOpen && (
                <div className="absolute right-0 top-full mt-2 w-56 animate-scale-in rounded-2xl border border-slate-100 bg-white p-2 shadow-lift">
                  {isStaff && (
                    <MenuLink href="/admin" icon={LayoutDashboard}>Admin Panel</MenuLink>
                  )}
                  {user.role === "B2B_CUSTOMER" && (
                    <MenuLink href="/b2b/dashboard" icon={Building2}>Business Dashboard</MenuLink>
                  )}
                  <MenuLink href="/account" icon={User}>My Account</MenuLink>
                  <MenuLink href="/account/orders" icon={Package}>My Orders</MenuLink>
                  <MenuLink href="/wishlist" icon={Heart}>Wishlist</MenuLink>
                  <div className="my-1.5 h-px bg-slate-100" />
                  <form action={logoutAction}>
                    <button className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-red-600 transition-colors hover:bg-red-50">
                      <LogOut className="size-4" /> Log out
                    </button>
                  </form>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2 pl-1">
              <Link
                href="/login"
                className="hidden rounded-xl px-4 py-2 text-sm font-semibold text-navy-800 transition-colors hover:bg-slate-100 sm:block"
              >
                Log in
              </Link>
              <Link
                href="/register"
                className="btn-gradient rounded-xl px-4 py-2 text-sm font-semibold text-white shadow-soft"
              >
                Sign up
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Category nav */}
      <nav className="hidden border-t border-slate-100 lg:block">
        <div className="mx-auto flex max-w-7xl items-center gap-1 px-4">
          <Link
            href="/shop"
            className={cn(
              "link-underline px-3 py-2.5 text-[13px] font-semibold transition-colors",
              pathname === "/shop" ? "text-brand-700" : "text-slate-600 hover:text-brand-700"
            )}
          >
            Shop All
          </Link>
          {categories.slice(0, 7).map((c) => (
            <Link
              key={c.slug}
              href={`/categories/${c.slug}`}
              className={cn(
                "link-underline px-3 py-2.5 text-[13px] font-semibold transition-colors",
                pathname === `/categories/${c.slug}`
                  ? "text-brand-700"
                  : "text-slate-600 hover:text-brand-700"
              )}
            >
              {c.name}
            </Link>
          ))}
          <Link
            href="/b2b"
            className="group ml-auto flex items-center gap-1.5 rounded-full bg-gradient-to-r from-brand-50 to-teal-50 px-4 py-1.5 text-[13px] font-bold text-brand-800 transition-all duration-300 hover:shadow-soft"
          >
            <Building2 className="size-3.5 transition-transform group-hover:scale-110" />
            B2B Wholesale
          </Link>
        </div>
      </nav>

      {/* Mobile menu */}
      <div
        className={cn(
          "overflow-hidden border-t border-slate-100 transition-all duration-500 ease-out lg:hidden",
          mobileOpen ? "max-h-[32rem] opacity-100" : "max-h-0 opacity-0"
        )}
      >
        <div className="space-y-1 px-4 py-3">
          <form onSubmit={submitSearch} className="relative mb-3 md:hidden">
            <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search products…"
              className="h-11 w-full rounded-full border border-slate-200 bg-slate-50 pl-11 pr-4 text-sm outline-none focus:border-brand-400 focus:ring-4 focus:ring-brand-100"
            />
          </form>
          <Link href="/shop" className="block rounded-xl px-3 py-2.5 text-sm font-semibold text-navy-800 hover:bg-brand-50">
            Shop All Products
          </Link>
          {categories.map((c) => (
            <Link
              key={c.slug}
              href={`/categories/${c.slug}`}
              className="block rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 hover:bg-brand-50 hover:text-brand-800"
            >
              {c.name}
            </Link>
          ))}
          <Link href="/b2b" className="block rounded-xl bg-gradient-to-r from-brand-50 to-teal-50 px-3 py-2.5 text-sm font-bold text-brand-800">
            B2B Wholesale Portal
          </Link>
          {!user && (
            <Link href="/login" className="block rounded-xl px-3 py-2.5 text-sm font-semibold text-navy-800 hover:bg-slate-50 sm:hidden">
              Log in
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}

function MenuLink({
  href,
  icon: Icon,
  children,
}: {
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-navy-800 transition-colors hover:bg-brand-50 hover:text-brand-800"
    >
      <Icon className="size-4 text-slate-400" />
      {children}
    </Link>
  );
}
