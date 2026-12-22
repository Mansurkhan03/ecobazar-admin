import { expect, test } from "@playwright/test";

const email = "audit." + "a".repeat(52) + "@example.test";
const account = { id: 2, name: "Operator", email, roles: ["ROLE_ADMIN"] };
const field = "shipping_" + "reference".repeat(10);
const entry = {
  id: 1,
  actor: account,
  action: "variant.stock_adjusted",
  entityType: "variant",
  entityId: "123e4567-e89b-12d3-a456-426614174000",
  createdAt: 1700000000,
  changes: {
    before: { [field]: email },
    after: { [field]: "b".repeat(180) },
  },
};

async function openDirectory(page, resource) {
  await page.addInitScript(() =>
    sessionStorage.setItem("admin.access", "owner"),
  );
  await page.route("**/api/me", (route) =>
    route.fulfill({ json: { id: 1, email, roles: ["ROLE_ADMIN"] } }),
  );
  await page.route("**/api/admin/" + resource + "?*", (route) =>
    route.fulfill({
      json: { items: [resource === "audit-logs" ? entry : account], total: 1 },
    }),
  );
  await page.goto("/#/" + resource);
  await expect(page.locator("tbody")).toContainText(email);
  await page.evaluate(() => document.fonts.ready);
}

async function expectFits(page) {
  const widths = await page.evaluate(() => ({
    page: document.documentElement.scrollWidth,
    client: document.documentElement.clientWidth,
    viewport: window.innerWidth,
  }));
  expect(widths.page).toBeLessThanOrEqual(widths.client);
  expect(widths.page).toBeLessThanOrEqual(widths.viewport);
  const spills = await page
    .locator("form, .scroll, td, pre, .pill")
    .evaluateAll((nodes) =>
      nodes
        .filter((el) => el.scrollWidth > el.clientWidth)
        .map((el) => el.tagName),
    );
  expect(spills).toEqual([]);
}

test.describe("Narrow directories", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  for (const width of [390, 740]) {
    test(
      "Audit entries and filters fit at " + width + "px",
      async ({ page }) => {
        await page.setViewportSize({ width, height: 844 });
        await openDirectory(page, "audit-logs");
        await expectFits(page);
        await page.getByText("Before → After").tap();
        await expect(page.locator("pre")).toHaveText(
          JSON.stringify(email) +
            " → " +
            JSON.stringify(entry.changes.after[field]),
        );
        await expectFits(page);
        const controls = page.locator("form input, form button, summary");
        await expect(controls).toHaveCount(9);
        for (const control of await controls.all()) {
          await control.scrollIntoViewIfNeeded();
          await expect(control).toBeInViewport({ ratio: 1 });
          await control.tap({ trial: true });
        }
        const actor = page.getByLabel("Actor email or ID");
        await actor.fill(email);
        await page.getByRole("button", { name: "Search" }).tap();
        await expect(page.locator("summary")).toBeVisible();
        await page.getByRole("button", { name: "Reset" }).tap();
        await expect(actor).toHaveValue("");
        await expect(page.locator("summary")).toBeVisible();
        await expectFits(page);
      },
    );
  }

  for (const resource of ["staff", "customers"]) {
    test(resource + " fits long account emails", async ({ page }) => {
      await openDirectory(page, resource);
      await expectFits(page);
      if (resource === "staff") {
        await expect(
          page.getByRole("button", { name: "Save roles" }),
        ).toBeDisabled();
        await page.getByRole("checkbox", { name: "Finance" }).check();
        await expectFits(page);
        await page
          .getByRole("button", { name: "Save roles" })
          .tap({ trial: true });
      }
    });
  }
});

test("Desktop audit keeps five readable columns when expanded", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await openDirectory(page, "audit-logs");
  await page.getByText("Before → After").click();
  await expect(page.locator("pre")).toBeVisible();
  await expectFits(page);
  await expect(page.getByRole("columnheader")).toHaveText([
    "Time (UTC)",
    "Actor",
    "Action",
    "Entity",
    "Changes",
  ]);
  const cells = await page
    .locator("tbody td")
    .evaluateAll((nodes) =>
      nodes.map((el) => el.getBoundingClientRect().toJSON()),
    );
  expect(cells).toHaveLength(5);
  for (const cell of cells) {
    expect(cell.top).toBe(cells[0].top);
    expect(cell.width).toBeGreaterThan(100);
  }
});
