import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const GRADIENTS = [
  "from-brand-600 to-brand-400",
  "from-accent-600 to-accent-400",
  "from-navy-900 to-brand-700",
  "from-amber-500 to-orange-400",
  "from-rose-500 to-pink-400",
  "from-violet-600 to-purple-400",
];

export function StatCard({
  icon: Icon,
  label,
  value,
  hint,
  tone = 0,
  className,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  hint?: string;
  tone?: number;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "card-lift group relative overflow-hidden rounded-2xl border border-slate-100 bg-white p-5 shadow-soft",
        className
      )}
    >
      <div
        className={cn(
          "pointer-events-none absolute -right-6 -top-6 size-24 rounded-full bg-gradient-to-br opacity-10 blur-xl transition-all duration-500 group-hover:opacity-25 group-hover:scale-125",
          GRADIENTS[tone % GRADIENTS.length]
        )}
      />
      <div className="flex items-start justify-between">
        <span
          className={cn(
            "flex size-10 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-soft transition-transform duration-300 group-hover:scale-110",
            GRADIENTS[tone % GRADIENTS.length]
          )}
        >
          <Icon className="size-4.5" />
        </span>
      </div>
      <p className="mt-4 text-[22px] font-extrabold leading-none tracking-tight text-navy-900">{value}</p>
      <p className="mt-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">{label}</p>
      {hint && <p className="mt-1 text-[11px] text-slate-400">{hint}</p>}
    </div>
  );
}
