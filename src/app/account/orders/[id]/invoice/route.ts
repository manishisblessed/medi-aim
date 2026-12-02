import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { renderInvoiceHtml } from "@/lib/invoice-html";
import { isStaff } from "@/lib/auth/rbac";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await ctx.params;
  const invoice = await db.invoice.findFirst({
    where: {
      orderId: id,
      // owners see their own invoices; staff see all
      ...(isStaff(user.role) ? {} : { order: { is: { userId: user.id } } }),
    },
    include: { order: { select: { orderNumber: true, createdAt: true, paymentMethod: true } } },
  });

  if (!invoice) return NextResponse.json({ error: "Invoice not found" }, { status: 404 });

  const html = renderInvoiceHtml(invoice);
  return new NextResponse(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Disposition": `inline; filename="${invoice.invoiceNumber}.html"`,
      "Cache-Control": "private, no-store",
    },
  });
}
