import { expect, test } from "@playwright/test";

const email = "audit." + "a".repeat(52) + "@example.test";
const account = { id: 2, name: "Operator", email, roles: ["ROLE_ADMIN"] };
const promo = {
  id: 7,
  code: "W".repeat(64),
  discountType: "percentage",
  discountValue: 10,
  usedCount: 3,
  usageLimit: 100,
  isActive: true,
};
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

async function openList(page, resource) {
  await page.addInitScript(() =>
    sessionStorage.setItem("admin.access", "owner"),
  );
  await page.route("**/api/me", (route) =>
    route.fulfill({ json: { id: 1, email, roles: ["ROLE_ADMIN"] } }),
  );
  const row =
    resource === "audit-logs"
      ? entry
      : resource === "promo-codes"
        ? promo
        : account;
  await page.route("**/api/admin/" + resource + "*", (route) =>
    route.fulfill({ json: { items: [row], total: 1 } }),
  );
  await page.goto("/#/" + resource);
  await expect(page.locator("tbody")).toContainText(row.code ?? email);
  await page.evaluate(() => document.fonts.ready);
}

async function expectFits(page, { allowTableScroll = false } = {}) {
  const widths = await page.evaluate(() => ({
    page: document.documentElement.scrollWidth,
    client: document.documentElement.clientWidth,
    viewport: window.innerWidth,
  }));
  expect(widths.page).toBeLessThanOrEqual(widths.client);
  expect(widths.page).toBeLessThanOrEqual(widths.viewport);
  const spills = await page
    .locator(
      allowTableScroll
        ? "form, td, pre, .pill"
        : "form, .tablewrap, td, pre, .pill",
    )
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
        await openList(page, "audit-logs");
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

  test("long promo codes scroll only inside the table and actions stay reachable", async ({
    page,
  }) => {
    await openList(page, "promo-codes");
    await expectFits(page, { allowTableScroll: true });
    const frame = page.locator(".tablewrap");
    const offset = await frame.evaluate((el) => {
      el.scrollLeft = el.scrollWidth;
      return el.scrollLeft;
    });
    expect(offset).toBeGreaterThan(0);
    for (const name of ["Edit", "Deactivate"]) {
      const button = frame.getByRole("button", { name });
      await expect(button).toBeInViewport({ ratio: 1 });
      await button.tap({ trial: true });
    }
    await expectFits(page, { allowTableScroll: true });
  });

  for (const resource of ["staff", "customers"]) {
    test(resource + " fits long account emails", async ({ page }) => {
      await openList(page, resource);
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
  await openList(page, "audit-logs");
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
  await expectColumns(page, 5, 100);
});

for (const [resource, count] of [
  ["staff", 4],
  ["customers", 2],
  ["promo-codes", 5],
]) {
  test(
    "Desktop " + resource + " keeps long values inside readable columns",
    async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 720 });
      await openList(page, resource);
      await expectFits(page);
      await expectColumns(page, count, 60);
    },
  );
}

async function expectColumns(page, count, minWidth) {
  await expect(page.getByRole("columnheader")).toHaveCount(count);
  const cells = await page
    .locator("tbody td")
    .evaluateAll((nodes) =>
      nodes.map((el) => el.getBoundingClientRect().toJSON()),
    );
  expect(cells).toHaveLength(count);
  for (const cell of cells) {
    expect(cell.top).toBe(cells[0].top);
    expect(cell.width).toBeGreaterThan(minWidth);
  }
}
