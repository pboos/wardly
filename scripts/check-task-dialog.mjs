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
    await option("Aaronic Priesthood Quorums");
    await expect(field("Quorum")).toHaveText("No specific quorum");
    await expect(field("Role")).toHaveText("No preset role");
    await open("Role");
    await option("Aaronic Priesthood quorum adviser");
    await expect(field("Calling title")).not.toHaveValue("");
    await open("Role");
    await option("No preset role");
    await expect(field("Calling title")).toHaveValue("");
    await field("Calling title").fill("Adviser to all quorums");
    await dialog.getByRole("button", { name: "Next" }).click();
    await expect(dialog.getByText(/Adviser to all quorums/)).toBeVisible();
    await dialog.getByRole("button", { name: "Back" }).click();
    await open("Quorum");
    await option("Teachers quorum");
    await open("Role");
    await option("Teachers quorum president");
    await expect(dialog.getByText("Sustain in the Teachers quorum.")).toBeVisible();
    await open("Quorum");
    await option("No specific quorum");
    await expect(field("Role")).toHaveText("No preset role");
    await expect(dialog.getByText("Sustain in sacrament meeting.")).toBeVisible();
    await expect(field("Calling title")).toHaveValue("Adviser to all quorums");
    await open("Organisation");
    await option("Other Callings");
    await expect(field("Role")).toHaveCount(0);
    await expect(field("Quorum")).toHaveCount(0);
    await field("Calling title").fill("");
    await dialog.getByRole("button", { name: "Next" }).click();
    await expect(view.getByRole("option", { name: "Leave unassigned" })).toBeVisible();
    await dialog.getByRole("button", { name: "Back" }).click();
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
