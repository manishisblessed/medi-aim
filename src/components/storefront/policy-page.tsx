import { db } from "@/lib/db";
import { Reveal } from "@/components/motion";

/** Renders a CMS-managed static page by slug, with a provided fallback. */
export async function PolicyPage({
  slug,
  fallbackTitle,
  fallbackContent,
}: {
  slug: string;
  fallbackTitle: string;
  fallbackContent: string;
}) {
  const page = await db.staticPage.findUnique({ where: { slug } }).catch(() => null);
  const title = page?.title ?? fallbackTitle;
  const content = page?.content ?? fallbackContent;

  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <Reveal>
        <h1 className="text-3xl font-extrabold tracking-tight text-navy-900">{title}</h1>
        <span className="mt-3 block h-1 w-16 rounded-full bg-gradient-to-r from-brand-600 to-accent-400" />
      </Reveal>
      <Reveal delay={0.1}>
        <div className="mt-8 space-y-4 whitespace-pre-line text-sm leading-relaxed text-slate-600">
          {content}
        </div>
      </Reveal>
    </div>
  );
}
