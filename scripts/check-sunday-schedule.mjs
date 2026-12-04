import assert from "node:assert/strict";

// Run with the check-ui runner against the local demo.
export default async function checkSundaySchedule({
  page,
  expect,
  context,
  browser,
  baseURL,
}) {
  await page.goto("/meetings/sunday");
  if (new URL(page.url()).pathname === "/login") {
    await expect(
      page.getByText(/Local development: use code 123456/),
    ).toBeVisible();
    await page.getByLabel("Email", { exact: true }).fill("demo@example.test");
    await page.getByRole("button", { name: "Log in", exact: true }).click();
    await page.getByLabel("Code", { exact: true }).fill("123456");
    await page.waitForURL((url) => url.pathname !== "/login");
    await page.goto("/meetings/sunday");
  }

  const grid = page.getByRole("grid", { name: "Sunday meeting schedule" });
  await expect(grid).toBeVisible();
  const row = grid
    .getByRole("row")
    .filter({ has: page.getByRole("button", { name: /^Select hymn/ }) })
    .first();
  const column = async (name) =>
    (await grid.getByRole("columnheader").allTextContents()).indexOf(name);
  const informationIndex = await column("Information");
  const hymnIndex = await column("Opening hymn");
  const info = row.getByRole("gridcell").nth(informationIndex);
  const hymn = row.getByRole("gridcell").nth(hymnIndex);
  const dialog = page.getByRole("dialog");
  await expect(info).toBeVisible();

  const originalText = await info.innerText();
  await info.click();
  await expect(info).toBeFocused();
  await page.keyboard.type("Unsaved draft");
  const field = info.getByRole("textbox");
  await field.dblclick();
  await expect(field).toHaveValue("Unsaved draft");
  await field.press("Escape");
  await expect(info).toBeFocused();
  await expect(info).toHaveText(originalText);

  await info.dblclick();
  await expect(field).toHaveValue(
    originalText === "Add information" ? "" : originalText,
  );
  await field.press("Escape");
  for (let i = informationIndex; i > hymnIndex; i--)
    await page.keyboard.press("ArrowLeft");
  await expect(hymn).toBeFocused();
  await page.keyboard.type("12");
  await expect(dialog.getByRole("combobox")).toHaveValue("12");
  await page.keyboard.press("Escape");
  await expect(hymn).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.type("3");
  await expect(dialog.getByRole("combobox")).toBeFocused();
  await expect(dialog.getByRole("combobox")).toHaveValue("3");
  await page.keyboard.press("Escape");

  const mobile = await browser.newContext({
    baseURL,
    storageState: await context.storageState(),
    viewport: { width: 320, height: 640 },
    isMobile: true,
    hasTouch: true,
  });
  try {
    const phone = await mobile.newPage();
    await phone.goto("/meetings/sunday");
    const mobileRow = phone
      .getByRole("grid")
      .getByRole("row")
      .filter({
        has: phone.getByRole("button", { name: /^Select hymn/ }),
      })
      .first();
    const mobileInfo = mobileRow.getByRole("gridcell").nth(informationIndex);
    await mobileInfo.tap();
    await expect(mobileInfo.getByRole("textbox")).toBeFocused();
    assert(
      await phone.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await phone.keyboard.press("Escape");
    await mobileRow.getByRole("gridcell").nth(hymnIndex).tap();
    await expect(phone.getByRole("dialog").getByRole("combobox")).toBeFocused();
  } finally {
    await mobile.close();
  }
}
