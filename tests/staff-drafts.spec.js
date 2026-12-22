import { expect, test } from "@playwright/test";

const staff = [
  { id: 1, email: "owner@example.test", roles: ["ROLE_ADMIN"] },
  {
    id: 2,
    email: "ops@example.test",
    roles: ["ROLE_ORDER_MANAGER", "ROLE_USER"],
  },
  {
    id: 3,
    email: "accounts@example.test",
    roles: ["ROLE_FINANCE_MANAGER", "ROLE_CATALOG_MANAGER"],
  },
];

async function openStaff(page, failFirst = false) {
  const calls = { reads: 0, writes: [] };
  await page.addInitScript(() =>
    sessionStorage.setItem("admin.access", "admin"),
  );
  await page.route("**/api/**", async (route) => {
    if (new URL(route.request().url()).pathname === "/api/settings") return route.fulfill({json:{storeName:"Ecobazar",currency:"USD"}});
    const req = route.request();
    const url = new URL(req.url());
    if (url.pathname === "/api/me") return route.fulfill({ json: staff[0] });
    if (url.pathname === "/api/admin/customers")
      return route.fulfill({ json: { items: [], total: 0 } });
    if (url.pathname === "/api/admin/staff") {
      calls.reads++;
      const email = url.searchParams.get("email");
      const items = email
        ? staff.filter((user) => user.email === email)
        : staff;
      return route.fulfill({ json: { items, total: items.length } });
    }
    expect(req.method()).toBe("PATCH");
    calls.writes.push([url.pathname, req.postDataJSON()]);
    if (failFirst && calls.writes.length === 1)
      return route.fulfill({ status: 403, json: { detail: "Forbidden" } });
    await route.fulfill({ status: 204 });
  });
  await page.goto("/#/staff");
  const row = (id) =>
    page.getByRole("row").filter({ hasText: staff[id - 1].email });
  const role = (id, label) =>
    row(id).getByRole("checkbox", { name: label, exact: true });
  const save = (id) => row(id).getByRole("button", { name: "Save roles" });
  await expect(row(3)).toBeVisible();
  return { calls, role, save };
}

test("saving one staff member preserves the other draft without a list reload", async ({
  page,
}) => {
  const { calls, role, save } = await openStaff(page);
  await role(2, "Finance").check();
  await role(3, "Orders").check();
  page.once("dialog", (d) => d.accept());
  await save(2).click();
  await expect(page.getByRole("status")).toContainText("Saved access for ops");
  await expect(role(3, "Orders")).toBeChecked();
  await expect(role(2, "Finance")).toBeChecked();
  await expect(save(2)).toBeDisabled();
  await expect(save(3)).toBeEnabled();
  expect(calls.reads).toBe(1);
  expect(calls.writes).toEqual([
    [
      "/api/admin/staff/2/roles",
      { roles: ["ROLE_ORDER_MANAGER", "ROLE_FINANCE_MANAGER"] },
    ],
  ]);
  page.once("dialog", (d) => d.accept());
  await save(3).click();
  await expect(save(3)).toBeDisabled();
  expect(calls.writes[1][0]).toBe("/api/admin/staff/3/roles");
  expect(calls.reads).toBe(1);
  await page.getByRole("link", { name: "Customers" }).click();
  await expect(page).toHaveURL("/#/customers");
});

test("unchanged and reverted role sets cannot be saved, including the owner", async ({
  page,
}) => {
  const { calls, role, save } = await openStaff(page);
  for (const id of [1, 2, 3]) await expect(save(id)).toBeDisabled();
  await expect(role(1, "Super-admin")).toBeDisabled();
  await role(1, "Catalog").check();
  await expect(save(1)).toBeEnabled();
  await role(1, "Catalog").uncheck();
  await expect(save(1)).toBeDisabled();
  await role(3, "Finance").uncheck();
  await role(3, "Finance").check();
  await expect(save(3)).toBeDisabled();
  await page.getByRole("link", { name: "Customers" }).click();
  await expect(page).toHaveURL("/#/customers");
  expect(calls.writes).toHaveLength(0);
});

test("unsaved staff edits warn on unload and navigation, and survive a cancelled departure", async ({
  page,
}) => {
  const { role } = await openStaff(page);
  await role(2, "Catalog").check();
  const unload = () =>
    page.evaluate(
      () =>
        !window.dispatchEvent(new Event("beforeunload", { cancelable: true })),
    );
  expect(await unload()).toBe(true);
  const leave = page.getByRole("link", { name: "Customers" });
  const prompts = [];
  page.on("dialog", async (d) => {
    prompts.push(d.message());
    if (prompts.length === 1) await d.dismiss();
    else await d.accept();
  });
  await leave.click();
  await expect.poll(() => prompts).toEqual(["Discard your unsaved changes?"]);
  await expect(page).toHaveURL("/#/staff");
  await expect(role(2, "Catalog")).toBeChecked();
  await leave.click();
  await expect(page).toHaveURL("/#/customers");
  expect(await unload()).toBe(false);
  await page.goBack();
  await expect(role(2, "Catalog")).not.toBeChecked();
});

test("filtering by email and a rejected save keep the correct draft for retry", async ({
  page,
}) => {
  const { calls, role, save } = await openStaff(page, true);
  await role(3, "Orders").check();
  await page.getByLabel("Find account by exact email").fill(staff[2].email);
  await page.getByRole("button", { name: "Search" }).click();
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await expect(role(3, "Orders")).toBeChecked();
  page.on("dialog", (d) => d.accept());
  await save(3).click();
  await expect(page.getByRole("alert")).toContainText("Access denied");
  await expect(role(3, "Orders")).toBeChecked();
  await expect(save(3)).toBeEnabled();
  await save(3).click();
  await expect(page.getByRole("status")).toContainText(
    "Saved access for accounts",
  );
  expect(calls.writes[1]).toEqual(calls.writes[0]);
  expect(calls.reads).toBe(2);
});
