"use client";

import * as React from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useActionState } from "react";
import { toast } from "sonner";
import { GalleryHorizontalEnd, MessageSquareQuote, Pencil, FileText, Plus, Star, Trash2 } from "lucide-react";
import {
  saveBanner,
  deleteBanner,
  saveTestimonial,
  deleteTestimonial,
  saveStaticPage,
} from "@/lib/actions/admin-cms";
import type { ActionState } from "@/lib/actions/auth";
import { Dialog, ConfirmDialog } from "@/components/ui/dialog";
import { Input, Label, Textarea, Select, FieldError, Checkbox } from "@/components/ui/fields";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export interface BannerRow {
  id: string;
  title: string;
  subtitle: string | null;
  imageUrl: string | null;
  ctaLabel: string | null;
  ctaHref: string | null;
  badge: string | null;
  gradient: string | null;
  placement: string;
  sortOrder: number;
  isActive: boolean;
}

export interface TestimonialRow {
  id: string;
  name: string;
  title: string | null;
  content: string;
  rating: number;
  avatarUrl: string | null;
  sortOrder: number;
  isActive: boolean;
}

export interface StaticPageRow {
  slug: string;
  title: string;
  content: string;
  updatedAt: string;
}

const TABS = [
  { key: "banners", label: "Banners", icon: GalleryHorizontalEnd },
  { key: "testimonials", label: "Testimonials", icon: MessageSquareQuote },
  { key: "pages", label: "Policy pages", icon: FileText },
] as const;

export function CmsClient({
  banners,
  testimonials,
  pages,
}: {
  banners: BannerRow[];
  testimonials: TestimonialRow[];
  pages: StaticPageRow[];
}) {
  const [tab, setTab] = React.useState<(typeof TABS)[number]["key"]>("banners");

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={cn(
              "flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-all",
              tab === t.key
                ? "bg-navy-900 text-white shadow-soft"
                : "border border-slate-200 bg-white text-slate-500 hover:border-brand-300 hover:text-brand-700"
            )}
          >
            <t.icon className="size-3.5" /> {t.label}
          </button>
        ))}
      </div>

      {tab === "banners" && <BannersPanel banners={banners} />}
      {tab === "testimonials" && <TestimonialsPanel testimonials={testimonials} />}
      {tab === "pages" && <PagesPanel pages={pages} />}
    </div>
  );
}

// ── Banners ───────────────────────────────────────────────────
function BannersPanel({ banners }: { banners: BannerRow[] }) {
  const router = useRouter();
  const [editing, setEditing] = React.useState<BannerRow | null>(null);
  const [adding, setAdding] = React.useState(false);
  const [deleting, setDeleting] = React.useState<string | null>(null);
  const [pending, startTransition] = React.useTransition();

  return (
    <>
      <div className="flex justify-end">
        <button
          onClick={() => setAdding(true)}
          className="btn-gradient flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white shadow-soft"
        >
          <Plus className="size-3.5" /> New banner
        </button>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {banners.map((b, i) => (
          <div
            key={b.id}
            className="card-lift animate-fade-up overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-soft"
            style={{ animationDelay: `${Math.min(i * 50, 300)}ms` }}
          >
            <div className={cn("relative h-28 bg-gradient-to-r", b.gradient || "from-navy-900 via-brand-800 to-brand-600")}>
              {b.imageUrl && (
                <Image src={b.imageUrl} alt={b.title} fill className="object-cover opacity-50" sizes="400px" />
              )}
              <div className="absolute inset-0 flex flex-col justify-center px-5">
                {b.badge && (
                  <span className="mb-1 w-fit rounded-full bg-white/20 px-2.5 py-0.5 text-[10px] font-bold text-white backdrop-blur">
                    {b.badge}
                  </span>
                )}
                <p className="text-sm font-extrabold text-white drop-shadow">{b.title}</p>
                {b.subtitle && <p className="text-[11px] text-white/80">{b.subtitle}</p>}
              </div>
            </div>
            <div className="flex items-center justify-between px-4 py-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge variant={b.isActive ? "success" : "outline"}>{b.isActive ? "Live" : "Hidden"}</Badge>
                <Badge variant="outline">{b.placement.replaceAll("_", " ")}</Badge>
                <Badge variant="outline">#{b.sortOrder}</Badge>
              </div>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setEditing(b)}
                  aria-label="Edit banner"
                  className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-brand-50 hover:text-brand-700"
                >
                  <Pencil className="size-4" />
                </button>
                <button
                  onClick={() => setDeleting(b.id)}
                  aria-label="Delete banner"
                  className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-500"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            </div>
          </div>
        ))}
        {banners.length === 0 && (
          <div className="col-span-full rounded-2xl border border-dashed border-slate-200 bg-white px-6 py-14 text-center">
            <GalleryHorizontalEnd className="mx-auto size-10 text-slate-200" />
            <p className="mt-3 text-sm font-bold text-navy-900">No banners yet</p>
            <p className="mt-1 text-xs text-slate-400">Create a hero banner for the homepage.</p>
          </div>
        )}
      </div>

      <Dialog
        open={adding || !!editing}
        onClose={() => { setAdding(false); setEditing(null); }}
        title={editing ? "Edit banner" : "New banner"}
        className="max-w-lg"
      >
        <BannerForm
          key={editing?.id ?? "new"}
          banner={editing}
          onSaved={() => { setAdding(false); setEditing(null); router.refresh(); }}
        />
      </Dialog>

      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        title="Delete this banner?"
        description="It will disappear from the storefront immediately."
        confirmLabel="Delete"
        destructive
        loading={pending}
        onConfirm={() =>
          startTransition(async () => {
            if (!deleting) return;
            const res = await deleteBanner(deleting);
            if (res.ok) toast.success(res.message);
            else toast.error(res.message);
            setDeleting(null);
            router.refresh();
          })
        }
      />
    </>
  );
}

function BannerForm({ banner, onSaved }: { banner: BannerRow | null; onSaved: () => void }) {
  const bound = saveBanner.bind(null, banner?.id ?? null);
  const [state, action, pending] = useActionState<ActionState, FormData>(bound, {});

  React.useEffect(() => {
    if (state.ok) { toast.success(state.message); onSaved(); }
    else if (state.message) toast.error(state.message);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  return (
    <form action={action} className="space-y-4">
      <div>
        <Label htmlFor="bn-title">Title</Label>
        <Input id="bn-title" name="title" defaultValue={banner?.title} required />
        <FieldError message={state.errors?.title} />
      </div>
      <div>
        <Label htmlFor="bn-subtitle">Subtitle</Label>
        <Input id="bn-subtitle" name="subtitle" defaultValue={banner?.subtitle ?? ""} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label htmlFor="bn-badge">Badge text</Label>
          <Input id="bn-badge" name="badge" defaultValue={banner?.badge ?? ""} placeholder="e.g. New arrivals" />
        </div>
        <div>
          <Label htmlFor="bn-placement">Placement</Label>
          <Select id="bn-placement" name="placement" defaultValue={banner?.placement ?? "home_hero"}>
            <option value="home_hero">Home hero</option>
            <option value="home_strip">Home strip</option>
            <option value="category">Category</option>
          </Select>
        </div>
        <div>
          <Label htmlFor="bn-cta-label">Button label</Label>
          <Input id="bn-cta-label" name="ctaLabel" defaultValue={banner?.ctaLabel ?? ""} placeholder="Shop now" />
        </div>
        <div>
          <Label htmlFor="bn-cta-href">Button link</Label>
          <Input id="bn-cta-href" name="ctaHref" defaultValue={banner?.ctaHref ?? ""} placeholder="/shop" />
        </div>
      </div>
      <div>
        <Label htmlFor="bn-image">Image URL (optional)</Label>
        <Input id="bn-image" name="imageUrl" type="url" defaultValue={banner?.imageUrl ?? ""} placeholder="https://…" />
        <FieldError message={state.errors?.imageUrl} />
      </div>
      <div>
        <Label htmlFor="bn-gradient">Gradient classes (optional)</Label>
        <Input
          id="bn-gradient"
          name="gradient"
          defaultValue={banner?.gradient ?? ""}
          placeholder="from-navy-900 via-brand-800 to-brand-600"
        />
      </div>
      <div className="grid grid-cols-2 items-end gap-3">
        <div>
          <Label htmlFor="bn-sort">Sort order</Label>
          <Input id="bn-sort" name="sortOrder" type="number" defaultValue={banner?.sortOrder ?? 0} />
        </div>
        <Checkbox name="isActive" value="true" defaultChecked={banner?.isActive ?? true} label="Live on storefront" />
      </div>
      <Button type="submit" variant="gradient" className="w-full" loading={pending}>
        {banner ? "Save changes" : "Create banner"}
      </Button>
    </form>
  );
}

// ── Testimonials ──────────────────────────────────────────────
function TestimonialsPanel({ testimonials }: { testimonials: TestimonialRow[] }) {
  const router = useRouter();
  const [editing, setEditing] = React.useState<TestimonialRow | null>(null);
  const [adding, setAdding] = React.useState(false);
  const [deleting, setDeleting] = React.useState<string | null>(null);
  const [pending, startTransition] = React.useTransition();

  return (
    <>
      <div className="flex justify-end">
        <button
          onClick={() => setAdding(true)}
          className="btn-gradient flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white shadow-soft"
        >
          <Plus className="size-3.5" /> New testimonial
        </button>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {testimonials.map((t, i) => (
          <div
            key={t.id}
            className="card-lift animate-fade-up rounded-2xl border border-slate-100 bg-white p-5 shadow-soft"
            style={{ animationDelay: `${Math.min(i * 50, 300)}ms` }}
          >
            <div className="flex items-start justify-between">
              <div className="flex gap-0.5">
                {Array.from({ length: 5 }).map((_, s) => (
                  <Star
                    key={s}
                    className={cn("size-3.5", s < t.rating ? "fill-amber-400 text-amber-400" : "text-slate-200")}
                  />
                ))}
              </div>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setEditing(t)}
                  aria-label="Edit testimonial"
                  className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-brand-50 hover:text-brand-700"
                >
                  <Pencil className="size-4" />
                </button>
                <button
                  onClick={() => setDeleting(t.id)}
                  aria-label="Delete testimonial"
                  className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-500"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            </div>
            <p className="mt-3 line-clamp-4 text-sm leading-relaxed text-slate-600">“{t.content}”</p>
            <div className="mt-4 flex items-center justify-between">
              <div>
                <p className="text-sm font-extrabold text-navy-900">{t.name}</p>
                {t.title && <p className="text-[11px] text-slate-400">{t.title}</p>}
              </div>
              <Badge variant={t.isActive ? "success" : "outline"}>{t.isActive ? "Live" : "Hidden"}</Badge>
            </div>
          </div>
        ))}
        {testimonials.length === 0 && (
          <div className="col-span-full rounded-2xl border border-dashed border-slate-200 bg-white px-6 py-14 text-center">
            <MessageSquareQuote className="mx-auto size-10 text-slate-200" />
            <p className="mt-3 text-sm font-bold text-navy-900">No testimonials yet</p>
          </div>
        )}
      </div>

      <Dialog
        open={adding || !!editing}
        onClose={() => { setAdding(false); setEditing(null); }}
        title={editing ? "Edit testimonial" : "New testimonial"}
        className="max-w-lg"
      >
        <TestimonialForm
          key={editing?.id ?? "new"}
          testimonial={editing}
          onSaved={() => { setAdding(false); setEditing(null); router.refresh(); }}
        />
      </Dialog>

      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        title="Delete this testimonial?"
        description="This cannot be undone."
        confirmLabel="Delete"
        destructive
        loading={pending}
        onConfirm={() =>
          startTransition(async () => {
            if (!deleting) return;
            const res = await deleteTestimonial(deleting);
            if (res.ok) toast.success(res.message);
            else toast.error(res.message);
            setDeleting(null);
            router.refresh();
          })
        }
      />
    </>
  );
}

function TestimonialForm({
  testimonial,
  onSaved,
}: {
  testimonial: TestimonialRow | null;
  onSaved: () => void;
}) {
  const bound = saveTestimonial.bind(null, testimonial?.id ?? null);
  const [state, action, pending] = useActionState<ActionState, FormData>(bound, {});

  React.useEffect(() => {
    if (state.ok) { toast.success(state.message); onSaved(); }
    else if (state.message) toast.error(state.message);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  return (
    <form action={action} className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label htmlFor="ts-name">Name</Label>
          <Input id="ts-name" name="name" defaultValue={testimonial?.name} required />
          <FieldError message={state.errors?.name} />
        </div>
        <div>
          <Label htmlFor="ts-title">Designation / organisation</Label>
          <Input id="ts-title" name="title" defaultValue={testimonial?.title ?? ""} placeholder="Purchase head, City Hospital" />
        </div>
      </div>
      <div>
        <Label htmlFor="ts-content">Quote</Label>
        <Textarea id="ts-content" name="content" rows={4} defaultValue={testimonial?.content} required />
        <FieldError message={state.errors?.content} />
      </div>
      <div className="grid grid-cols-3 items-end gap-3">
        <div>
          <Label htmlFor="ts-rating">Rating</Label>
          <Select id="ts-rating" name="rating" defaultValue={String(testimonial?.rating ?? 5)}>
            {[5, 4, 3, 2, 1].map((r) => (
              <option key={r} value={r}>{r} star{r > 1 ? "s" : ""}</option>
            ))}
          </Select>
        </div>
        <div>
          <Label htmlFor="ts-sort">Sort order</Label>
          <Input id="ts-sort" name="sortOrder" type="number" defaultValue={testimonial?.sortOrder ?? 0} />
        </div>
        <Checkbox name="isActive" value="true" defaultChecked={testimonial?.isActive ?? true} label="Live" />
      </div>
      <Button type="submit" variant="gradient" className="w-full" loading={pending}>
        {testimonial ? "Save changes" : "Add testimonial"}
      </Button>
    </form>
  );
}

// ── Static pages ──────────────────────────────────────────────
const PAGE_DEFS = [
  { slug: "about", label: "About us" },
  { slug: "privacy-policy", label: "Privacy policy" },
  { slug: "terms", label: "Terms & conditions" },
  { slug: "refund-policy", label: "Refund policy" },
  { slug: "shipping-policy", label: "Shipping policy" },
];

function PagesPanel({ pages }: { pages: StaticPageRow[] }) {
  const router = useRouter();
  const [editingSlug, setEditingSlug] = React.useState<string | null>(null);

  const editing = editingSlug
    ? pages.find((p) => p.slug === editingSlug) ?? {
        slug: editingSlug,
        title: PAGE_DEFS.find((d) => d.slug === editingSlug)?.label ?? editingSlug,
        content: "",
        updatedAt: "",
      }
    : null;

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {PAGE_DEFS.map((def, i) => {
          const page = pages.find((p) => p.slug === def.slug);
          return (
            <div
              key={def.slug}
              className="card-lift animate-fade-up rounded-2xl border border-slate-100 bg-white p-5 shadow-soft"
              style={{ animationDelay: `${i * 50}ms` }}
            >
              <div className="flex items-start justify-between">
                <span className="flex size-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand-50 to-teal-50">
                  <FileText className="size-4.5 text-brand-700" />
                </span>
                <button
                  onClick={() => setEditingSlug(def.slug)}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-[11px] font-bold text-slate-600 transition-colors hover:border-brand-300 hover:text-brand-700"
                >
                  Edit content
                </button>
              </div>
              <h3 className="mt-3 text-sm font-extrabold text-navy-900">{page?.title ?? def.label}</h3>
              <p className="mt-0.5 text-[11px] text-slate-400">/{def.slug}</p>
              <p className="mt-2 text-[11px] text-slate-400">
                {page
                  ? `Custom content · updated ${new Date(page.updatedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}`
                  : "Using built-in default content"}
              </p>
            </div>
          );
        })}
      </div>

      <Dialog
        open={!!editing}
        onClose={() => setEditingSlug(null)}
        title={`Edit ${editing?.title ?? "page"}`}
        className="max-w-2xl"
      >
        {editing && (
          <StaticPageForm
            key={editing.slug}
            page={editing}
            onSaved={() => { setEditingSlug(null); router.refresh(); }}
          />
        )}
      </Dialog>
    </>
  );
}

function StaticPageForm({
  page,
  onSaved,
}: {
  page: { slug: string; title: string; content: string };
  onSaved: () => void;
}) {
  const [state, action, pending] = useActionState<ActionState, FormData>(saveStaticPage, {});

  React.useEffect(() => {
    if (state.ok) { toast.success(state.message); onSaved(); }
    else if (state.message) toast.error(state.message);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="slug" value={page.slug} />
      <div>
        <Label htmlFor="sp-title">Page title</Label>
        <Input id="sp-title" name="title" defaultValue={page.title} required />
        <FieldError message={state.errors?.title} />
      </div>
      <div>
        <Label htmlFor="sp-content">Content (Markdown)</Label>
        <Textarea
          id="sp-content"
          name="content"
          rows={16}
          defaultValue={page.content}
          className="font-mono text-xs leading-relaxed"
          placeholder={"## Heading\n\nYour policy text…"}
          required
        />
        <FieldError message={state.errors?.content} />
      </div>
      <Button type="submit" variant="gradient" className="w-full" loading={pending}>
        Save page
      </Button>
    </form>
  );
}
