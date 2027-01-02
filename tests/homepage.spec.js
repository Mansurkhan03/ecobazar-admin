import { test, expect } from "@playwright/test";
test("homepage manager can publish a code, edit and delete a story", async ({
  page,
}) => {
  await page.addInitScript(() =>
    sessionStorage.setItem("admin.access", "owner"),
  );
  const rows = [];
  await page.route("**/api/**", (route) => {
    const req = route.request(),
      path = new URL(req.url()).pathname.slice(5);
    if (path === "admin/media")
      return route.fulfill({ json: { id: 17, url: "/story.webp" } });
    if (path.startsWith("admin/homepage")) {
      if (req.method() === "GET")
        return route.fulfill({ json: { items: rows } });
      if (req.method() === "DELETE") {
        rows.pop();
        return route.fulfill({ status: 204 });
      }
      const id =
        req.method() === "POST"
          ? rows.length + 1
          : Number(path.split("/").pop());
      const data = req.postDataJSON();
      rows[id - 1] = {
        id,
        ...data,
        media: data.imageId ? { id: data.imageId, url: "/story.webp" } : null,
      };
      return route.fulfill({ json: rows[id - 1] });
    }
    return route.fulfill({
      json:
        {
          me: { name: "Owner", roles: ["ROLE_ADMIN"] },
          settings: { currency: "USD", storeName: "Market" },
          "admin/promo-codes": {
            items: [
              {
                id: 9,
                code: "SAVE",
                discountValue: 15,
                discountType: "percentage",
                isActive: true,
              },
            ],
          },
        }[path] || {},
    });
  });
  await page.goto("/#/homepage");
  const button = (name) => page.getByRole("button", { name, exact: true });
  const dialog = page.getByRole("dialog");
  await button("New entry").click();
  await dialog.getByLabel("Section").selectOption("hero");
  await dialog.getByLabel("Internal label").fill("Launch");
  await dialog.getByLabel("Promo code").selectOption("9");
  await dialog.getByLabel("Published").check();
  await button("Save changes").click();
  await expect(page.locator(".entry")).toContainText("SAVE");
  expect(rows[0]).toMatchObject({ promoId: 9, published: true });
  await button("New entry").click();
  await dialog.getByLabel("Title").fill("Story");
  await dialog.getByLabel("Text", { exact: true }).fill("Details");
  await dialog.locator("input[type=file]").setInputFiles({
    name: "image.webp",
    mimeType: "image/webp",
    buffer: Buffer.from("image"),
  });
  await expect(dialog.locator(".uploader img")).toHaveAttribute(
    "src",
    "/story.webp",
  );
  await button("Save changes").click();
  await expect(page.locator(".entry")).toHaveCount(2);
  await button("Edit").last().click();
  expect(rows[1].imageId).toBe(17);
  await dialog.getByRole("button", { name: "Remove", exact: true }).click();
  await dialog.getByLabel("Title").fill("Revised");
  await button("Save changes").click();
  await expect(page.locator(".entry").last()).toContainText("Revised");
  expect(rows[1].imageId).toBeNull();
  page.on("dialog", (d) => d.accept());
  await button("Delete").last().click();
  await expect(page.locator(".entry")).toHaveCount(1);
});

test("select a featured product and schedule translated content with a mobile image", async ({
  page,
}) => {
  await page.addInitScript(() =>
    sessionStorage.setItem("admin.access", "owner"),
  );
  let saved;
  await page.route("**/api/**", (r) => {
    const path = new URL(r.request().url()).pathname.slice(5);
    if (r.request().method() === "POST") {
      saved = r.request().postDataJSON();
      return r.fulfill({ json: { id: 1, ...saved } });
    }
    return r.fulfill({
      json: {
        me: { roles: ["ROLE_ADMIN"] },
        settings: { storeName: "Market", currency: "USD" },
        "admin/products": { items: [{ id: 44, name: "Apple" }] },
        "admin/media": { items: [{ id: 7, url: "/image.webp" }], total: 1 },
      }[path] || { items: [] },
    });
  });
  await page.goto("/#/homepage");
  await page.getByRole("button", { name: "New entry" }).click();
  const d = page.getByRole("dialog");
  await d.getByLabel("Section").selectOption("featured");
  await d
    .getByRole("combobox", { name: "Product", exact: true })
    .selectOption("44");
  await d.getByRole("button", { name: "UZ", exact: true }).click();
  await d.getByLabel("Title", { exact: true }).fill("Olma");
  await d.getByLabel("Button text").fill("Tanlash");
  await d.locator("summary").first().click();
  await d.locator("details").first().getByRole("button", { name: "Media library" }).click();
  await d.getByRole("button", { name: "Select #7" }).click();
  await d.getByLabel("Starts (UTC)").fill("2030-01-01T10:00");
  await d.getByLabel("Ends (UTC)").fill("2030-01-01T11:00");
  await d.locator("summary").last().click();
  await expect(d.locator("article")).toContainText("Olma");
  await d.getByRole("button", { name: "Save changes" }).click();
  await expect
    .poll(() => saved)
    .toMatchObject({
      kind: "featured",
      productId: 44,
      title: "Apple",
      mobileImageId: 7,
      startsAt: 1893492000,
      endsAt: 1893495600,
      target: "/product/44",
      translations: { uz: { title: "Olma", buttonText: "Tanlash" } },
    });
});
