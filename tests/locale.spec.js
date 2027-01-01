import { test, expect } from "@playwright/test";

for (const [
  lang,
  login,
  overview,
  products,
  orders,
  inventory,
  settings,
  visible,
] of [
  [
    "en",
    "Admin sign in",
    "Overview",
    "Products",
    "Orders",
    "Inventory",
    "Store settings",
    "published",
  ],
  [
    "uz",
    "Admin paneliga kirish",
    "Umumiy ko‘rinish",
    "Mahsulotlar",
    "Buyurtmalar",
    "Ombor",
    "Do‘kon sozlamalari",
    "chop etilgan",
  ],
  [
    "ru",
    "Вход в панель управления",
    "Обзор",
    "Товары",
    "Заказы",
    "Склад",
    "Настройки магазина",
    "опубликовано",
  ],
]) {
  test("admin locale " + lang, async ({ page }) => {
    const preferences = {
      storeName: "Shop",
      currency: "UZS",
      availablePaymentMethods: [],
      paymentMethods: [],
    };
    const responses = {
      settings: preferences,
      "auth/login": { token: "session" },
      me: { roles: ["ROLE_ADMIN"], name: "Owner" },
      "admin/analytics": {
        timezone: "UTC",
        currency: "UZS",
        netRevenue: 1234567,
        grossRevenue: 1234567,
        refundedAmount: 0,
        orders: 1,
        units: 3,
        series: [],
        products: [],
      },
      "admin/settings": preferences,
    };
    let language;
    await page.route("**/api/**", (route) => {
      const key = new URL(route.request().url()).pathname.slice(5);
      if (key === "auth/login")
        language = route.request().headers()["accept-language"];
      return route.fulfill({ json: responses[key] ?? { items: [], total: 0 } });
    });
    await page.goto("/");
    await page.getByRole("button", { name: "Language · EN" }).click();
    await page
      .locator(".choices-panel button")
      .filter({ hasText: lang.toUpperCase() })
      .click();
    await expect(page.locator("h1")).toHaveText(login);
    await page.locator("input[type=email]").fill("owner@example.test");
    await page.locator("input[type=password]").fill("test");
    await page.locator("button[type=submit]").click();
    await expect(page.locator("h1")).toHaveText(overview);
    expect(language).toBe(lang);
    await expect(page.locator(".metrics")).toContainText(
      lang === "uz"
        ? "12 345,67 soʻm"
        : new Intl.NumberFormat(lang, {
            style: "currency",
            currency: "UZS",
          }).format(12345.67),
    );
    await page.reload();
    await expect(page.locator("h1")).toHaveText(overview);
    for (const label of [orders, inventory, settings, products]) {
      await page.getByRole("link", { name: label, exact: true }).click();
      await expect(page.locator("h1")).toHaveText(label);
    }
    await expect(page.locator("option[value=published]")).toHaveText(visible);
    await page.locator(".toolbar select").selectOption("published");
    await expect(page.locator(".toolbar select")).toHaveValue("published");
  });
}

test("language picker and dark theme work across sign-in and reload", async ({
  page,
}) => {
  await page.route("**/api/**", (route) => {
    const data = {
      settings: { storeName: "Ecobazar", currency: "USD" },
      "auth/login": { token: "demo" },
      me: { roles: ["ROLE_ADMIN"], name: "Admin" },
      "admin/products": { items: [], total: 0 },
    };
    return route.fulfill({
      json: data[new URL(route.request().url()).pathname.slice(5)],
    });
  });
  await page.goto("/#/products");
  const theme = page.locator("html");
  await page.getByRole("button", { name: "Dark mode" }).click();
  await expect(theme).toHaveAttribute("data-theme", "dark");
  await page.getByLabel("Email address").fill("demo@example.test");
  await page.getByLabel("Password").fill("demo");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.locator("h1")).toHaveText("Products");
  await page.setViewportSize({ width: 360, height: 760 });
  const trigger = page.locator(".picker > button");
  const panel = page.locator(".choices-panel");
  await trigger.click();
  await expect(panel).toBeInViewport({ ratio: 1 });
  await expect(panel.locator("small")).toHaveText(["EN", "UZ", "RU"]);
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  await trigger.click();
  await page.locator("header .avatar").click();
  await expect(panel).toBeHidden();
  await trigger.click();
  await panel.getByText("O‘zbekcha").click();
  await expect(trigger).toHaveText("UZ");
  await page.reload();
  await expect(page.locator("h1")).toHaveText("Mahsulotlar");
  await expect(theme).toHaveAttribute("data-theme", "dark");
  await trigger.click();
  await expect(panel.locator("[aria-pressed=true]")).toContainText("UZ");
  await panel.getByText("English").click();
  await page.getByRole("button", { name: "Light mode" }).click();
  await page.reload();
  await expect(page.locator("h1")).toHaveText("Products");
  await expect(page.getByRole("button", { name: "Dark mode" })).toBeVisible();
});
