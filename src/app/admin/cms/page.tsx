import type { Metadata } from "next";
import { requireStaff } from "@/lib/auth/rbac";
import { db } from "@/lib/db";
import { PageHeader } from "@/components/admin/page-header";
import { CmsClient, type BannerRow, type TestimonialRow, type StaticPageRow } from "./cms-client";

export const metadata: Metadata = { title: "Content — Admin" };
export const dynamic = "force-dynamic";

export default async function AdminCmsPage() {
  await requireStaff("cms");

  const [banners, testimonials, pages] = await Promise.all([
    db.banner.findMany({ orderBy: [{ placement: "asc" }, { sortOrder: "asc" }] }),
    db.testimonial.findMany({ orderBy: { sortOrder: "asc" } }),
    db.staticPage.findMany({ orderBy: { slug: "asc" } }),
  ]);

  const bannerRows: BannerRow[] = banners.map((b) => ({
    id: b.id,
    title: b.title,
    subtitle: b.subtitle,
    imageUrl: b.imageUrl,
    ctaLabel: b.ctaLabel,
    ctaHref: b.ctaHref,
    badge: b.badge,
    gradient: b.gradient,
    placement: b.placement,
    sortOrder: b.sortOrder,
    isActive: b.isActive,
  }));

  const testimonialRows: TestimonialRow[] = testimonials.map((t) => ({
    id: t.id,
    name: t.name,
    title: t.title,
    content: t.content,
    rating: t.rating,
    avatarUrl: t.avatarUrl,
    sortOrder: t.sortOrder,
    isActive: t.isActive,
  }));

  const pageRows: StaticPageRow[] = pages.map((p) => ({
    slug: p.slug,
    title: p.title,
    content: p.content,
    updatedAt: p.updatedAt.toISOString(),
  }));

  return (
    <div className="space-y-5">
      <PageHeader title="Content" description="Banners, testimonials and policy pages" />
      <CmsClient banners={bannerRows} testimonials={testimonialRows} pages={pageRows} />
    </div>
  );
}
