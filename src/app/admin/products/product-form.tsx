"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useActionState } from "react";
import { toast } from "sonner";
import { ImagePlus, Loader2, Plus, ShieldAlert, Trash2, X } from "lucide-react";
import Image from "next/image";
import { saveProduct } from "@/lib/actions/admin-catalog";
import type { ActionState } from "@/lib/actions/auth";
import { Input, Label, Textarea, Select, FieldError, Checkbox } from "@/components/ui/fields";
import { Button } from "@/components/ui/button";

export interface ProductFormValues {
  id?: string;
  name?: string;
  sku?: string;
  barcode?: string | null;
  description?: string;
  shortDescription?: string | null;
  categoryId?: string;
  brandId?: string | null;
  mrp?: number; // paise
  sellingPrice?: number;
  wholesalePrice?: number | null;
  gstRate?: number;
  hsnCode?: string | null;
  minOrderQty?: number;
  b2bMinOrderQty?: number;
  maxOrderQty?: number | null;
  weightGrams?: number;
  status?: string;
  complianceClass?: string;
  requiresRx?: boolean;
  complianceNote?: string | null;
  manufacturer?: string | null;
  isFeatured?: boolean;
  isBestseller?: boolean;
  isNewArrival?: boolean;
  searchKeywords?: string | null;
  images?: string[];
  specifications?: { label: string; value: string }[];
  qtyTiers?: { minQty: number; percent: number }[];
}

export function ProductForm({
  product,
  categories,
  brands,
}: {
  product?: ProductFormValues;
  categories: { id: string; name: string }[];
  brands: { id: string; name: string }[];
}) {
  const router = useRouter();
  const bound = saveProduct.bind(null, product?.id ?? null);
  const [state, action, pending] = useActionState<ActionState & { productId?: string }, FormData>(
    bound,
    {}
  );

  const [images, setImages] = React.useState<string[]>(product?.images ?? []);
  const [imageUrl, setImageUrl] = React.useState("");
  const [uploading, setUploading] = React.useState(false);
  const [specs, setSpecs] = React.useState(product?.specifications ?? []);
  const [tiers, setTiers] = React.useState(product?.qtyTiers ?? []);

  React.useEffect(() => {
    if (state.ok) {
      toast.success(state.message);
      router.push("/admin/products");
      router.refresh();
    } else if (state.message) {
      toast.error(state.message);
    }
  }, [state, router]);

  const uploadFile = async (file: File) => {
    setUploading(true);
    try {
      const fd = new FormData();
      fd.set("file", file);
      const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
      const data = (await res.json()) as { url?: string; error?: string };
      if (data.url) {
        setImages((prev) => [...prev, data.url!]);
        toast.success("Image uploaded");
      } else {
        toast.error(data.error ?? "Upload failed");
      }
    } finally {
      setUploading(false);
    }
  };

  return (
    <form action={action} className="space-y-6">
      <input type="hidden" name="images" value={JSON.stringify(images)} />
      <input type="hidden" name="specifications" value={JSON.stringify(specs)} />
      <input type="hidden" name="qtyTiers" value={JSON.stringify(tiers)} />

      <div className="grid gap-6 xl:grid-cols-3">
        {/* Main column */}
        <div className="space-y-6 xl:col-span-2">
          <Section title="Basics">
            <div className="grid gap-4 sm:grid-cols-[1fr_200px]">
              <div>
                <Label htmlFor="p-name">Product name</Label>
                <Input id="p-name" name="name" defaultValue={product?.name} required />
                <FieldError message={state.errors?.name} />
              </div>
              <div>
                <Label htmlFor="p-sku">SKU</Label>
                <Input id="p-sku" name="sku" defaultValue={product?.sku} required className="uppercase" />
                <FieldError message={state.errors?.sku} />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <Label htmlFor="p-category">Category</Label>
                <Select id="p-category" name="categoryId" defaultValue={product?.categoryId ?? ""} required>
                  <option value="" disabled>Select…</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </Select>
                <FieldError message={state.errors?.categoryId} />
              </div>
              <div>
                <Label htmlFor="p-brand">Brand</Label>
                <Select id="p-brand" name="brandId" defaultValue={product?.brandId ?? ""}>
                  <option value="">No brand</option>
                  {brands.map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="p-barcode">Barcode (optional)</Label>
                <Input id="p-barcode" name="barcode" defaultValue={product?.barcode ?? ""} />
              </div>
            </div>
            <div>
              <Label htmlFor="p-short">Short description</Label>
              <Input
                id="p-short"
                name="shortDescription"
                defaultValue={product?.shortDescription ?? ""}
                placeholder="One-line summary shown on listings"
              />
            </div>
            <div>
              <Label htmlFor="p-desc">Full description</Label>
              <Textarea id="p-desc" name="description" defaultValue={product?.description} required className="min-h-36" />
              <FieldError message={state.errors?.description} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="p-manufacturer">Manufacturer</Label>
                <Input id="p-manufacturer" name="manufacturer" defaultValue={product?.manufacturer ?? ""} />
              </div>
              <div>
                <Label htmlFor="p-keywords">Search keywords</Label>
                <Input
                  id="p-keywords"
                  name="searchKeywords"
                  defaultValue={product?.searchKeywords ?? ""}
                  placeholder="comma, separated, synonyms"
                />
              </div>
            </div>
          </Section>

          <Section title="Pricing & tax">
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <Label htmlFor="p-mrp">MRP (₹)</Label>
                <Input id="p-mrp" name="mrpRupees" type="number" step="0.01" min="0"
                  defaultValue={product?.mrp ? product.mrp / 100 : ""} required />
                <FieldError message={state.errors?.mrpRupees} />
              </div>
              <div>
                <Label htmlFor="p-price">Selling price (₹)</Label>
                <Input id="p-price" name="sellingPriceRupees" type="number" step="0.01" min="0"
                  defaultValue={product?.sellingPrice ? product.sellingPrice / 100 : ""} required />
                <FieldError message={state.errors?.sellingPriceRupees} />
              </div>
              <div>
                <Label htmlFor="p-wholesale">Wholesale price (₹, B2B)</Label>
                <Input id="p-wholesale" name="wholesalePriceRupees" type="number" step="0.01" min="0"
                  defaultValue={product?.wholesalePrice ? product.wholesalePrice / 100 : ""} />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-4">
              <div>
                <Label htmlFor="p-gst">GST rate (%)</Label>
                <Select id="p-gst" name="gstRate" defaultValue={String(product?.gstRate ?? 12)}>
                  {[0, 5, 12, 18, 28].map((r) => (
                    <option key={r} value={r}>{r}%</option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="p-hsn">HSN code</Label>
                <Input id="p-hsn" name="hsnCode" defaultValue={product?.hsnCode ?? ""} />
              </div>
              <div>
                <Label htmlFor="p-moq">Min qty (retail)</Label>
                <Input id="p-moq" name="minOrderQty" type="number" min="1" defaultValue={product?.minOrderQty ?? 1} />
              </div>
              <div>
                <Label htmlFor="p-b2bmoq">Min qty (B2B)</Label>
                <Input id="p-b2bmoq" name="b2bMinOrderQty" type="number" min="1" defaultValue={product?.b2bMinOrderQty ?? 1} />
              </div>
            </div>

            {/* Qty tiers */}
            <div>
              <Label>Bulk quantity discounts</Label>
              <div className="space-y-2">
                {tiers.map((t, i) => (
                  <div key={i} className="flex animate-fade-in items-center gap-2">
                    <span className="text-xs font-semibold text-slate-500">Buy ≥</span>
                    <Input
                      type="number" min={2} value={t.minQty}
                      onChange={(e) =>
                        setTiers((prev) => prev.map((x, j) => (j === i ? { ...x, minQty: Number(e.target.value) || 2 } : x)))
                      }
                      className="h-9 w-24"
                    />
                    <span className="text-xs font-semibold text-slate-500">units →</span>
                    <Input
                      type="number" min={0.5} max={90} step={0.5} value={t.percent}
                      onChange={(e) =>
                        setTiers((prev) => prev.map((x, j) => (j === i ? { ...x, percent: Number(e.target.value) || 1 } : x)))
                      }
                      className="h-9 w-24"
                    />
                    <span className="text-xs font-semibold text-slate-500">% off</span>
                    <button type="button" onClick={() => setTiers((prev) => prev.filter((_, j) => j !== i))}
                      className="rounded-lg p-1.5 text-slate-300 hover:bg-red-50 hover:text-red-500" aria-label="Remove tier">
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => setTiers((prev) => [...prev, { minQty: 10, percent: 5 }])}
                  className="flex items-center gap-1.5 rounded-xl border border-dashed border-brand-300 px-3 py-1.5 text-xs font-bold text-brand-700 transition-colors hover:bg-brand-50"
                >
                  <Plus className="size-3.5" /> Add tier
                </button>
              </div>
            </div>
          </Section>

          <Section title="Specifications">
            <div className="space-y-2">
              {specs.map((s, i) => (
                <div key={i} className="flex animate-fade-in items-center gap-2">
                  <Input
                    placeholder="Label (e.g. Material)"
                    value={s.label}
                    onChange={(e) =>
                      setSpecs((prev) => prev.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))
                    }
                    className="h-9"
                  />
                  <Input
                    placeholder="Value (e.g. SS 420)"
                    value={s.value}
                    onChange={(e) =>
                      setSpecs((prev) => prev.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))
                    }
                    className="h-9"
                  />
                  <button type="button" onClick={() => setSpecs((prev) => prev.filter((_, j) => j !== i))}
                    className="shrink-0 rounded-lg p-1.5 text-slate-300 hover:bg-red-50 hover:text-red-500" aria-label="Remove spec">
                    <Trash2 className="size-4" />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() => setSpecs((prev) => [...prev, { label: "", value: "" }])}
                className="flex items-center gap-1.5 rounded-xl border border-dashed border-brand-300 px-3 py-1.5 text-xs font-bold text-brand-700 transition-colors hover:bg-brand-50"
              >
                <Plus className="size-3.5" /> Add specification
              </button>
            </div>
          </Section>
        </div>

        {/* Side column */}
        <div className="space-y-6">
          <Section title="Status & visibility">
            <div>
              <Label htmlFor="p-status">Status</Label>
              <Select id="p-status" name="status" defaultValue={product?.status ?? "DRAFT"}>
                <option value="DRAFT">Draft</option>
                <option value="ACTIVE">Active (visible & purchasable)</option>
                <option value="INACTIVE">Inactive</option>
                <option value="COMPLIANCE_HOLD">Compliance hold</option>
              </Select>
            </div>
            <div className="space-y-2.5 pt-1">
              <Checkbox name="isFeatured" value="true" defaultChecked={product?.isFeatured} label="Featured (homepage)" />
              <Checkbox name="isBestseller" value="true" defaultChecked={product?.isBestseller} label="Bestseller badge" />
              <Checkbox name="isNewArrival" value="true" defaultChecked={product?.isNewArrival} label="New arrival badge" />
            </div>
          </Section>

          <Section title="Compliance">
            <div>
              <Label htmlFor="p-compliance">Compliance class</Label>
              <Select id="p-compliance" name="complianceClass" defaultValue={product?.complianceClass ?? "GENERAL"}>
                <option value="GENERAL">General (no special licensing)</option>
                <option value="MEDICAL_DEVICE">Medical device</option>
                <option value="OTC_DRUG">OTC drug</option>
                <option value="SCHEDULE_DRUG">Scheduled drug (Rx)</option>
              </Select>
            </div>
            <Checkbox name="requiresRx" value="true" defaultChecked={product?.requiresRx} label="Requires prescription" />
            <div>
              <Label htmlFor="p-compnote">Compliance note</Label>
              <Textarea id="p-compnote" name="complianceNote" defaultValue={product?.complianceNote ?? ""}
                className="min-h-20" placeholder="License numbers, conditions, internal notes…" />
            </div>
            <p className="flex items-start gap-2 rounded-xl bg-amber-50 px-3.5 py-2.5 text-[11px] leading-relaxed text-amber-800">
              <ShieldAlert className="mt-0.5 size-3.5 shrink-0" />
              Scheduled drugs and Rx items are automatically kept on COMPLIANCE HOLD and cannot be
              sold online until licensing is verified.
            </p>
          </Section>

          <Section title="Images">
            <div className="grid grid-cols-3 gap-2">
              {images.map((url, i) => (
                <div key={url + i} className="group relative aspect-square animate-scale-in overflow-hidden rounded-xl border border-slate-100 bg-slate-50">
                  <Image src={url} alt="" fill sizes="100px" className="object-contain p-1.5" />
                  {i === 0 && (
                    <span className="absolute left-1 top-1 rounded-md bg-brand-700 px-1.5 py-0.5 text-[9px] font-bold text-white">
                      PRIMARY
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => setImages((prev) => prev.filter((_, j) => j !== i))}
                    aria-label="Remove image"
                    className="absolute right-1 top-1 rounded-md bg-white/90 p-1 text-red-500 opacity-0 shadow-soft transition-opacity group-hover:opacity-100"
                  >
                    <X className="size-3" />
                  </button>
                </div>
              ))}
              <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-slate-300 text-slate-400 transition-colors hover:border-brand-400 hover:text-brand-600">
                {uploading ? <Loader2 className="size-5 animate-spin" /> : <ImagePlus className="size-5" />}
                <span className="text-[10px] font-bold">Upload</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void uploadFile(f);
                    e.target.value = "";
                  }}
                />
              </label>
            </div>
            <div className="flex gap-2">
              <Input
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="…or paste image URL"
                className="h-9 text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  try {
                    new URL(imageUrl);
                    setImages((prev) => [...prev, imageUrl]);
                    setImageUrl("");
                  } catch {
                    toast.error("Enter a valid URL");
                  }
                }}
                className="shrink-0 rounded-xl bg-navy-900 px-3 text-xs font-bold text-white transition-colors hover:bg-navy-800"
              >
                Add
              </button>
            </div>
          </Section>

          <Section title="Logistics">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="p-weight">Weight (grams)</Label>
                <Input id="p-weight" name="weightGrams" type="number" min="1" defaultValue={product?.weightGrams ?? 500} />
              </div>
              <div>
                <Label htmlFor="p-maxqty">Max qty/order</Label>
                <Input id="p-maxqty" name="maxOrderQty" type="number" min="1" defaultValue={product?.maxOrderQty ?? ""} placeholder="∞" />
              </div>
            </div>
          </Section>

          <Button type="submit" variant="gradient" size="lg" className="w-full" loading={pending}>
            {product?.id ? "Save changes" : "Create product"}
          </Button>
        </div>
      </div>
    </form>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="animate-fade-up space-y-4 rounded-2xl border border-slate-100 bg-white p-6 shadow-soft">
      <h2 className="text-sm font-extrabold uppercase tracking-wider text-navy-900">{title}</h2>
      {children}
    </section>
  );
}
