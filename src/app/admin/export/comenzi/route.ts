import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

/**
 * CSV order export for the accountant. Staff-only. ?luna=YYYY-MM
 * (defaults to the current month). Excel-friendly: BOM + semicolons
 * (Romanian Excel locale splits on ";").
 */
export async function GET(request: Request) {
  const session = await getSession();
  if (!session || (session.role !== "STAFF" && session.role !== "OWNER")) {
    return NextResponse.redirect(new URL("/admin/login", request.url));
  }

  const url = new URL(request.url);
  const luna = url.searchParams.get("luna") ?? "";
  const m = /^(\d{4})-(\d{2})$/.exec(luna);
  const now = new Date();
  const year = m ? Number(m[1]) : now.getFullYear();
  const month = m ? Number(m[2]) - 1 : now.getMonth();
  const from = new Date(year, month, 1);
  const to = new Date(year, month + 1, 1);

  const orders = await db.order.findMany({
    where: { createdAt: { gte: from, lt: to } },
    orderBy: { createdAt: "asc" },
    include: { items: true },
  });

  const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const lei = (bani: number) => (bani / 100).toFixed(2).replace(".", ",");
  const rows = [
    [
      "Data", "Comanda", "Status", "Plata", "Status plata", "Client", "Email", "Telefon",
      "Tip facturare", "CUI", "Produse", "Subtotal (lei)", "Reducere (lei)", "Livrare (lei)",
      "Taxa ramburs (lei)", "Total (lei)",
    ].join(";"),
    ...orders.map((o) =>
      [
        new Date(o.createdAt).toLocaleString("ro-RO"),
        o.code,
        o.orderStatus,
        o.paymentMethod,
        o.paymentStatus,
        esc(`${o.firstName} ${o.lastName}`),
        o.email,
        o.phone,
        o.billingType,
        o.companyCui ? `RO${o.companyCui}` : "",
        esc(o.items.map((i) => `${i.quantity}x ${i.titleSnapshot}`).join(" | ")),
        lei(o.subtotalBani),
        lei(o.discountBani),
        lei(o.shippingBani),
        lei(o.codFeeBani),
        lei(o.totalBani),
      ].join(";"),
    ),
  ];

  const monthLabel = `${year}-${String(month + 1).padStart(2, "0")}`;
  return new NextResponse("﻿" + rows.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="comenzi-${monthLabel}.csv"`,
    },
  });
}
