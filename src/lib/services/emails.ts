import { site } from "@/config/site";
import { getEmailProvider } from "@/lib/email";
import { formatBani } from "@/lib/domain/money";
import { escapeHtml } from "@/lib/domain/html";
import { issueSetPasswordToken } from "@/lib/services/accounts";
import { db } from "@/lib/db";

/**
 * Transactional emails (Romanian, inline-styled). Demo mode journals them
 * into EmailLog; go-live only swaps the provider.
 */

interface OrderForEmail {
  code: string;
  email: string;
  firstName: string;
  paymentMethod: string;
  totalBani: number;
  items: Array<{ titleSnapshot: string; variantSnapshot: string; quantity: number; unitPriceBani: number }>;
}

const baseUrl = () => process.env.APP_URL ?? "http://localhost:3005";

function layout(inner: string): string {
  return `<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#1a1a1a">
    <h2 style="color:#0a0a0b">${site.name}</h2>
    ${inner}
    <p style="font-size:12px;color:#888;margin-top:24px">${site.name} · ${site.phone} · ${site.address.city}</p>
  </div>`;
}

export async function sendOrderConfirmation(order: OrderForEmail): Promise<void> {
  const rows = order.items
    .map(
      (i) =>
        `<tr><td style="padding:4px 8px">${i.quantity} × ${i.titleSnapshot}${
          i.variantSnapshot ? ` (${i.variantSnapshot})` : ""
        }</td><td style="padding:4px 8px;text-align:right">${formatBani(i.unitPriceBani * i.quantity)}</td></tr>`,
    )
    .join("");

  const orderUrl = `${baseUrl()}/comanda/${order.code}?email=${encodeURIComponent(order.email)}`;
  const invoiceUrl = `${baseUrl()}/factura/${order.code}?email=${encodeURIComponent(order.email)}`;

  // The signature move: guests get a one-click "create your account"
  // button that reuses the data they already typed at checkout.
  const existingUser = await db.user.findUnique({ where: { email: order.email } });
  let accountBlock: string;
  if (existingUser?.passwordHash) {
    accountBlock = `<p><a href="${baseUrl()}/cont" style="color:#557700">Vezi comanda în contul tău →</a></p>`;
  } else {
    const token = await issueSetPasswordToken(order.email, order.code);
    const createUrl = `${baseUrl()}/cont/seteaza-parola?token=${encodeURIComponent(token)}`;
    accountBlock = `<div style="background:#f4f8e8;border:1px solid #ccdd88;border-radius:8px;padding:12px;margin-top:16px">
      <p style="margin:0 0 8px"><strong>Vrei să-ți urmărești comanda mai ușor?</strong><br>
      Creează-ți cont cu un singur click — folosim datele deja completate, tu doar îți alegi parola.</p>
      <a href="${createUrl}" style="display:inline-block;background:#a4cc00;color:#0a0a0b;padding:10px 16px;border-radius:6px;text-decoration:none;font-weight:bold">Creează-ți cont</a>
      <p style="margin:8px 0 0;font-size:11px;color:#777">Linkul este valabil 72 de ore.</p>
    </div>`;
  }

  await getEmailProvider().send({
    to: order.email,
    subject: `Comanda ${order.code} a fost înregistrată — ${site.name}`,
    html: layout(`
      <p>Salut, ${order.firstName}!</p>
      <p>Îți mulțumim pentru comandă. Am înregistrat-o cu numărul <strong>${order.code}</strong>.</p>
      <table style="width:100%;border-collapse:collapse;background:#fafafa;border-radius:8px">${rows}
        <tr><td style="padding:8px;font-weight:bold;border-top:1px solid #ddd">Total${
          order.paymentMethod === "RAMBURS" ? " (de plătit la livrare)" : ""
        }</td><td style="padding:8px;text-align:right;font-weight:bold;border-top:1px solid #ddd">${formatBani(order.totalBani)}</td></tr>
      </table>
      <p><a href="${orderUrl}" style="color:#557700">Vezi statusul comenzii →</a><br>
      <a href="${invoiceUrl}" style="color:#557700">Vezi / descarcă factura →</a></p>
      ${accountBlock}
    `),
  });
}

/** Status-change emails: confirmed / shipped (with AWB + tracking). */
export async function sendOrderStatusEmail(order: {
  code: string;
  email: string;
  firstName: string;
  orderStatus: string;
  shippingMethod: string;
  awbNumber?: string;
  awbCourier?: string;
}): Promise<void> {
  const orderUrl = `${baseUrl()}/comanda/${order.code}?email=${encodeURIComponent(order.email)}`;
  let subject = "";
  let body = "";

  if (order.orderStatus === "CONFIRMATA") {
    subject = `Comanda ${order.code} a fost confirmată`;
    body = `<p>Salut, ${order.firstName}! Comanda ta <strong>${order.code}</strong> a fost confirmată și intră în pregătire.</p>`;
  } else if (order.orderStatus === "EXPEDIATA") {
    subject =
      order.shippingMethod === "RIDICARE_MAGAZIN"
        ? `Comanda ${order.code} te așteaptă la magazin 🏬`
        : `Comanda ${order.code} a fost expediată 📦`;
    const tracking =
      order.awbNumber
        ? `<p>AWB: <strong>${order.awbNumber}</strong>${order.awbCourier ? ` (${order.awbCourier})` : ""} — cu el poți urmări coletul pe site-ul curierului.</p>`
        : "";
    body =
      order.shippingMethod === "RIDICARE_MAGAZIN"
        ? `<p>Salut, ${order.firstName}! Comanda ta <strong>${order.code}</strong> este pregătită — te așteptăm la magazin să o ridici.</p>`
        : `<p>Salut, ${order.firstName}! Comanda ta <strong>${order.code}</strong> a plecat spre tine.</p>${tracking}`;
  } else {
    return; // other statuses have their own flows (delivery → review request)
  }

  await getEmailProvider().send({
    to: order.email,
    subject,
    html: layout(`${body}<p><a href="${orderUrl}" style="color:#557700">Vezi statusul comenzii →</a></p>`),
  });
}

/** Failed card payment → one-click retry link (payment recovery). */
export async function sendPaymentRecoveryEmail(order: {
  code: string;
  email: string;
  firstName: string;
  totalBani: number;
}): Promise<void> {
  // The retry link must match the ACTIVE gateway: the demo simulator in
  // demo mode, the customer's order page (where they can restart the real
  // payment) once Netopia is live — never a dead demo link to real buyers.
  const { getPaymentProvider } = await import("@/lib/payments");
  const payUrl = getPaymentProvider().isDemo
    ? `${baseUrl()}/checkout/plata-demo?code=${encodeURIComponent(order.code)}&email=${encodeURIComponent(order.email)}`
    : `${baseUrl()}/comanda/${encodeURIComponent(order.code)}?email=${encodeURIComponent(order.email)}`;
  await getEmailProvider().send({
    to: order.email,
    subject: `Plata pentru comanda ${order.code} nu a reușit — poți reîncerca`,
    html: layout(`
      <p>Salut, ${escapeHtml(order.firstName)}! Plata cu cardul pentru comanda <strong>${order.code}</strong> (${formatBani(order.totalBani)}) nu a reușit.</p>
      <p>Comanda ta este păstrată — poți relua plata de aici:</p>
      <p><a href="${payUrl}" style="display:inline-block;background:#a4cc00;color:#0a0a0b;padding:10px 16px;border-radius:6px;text-decoration:none;font-weight:bold">Reîncearcă plata</a></p>
      <p style="font-size:12px;color:#777">Sau răspunde la acest email / sună-ne la ${site.phone} și o trecem pe plată la livrare.</p>
    `),
  });
}

export async function sendAdminNewOrderNotification(order: OrderForEmail): Promise<void> {
  await getEmailProvider().send({
    to: site.email,
    subject: `Comandă nouă ${order.code} — ${formatBani(order.totalBani)}`,
    html: layout(
      `<p>Comandă nouă <strong>${order.code}</strong> de la ${order.firstName} (${order.email}), total ${formatBani(order.totalBani)}, plată ${order.paymentMethod === "RAMBURS" ? "ramburs" : "card"}.</p>`,
    ),
  });
}
