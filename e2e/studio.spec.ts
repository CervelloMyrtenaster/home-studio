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

test("方案隔離、精確工具與 CAD 匯出", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "裝潢設計", exact: true }).click();
  await page.getByText("管理方案", { exact: true }).click();
  await page.getByLabel("方案名稱").fill("方案 B");
  await page.getByRole("button", { name: "新增空白方案" }).click();
  await page.getByText("管理方案", { exact: true }).click();
  await page.getByRole("button", { name: "＋ 茶几", exact: true }).click();
  await page.getByLabel("精度", { exact: true }).selectOption("0.001");
  const input = page.getByLabel("X m", { exact: true });
  const before = Number(await input.inputValue());
  await page.getByRole("button", { name: "→", exact: true }).click();
  expect(Number(await input.inputValue())).toBeCloseTo(before + 0.001, 3);
  await page.getByLabel("鎖定位置與尺寸").check();
  await expect(input).toBeDisabled();
  await page.getByLabel("正交俯視編輯").check();
  await page.getByText("輸出文件", { exact: true }).click();
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "CAD 平面 DXF" }).click(),
  ]);
  expect(file.suggestedFilename()).toBe("方案 B.dxf");
  await page.getByText("輸出文件", { exact: true }).click();
  await page
    .getByLabel("設計方案", { exact: true })
    .selectOption({ label: "原始配置" });
  await expect(page.getByLabel("編輯家具").locator("option")).not.toHaveCount(
    2,
  );
  await page
    .getByLabel("設計方案", { exact: true })
    .selectOption({ label: "方案 B" });
  await page.reload();
  await page.getByRole("button", { name: "裝潢設計", exact: true }).click();
  await expect(page.getByLabel("編輯家具").locator("option")).toHaveCount(2);
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
});

test("物件批次排列、復原與備份匯入", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "裝潢設計", exact: true }).click();
  const project = () =>
    page.evaluate(() =>
      JSON.parse(localStorage.getItem("bihu-12d-project-v2")!),
    );
  const pieces = (p: any) =>
    p.scenarios.find((s: any) => s.id === p.active).design.pieces;
  await page.getByRole("button", { name: "＋ 茶几", exact: true }).click();
  const stage = await project();
  await page.getByText("多選與排列", { exact: true }).click();
  await page.getByRole("button", { name: "全選可移動物件" }).click();
  await page.getByRole("button", { name: "X 置中", exact: true }).click();
  expect(
    new Set(pieces(await project()).map((p: any) => p.x.toFixed(6))).size,
  ).toBe(1);
  await page.getByRole("button", { name: "復原", exact: true }).click();
  expect(pieces(await project())).toEqual(pieces(stage));
  await page.getByText("管理方案", { exact: true }).click();
  await page.getByLabel("匯入備份方案").setInputFiles({
    name: "backup.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({ format: "bihu-12d-design", version: 1, project: stage }),
    ),
  });
  await expect(page.getByText("已匯入 1 個方案")).toBeVisible();
  expect((await project()).scenarios).toHaveLength(2);
  expect(pieces(await project())).toEqual(pieces(stage));
});
test("參數櫃、投射燈、渲染操作", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("./");
  await page.getByRole("button", { name: "裝潢設計", exact: true }).click();
  await page.getByRole("button", { name: "＋ 玄關鞋櫃" }).click();
  const bays = page.getByLabel("分格數");
  await bays.fill("3");
  await bays.press("Enter");
  await page.getByText("PBR 表面編輯").click();
  const rough = page.getByLabel("粗糙度");
  await rough.fill("0.24");
  await rough.press("Enter");
  await page.getByRole("button", { name: "＋ 可調投射燈" }).click();
  const flux = page.getByLabel("光通量 lm");
  await flux.fill("900");
  await flux.press("Enter");
  const data = await page.evaluate(
    () => JSON.parse(localStorage.getItem("bihu-12d-model-v1")!).pieces,
  );
  expect(data.at(-1).light.lumens).toBe(900);
  expect(data.at(-2).build.bays).toBe(3);
  expect(data.at(-2).finish.rough).toBe(0.24);
  await page
    .getByRole("button", { name: "高品質渲染" })
    .click({ timeout: 10000 });
  await page.getByRole("button", { name: "開始渲染" }).click();
  await page
    .getByRole("button", { name: "取消渲染" })
    .click({ timeout: 12000 });
  await expect(page.getByText("已取消渲染")).toBeVisible({ timeout: 15000 });
  expect(errors).toEqual([]);
});
test("完成低採樣漸進渲染並下載", async ({ page }) => {
  test.setTimeout(120000);
  page.on("pageerror", (e) => console.log(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 500));
  });
  await page.goto("./");
  await page.addStyleTag({
    content: ".scene.house {width:240px;height:180px;min-height:0}",
  });
  await page.getByRole("button", { name: "高品質渲染" }).click();
  await page.getByLabel("採樣數").selectOption("4");
  await page.getByRole("button", { name: "開始渲染" }).click();
  await expect(page.locator(".render-box [role=status]")).toHaveText(
    /已完成|無法執行/,
    { timeout: 90000 },
  );
  await expect(page.locator(".render-box [role=status]")).toContainText(
    "已完成",
  );
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "儲存 PNG" }).click(),
  ]);
  expect(await download.failure()).toBeNull();
});
