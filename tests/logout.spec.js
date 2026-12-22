import { test, expect } from "@playwright/test";

const signOut = (page) => page.getByRole("button", { name: "Sign out" });
const signIn = (page) =>
  page.getByRole("button", { name: "Sign in", exact: true });

async function login(page) {
  await page.getByLabel("Email address").fill("owner@example.test");
  await page.getByLabel("Password").fill("password");
  await signIn(page).click();
  await expect(signOut(page)).toBeVisible({ timeout: 1500 });
}

async function operator(page, respond) {
  const calls = [];
  let logins = 0;
  await page.route("**/api/**", async (route) => {
    if (new URL(route.request().url()).pathname === "/api/settings") return route.fulfill({json:{storeName:"Ecobazar",currency:"USD"}});
    const request = route.request();
    const path = new URL(request.url()).pathname.slice(4);
    const auth = request.headers().authorization;
    if (path === "/auth/login")
      return route.fulfill({ json: { token: "staff-" + ++logins } });
    if (path === "/auth/logout") {
      calls.push([request.method(), auth]);
      return respond(route);
    }
    if (path === "/me")
      return route.fulfill({
        json: {
          id: 17,
          name: "Private operator",
          roles: ["ROLE_ADMIN"],
          capabilities: { staff: true },
        },
      });
    if (path === "/admin/staff")
      return route.fulfill({ json: { items: [], page: 1, total: 0 } });
    return route.abort();
  });
  await page.goto("/#/staff");
  await login(page);
  await page.evaluate(() => {
    for (const storage of [localStorage, sessionStorage]) {
      storage.setItem("admin.refund.17.4", "retry");
      storage.setItem("admin.refund.17.5", "retry2");
    }
    localStorage.setItem("admin.access", "old");
    localStorage.setItem("preference", "keep");
  });
  return calls;
}

async function signedOut(page) {
  await expect(signIn(page)).toBeEnabled({ timeout: 1500 });
  await expect(
    page.getByRole("heading", { name: "Admin sign in" }),
  ).toBeVisible();
  await expect(page.getByLabel("Email address")).toHaveValue("");
  await expect(page.getByLabel("Password")).toHaveValue("");
  await expect(page.getByText("Private operator")).toHaveCount(0);
  await expect(page.getByRole("link", { name: /Staff/ })).toHaveCount(0);
  expect(
    await page.evaluate(() =>
      [sessionStorage, localStorage].flatMap((s) =>
        Object.keys(s).filter((k) => k.startsWith("admin.")),
      ),
    ),
  ).toEqual([]);
  expect(await page.evaluate(() => localStorage.getItem("preference"))).toBe(
    "keep",
  );
}

for (const outcome of ["offline", "online", "503"]) {
  test(
    "admin signs out locally and stays signed out after reload — " + outcome,
    async ({ page }) => {
      const calls = await operator(page, (route) =>
        outcome === "offline"
          ? route.abort("internetdisconnected")
          : route.fulfill({ status: outcome === "online" ? 204 : 503 }),
      );
      await page.reload();
      await expect(signOut(page)).toBeVisible();
      await signOut(page).click();
      await signedOut(page);
      await expect.poll(() => calls).toEqual([["POST", "Bearer staff-1"]]);
      if (outcome !== "online")
        await expect(
          page.getByText(/signed out on this device/i),
        ).toBeVisible();
      await page.reload();
      await signedOut(page);
    },
  );
}

test("pending logout and a stale staff request cannot evict the next admin", async ({
  page,
}) => {
  const delayed = Promise.withResolvers();
  const calls = await operator(page, async (route) => {
    await delayed.promise;
    await route.fulfill({ status: 401 });
  });
  const loading = Promise.withResolvers();
  await page.route(
    "**/api/admin/staff**",
    async (route) => {
      loading.resolve();
      await delayed.promise;
      await route.fulfill({ status: 401 });
    },
    { times: 1 },
  );
  await page.reload();
  await loading.promise;
  await signOut(page).click();
  await signedOut(page);
  await expect.poll(() => calls).toHaveLength(1);
  await login(page);
  const done = page.waitForResponse("**/api/auth/logout");
  delayed.resolve();
  await done;
  await expect(page.getByText("Private operator")).toBeVisible();
  expect(
    await page.evaluate(() => sessionStorage.getItem("admin.access")),
  ).toBe("staff-2");
});

test("a hung server does not block sign-out and revocation times out", async ({
  page,
}) => {
  const stalled = Promise.withResolvers();
  const calls = await operator(page, async (route) => {
    await stalled.promise;
    await route.fulfill({ status: 204 });
  });
  try {
    await signOut(page).click();
    await signedOut(page);
    await expect.poll(() => calls).toHaveLength(1);
    await expect(page.getByText(/signed out on this device/i)).toBeVisible({
      timeout: 6000,
    });
    await signedOut(page);
  } finally {
    stalled.resolve();
  }
});
