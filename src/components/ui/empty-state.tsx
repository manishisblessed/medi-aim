import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import { buttonVariants } from "./button";
import { cn } from "@/lib/utils";

export function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  actionHref,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  actionLabel?: string;
  actionHref?: string;
}) {
  return (
    <div className="flex animate-fade-up flex-col items-center justify-center rounded-3xl border border-dashed border-slate-200 bg-section-soft px-6 py-16 text-center">
      <div className="flex size-16 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-100 to-teal-50 shadow-soft">
        <Icon className="size-7 text-brand-600" />
      </div>
      <h3 className="mt-5 text-lg font-bold text-navy-900">{title}</h3>
      {description && <p className="mt-1.5 max-w-sm text-sm text-slate-500">{description}</p>}
      {actionLabel && actionHref && (
        <Link href={actionHref} className={cn(buttonVariants({ variant: "gradient" }), "mt-6")}>
          {actionLabel}
        </Link>
      )}
    </div>
  );
}
