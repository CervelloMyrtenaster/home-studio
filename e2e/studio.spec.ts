import { test, expect } from "@playwright/test";
test("全戶導覽、丈量與家具紀錄", async ({ page }, info) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("./");
  await expect(page.getByRole("heading", { name: "3D 鳥瞰" })).toBeVisible();
  await page.waitForFunction(() =>
    performance
      .getEntriesByType("resource")
      .some((r) => r.name.endsWith(".glb")),
  );
  await page.waitForTimeout(900);
  await page.screenshot({ path: info.outputPath("dollhouse.png") });
  await page.getByRole("button", { name: "2D 平面", exact: true }).click();
  await expect(page.locator(".map-label")).toHaveCount(10);
  await page.getByLabel("疊合客變原圖").check();
  await page.getByLabel("兩點距離丈量").check();
  const canvas = page.locator("canvas"),
    b = await canvas.boundingBox();
  await canvas.click({ position: { x: b!.width * 0.43, y: b!.height * 0.5 } });
  await canvas.click({ position: { x: b!.width * 0.59, y: b!.height * 0.55 } });
  await expect(page.locator(".view-foot")).toContainText("測距");
  await page.getByRole("button", { name: "裝潢設計", exact: true }).click();
  await page.getByRole("button", { name: "＋ 茶几", exact: true }).click();
  await page.getByLabel("寬 m", { exact: true }).fill("1.13");
  await page.getByLabel("寬 m", { exact: true }).press("Enter");
  await page.getByRole("button", { name: "複製", exact: true }).click();
  const stored = () =>
    page.evaluate(() => JSON.parse(localStorage.getItem("bihu-12d-model-v1")!));
  let d = await stored();
  expect(d.pieces.at(-1).w).toBe(1.13);
  const n = d.pieces.length;
  await page.getByRole("button", { name: "復原", exact: true }).click();
  expect((await stored()).pieces.length).toBe(n - 1);
  await page.getByRole("button", { name: "重做", exact: true }).click();
  expect((await stored()).pieces.length).toBe(n);
  await page.reload();
  await page.getByRole("button", { name: "裝潢設計", exact: true }).click();
  await expect(page.getByLabel("編輯家具").locator("option")).toHaveCount(
    n + 1,
  );
  await page.getByRole("button", { name: "第一人稱", exact: true }).click();
  await expect(page.locator(".loading")).toHaveCount(0, { timeout: 20000 });
  await expect
    .poll(() => page.locator(".mini g").getAttribute("transform"))
    .not.toContain("translate(0 0)");
  await page.getByLabel("選擇空間").selectOption("small");
  await expect(page.locator(".metrics")).toContainText("小臥室");
  const transform = () => page.locator(".mini g").getAttribute("transform"),
    before = await transform();
  await page.keyboard.down("w");
  await page.waitForTimeout(900);
  await page.keyboard.up("w");
  await expect.poll(transform).not.toBe(before);
  await page.screenshot({ path: info.outputPath("walk.png") });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole("group", { name: "移動搖桿" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
  expect(errors).toEqual([]);
});
