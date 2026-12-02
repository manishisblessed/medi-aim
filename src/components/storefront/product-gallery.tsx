"use client";

import * as React from "react";
import Image from "next/image";
import { ImageOff } from "lucide-react";
import { cn } from "@/lib/utils";

export function ProductGallery({
  images,
  name,
}: {
  images: { url: string; alt: string | null }[];
  name: string;
}) {
  const [active, setActive] = React.useState(0);

  if (images.length === 0) {
    return (
      <div className="flex aspect-square items-center justify-center rounded-3xl border border-slate-100 bg-gradient-to-br from-slate-50 to-brand-50/40">
        <ImageOff className="size-16 text-slate-200" />
      </div>
    );
  }

  return (
    <div>
      <div className="group relative aspect-square overflow-hidden rounded-3xl border border-slate-100 bg-gradient-to-br from-slate-50 to-brand-50/40 shadow-soft">
        {images.map((img, i) => (
          <Image
            key={img.url + i}
            src={img.url}
            alt={img.alt ?? name}
            fill
            priority={i === 0}
            sizes="(max-width: 1024px) 100vw, 50vw"
            className={cn(
              "object-contain p-8 transition-all duration-500 ease-out",
              i === active ? "opacity-100 group-hover:scale-105" : "pointer-events-none opacity-0"
            )}
          />
        ))}
      </div>

      {images.length > 1 && (
        <div className="mt-4 flex gap-3 overflow-x-auto pb-1">
          {images.map((img, i) => (
            <button
              key={img.url + i}
              onClick={() => setActive(i)}
              aria-label={`View image ${i + 1}`}
              className={cn(
                "relative size-20 shrink-0 overflow-hidden rounded-xl border-2 bg-slate-50 transition-all duration-300",
                i === active
                  ? "border-brand-500 shadow-soft"
                  : "border-transparent opacity-60 hover:opacity-100"
              )}
            >
              <Image src={img.url} alt="" fill sizes="80px" className="object-contain p-2" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
