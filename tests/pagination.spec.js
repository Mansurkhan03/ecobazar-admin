import { test, expect } from "@playwright/test";

const next = (page) => page.getByRole("button", { name: "Next", exact: true });
const rows = (page) => page.locator("tbody tr");
const empty = "No records found (Ma’lumot topilmadi)";
const categories = Array.from({ length: 21 }, (_, i) => ({
  id: i + 1,
  name: "Category " + (i + 1),
  visible: true,
  canDelete: true,
}));

async function openList(page, resource, handler) {
  const visits = [];
  await page.addInitScript(() =>
    sessionStorage.setItem("admin.access", "owner"),
  );
  await page.route("**/api/**", async (route) => {
    if (new URL(route.request().url()).pathname === "/api/settings") return route.fulfill({json:{storeName:"Ecobazar",currency:"USD"}});
    const req = route.request();
    const { pathname, searchParams } = new URL(req.url());
    expect(req.headers().authorization).toBe("Bearer owner");
    if (pathname === "/api/me")
      return route.fulfill({ json: { id: 1, roles: ["ROLE_ADMIN"] } });
    if (req.method() === "DELETE") return route.fulfill({ status: 204 });
    const query = Object.fromEntries(searchParams);
    if (query.page !== undefined) {
      expect(Number(query.page)).toBeGreaterThanOrEqual(1);
      expect(query.offset).toBeUndefined();
    }
    visits.push(query);
    const body = await handler(query, visits.length, pathname);
    await route.fulfill({ json: body });
  });
  await page.goto("/#/" + resource);
  return visits;
}

test("deleting category 21 replaces the page-two bookmark before loading all 20 remaining rows", async ({
  page,
}) => {
  const records = categories.slice();
  const hold = Promise.withResolvers();
  const list = "categories?status=visible&search=Category";
  const visits = await openList(page, list + "&page=2", async (query) => {
    const offset = (Number(query.page) - 1) * Number(query.limit);
    if (records.length === 20 && query.page === "1") await hold.promise;
    return {
      items: records.slice(offset, offset + Number(query.limit)),
      total: records.length,
    };
  });
  await page.route("**/api/admin/categories/21", async (route) => {
    expect(route.request().method()).toBe("DELETE");
    expect(records.pop().id).toBe(21);
    await route.fulfill({ status: 204 });
  });
  await expect(page.getByText("Page 2 of 2 · 21 records")).toBeVisible();
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page)).toContainText("Category 21");
  await expect(page.getByLabel("Rows per page")).toHaveValue("20");
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Delete" }).click();
  try {
    await expect.poll(() => visits.length).toBeGreaterThan(1);
    expect(visits.map((q) => q.page)).toEqual(["2", "1"]);
    await expect(page).toHaveURL("/#/" + list);
    await expect(page.getByText("Loading…")).toBeVisible();
    await expect(page.getByText(empty)).toHaveCount(0);
  } finally {
    hold.resolve();
  }
  await expect(page.getByText("Page 1 of 1 · 20 records")).toBeVisible();
  await expect(rows(page)).toHaveCount(20);
  await expect(rows(page).locator("td:first-child")).toHaveText(
    records.map((r) => r.name),
  );
  await expect(next(page)).toBeDisabled();
  await expect(page.getByRole("button", { name: "Previous" })).toBeDisabled();
  await page.reload();
  await expect(rows(page)).toHaveCount(20);
  await expect(page).toHaveURL("/#/" + list);
  expect(visits.map((q) => q.page)).toEqual(["2", "1", "1"]);
  for (const query of visits)
    expect(query).toMatchObject({
      limit: "20",
      q: "Category",
      status: "visible",
    });
});

test("deleting one of two rows keeps page two and its non-default page size", async ({
  page,
}) => {
  const visits = await openList(page, "categories?page=2&limit=25", (_, n) => ({
    total: n === 1 ? 27 : 26,
    items: n === 1 ? categories.slice(0, 2) : categories.slice(0, 1),
  }));
  await expect(rows(page)).toHaveCount(2);
  page.once("dialog", (d) => d.accept());
  await rows(page).last().getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("Page 2 of 2 · 26 records")).toBeVisible();
  await expect(page).toHaveURL("/#/categories?page=2&limit=25");
  await expect(rows(page)).toHaveCount(1);
  expect(visits.map((q) => q.page)).toEqual(["2", "2"]);
});

test("concurrent deletion shrinks the list further and triggers only one corrective fetch", async ({
  page,
}) => {
  const hold = Promise.withResolvers();
  const records = [
    ...categories,
    { ...categories[0], id: 22, name: "Category 22" },
  ];
  const visits = await openList(page, "categories", async (query, n) => {
    if (n === 4) await hold.promise;
    const total = n <= 2 ? 22 : 20;
    return {
      total,
      items: records.slice(
        (query.page - 1) * 20,
        Math.min(query.page * 20, total),
      ),
    };
  });
  await next(page).click();
  await expect(rows(page)).toHaveCount(2);
  page.once("dialog", (d) => d.accept());
  await rows(page).last().getByRole("button", { name: "Delete" }).click();
  try {
    await expect
      .poll(() => visits.map((q) => q.page))
      .toEqual(["1", "2", "2", "1"]);
    await expect(page).toHaveURL("/#/categories");
    await expect(page.getByText("Loading…")).toBeVisible();
    await expect(page.getByText(empty)).toHaveCount(0);
  } finally {
    hold.resolve();
  }
  await expect(rows(page)).toHaveCount(20);
  await expect(rows(page).last()).toContainText("Category 20");
  expect(visits.every((q) => q.limit === "20")).toBe(true);
  await expect(next(page)).not.toBeEnabled();
});

test("search and status reset to page one and only zero results show the empty message", async ({
  page,
}) => {
  const visits = await openList(page, "categories", ({ q, status, page }) => {
    if (q === "missing") return { items: [], total: 0 };
    if (q === "21" && status === "visible")
      return { items: [categories[20]], total: 1 };
    return {
      items: page === "1" ? categories.slice(0, 20) : categories.slice(20),
      total: 21,
    };
  });
  await next(page).click();
  await expect(rows(page)).toHaveCount(1);
  await page.getByRole("searchbox").fill("21");
  await page.getByLabel("Status").selectOption("visible");
  const submit = page.getByRole("button", { name: "Search", exact: true });
  await submit.click();
  await expect
    .poll(() => visits.at(-1))
    .toMatchObject({ page: "1", q: "21", status: "visible" });
  await expect(rows(page)).toContainText(["Category 21"]);
  await page.getByRole("searchbox").fill("missing");
  await submit.click();
  await expect(page.getByText(empty)).toBeVisible();
  await expect(rows(page)).toHaveCount(0);
  expect(visits.map((q) => q.page)).toEqual(["1", "2", "1", "1"]);
});

test("page size and section changes restart at one", async ({ page }) => {
  const visits = await openList(page, "categories", ({ page, limit }) => ({
    items: categories.slice((page - 1) * limit, page * limit),
    total: 21,
  }));
  await next(page).click();
  await expect(rows(page)).toHaveCount(1);
  await page.getByLabel("Rows per page").selectOption("50");
  await expect(rows(page)).toHaveCount(21);
  expect(visits.at(-1)).toMatchObject({ page: "1", limit: "50" });
  await page.getByLabel("Rows per page").selectOption("20");
  await next(page).click();
  await expect(rows(page)).toHaveCount(1);
  await page.getByRole("link", { name: "Products", exact: true }).click();
  await expect(rows(page)).toHaveCount(20);
  expect(visits.at(-1)).toMatchObject({ page: "1", limit: "20" });
});

test("audit paging clamps to the last valid page, preserving applied filters and the diff", async ({
  page,
}) => {
  const log = {
    id: 5,
    actor: { email: "audit@example.test", roles: ["ROLE_ADMIN"] },
    action: "promo.updated",
    entityType: "promo",
    entityId: 4,
    createdAt: 1700000000,
    changes: { before: { price: 3 }, after: { price: 6 } },
  };
  const visits = await openList(
    page,
    "audit-logs",
    ({ page, limit, action }, n) => {
      const total = action ? (n >= 4 ? 30 : 60) : 1;
      return {
        page: Number(page),
        limit: Number(limit),
        total,
        items: n === 4 ? [] : [{ ...log, id: n }],
      };
    },
  );
  await page.getByLabel("Action", { exact: true }).fill("promo.updated");
  await page.getByRole("button", { name: "Search" }).click();
  await next(page).click();
  await expect(page.getByText(/Page 2 of 3/)).toBeVisible();
  await next(page).click();
  await expect(page.getByText(/Page 2 of 2/)).toBeVisible();
  expect(visits.map((q) => q.page)).toEqual(["1", "1", "2", "3", "2"]);
  expect(
    visits
      .slice(1)
      .every((q) => q.action === "promo.updated" && q.limit === "25"),
  ).toBe(true);
  await page.getByText("Before → After").click();
  await expect(page.getByText("3 → 6")).toBeVisible();
  await page.getByRole("button", { name: "Reset" }).click();
  await expect.poll(() => visits.at(-1)).toEqual({ page: "1", limit: "25" });
});

test("inconsistent positive totals stop after one retry and show an error", async ({
  page,
}) => {
  const visits = await openList(page, "customers", (_, n) =>
    n === 1
      ? { items: [{ id: 1, email: "test@example.test" }], total: 26 }
      : { items: [], total: 20 },
  );
  await next(page).click();
  await expect(page.getByRole("alert")).toContainText("Records exist");
  await expect(page.getByText(empty)).toHaveCount(0);
  expect(visits.map((q) => q.page)).toEqual(["1", "2", "1"]);
});

test("movement history recovers from a shrinking result and resets when switching tabs", async ({
  page,
}) => {
  const visits = await openList(page, "inventory", ({ page }, n, path) => {
    if (path.endsWith("low-stock")) return { items: [], total: 0 };
    return {
      items:
        n === 3
          ? []
          : [
              {
                id: n,
                sku: "TEST",
                productId: 1,
                quantityDelta: 1,
                createdAt: 1700000000,
              },
            ],
      total: n === 3 ? 50 : 51,
    };
  });
  const history = page.getByRole("button", { name: /Movement history/ });
  await history.click();
  await next(page).click();
  await expect
    .poll(() => visits.map((q) => q.page))
    .toEqual([undefined, "1", "2", "1"]);
  await expect(rows(page)).toContainText(["TEST"]);
  await next(page).click();
  await expect(page.getByText(/Page 2 of 2/)).toBeVisible();
  await page.getByRole("button", { name: /Low stock/ }).click();
  await history.click();
  await expect(page.getByText(/Page 1 of 2/)).toBeVisible();
  expect(visits.at(-1)).toMatchObject({ page: "1", limit: "50" });
});
