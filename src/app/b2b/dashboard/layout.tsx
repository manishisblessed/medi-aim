import { Header } from "@/components/storefront/header";
import { Footer } from "@/components/storefront/footer";
import { getCurrentUser } from "@/lib/auth/session";
import { getCartCount } from "@/lib/cart";
import { getActiveCategories } from "@/lib/catalog";

export default async function B2BDashboardLayout({ children }: { children: React.ReactNode }) {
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
      <main className="flex-1 bg-section-soft">{children}</main>
      <Footer />
    </div>
  );
}
