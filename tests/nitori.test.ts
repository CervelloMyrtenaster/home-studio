import { readFile } from "node:fs/promises";
import { Box3, Mesh } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { expect, it } from "vitest";
import { schedule } from "../src/exports";
import { createPiece, materials } from "../src/model";
import { nitori, productKinds } from "../src/nitori";
import { validDesign } from "../src/project";

const dimensions = {
  "PD02-2": [1820, 900, 950],
  BS12: [2100, 990, 950],
  "C-113": [533, 511, 751],
  TS305: [500, 550, 790],
  YA361: [440, 580, 945],
  "T-12 150A": [1500, 900, 700],
};

it.each(productKinds)(
  "宜得利 %s 模型落地置中，外框與規格相符",
  async (kind) => {
    const p = createPiece(kind, 0, 0);
    const bytes = await readFile("public/models/" + kind + ".glb");
    const { scene } = await new GLTFLoader().parseAsync(
      new Uint8Array(bytes).buffer,
      "",
    );
    scene.scale.set(p.w, p.h, p.d);
    const bounds = new Box3().setFromObject(scene, true);
    const [w, d, h] = dimensions[nitori[kind].model as keyof typeof dimensions];
    const mm = (n: number) => Math.round(n * 1000);
    expect(bounds.min.toArray().map((n) => Math.round(n * 2000))).toEqual([
      -w,
      0,
      -d,
    ]);
    expect(bounds.max.toArray().map((n) => Math.round(n * 2000))).toEqual([
      w,
      h * 2,
      d,
    ]);
    expect([p.w, p.d, p.h].map(mm)).toEqual([w, d, h]);
    const surfaces: string[] = [];
    scene.traverse((node) => {
      if (node instanceof Mesh) {
        surfaces.push(node.material.name);
        if (node.material.name === "finish") {
          expect("#" + node.material.color.getHexString()).toBe(
            materials[p.material].color,
          );
        }
      }
    });
    expect(surfaces).toContain("finish");
    expect(surfaces.length).toBeGreaterThan(1);
  },
);

it("宜得利商品改名及儲存後可從清單追溯品號", () => {
  const pieces = productKinds.map((k) => ({
    ...createPiece(k, 3, 2, 90),
    name: "自訂名稱",
  }));
  const design = { pieces, floors: {}, walls: {} };
  expect(validDesign(JSON.parse(JSON.stringify(design)))).toBe(true);
  const csv = schedule(design);
  for (const { sku, model, url } of Object.values(nitori)) {
    expect(csv).toContain(
      ["宜得利家居", model, sku, url].map((v) => '"' + v + '"').join(","),
    );
  }
});
