import { test, expect } from "@playwright/test";
import { productKinds, nitori } from "../src/nitori";

test("宜得利專區可搜尋、放入、原位替換及還原商品", async ({ page }, info) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const loaded = new Set<string>();
  page.on("response", (r) => {
    if (r.ok() && r.url().endsWith(".glb"))
      loaded.add(new URL(r.url()).pathname);
  });
  await page.goto("./");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("裝潢設計").click();
  await button("宜得利家居").click();
  await expect(page.locator(".product-card")).toHaveCount(6);
  expect(
    await page
      .locator(".product-card")
      .evaluateAll((cards) =>
        cards.every(
          (c) =>
            c.clientHeight >= c.scrollHeight && c.clientWidth >= c.scrollWidth,
        ),
      ),
  ).toBe(true);
  const search = page.getByLabel("搜尋家具");
  await search.fill("pd022");
  await expect(page.locator(".product-card")).toHaveCount(1);
  await search.fill("2110100019579");
  await expect(page.locator(".product-card a")).toHaveAttribute(
    "href",
    nitori.nitoriC113.url,
  );
  await search.clear();
  const selected = () =>
    page.evaluate(() =>
      JSON.parse(localStorage.getItem("bihu-12d-model-v1")!).pieces.at(-1),
    );
  for (const kind of productKinds) {
    const add = button("＋ " + nitori[kind].catalog[0]);
    await add.scrollIntoViewIfNeeded();
    await expect
      .poll(() =>
        add
          .locator("img")
          .evaluate((img: HTMLImageElement) => img.naturalWidth),
      )
      .toBeGreaterThan(0);
    if (kind === "nitoriPD022")
      await page
        .locator(".catalog")
        .screenshot({ path: info.outputPath("library.png") });
    await add.click();
    expect((await selected()).kind).toBe(kind);
    await expect
      .poll(() => loaded.has("/home-studio/models/" + kind + ".glb"), {
        timeout: 15000,
      })
      .toBe(true);
  }
  await page.getByLabel("編輯家具").selectOption({ index: 11 });
  await button("旋轉 90°").click();
  const replace = button("以 BS12 替換所選家具");
  await page.getByLabel("鎖定位置與尺寸").check();
  await expect(replace).toBeDisabled();
  await page.getByLabel("鎖定位置與尺寸").uncheck();
  await replace.click();
  const width = page.getByLabel("寬 m", { exact: true });
  await expect(width).toHaveValue("2.1");
  await expect(page.getByLabel("旋轉 °", { exact: true })).toHaveValue("90");
  await button("復原").click();
  await expect(width).toHaveValue("1.82");
  await width.fill("1.9");
  await width.press("Enter");
  await button("還原商品尺寸與材質").click();
  await expect(width).toHaveValue("1.82");
  await page.reload();
  await button("裝潢設計").click();
  await expect(page.getByLabel("編輯家具").locator("option")).toHaveCount(17);
  await page.setViewportSize({ width: 390, height: 844 });
  await button("宜得利家居").click();
  await page.getByLabel("搜尋家具").fill("t12 150a");
  await expect(page.locator(".product-card")).toHaveCount(1);
  await page.locator(".product-add").click();
  expect((await selected()).kind).toBe("nitoriT12150");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
  expect(errors).toEqual([]);
});
