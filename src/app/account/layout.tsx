import Link from "next/link";
import { Header } from "@/components/storefront/header";
import { Footer } from "@/components/storefront/footer";
import { getCurrentUser } from "@/lib/auth/session";
import { getCartCount } from "@/lib/cart";
import { getActiveCategories } from "@/lib/catalog";
import { AccountNav } from "./account-nav";

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const [user, cartCount, categories] = await Promise.all([
    getCurrentUser(),
    getCartCount(),
    getActiveCategories(),
  ]);

  return (
    <div className="flex min-h-screen flex-col">
      <Header
        user={user ? { name: user.name, role: user.role } : null}
        cartCount={cartCount}
        categories={categories.map((c) => ({ name: c.name, slug: c.slug }))}
      />
      <main className="flex-1 bg-section-soft">
        <div className="mx-auto max-w-7xl px-4 py-10">
          <div className="animate-fade-up">
            <h1 className="text-2xl font-extrabold tracking-tight text-navy-900">My Account</h1>
            <p className="mt-1 text-sm text-slate-500">
              Welcome back, <b className="text-navy-800">{user?.name}</b>
              {user?.role === "B2B_CUSTOMER" && (
                <>
                  {" · "}
                  <Link href="/b2b/dashboard" className="font-bold text-brand-700 hover:underline">
                    Business dashboard →
                  </Link>
                </>
              )}
            </p>
          </div>
          <div className="mt-6 grid gap-6 lg:grid-cols-[230px_1fr]">
            <AccountNav isB2B={user?.role === "B2B_CUSTOMER"} />
            <div className="min-w-0">{children}</div>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
