"use client";

import * as React from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { Search, X } from "lucide-react";

export function AdminSearch({ placeholder = "Search…" }: { placeholder?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [value, setValue] = React.useState(params.get("q") ?? "");

  const apply = (q: string) => {
    const next = new URLSearchParams(params.toString());
    if (q) next.set("q", q);
    else next.delete("q");
    next.delete("page");
    router.push(`${pathname}?${next.toString()}`);
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        apply(value.trim());
      }}
      className="relative"
    >
      <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
      <input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={placeholder}
        className="h-10 w-64 max-w-full rounded-xl border border-slate-200 bg-white pl-10 pr-9 text-sm shadow-xs outline-none transition-all focus:border-brand-400 focus:ring-4 focus:ring-brand-100"
      />
      {value && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => {
            setValue("");
            apply("");
          }}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-300 hover:text-slate-500"
        >
          <X className="size-4" />
        </button>
      )}
    </form>
  );
}

export function FilterTabs({
  options,
  param = "status",
}: {
  options: { value: string; label: string }[];
  param?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const current = params.get(param) ?? "";

  return (
    <div className="flex flex-wrap gap-1.5 rounded-xl bg-slate-100 p-1">
      {options.map((o) => {
        const active = current === o.value;
        return (
          <button
            key={o.value || "all"}
            onClick={() => {
              const next = new URLSearchParams(params.toString());
              if (o.value) next.set(param, o.value);
              else next.delete(param);
              next.delete("page");
              router.push(`${pathname}?${next.toString()}`);
            }}
            className={
              active
                ? "rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-brand-700 shadow-soft transition-all"
                : "rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-500 transition-all hover:text-navy-900"
            }
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
