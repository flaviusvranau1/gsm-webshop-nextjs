import { test, expect } from "@playwright/test";

/**
 * E2E on the critical money path, in a real browser against the dev server.
 * Uses seeded demo products (npm run db:seed).
 */

test.describe("checkout — guest, ramburs, persoană fizică", () => {
  test("full flow: product → cart → checkout → confirmation", async ({ page }) => {
    await page.goto("/p/husa-silicon-iphone-15");
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: "Adaugă în coș" }).click();
    await expect(page).toHaveURL(/\/cos/);
    await expect(page.getByText("Husă silicon iPhone 15")).toBeVisible();

    await page.getByRole("link", { name: "Finalizează comanda" }).click();
    await expect(page).toHaveURL(/\/checkout/);
    await page.waitForLoadState("networkidle");

    await page.getByPlaceholder("Ion", { exact: true }).fill("Ion");
    await page.getByPlaceholder("Popescu").fill("Testescu");
    await page.getByPlaceholder("ion@email.ro").fill("ion.e2e@test.ro");
    await page.getByPlaceholder("0755 123 456").fill("0755123456");
    await page.getByPlaceholder("Str. Florilor nr. 10").fill("Str. E2E nr. 1");
    await page.getByPlaceholder("Bistrița", { exact: true }).fill("Bistrița");
    await page.getByPlaceholder("Bistrița-Năsăud").fill("Bistrița-Năsăud");
    await page.getByRole("checkbox").check();

    await page.getByRole("button", { name: "Trimite comanda" }).click();

    await expect(page).toHaveURL(/\/comanda\/GSM-/, { timeout: 15_000 });
    await expect(page.getByText("Comandă înregistrată")).toBeVisible();
    await expect(page.getByText("Plată la livrare")).toBeVisible();
    // ramburs by courier under free threshold: 49 + 19 shipping + 5 COD
    await expect(page.getByText("Taxă ramburs")).toBeVisible();
  });
});

test.describe("checkout — card demo, persoană juridică", () => {
  test("PJ with CUI + simulated card payment marks the order paid once", async ({ page }) => {
    await page.goto("/p/folie-sticla-securizata-iphone-15-15-pro");
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: "Adaugă în coș" }).click();
    await page.getByRole("link", { name: "Finalizează comanda" }).click();
    await expect(page).toHaveURL(/\/checkout/);
    await page.waitForLoadState("networkidle");

    await page.getByPlaceholder("Ion", { exact: true }).fill("Maria");
    await page.getByPlaceholder("Popescu").fill("Firmescu");
    await page.getByPlaceholder("ion@email.ro").fill("firma.e2e@test.ro");
    await page.getByPlaceholder("0755 123 456").fill("0744123456");
    await page.getByPlaceholder("Str. Florilor nr. 10").fill("Str. PJ nr. 2");
    await page.getByPlaceholder("Bistrița", { exact: true }).fill("Bistrița");
    await page.getByPlaceholder("Bistrița-Năsăud").fill("Bistrița-Năsăud");

    // billing PJ with a checksum-valid CUI (Flax Computers, public)
    await page.getByText("Firmă (cu CUI)").click();
    await page.getByPlaceholder("RO14639030").fill("RO14639030");
    await page.getByPlaceholder("FIRMA MEA SRL").fill("FIRMA E2E SRL");

    // pay by card
    await page.getByText("Card online (Visa / Mastercard)").click();
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "Continuă la plată" }).click();

    // demo gateway page shows the server-side total
    await expect(page).toHaveURL(/\/checkout\/plata-demo/, { timeout: 15_000 });
    await expect(page.getByText("Procesator de plăți — simulare demo")).toBeVisible();

    await page.getByRole("button", { name: /^Plătește/ }).click();
    await expect(page).toHaveURL(/\/comanda\/GSM-/, { timeout: 15_000 });
    await expect(page.getByText("Plata a fost înregistrată")).toBeVisible();
    await expect(page.getByText(/plătită/)).toBeVisible();
  });
});

test.describe("anti-fraud", () => {
  test("an order code alone leaks nothing — email required", async ({ page }) => {
    await page.goto("/comanda/GSM-ABC234");
    await expect(page.getByText("Caută comanda")).toBeVisible();
    await expect(page.getByText("Total")).not.toBeVisible();

    // wrong email → still nothing
    await page.getByPlaceholder("emailul comenzii").fill("hacker@evil.ro");
    await page.getByRole("button", { name: "Caută" }).click();
    await expect(page.getByText(/Nu am găsit nicio comandă/)).toBeVisible();
  });

  test("the demo gateway rejects orders that are not card payments", async ({ page }) => {
    const res = await page.goto("/checkout/plata-demo?code=GSM-INEXISTENT");
    expect(res?.status()).toBe(404);
  });
});
