"use client";

import { useActionState, useState } from "react";
import {
  placeOrderAction,
  lookupCuiAction,
  checkCouponAction,
  type CheckoutActionState,
  type CuiLookupState,
  type CouponCheckState,
} from "@/app/actions/checkout";
import { formatBani } from "@/lib/domain/money";
import type { ShippingConfig } from "@/lib/domain/cart";

/**
 * Single-page checkout form. Validation happens twice: lightweight here
 * (required fields, toggles) and authoritatively on the server (Zod +
 * re-priced totals). This component never computes money — the summary
 * values arrive from the server-rendered parent.
 */

const inputCls =
  "w-full rounded-md border border-paper/15 bg-ink px-3 py-2 text-sm text-paper placeholder:text-paper/30 focus:border-volt focus:outline-none";
const labelCls = "block text-xs font-semibold text-paper/60 mb-1";

function FieldError({ errors, name }: { errors?: Record<string, string[]>; name: string }) {
  const msg = errors?.[name]?.[0];
  if (!msg) return null;
  return <p className="mt-1 text-xs text-danger">{msg}</p>;
}

export interface CheckoutPrefill {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  shipStreet: string;
  shipCity: string;
  shipCounty: string;
  shipZip: string;
}

export function CheckoutForm({
  subtotalBani,
  config,
  prefill,
}: {
  subtotalBani: number;
  config: ShippingConfig;
  prefill: CheckoutPrefill | null;
}) {
  const [state, formAction, pending] = useActionState<CheckoutActionState, FormData>(
    placeOrderAction,
    { ok: true },
  );
  const [cuiState, cuiAction, cuiPending] = useActionState<CuiLookupState, FormData>(
    lookupCuiAction,
    { status: "idle" },
  );
  const [couponState, couponAction, couponPending] = useActionState<CouponCheckState, FormData>(
    checkCouponAction,
    { status: "idle" },
  );

  const [shipping, setShipping] = useState<"CURIER" | "EASYBOX" | "RIDICARE_MAGAZIN">("CURIER");
  const [payment, setPayment] = useState<"RAMBURS" | "CARD">("RAMBURS");
  const [billing, setBilling] = useState<"PF" | "PJ">("PF");

  const cfg = config;
  const freeShipping = subtotalBani >= cfg.freeShippingThresholdBani;
  const shippingBani =
    shipping === "RIDICARE_MAGAZIN" ? 0
    : freeShipping ? 0
    : shipping === "CURIER" ? cfg.courierBani
    : cfg.easyboxBani;
  const codFeeBani = payment === "RAMBURS" && shipping === "CURIER" ? cfg.codFeeBani : 0;
  const effectivePayment = shipping === "EASYBOX" ? "CARD" : payment;

  return (
    <form action={formAction} className="grid gap-8 lg:grid-cols-[1fr_360px]">
      <div className="space-y-8">
        {/* Contact */}
        <section>
          <h2 className="font-display text-lg font-bold text-paper">1. Date de contact</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div>
              <label className={labelCls}>Prenume *</label>
              <input name="firstName" defaultValue={prefill?.firstName ?? ""} className={inputCls} placeholder="Ion" />
              <FieldError errors={state.fieldErrors} name="firstName" />
            </div>
            <div>
              <label className={labelCls}>Nume *</label>
              <input name="lastName" defaultValue={prefill?.lastName ?? ""} className={inputCls} placeholder="Popescu" />
              <FieldError errors={state.fieldErrors} name="lastName" />
            </div>
            <div>
              <label className={labelCls}>Email *</label>
              <input name="email" type="email" defaultValue={prefill?.email ?? ""} className={inputCls} placeholder="ion@email.ro" />
              <FieldError errors={state.fieldErrors} name="email" />
              <p className="mt-1 text-[11px] text-paper/40">
                Aici primești confirmarea comenzii și factura.
              </p>
            </div>
            <div>
              <label className={labelCls}>Telefon *</label>
              <input name="phone" defaultValue={prefill?.phone ?? ""} className={inputCls} placeholder="0755 123 456" />
              <FieldError errors={state.fieldErrors} name="phone" />
            </div>
          </div>
        </section>

        {/* Delivery */}
        <section>
          <h2 className="font-display text-lg font-bold text-paper">2. Livrare</h2>
          <div className="mt-3 space-y-2">
            {(
              [
                ["CURIER", "Curier la adresă", freeShipping ? "Gratuit" : formatBani(cfg.courierBani)],
                ["EASYBOX", "Easybox (locker)", freeShipping ? "Gratuit" : formatBani(cfg.easyboxBani)],
                ["RIDICARE_MAGAZIN", "Ridicare din magazin — Bistrița", "Gratuit"],
              ] as const
            ).map(([value, label, price]) => (
              <label
                key={value}
                className={`flex cursor-pointer items-center justify-between rounded-md border px-3 py-2.5 text-sm ${
                  shipping === value ? "border-volt bg-volt/5 text-paper" : "border-paper/15 text-paper/70"
                }`}
              >
                <span className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="shippingMethod"
                    value={value}
                    checked={shipping === value}
                    onChange={() => setShipping(value)}
                    className="accent-[#ccff00]"
                  />
                  {label}
                </span>
                <span className="text-xs font-semibold">{price}</span>
              </label>
            ))}
          </div>

          {shipping === "CURIER" && (
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className={labelCls}>Stradă, număr, bloc, ap. *</label>
                <input name="shipStreet" defaultValue={prefill?.shipStreet ?? ""} className={inputCls} placeholder="Str. Florilor nr. 10" />
                <FieldError errors={state.fieldErrors} name="shipStreet" />
              </div>
              <div>
                <label className={labelCls}>Oraș *</label>
                <input name="shipCity" defaultValue={prefill?.shipCity ?? ""} className={inputCls} placeholder="Bistrița" />
                <FieldError errors={state.fieldErrors} name="shipCity" />
              </div>
              <div>
                <label className={labelCls}>Județ *</label>
                <input name="shipCounty" defaultValue={prefill?.shipCounty ?? ""} className={inputCls} placeholder="Bistrița-Năsăud" />
                <FieldError errors={state.fieldErrors} name="shipCounty" />
              </div>
              <div>
                <label className={labelCls}>Cod poștal</label>
                <input name="shipZip" defaultValue={prefill?.shipZip ?? ""} className={inputCls} placeholder="420001" />
              </div>
            </div>
          )}

          {shipping === "EASYBOX" && (
            <div className="mt-3">
              <label className={labelCls}>Lockerul easybox dorit (oraș / punct) *</label>
              <input
                name="easyboxNote"
                className={inputCls}
                placeholder="ex: Easybox Kaufland Bistrița, Calea Moldovei"
              />
              <FieldError errors={state.fieldErrors} name="easyboxNote" />
              <p className="mt-1 text-[11px] text-paper/40">
                La easybox plata se face doar cu cardul online.
              </p>
            </div>
          )}
        </section>

        {/* Billing */}
        <section>
          <h2 className="font-display text-lg font-bold text-paper">3. Facturare</h2>
          <div className="mt-3 flex gap-2">
            {(
              [
                ["PF", "Persoană fizică"],
                ["PJ", "Firmă (cu CUI)"],
              ] as const
            ).map(([value, label]) => (
              <label
                key={value}
                className={`cursor-pointer rounded-md border px-3 py-2 text-sm ${
                  billing === value ? "border-volt bg-volt/5 text-paper" : "border-paper/15 text-paper/70"
                }`}
              >
                <input
                  type="radio"
                  name="billingType"
                  value={value}
                  checked={billing === value}
                  onChange={() => setBilling(value)}
                  className="mr-2 accent-[#ccff00]"
                />
                {label}
              </label>
            ))}
          </div>

          {billing === "PJ" && (
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div>
                <label className={labelCls}>CUI *</label>
                <div className="flex gap-2">
                  <input name="companyCui" className={inputCls} placeholder="RO14639030" />
                  <button
                    formAction={cuiAction}
                    formNoValidate
                    disabled={cuiPending}
                    className="shrink-0 rounded-md border border-volt/50 px-3 py-2 text-xs font-bold text-volt hover:bg-volt/10 disabled:opacity-50"
                  >
                    {cuiPending ? "Caut…" : "Verifică CUI"}
                  </button>
                </div>
                <FieldError errors={state.fieldErrors} name="companyCui" />
                {cuiState.status === "found" && (
                  <p className="mt-1 text-xs text-success">
                    ✓ {cuiState.name} — {cuiState.regCom}
                  </p>
                )}
                {cuiState.status === "not_found" && (
                  <p className="mt-1 text-xs text-warning">CUI negăsit la ANAF — completează manual.</p>
                )}
                {cuiState.status === "invalid" && (
                  <p className="mt-1 text-xs text-danger">CUI invalid.</p>
                )}
              </div>
              <div>
                <label className={labelCls}>Denumire firmă *</label>
                <input
                  name="companyName"
                  className={inputCls}
                  defaultValue={cuiState.name ?? ""}
                  key={`name-${cuiState.name ?? ""}`}
                  placeholder="FIRMA MEA SRL"
                />
                <FieldError errors={state.fieldErrors} name="companyName" />
              </div>
              <div>
                <label className={labelCls}>Nr. Reg. Com.</label>
                <input
                  name="companyRegCom"
                  className={inputCls}
                  defaultValue={cuiState.regCom ?? ""}
                  key={`reg-${cuiState.regCom ?? ""}`}
                  placeholder="J06/123/2020"
                />
              </div>
              <div>
                <label className={labelCls}>Adresă sediu</label>
                <input
                  name="companyAddress"
                  className={inputCls}
                  defaultValue={cuiState.address ?? ""}
                  key={`addr-${cuiState.address ?? ""}`}
                  placeholder="Str. …"
                />
              </div>
            </div>
          )}
        </section>

        {/* Payment */}
        <section>
          <h2 className="font-display text-lg font-bold text-paper">4. Plată</h2>
          <div className="mt-3 space-y-2">
            <label
              className={`flex cursor-pointer items-center justify-between rounded-md border px-3 py-2.5 text-sm ${
                effectivePayment === "RAMBURS" ? "border-volt bg-volt/5 text-paper" : "border-paper/15 text-paper/70"
              } ${shipping === "EASYBOX" ? "opacity-40" : ""}`}
            >
              <span className="flex items-center gap-2">
                <input
                  type="radio"
                  name="paymentMethod"
                  value="RAMBURS"
                  disabled={shipping === "EASYBOX"}
                  checked={effectivePayment === "RAMBURS"}
                  onChange={() => setPayment("RAMBURS")}
                  className="accent-[#ccff00]"
                />
                Ramburs — plătești la livrare
              </span>
              {codFeeBani > 0 && (
                <span className="text-xs font-semibold">+{formatBani(codFeeBani)}</span>
              )}
            </label>
            <label
              className={`flex cursor-pointer items-center justify-between rounded-md border px-3 py-2.5 text-sm ${
                effectivePayment === "CARD" ? "border-volt bg-volt/5 text-paper" : "border-paper/15 text-paper/70"
              }`}
            >
              <span className="flex items-center gap-2">
                <input
                  type="radio"
                  name="paymentMethod"
                  value="CARD"
                  checked={effectivePayment === "CARD"}
                  onChange={() => setPayment("CARD")}
                  className="accent-[#ccff00]"
                />
                Card online (Visa / Mastercard)
              </span>
              <span className="text-xs text-paper/40">securizat</span>
            </label>
            <FieldError errors={state.fieldErrors} name="paymentMethod" />
          </div>
        </section>

        {/* Coupon */}
        <section>
          <h2 className="font-display text-lg font-bold text-paper">Cod de reducere</h2>
          <div className="mt-3 flex max-w-sm gap-2">
            <input
              name="couponCode"
              defaultValue={couponState.code ?? ""}
              placeholder="ex: BUNVENIT10"
              className={inputCls}
            />
            <button
              formAction={couponAction}
              formNoValidate
              disabled={couponPending}
              className="shrink-0 rounded-md border border-volt/50 px-4 py-2 text-xs font-bold text-volt hover:bg-volt/10 disabled:opacity-50"
            >
              {couponPending ? "Verific…" : "Aplică"}
            </button>
          </div>
          {couponState.status === "valid" && (
            <p className="mt-1 text-xs text-success">
              ✓ Cod valid — reducere {formatBani(couponState.discountBani ?? 0)}
            </p>
          )}
          {couponState.status === "invalid" && (
            <p className="mt-1 text-xs text-danger">{couponState.message}</p>
          )}
        </section>

        {/* Note + terms */}
        <section>
          <label className={labelCls}>Mențiuni pentru comandă (opțional)</label>
          <textarea
            name="customerNote"
            rows={2}
            className={inputCls}
            placeholder="ex: sunați înainte de livrare"
          />
          <label className="mt-4 flex items-start gap-2 text-sm text-paper/70">
            <input type="checkbox" name="acceptTerms" value="true" className="mt-0.5 accent-[#ccff00]" />
            <span>
              Am citit și accept{" "}
              <a href="/termeni" target="_blank" className="text-volt underline">termenii și condițiile</a>{" "}
              și{" "}
              <a href="/retur" target="_blank" className="text-volt underline">politica de retur (14 zile)</a>. *
            </span>
          </label>
          <FieldError errors={state.fieldErrors} name="acceptTerms" />
        </section>
      </div>

      {/* Summary */}
      <aside className="h-fit rounded-xl border border-paper/10 bg-ink-soft p-5">
        <h2 className="font-display text-lg font-bold text-paper">Totalul comenzii</h2>
        <dl className="mt-3 space-y-2 text-sm">
          <div className="flex justify-between text-paper/70">
            <dt>Subtotal</dt>
            <dd className="font-semibold text-paper">{formatBani(subtotalBani)}</dd>
          </div>
          <div className="flex justify-between text-paper/70">
            <dt>Livrare</dt>
            <dd>{shippingBani === 0 ? "Gratuit" : formatBani(shippingBani)}</dd>
          </div>
          {codFeeBani > 0 && (
            <div className="flex justify-between text-paper/70">
              <dt>Taxă ramburs</dt>
              <dd>{formatBani(codFeeBani)}</dd>
            </div>
          )}
          {couponState.status === "valid" && (
            <div className="flex justify-between text-success">
              <dt>Reducere ({couponState.code})</dt>
              <dd>-{formatBani(couponState.discountBani ?? 0)}</dd>
            </div>
          )}
          <div className="flex justify-between border-t border-paper/10 pt-2 text-base font-bold text-paper">
            <dt>Total</dt>
            <dd>
              {formatBani(
                subtotalBani +
                  shippingBani +
                  codFeeBani -
                  (couponState.status === "valid" ? (couponState.discountBani ?? 0) : 0),
              )}
            </dd>
          </div>
        </dl>
        <p className="mt-2 text-[11px] text-paper/40">
          Totalul final se recalculează și se confirmă de server la plasarea comenzii.
        </p>
        {!state.ok && state.error && (
          <p className="mt-3 rounded-md border border-danger/40 bg-danger/10 px-3 py-2 text-xs text-danger">
            {state.error}
          </p>
        )}
        <button
          type="submit"
          disabled={pending}
          className="mt-4 w-full rounded-md bg-volt px-5 py-3 text-sm font-bold text-ink hover:bg-volt-deep disabled:opacity-50"
        >
          {pending ? "Se plasează…" : effectivePayment === "CARD" ? "Continuă la plată" : "Trimite comanda"}
        </button>
        <p className="mt-2 text-center text-[11px] text-paper/40">
          Retur în 14 zile · Garanție la fiecare produs
        </p>
      </aside>
    </form>
  );
}
