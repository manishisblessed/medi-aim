import "server-only";
import type { Invoice } from "@prisma/client";

function esc(s: unknown): string {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function inr(paise: number): string {
  return `₹${(paise / 100).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`;
}

interface LineItem {
  name: string;
  sku: string;
  hsnCode?: string | null;
  quantity: number;
  unitPrice: number;
  gstRate: number;
  gstAmount: number;
  lineTotal: number;
}

interface Party {
  name?: string;
  businessName?: string | null;
  gstin?: string | null;
  email?: string;
  state?: string;
  address?: {
    line1?: string;
    line2?: string | null;
    city?: string;
    state?: string;
    pincode?: string;
    phone?: string;
  };
}

/** Render a print-ready GST invoice (browser Print → PDF). */
export function renderInvoiceHtml(
  invoice: Invoice & { order: { orderNumber: string; createdAt: Date; paymentMethod: string } }
): string {
  const seller = invoice.sellerDetails as Party;
  const buyer = invoice.buyerDetails as Party;
  const items = invoice.lineItems as unknown as LineItem[];
  const addr = buyer.address;

  const rows = items
    .map(
      (i, idx) => `<tr>
        <td>${idx + 1}</td>
        <td><b>${esc(i.name)}</b><br/><span class="muted">SKU: ${esc(i.sku)}${i.hsnCode ? ` · HSN: ${esc(i.hsnCode)}` : ""}</span></td>
        <td class="num">${i.quantity}</td>
        <td class="num">${inr(Math.round(i.unitPrice - i.gstAmount / i.quantity))}</td>
        <td class="num">${i.gstRate}%<br/><span class="muted">${inr(i.gstAmount)}</span></td>
        <td class="num"><b>${inr(i.lineTotal)}</b></td>
      </tr>`
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<title>Invoice ${esc(invoice.invoiceNumber)}</title>
<style>
  * { box-sizing: border-box; margin: 0; }
  body { font-family: "Segoe UI", Arial, sans-serif; color: #0f172a; font-size: 13px; padding: 32px; max-width: 820px; margin: 0 auto; }
  .head { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 3px solid #0369a1; padding-bottom: 18px; }
  .brand { font-size: 22px; font-weight: 800; color: #0c4a6e; }
  .brand span { color: #0891b2; }
  .tag { color: #64748b; font-size: 11px; letter-spacing: 1.5px; text-transform: uppercase; margin-top: 2px; }
  .inv-meta { text-align: right; }
  .inv-meta h1 { font-size: 18px; color: #0369a1; letter-spacing: 2px; }
  .muted { color: #64748b; font-size: 11px; }
  .parties { display: flex; gap: 24px; margin: 22px 0; }
  .party { flex: 1; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 14px 16px; }
  .party h3 { font-size: 10px; text-transform: uppercase; letter-spacing: 1.2px; color: #0369a1; margin-bottom: 6px; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; }
  th { background: #0c4a6e; color: #fff; text-align: left; padding: 9px 10px; font-size: 11px; text-transform: uppercase; letter-spacing: .6px; }
  td { padding: 9px 10px; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
  .num { text-align: right; white-space: nowrap; }
  .totals { margin-top: 14px; margin-left: auto; width: 300px; }
  .totals div { display: flex; justify-content: space-between; padding: 5px 0; }
  .totals .grand { border-top: 2px solid #0c4a6e; margin-top: 6px; padding-top: 9px; font-size: 16px; font-weight: 800; color: #0c4a6e; }
  .footer { margin-top: 32px; border-top: 1px solid #e2e8f0; padding-top: 14px; color: #64748b; font-size: 11px; display: flex; justify-content: space-between; }
  .print-btn { position: fixed; right: 24px; bottom: 24px; background: linear-gradient(110deg,#0369a1,#0891b2); color:#fff; border: none; border-radius: 10px; padding: 12px 22px; font-weight: 700; font-size: 13px; cursor: pointer; box-shadow: 0 8px 24px rgba(3,105,161,.35); }
  @media print { .print-btn { display: none; } body { padding: 0; } }
</style>
</head>
<body>
  <div class="head">
    <div>
      <div class="brand">All India <span>Meditac</span></div>
      <div class="tag">Healthcare &amp; Surgical Supplies</div>
      <p class="muted" style="margin-top:8px">${esc(seller.name)}<br/>State: ${esc(seller.state)}${seller.gstin ? `<br/>GSTIN: ${esc(seller.gstin)}` : ""}</p>
    </div>
    <div class="inv-meta">
      <h1>TAX INVOICE</h1>
      <p style="margin-top:6px"><b>${esc(invoice.invoiceNumber)}</b></p>
      <p class="muted">Order: ${esc(invoice.order.orderNumber)}<br/>
      Date: ${invoice.issuedAt.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}<br/>
      Payment: ${esc(invoice.order.paymentMethod)}</p>
    </div>
  </div>

  <div class="parties">
    <div class="party">
      <h3>Billed To</h3>
      <b>${esc(buyer.businessName || buyer.name)}</b>
      ${buyer.gstin ? `<p class="muted">GSTIN: ${esc(buyer.gstin)}</p>` : ""}
      <p class="muted">${esc(buyer.email ?? "")}</p>
    </div>
    <div class="party">
      <h3>Shipped To</h3>
      <b>${esc(addr?.line1 ?? "")}</b>
      <p class="muted">${esc(addr?.line2 ?? "")}${addr?.line2 ? "<br/>" : ""}${esc(addr?.city ?? "")}, ${esc(addr?.state ?? "")} — ${esc(addr?.pincode ?? "")}<br/>${esc(addr?.phone ?? "")}</p>
      <p class="muted">Place of supply: ${esc(invoice.placeOfSupply ?? "-")}</p>
    </div>
  </div>

  <table>
    <thead>
      <tr><th>#</th><th>Item</th><th class="num">Qty</th><th class="num">Unit (ex-GST)</th><th class="num">GST</th><th class="num">Amount</th></tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>

  <div class="totals">
    <div><span class="muted">Taxable value</span><b>${inr(invoice.subtotal - invoice.cgst - invoice.sgst - invoice.igst)}</b></div>
    ${invoice.cgst ? `<div><span class="muted">CGST</span><b>${inr(invoice.cgst)}</b></div><div><span class="muted">SGST</span><b>${inr(invoice.sgst)}</b></div>` : ""}
    ${invoice.igst ? `<div><span class="muted">IGST</span><b>${inr(invoice.igst)}</b></div>` : ""}
    ${invoice.discount ? `<div><span class="muted">Discount</span><b>−${inr(invoice.discount)}</b></div>` : ""}
    <div><span class="muted">Shipping</span><b>${invoice.shipping ? inr(invoice.shipping) : "FREE"}</b></div>
    <div class="grand"><span>Total</span><span>${inr(invoice.total)}</span></div>
  </div>

  <div class="footer">
    <span>This is a computer-generated invoice and does not require a signature.</span>
    <span>ALL INDIA MEDITAC ENTERPRISES PRIVATE LIMITED</span>
  </div>

  <button class="print-btn" onclick="window.print()">🖨 Print / Save as PDF</button>
</body>
</html>`;
}
