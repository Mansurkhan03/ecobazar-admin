import { test, expect } from "@playwright/test";

async function start(
  page,
  path,
  handlers,
  user = { id: 1, roles: ["ROLE_ADMIN"] },
) {
  const calls = [];
  await page.addInitScript(() =>
    sessionStorage.setItem("admin.access", "session"),
  );
  await page.route("**/api/**", async (route) => {
    if (new URL(route.request().url()).pathname === "/api/settings") return route.fulfill({json:{storeName:"Ecobazar",currency:"USD"}});
    const req = route.request();
    const url = new URL(req.url());
    expect(req.headers().authorization).toBe("Bearer session");
    if (url.pathname === "/api/me") return route.fulfill({ json: user });
    const key = req.method() + " " + url.pathname.slice("/api/admin/".length);
    calls.push(key);
    const handler = handlers[key];
    expect(handler, key).toBeDefined();
    if (typeof handler === "function") return handler(route, url.searchParams);
    await route.fulfill({ json: handler });
  });
  await page.goto("/#/" + path);
  return calls;
}

const fruit = { id: 21, name: "Apple", visible: true };
const list = "categories?status=visible&search=apple&page=2";
const categories = {
  "GET categories": (route, q) => {
    expect(q.get("q")).toBe("apple");
    expect(q.get("status")).toBe("visible");
    return route.fulfill({ json: { items: [fruit], total: 21 } });
  },
  "GET categories/21": fruit,
};

test("filtered page survives a detail reload, browser history and Cancel with one fetch per navigation", async ({
  page,
}) => {
  const pages = [];
  const calls = await start(page, "categories", {
    ...categories,
    "GET categories": (route, q) => {
      pages.push(q.get("page"));
      if (!q.get("q"))
        return route.fulfill({ json: { items: [fruit], total: 1 } });
      return categories["GET categories"](route, q);
    },
  });
  await page.getByRole("searchbox").fill("apple");
  await page.getByLabel("Status").selectOption("visible");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByText(/Page 2 of 2/)).toBeVisible();
  await expect(page).toHaveURL("/#/" + list);
  await page.getByRole("button", { name: "Edit" }).click();
  await expect(page).toHaveURL("/#/categories/21");
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue("Apple");
  await page.reload();
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue("Apple");
  await page.goBack();
  await expect(page).toHaveURL("/#/" + list);
  await expect(page.getByText(/Page 2 of 2/)).toBeVisible();
  await expect(page.getByRole("searchbox")).toHaveValue("apple");
  await expect(page.getByLabel("Status")).toHaveValue("visible");
  await page.goForward();
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue("Apple");
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByText(/Page 2 of 2/)).toBeVisible();
  expect(pages).toEqual(["1", "1", "2", "2", "2"]);
  expect(calls.filter((k) => k === "GET categories/21")).toHaveLength(3);
});

test("ID changes discard old errors only after confirming and ignore a late detail response", async ({
  page,
}) => {
  const slow = Promise.withResolvers();
  const calls = await start(page, "categories/21", {
    "GET categories/21": fruit,
    "PATCH categories/21": (route) =>
      route.fulfill({ status: 422, json: { detail: "Duplicate name" } }),
    "GET categories/22": async (route) => {
      await slow.promise;
      await route.fulfill({ json: { ...fruit, id: 22, name: "Pear" } });
    },
    "GET categories/23": { ...fruit, id: 23, name: "Orange" },
  });
  const name = page.getByLabel("Name", { exact: true });
  await name.fill("Draft");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("alert")).toContainText("Duplicate name");
  const change = (id) =>
    page.evaluate((id) => {
      location.hash = "/categories/" + id;
    }, id);
  page.once("dialog", (dialog) => dialog.dismiss());
  await change(22);
  await expect(page).toHaveURL("/#/categories/21");
  await expect(name).toHaveValue("Draft");
  page.once("dialog", (dialog) => dialog.accept());
  await change(22);
  await expect.poll(() => calls.at(-1)).toBe("GET categories/22");
  await change(23);
  await expect(name).toHaveValue("Orange");
  const done = page.waitForResponse("**/api/admin/categories/22");
  slow.resolve();
  await done;
  await expect(name).toHaveValue("Orange");
  await expect(page.getByRole("alert")).toHaveCount(0);
  expect(calls).toEqual([
    "GET categories/21",
    "PATCH categories/21",
    "GET categories/22",
    "GET categories/23",
  ]);
});

test("creation and successful save return to the original filtered page", async ({
  page,
}) => {
  await start(page, list, {
    ...categories,
    "POST categories": { ...fruit, id: 22 },
  });
  await page.getByRole("button", { name: "Create new" }).click();
  await expect(page).toHaveURL("/#/categories/new");
  await page.getByLabel("Name", { exact: true }).fill("New apples");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page).toHaveURL("/#/" + list);
  await expect(page.getByText("Changes saved.")).toBeVisible();
  await expect(page.getByText(/Page 2 of 2/)).toBeVisible();
});

test("legacy order and product bookmarks resolve without fetching their collections", async ({
  page,
}) => {
  const calls = await start(page, "orders?id=42", {
    "GET orders/42": {
      id: 42,
      number: "EC-42",
      items: [],
      currency: "UZS",
      allowedTransitions: [],
      total: 200,
      deliveryFee: 0,
    },
    "GET products/12": { id: 12, name: "Apple pack" },
    "GET category-options": [],
  });
  await expect(page).toHaveURL("/#/orders/42");
  await expect(page.getByRole("heading", { name: "EC-42" })).toBeVisible();
  await page.goto("/#/products?id=12");
  await expect(page).toHaveURL("/#/products/12");
  await expect(page.getByLabel("Product name")).toHaveValue("Apple pack");
  await expect
    .poll(() => calls)
    .toEqual(["GET orders/42", "GET products/12", "GET category-options"]);
});

test("audit links respect section permissions and return to the filtered audit page", async ({
  page,
}) => {
  const log = {
    actor: { email: "owner@example.test", roles: ["ROLE_ADMIN"] },
    action: "order.status_changed",
    entityType: "order",
    entityId: 42,
    createdAt: 1700000000,
    changes: { before: {}, after: {} },
  };
  const calls = await start(
    page,
    "audit-logs?actor=owner&page=2",
    {
      "GET audit-logs": {
        items: [
          { ...log, id: 1 },
          { ...log, entityType: "product", id: 2 },
        ],
        total: 27,
      },
      "GET orders/42": {
        id: 42,
        number: "EC-42",
        items: [],
        currency: "UZS",
        total: 200,
        deliveryFee: 0,
      },
    },
    {
      roles: ["ROLE_FINANCE_MANAGER"],
      capabilities: { audit: true, orders: true },
    },
  );
  await expect(page.getByRole("link", { name: "product #42" })).toHaveCount(0);
  await page.getByRole("link", { name: "order #42" }).click();
  await expect(page).toHaveURL("/#/orders/42");
  await page.getByRole("button", { name: "Back to list" }).click();
  await expect(page.getByText(/Page 2 of 2/)).toBeVisible();
  await expect(page.getByLabel("Actor email or ID")).toHaveValue("owner");
  await page.goto("/#/products/42");
  await expect(page.getByRole("alert")).toContainText("Access denied");
  expect(calls).toEqual(["GET audit-logs", "GET orders/42", "GET audit-logs"]);
});

test("inventory links return to the same movement filters and page size", async ({
  page,
}) => {
  const calls = await start(
    page,
    "inventory?tab=movements&sku=PACK&page=2&limit=20",
    {
      "GET inventory/movements": (route, q) => {
        expect(Object.fromEntries(q)).toEqual({
          sku: "PACK",
          page: "2",
          limit: "20",
        });
        return route.fulfill({
          json: {
            total: 21,
            items: [
              {
                id: 1,
                sku: "PACK",
                productId: 5,
                productName: "Pear",
                referenceType: "order",
                referenceId: 42,
                createdAt: 1700000000,
              },
            ],
          },
        });
      },
      "GET products/5": { id: 5, name: "Pear" },
      "GET category-options": [],
    },
  );
  await expect(page.getByRole("link", { name: "order #42" })).toHaveAttribute(
    "href",
    "#/orders/42",
  );
  await page.getByRole("link", { name: "Pear" }).click();
  await expect(page.getByLabel("Product name")).toHaveValue("Pear");
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByText(/Page 2 of 2/)).toBeVisible();
  await expect(page.getByLabel("SKU")).toHaveValue("PACK");
  expect(calls).toEqual([
    "GET inventory/movements",
    "GET products/5",
    "GET category-options",
    "GET inventory/movements",
  ]);
});

test("a query change while the list loads cannot restore a stale page", async ({
  page,
}) => {
  const slow = Promise.withResolvers();
  const calls = await start(page, "categories?search=apple", {
    "GET categories": async (route, q) => {
      if (q.get("q") === "apple") await slow.promise;
      await route.fulfill({
        json: { total: 1, items: [{ ...fruit, name: q.get("q") }] },
      });
    },
  });
  await expect.poll(() => calls.length).toBe(1);
  await page.goto("/#/categories?search=pear");
  await expect(page).toHaveURL("/#/categories?search=pear");
  slow.resolve();
  await expect(page.locator("tbody")).toContainText("pear");
  await expect(page.getByRole("searchbox")).toHaveValue("pear");
  expect(calls).toHaveLength(2);
});

test("category editor uploads, removes and saves a replacement by ID", async ({page}) => {
  let body, id = 0;
  await start(page, "categories/21", {
    "GET categories/21": fruit,
    "GET categories": {items:[fruit],total:1},
    "POST media": route => route.fulfill({json:{id:++id,url:"/preview.webp"}}),
    "PATCH categories/21": route => {
      body = route.request().postDataJSON();
      return route.fulfill({json:fruit});
    },
  });
  const input = page.locator('input[type=file]');
  const file = {name:"apple.webp",mimeType:"image/webp",buffer:Buffer.from("fixture")};
  await input.setInputFiles(file);
  await page.getByRole("button",{name:"Remove",exact:true}).click();
  await expect(page.locator(".uploader img")).toHaveCount(0);
  await input.setInputFiles(file);
  await expect(page.locator(".uploader img")).toHaveAttribute("src","/preview.webp");
  await page.getByLabel("Show on homepage").check();
  await page.getByRole("button",{name:"Save changes"}).click();
  await expect.poll(()=>body).toMatchObject({imageId:2,isFeatured:true});
});
