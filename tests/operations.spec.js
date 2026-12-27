import { test, expect } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() =>
    sessionStorage.setItem("admin.access", "session"),
  );
  await page.route("**/api/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    const settings = {
      storeName: "Ecobazar",
      currency: "UZS",
      paymentMethods: ["cash"],
      availablePaymentMethods: [],
    };
    const data = {
      "/api/me": { id: 1, roles: ["ROLE_ADMIN"] },
      "/api/settings": settings,
      "/api/admin/settings": settings,
      "/api/admin/products": { items: [], total: 0 },
    };
    return route.fulfill({ json: data[path] ?? {} });
  });
});

test("catalog file preview blocks errors and confirms once with applied filters", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const calls = [];
  await page.route("**/api/admin/catalog/**", (route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (req.method() === "GET") {
      expect(url.searchParams.get("q")).toBe("Apple");
      expect(url.searchParams.get("status")).toBe("published");
      return route.fulfill({ json: { file: "YWJj" } });
    }
    const body = req.postDataJSON();
    calls.push(body);
    return route.fulfill({
      json: {
        created: 1,
        updated: 0,
        revision: "checked",
        applied: !!body.revision,
        errors: calls.length === 1 ? [{ row: 4, field: "sku" }] : [],
      },
    });
  });
  await page.goto("/#/products?search=Apple&status=published");
  await page.getByText("Import and export products").click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export filtered products" }).click();
  expect((await download).suggestedFilename()).toBe("products.xlsx");
  const input = page.getByLabel("Preview import");
  await input.setInputFiles({
    name: "bad.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("bad"),
  });
  await expect(page.getByRole("alert")).toContainText("Row 4 · sku");
  const confirm = page.getByRole("button", { name: "Confirm import" });
  await expect(confirm).toHaveCount(0);
  await input.setInputFiles({
    name: "good.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("abc"),
  });
  await confirm.click();
  await expect(page.getByText("Import complete.")).toBeVisible();
  expect(calls).toHaveLength(3);
  expect(calls[2]).toEqual({
    format: "csv",
    file: "YWJj",
    revision: "checked",
  });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});
test("settings submit only selected topics and no bot credentials", async ({
  page,
}) => {
  let topics = [];
  await page.route("**/api/admin/alerts", (route) => {
    const req = route.request();
    if (req.method() === "PATCH") {
      expect(req.postDataJSON()).toEqual({ topics: ["low_stock"] });
      topics = req.postDataJSON().topics;
    }
    return route.fulfill({
      json: {
        available: ["placed", "low_stock"],
        topics,
        configured: false,
        pending: 1,
        failed: 0,
      },
    });
  });
  await page.goto("/#/settings");
  await page.getByText("Telegram alerts").click();
  await page.locator("details").getByRole("checkbox").last().check();
  await page.getByRole("button", { name: "Save alerts" }).click();
  await expect(page.getByText("Changes saved.")).toBeVisible();
  expect(topics).toEqual(["low_stock"]);
});
