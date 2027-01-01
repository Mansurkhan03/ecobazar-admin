import { test, expect } from "@playwright/test";
test("dashboard dark theme persists through an expired session and empty responses", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1016, height: 690 });
  await page.addInitScript(() => {
    localStorage.setItem("ecobazar.locale", "uz");
  });
  let expired = false;
  await page.route("**/api/**", (r) => {
    const path = new URL(r.request().url()).pathname.slice(5);
    if (path === "admin/analytics")
      return r.fulfill({
        status: expired ? 401 : 200,
        body: expired ? '{"message":"Invalid JWT Token"}' : "",
      });
    return r.fulfill({
      json:
        {
          "auth/login": { token: "test" },
          me: { name: "Owner", roles: ["ROLE_ADMIN"] },
          settings: { storeName: "Eco", currency: "UZS" },
        }[path] || {},
    });
  });
  await page.goto("/");
  await page.locator("input[type=email]").fill("test@example.test");
  await page.locator("input[type=password]").fill("test");
  await page.locator("form button[type=submit]").click();
  await expect(page.getByRole("alert")).toContainText("API noto‘g‘ri");
  await page.locator("header .preferences > button").click();
  await expect(page.locator(".shell")).toHaveCSS(
    "background-color",
    "rgb(16, 22, 28)",
  );
  await expect(page.locator("header")).toHaveCSS(
    "background-color",
    "rgb(21, 28, 35)",
  );
  expired = true;
  await page.reload();
  await expect(page.locator(".gate")).toContainText("Sessiya amal qilmayapti");
  await expect(page.locator(".gate")).toHaveCSS(
    "background-color",
    "rgb(16, 22, 28)",
  );
  expect(
    await page.evaluate(() => sessionStorage.getItem("admin.access")),
  ).toBeNull();
  await page.locator(".preferences > button").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  expect(errors).toEqual([]);
});
test("a failed lazy page import gives the user a reload action", async ({
  page,
}) => {
  await page.route("**/shared/components/Records.vue*", (r) => r.abort(), {
    times: 1,
  });
  await page.route("**/api/settings", (r) =>
    r.fulfill({ json: { storeName: "Eco", currency: "USD" } }),
  );
  await page.goto("/#/reviews/1");
  await expect(page.locator(".connection-alert")).toBeVisible();
  await page.getByRole("button", { name: "Reload" }).click();
  await expect(page.locator(".gate")).toBeVisible();
  await expect(page.locator(".connection-alert")).toHaveCount(0);
});
