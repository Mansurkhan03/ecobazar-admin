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
  await dialog.getByLabel("Text").fill("Details");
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
