import assert from "node:assert/strict";

export default async function checkTaskDialog({ page, expect, browser, context, baseURL }) {
  await page.goto("/tasks");
  if (new URL(page.url()).pathname === "/login") {
    await expect(page.getByText(/Local development: use code 123456/)).toBeVisible();
    await page.getByLabel("Email", { exact: true }).fill("demo@example.test");
    await page.getByRole("button", { name: "Log in", exact: true }).click();
    await page.getByLabel("Code", { exact: true }).fill("123456");
    await page.waitForURL(url => url.pathname !== "/login");
    await page.waitForLoadState("networkidle");
    await page.goto("/tasks");
  }
  await checkDismissal(page, false);

  const mobile = await browser.newContext({
    baseURL,
    hasTouch: true,
    viewport: { width: 320, height: 800 },
    storageState: await context.storageState(),
  });
  try {
    const phone = await mobile.newPage();
    await phone.goto("/tasks");
    await checkDismissal(phone, true);
  } finally {
    await mobile.close();
  }

  async function checkDismissal(view, touch) {
    const dialog = view.getByRole("dialog");
    const option = name => view.getByRole("option", { name, exact: true }).click();
    const field = name => dialog.getByLabel(name, { exact: true });
    const open = async name => {
      if (touch) await field(name).tap();
      else await field(name).click();
      await view.locator('[role="option"]:focus').click({ trial: true });
    };
    const dismiss = async name => {
      const bounds = await dialog.boundingBox();
      await open(name);
      const list = view.getByRole("listbox");
      const box = await list.boundingBox();
      assert.ok(box.x >= 0 && box.x + box.width <= view.viewportSize().width);
      const x = bounds.x + 10;
      const y = bounds.y + 24;
      if (touch) await view.touchscreen.tap(x, y);
      else {
        await view.mouse.move(x, y);
        await view.mouse.click(x, y);
      }
      await expect(list).toHaveCount(0);
      await expect(dialog).toBeVisible();
    };

    await view.getByRole("button", { name: "Add task", exact: true }).click();
    await option("Calling");
    await option("Jonas Fischer");
    await dismiss("Organisation");
    await open("Organisation");
    await option("Temple and Family History");
    await open("Role");
    await option("Ward temple and family history consultant");
    await field("Calling title").fill("My unsaved title");
    await dismiss("Role");
    await expect(field("Calling title")).toHaveValue("My unsaved title");
    await expect(field("Role")).toHaveText("Ward temple and family history consultant");
    await open("Role");
    await view.keyboard.press("Escape");
    await expect(view.getByRole("listbox")).toHaveCount(0);
    await expect(dialog).toBeVisible();
    await view.mouse.click(3, 110);
    await expect(dialog).toHaveCount(0);
  }
}
