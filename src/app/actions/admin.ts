"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { audit, requireOwner, requireStaff } from "@/lib/auth/admin";
import { createSession } from "@/lib/auth/session";
import { verifyLogin } from "@/lib/services/accounts";
import { transitionOrder } from "@/lib/services/orders";
import { saveShippingConfig } from "@/lib/services/settings";
import { saveProductImage } from "@/lib/uploads";
import { ORDER_STATUSES, type OrderStatus } from "@/lib/domain/order-status";
import type { AuthState } from "@/app/actions/auth";

/** Admin server actions — thin: guard → Zod → service → audit → revalidate. */

// ── login (separate surface from the shopper login) ──────────────────
export async function adminLoginAction(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");
  const user = await verifyLogin(email, password);
  if (!user || (user.role !== "STAFF" && user.role !== "OWNER")) {
    return { error: "Date de autentificare greșite." };
  }
  await createSession({ uid: user.id, role: user.role as "STAFF" | "OWNER" });
  redirect("/admin");
}

// ── orders ────────────────────────────────────────────────────────────
const transitionSchema = z.object({
  orderId: z.string().min(1),
  from: z.enum(ORDER_STATUSES),
  to: z.enum(ORDER_STATUSES),
});

export async function orderTransitionAction(formData: FormData): Promise<void> {
  const session = await requireStaff();
  const parsed = transitionSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return;
  const { orderId, from, to } = parsed.data;
  try {
    const res = await transitionOrder(orderId, from as OrderStatus, to as OrderStatus);
    if (res.changed) {
      const order = await db.order.findUnique({ where: { id: orderId } });
      await audit(session, "order.transition", order?.code ?? orderId, `${from} → ${to}`);
      // Fiscal invoice on confirmation (best-effort + idempotent; demo
      // series "DEMO" locally, Oblio + e-Factura once keys exist).
      if (order && to === "CONFIRMATA") {
        try {
          const { ensureInvoiceForOrder } = await import("@/lib/services/invoices");
          await ensureInvoiceForOrder(orderId);
        } catch (err) {
          console.error("[admin] invoice issuing failed:", err);
        }
      }
      // Customer status emails (best-effort, outside the transition).
      if (order && (to === "CONFIRMATA" || to === "EXPEDIATA")) {
        try {
          const { sendOrderStatusEmail } = await import("@/lib/services/emails");
          await sendOrderStatusEmail({ ...order, orderStatus: to });
        } catch (err) {
          console.error("[admin] status email failed:", err);
        }
      }
      // Post-delivery: invite the customer to leave a review (best-effort).
      if (to === "LIVRATA" && order) {
        try {
          const { getEmailProvider } = await import("@/lib/email");
          await getEmailProvider().send({
            to: order.email,
            subject: `Cum a fost comanda ${order.code}? Lasă-ne o părere`,
            html: `<p>Salut, ${order.firstName}! Comanda ta a fost livrată. Dacă ai un minut, o recenzie ne ajută enorm — pe pagina produsului sau pe Google. Mulțumim! — Nexus GSM</p>`,
          });
        } catch (err) {
          console.error("[admin] review-request email failed:", err);
        }
      }
    }
  } catch (err) {
    console.error("[admin] transition failed:", err);
  }
  revalidatePath("/admin/comenzi");
  revalidatePath(`/admin/comenzi/${orderId}`);
}

export async function orderMarkPaidAction(formData: FormData): Promise<void> {
  const session = await requireStaff();
  const orderId = String(formData.get("orderId") ?? "");
  if (!orderId) return;
  // Ramburs cash collected at delivery — guarded, one-way.
  const res = await db.order.updateMany({
    where: { id: orderId, paymentMethod: "RAMBURS", paymentStatus: "IN_ASTEPTARE" },
    data: { paymentStatus: "PLATITA" },
  });
  if (res.count > 0) {
    const order = await db.order.findUnique({ where: { id: orderId } });
    await audit(session, "order.markPaid", order?.code ?? orderId, "ramburs încasat");
  }
  revalidatePath(`/admin/comenzi/${orderId}`);
}

const awbSchema = z.object({
  orderId: z.string().min(1),
  awbCourier: z.string().trim().max(40).default(""),
  awbNumber: z.string().trim().max(40).default(""),
});

export async function orderAwbAction(formData: FormData): Promise<void> {
  const session = await requireStaff();
  const parsed = awbSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return;
  const { orderId, awbCourier, awbNumber } = parsed.data;
  await db.order.update({ where: { id: orderId }, data: { awbCourier, awbNumber } });
  await audit(session, "order.awb", orderId, `${awbCourier} ${awbNumber}`);
  revalidatePath(`/admin/comenzi/${orderId}`);
}

/** Re-send the payment link for a failed card payment. */
export async function orderPaymentRecoveryAction(formData: FormData): Promise<void> {
  const session = await requireStaff();
  const orderId = String(formData.get("orderId") ?? "");
  if (!orderId) return;
  const order = await db.order.findUnique({ where: { id: orderId } });
  if (!order || order.paymentMethod !== "CARD" || order.paymentStatus !== "ESUATA") return;
  const { sendPaymentRecoveryEmail } = await import("@/lib/services/emails");
  await sendPaymentRecoveryEmail(order);
  await audit(session, "order.paymentRecovery", order.code);
  revalidatePath(`/admin/comenzi/${orderId}`);
}

export async function orderNoteAction(formData: FormData): Promise<void> {
  const session = await requireStaff();
  const orderId = String(formData.get("orderId") ?? "");
  const note = String(formData.get("internalNote") ?? "").slice(0, 1000);
  if (!orderId) return;
  await db.order.update({ where: { id: orderId }, data: { internalNote: note } });
  await audit(session, "order.note", orderId);
  revalidatePath(`/admin/comenzi/${orderId}`);
}

// ── products ──────────────────────────────────────────────────────────
const productSchema = z.object({
  productId: z.string().min(1),
  title: z.string().trim().min(2),
  description: z.string().trim().min(2),
  brand: z.string().trim().min(1),
  status: z.enum(["DRAFT", "ACTIV", "ARHIVAT"]),
  warrantyMonths: z.coerce.number().int().min(0).max(60),
});

export async function productUpdateAction(formData: FormData): Promise<void> {
  const session = await requireStaff();
  const parsed = productSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return;
  const { productId, ...data } = parsed.data;
  await db.product.update({ where: { id: productId }, data });
  await audit(session, "product.update", data.title);
  revalidatePath("/admin/produse");
  revalidatePath(`/admin/produse/${productId}`);
}

const variantPriceSchema = z.object({
  variantId: z.string().min(1),
  priceLei: z.coerce.number().min(0).max(1_000_000),
  compareAtLei: z.coerce.number().min(0).max(1_000_000).optional(),
});

export async function variantPriceAction(formData: FormData): Promise<void> {
  const session = await requireStaff();
  const raw = Object.fromEntries(formData);
  if (raw.compareAtLei === "") delete raw.compareAtLei;
  const parsed = variantPriceSchema.safeParse(raw);
  if (!parsed.success) return;
  const priceBani = Math.round(parsed.data.priceLei * 100);
  const compareAtBani =
    parsed.data.compareAtLei != null ? Math.round(parsed.data.compareAtLei * 100) : null;
  const variant = await db.variant.update({
    where: { id: parsed.data.variantId },
    data: { priceBani, compareAtBani },
  });
  // Journal the price for Omnibus reference computations.
  await db.priceHistory.create({ data: { variantId: variant.id, priceBani } });
  await audit(session, "variant.price", variant.sku, `${priceBani} bani`);
  revalidatePath(`/admin/produse`);
}

const stockAdjustSchema = z.object({
  variantId: z.string().min(1),
  delta: z.coerce.number().int().min(-1000).max(1000),
  reason: z.string().trim().min(3, "Motivul este obligatoriu"),
});

export async function stockAdjustAction(formData: FormData): Promise<void> {
  const session = await requireStaff();
  const parsed = stockAdjustSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success || parsed.data.delta === 0) return;
  const { variantId, delta, reason } = parsed.data;
  await db.$transaction(async (tx) => {
    // Guarded: stock can never go negative through an adjustment.
    const res = await tx.variant.updateMany({
      where: { id: variantId, ...(delta < 0 ? { stock: { gte: -delta } } : {}) },
      data: { stock: { increment: delta } },
    });
    if (res.count === 0) return;
    await tx.stockAdjustment.create({
      data: { variantId, delta, reason, byUserId: session.uid },
    });
  });
  await audit(session, "stock.adjust", variantId, `${delta > 0 ? "+" : ""}${delta}: ${reason}`);
  revalidatePath("/admin/produse");
}

const imeiSchema = z.object({
  variantId: z.string().min(1),
  imei: z.string().trim().regex(/^\d{14,16}$/, "IMEI = 14-16 cifre"),
  batteryPct: z.coerce.number().int().min(1).max(100).optional(),
});

export async function stockUnitAddAction(formData: FormData): Promise<void> {
  const session = await requireStaff();
  const raw = Object.fromEntries(formData);
  if (raw.batteryPct === "") delete raw.batteryPct;
  const parsed = imeiSchema.safeParse(raw);
  if (!parsed.success) return;
  try {
    await db.$transaction(async (tx) => {
      await tx.stockUnit.create({
        data: {
          variantId: parsed.data.variantId,
          imei: parsed.data.imei,
          batteryPct: parsed.data.batteryPct ?? null,
        },
      });
      await tx.variant.update({
        where: { id: parsed.data.variantId },
        data: { stock: { increment: 1 } },
      });
      await tx.stockAdjustment.create({
        data: {
          variantId: parsed.data.variantId,
          delta: 1,
          reason: `recepție IMEI ${parsed.data.imei}`,
          byUserId: session.uid,
        },
      });
    });
    await audit(session, "stock.imeiAdd", parsed.data.imei);
  } catch {
    // duplicate IMEI — unique constraint; the page re-render shows reality
  }
  revalidatePath("/admin/produse");
}

export async function imageUploadAction(formData: FormData): Promise<void> {
  const session = await requireStaff();
  const productId = String(formData.get("productId") ?? "");
  const file = formData.get("image");
  if (!productId || !(file instanceof File) || file.size === 0) return;
  try {
    const { url } = await saveProductImage(file);
    const count = await db.productImage.count({ where: { productId } });
    await db.productImage.create({
      data: { productId, url, sortOrder: count, alt: "" },
    });
    await audit(session, "product.imageUpload", productId, url);
  } catch (err) {
    console.error("[admin] upload failed:", err);
  }
  revalidatePath(`/admin/produse/${productId}`);
}

export async function imageDeleteAction(formData: FormData): Promise<void> {
  const session = await requireStaff();
  const imageId = String(formData.get("imageId") ?? "");
  if (!imageId) return;
  const img = await db.productImage.delete({ where: { id: imageId } });
  await audit(session, "product.imageDelete", img.productId, img.url);
  revalidatePath(`/admin/produse/${img.productId}`);
}

// ── coupons ───────────────────────────────────────────────────────────
const couponSchema = z.object({
  code: z.string().trim().min(3).max(30),
  type: z.enum(["PROCENT", "SUMA_FIXA"]),
  value: z.coerce.number().int().min(1),
  minLei: z.coerce.number().min(0).default(0),
  maxUses: z.coerce.number().int().min(1).optional(),
  expiresAt: z.string().optional(),
});

export async function couponCreateAction(formData: FormData): Promise<void> {
  const session = await requireStaff();
  const raw = Object.fromEntries(formData);
  if (raw.maxUses === "") delete raw.maxUses;
  if (raw.expiresAt === "") delete raw.expiresAt;
  const parsed = couponSchema.safeParse(raw);
  if (!parsed.success) return;
  const { normalizeCouponCode } = await import("@/lib/domain/coupon");
  const code = normalizeCouponCode(parsed.data.code);
  // Percent caps at 90 (domain rule); fixed amounts arrive in lei → bani.
  const value =
    parsed.data.type === "PROCENT"
      ? Math.min(parsed.data.value, 90)
      : Math.round(parsed.data.value * 100);
  try {
    await db.coupon.create({
      data: {
        code,
        type: parsed.data.type,
        value,
        minSubtotalBani: Math.round(parsed.data.minLei * 100),
        maxUses: parsed.data.maxUses ?? null,
        // A coupon dated "20.07" is valid THROUGH the whole 20th: bare
        // "YYYY-MM-DD" parses as UTC-midnight (dies ~03:00 RO time), so
        // pin it to end-of-day local instead.
        expiresAt: parsed.data.expiresAt
          ? new Date(`${parsed.data.expiresAt}T23:59:59`)
          : null,
      },
    });
    await audit(session, "coupon.create", code);
  } catch {
    // duplicate code — the list re-render shows the existing one
  }
  revalidatePath("/admin/reduceri");
}

export async function couponToggleAction(formData: FormData): Promise<void> {
  const session = await requireStaff();
  const couponId = String(formData.get("couponId") ?? "");
  if (!couponId) return;
  const coupon = await db.coupon.findUnique({ where: { id: couponId } });
  if (!coupon) return;
  await db.coupon.update({ where: { id: couponId }, data: { active: !coupon.active } });
  await audit(session, "coupon.toggle", coupon.code, coupon.active ? "oprit" : "activat");
  revalidatePath("/admin/reduceri");
}

// ── variant CRUD ──────────────────────────────────────────────────────
const variantCreateSchema = z.object({
  productId: z.string().min(1),
  storageGb: z.coerce.number().int().min(1).max(4096).optional(),
  color: z.string().trim().max(40).default(""),
  condition: z.enum(["NOU", "SWAP", "SH", "REFURBISHED"]).default("NOU"),
  grade: z.enum(["A_PLUS", "A", "B", "C"]).optional(),
  batteryPct: z.coerce.number().int().min(1).max(100).optional(),
  priceLei: z.coerce.number().min(0.01).max(1_000_000),
  stock: z.coerce.number().int().min(0).max(10000).default(0),
});

export async function variantCreateAction(formData: FormData): Promise<void> {
  const session = await requireStaff();
  const raw = Object.fromEntries(formData);
  for (const k of ["storageGb", "grade", "batteryPct"]) if (raw[k] === "") delete raw[k];
  const parsed = variantCreateSchema.safeParse(raw);
  if (!parsed.success) return;
  const d = parsed.data;
  const product = await db.product.findUnique({ where: { id: d.productId } });
  if (!product) return;
  const skuBase = [product.slug, d.storageGb, d.color ? slugify(d.color) : "", d.condition, d.grade ?? ""]
    .filter(Boolean).join("-").toUpperCase().slice(0, 60);
  let sku = skuBase;
  let i = 2;
  while (await db.variant.findUnique({ where: { sku }, select: { id: true } })) sku = `${skuBase}-${i++}`;
  const priceBani = Math.round(d.priceLei * 100);
  await db.variant.create({
    data: {
      productId: d.productId,
      sku,
      priceBani,
      stock: product.isPhone ? 0 : d.stock,
      storageGb: d.storageGb ?? null,
      color: d.color || null,
      condition: d.condition,
      grade: d.grade ?? null,
      batteryPct: d.batteryPct ?? null,
      priceHistory: { create: [{ priceBani }] },
    },
  });
  await audit(session, "variant.create", sku);
  revalidatePath(`/admin/produse/${d.productId}`);
}

/** Variants referenced by any order are history — they can only be zeroed, never deleted. */
export async function variantDeleteAction(formData: FormData): Promise<void> {
  const session = await requireStaff();
  const variantId = String(formData.get("variantId") ?? "");
  if (!variantId) return;
  const variant = await db.variant.findUnique({
    where: { id: variantId },
    include: { _count: { select: { orderItems: true, cartItems: true } }, product: true },
  });
  if (!variant || variant._count.orderItems > 0) return;
  await db.cartItem.deleteMany({ where: { variantId } });
  await db.variant.delete({ where: { id: variantId } }); // stockUnits/history cascade
  await audit(session, "variant.delete", variant.sku);
  revalidatePath(`/admin/produse/${variant.productId}`);
}

/** A product with sold history can only be archived; clean drafts can go. */
export async function productDeleteAction(formData: FormData): Promise<void> {
  const session = await requireStaff();
  const productId = String(formData.get("productId") ?? "");
  if (!productId) return;
  const sold = await db.orderItem.count({ where: { variant: { productId } } });
  if (sold > 0) return; // archive is the correct path — UI explains this
  const product = await db.product.delete({ where: { id: productId } });
  await audit(session, "product.delete", product.title);
  revalidatePath("/admin/produse");
  redirect("/admin/produse");
}

// ── device models & compatibility ─────────────────────────────────────
export async function deviceModelCreateAction(formData: FormData): Promise<void> {
  const session = await requireStaff();
  const brand = String(formData.get("brand") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const productId = String(formData.get("productId") ?? "");
  if (brand.length < 2 || name.length < 2) return;
  try {
    await db.deviceModel.create({ data: { brand, name, slug: slugify(`${brand} ${name}`) } });
    await audit(session, "deviceModel.create", `${brand} ${name}`);
  } catch {
    // duplicate — fine, it exists
  }
  revalidatePath(productId ? `/admin/produse/${productId}` : "/admin/produse");
}

export async function productModelLinkAction(formData: FormData): Promise<void> {
  const session = await requireStaff();
  const productId = String(formData.get("productId") ?? "");
  const deviceModelId = String(formData.get("deviceModelId") ?? "");
  if (!productId) return;
  await db.product.update({
    where: { id: productId },
    data: { deviceModelId: deviceModelId || null },
  });
  await audit(session, "product.modelLink", productId, deviceModelId || "none");
  revalidatePath(`/admin/produse/${productId}`);
}

export async function compatibilityToggleAction(formData: FormData): Promise<void> {
  const session = await requireStaff();
  const productId = String(formData.get("productId") ?? "");
  const deviceModelId = String(formData.get("deviceModelId") ?? "");
  if (!productId || !deviceModelId) return;
  const key = { productId_deviceModelId: { productId, deviceModelId } };
  const existing = await db.accessoryCompatibility.findUnique({ where: key });
  if (existing) {
    await db.accessoryCompatibility.delete({ where: key });
  } else {
    await db.accessoryCompatibility.create({ data: { productId, deviceModelId } });
  }
  await audit(session, "product.compatibility", productId, deviceModelId);
  revalidatePath(`/admin/produse/${productId}`);
}

// ── categories ────────────────────────────────────────────────────────
export async function categoryCreateAction(formData: FormData): Promise<void> {
  const session = await requireStaff();
  const name = String(formData.get("name") ?? "").trim();
  const parentId = String(formData.get("parentId") ?? "");
  if (name.length < 2) return;
  const slug = slugify(name);
  try {
    await db.category.create({
      data: { name, slug, parentId: parentId || null, sortOrder: 99 },
    });
    await audit(session, "category.create", name);
  } catch {
    // duplicate slug
  }
  revalidatePath("/admin/categorii");
}

export async function categoryRenameAction(formData: FormData): Promise<void> {
  const session = await requireStaff();
  const categoryId = String(formData.get("categoryId") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  if (!categoryId || name.length < 2) return;
  await db.category.update({ where: { id: categoryId }, data: { name } });
  await audit(session, "category.rename", name);
  revalidatePath("/admin/categorii");
}

export async function categoryDeleteAction(formData: FormData): Promise<void> {
  const session = await requireStaff();
  const categoryId = String(formData.get("categoryId") ?? "");
  if (!categoryId) return;
  const counts = await db.category.findUnique({
    where: { id: categoryId },
    include: { _count: { select: { products: true, children: true } } },
  });
  if (!counts || counts._count.products > 0 || counts._count.children > 0) return; // only empty leaves
  await db.category.delete({ where: { id: categoryId } });
  await audit(session, "category.delete", counts.name);
  revalidatePath("/admin/categorii");
}

// ── create + duplicate product ────────────────────────────────────────
const productCreateSchema = z.object({
  title: z.string().trim().min(2),
  brand: z.string().trim().min(1),
  categoryId: z.string().min(1),
  priceLei: z.coerce.number().min(0.01).max(1_000_000),
  stock: z.coerce.number().int().min(0).max(10000),
  warrantyMonths: z.coerce.number().int().min(0).max(60).default(24),
  isPhone: z.coerce.boolean().default(false),
  description: z.string().trim().min(2),
});

async function uniqueSlug(base: string): Promise<string> {
  let slug = slugify(base);
  let i = 2;
  while (await db.product.findUnique({ where: { slug }, select: { id: true } })) {
    slug = `${slugify(base)}-${i++}`;
  }
  return slug;
}

export async function productCreateAction(formData: FormData): Promise<void> {
  const session = await requireStaff();
  const raw = Object.fromEntries(formData);
  const parsed = productCreateSchema.safeParse(raw);
  if (!parsed.success) return;
  const d = parsed.data;
  const slug = await uniqueSlug(d.title);
  const priceBani = Math.round(d.priceLei * 100);
  const product = await db.product.create({
    data: {
      title: d.title,
      slug,
      description: d.description,
      brand: d.brand,
      status: "DRAFT",
      warrantyMonths: d.warrantyMonths,
      isPhone: d.isPhone,
      categoryId: d.categoryId,
      variants: {
        create: [{
          sku: slug.toUpperCase().slice(0, 40),
          priceBani,
          // Phones get stock through IMEI intake, not a raw number.
          stock: d.isPhone ? 0 : d.stock,
          priceHistory: { create: [{ priceBani }] },
        }],
      },
    },
  });
  await audit(session, "product.create", d.title);
  revalidatePath("/admin/produse");
  redirect(`/admin/produse/${product.id}`);
}

/** Duplicate = the 30-second way to add "same phone, other color". */
export async function productDuplicateAction(formData: FormData): Promise<void> {
  const session = await requireStaff();
  const productId = String(formData.get("productId") ?? "");
  if (!productId) return;
  const src = await db.product.findUnique({
    where: { id: productId },
    include: { variants: true, images: true, compatibleWith: true },
  });
  if (!src) return;
  const title = `${src.title} (copie)`;
  const slug = await uniqueSlug(title);
  const copy = await db.product.create({
    data: {
      title,
      slug,
      description: src.description,
      brand: src.brand,
      status: "DRAFT", // duplicates never go live unreviewed
      warrantyMonths: src.warrantyMonths,
      isPhone: src.isPhone,
      categoryId: src.categoryId,
      deviceModelId: src.deviceModelId,
      images: {
        create: src.images.map((im) => ({ url: im.url, alt: im.alt, sortOrder: im.sortOrder })),
      },
      variants: {
        create: src.variants.map((v, i) => ({
          sku: `${slug.toUpperCase().slice(0, 34)}-${i + 1}`,
          priceBani: v.priceBani,
          compareAtBani: v.compareAtBani,
          stock: 0, // stock is per-physical-goods: the copy starts empty
          storageGb: v.storageGb,
          color: v.color,
          condition: v.condition,
          grade: v.grade,
          batteryPct: v.batteryPct,
          priceHistory: { create: [{ priceBani: v.priceBani }] },
        })),
      },
      compatibleWith: {
        create: src.compatibleWith.map((c) => ({ deviceModelId: c.deviceModelId })),
      },
    },
  });
  await audit(session, "product.duplicate", src.title);
  revalidatePath("/admin/produse");
  redirect(`/admin/produse/${copy.id}`);
}

// ── CSV product import ────────────────────────────────────────────────
// Format: titlu,marca,categorie_slug,pret_lei,stoc,descriere
// New products land as DRAFT so nothing goes live unreviewed.
function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else inQuotes = !inQuotes;
    } else if (ch === "," && !inQuotes) {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  out.push(cur);
  return out.map((s) => s.trim());
}

const slugify = (s: string) =>
  s.toLowerCase()
    .replace(/ă/g, "a").replace(/â/g, "a").replace(/î/g, "i").replace(/ș/g, "s").replace(/ț/g, "t")
    .replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

export async function csvImportAction(formData: FormData): Promise<void> {
  const session = await requireStaff();
  const file = formData.get("csv");
  if (!(file instanceof File) || file.size === 0 || file.size > 2 * 1024 * 1024) return;
  const text = await file.text();
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  let created = 0;
  let skipped = 0;

  for (const line of lines) {
    const [title, brand, categorySlug, priceLei, stock, description = ""] = parseCsvLine(line);
    const price = Number.parseFloat(priceLei);
    const stockNum = Number.parseInt(stock, 10);
    if (!title || title.toLowerCase() === "titlu" || !brand || !Number.isFinite(price) || price <= 0) {
      skipped++;
      continue;
    }
    const category = await db.category.findUnique({ where: { slug: categorySlug } });
    if (!category) {
      skipped++;
      continue;
    }
    const slug = slugify(title);
    const exists = await db.product.findUnique({ where: { slug } });
    if (exists) {
      skipped++;
      continue;
    }
    await db.product.create({
      data: {
        title,
        slug,
        description: description || title,
        brand,
        status: "DRAFT",
        categoryId: category.id,
        variants: {
          create: [{
            sku: slug.toUpperCase().slice(0, 40),
            priceBani: Math.round(price * 100),
            stock: Number.isInteger(stockNum) && stockNum >= 0 ? stockNum : 0,
            priceHistory: { create: [{ priceBani: Math.round(price * 100) }] },
          }],
        },
      },
    });
    created++;
  }
  await audit(session, "products.csvImport", "", `${created} create, ${skipped} sărite`);
  revalidatePath("/admin/produse");
}

// ── settings (owner only) ─────────────────────────────────────────────
const shippingSchema = z.object({
  courierLei: z.coerce.number().min(0).max(1000),
  easyboxLei: z.coerce.number().min(0).max(1000),
  freeThresholdLei: z.coerce.number().min(0).max(100000),
  codFeeLei: z.coerce.number().min(0).max(1000),
});

export async function shippingSettingsAction(formData: FormData): Promise<void> {
  const session = await requireOwner();
  const parsed = shippingSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return;
  await saveShippingConfig({
    courierBani: Math.round(parsed.data.courierLei * 100),
    easyboxBani: Math.round(parsed.data.easyboxLei * 100),
    freeShippingThresholdBani: Math.round(parsed.data.freeThresholdLei * 100),
    codFeeBani: Math.round(parsed.data.codFeeLei * 100),
  });
  await audit(session, "settings.shipping", "", JSON.stringify(parsed.data));
  revalidatePath("/admin/setari");
}
