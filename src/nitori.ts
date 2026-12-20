export const brand = "宜得利家居";

export const productMaterials = {
  beigeEpu: { name: "米色合成皮革", color: "#e5ccb0", rough: 0.48 },
  greyFabric: { name: "淺灰貓抓布", color: "#cdcac6", rough: 0.92 },
  beigeFabric: { name: "米色貓抓布", color: "#cdb9a5", rough: 0.92 },
  graphiteFabric: { name: "深灰聚酯纖維", color: "#65646b", rough: 0.9 },
  brownLeather: { name: "暗褐合成皮革", color: "#554340", rough: 0.49 },
  whiteSlab: { name: "霧白陶板", color: "#eeebe7", rough: 0.32 },
};

function product(
  model: string,
  name: string,
  variant: string,
  id: string,
  [width, depth, height]: [number, number, number],
  surface: keyof typeof productMaterials,
  type: "sofa" | "chair" | "dining",
) {
  return {
    model,
    name,
    variant,
    type,
    surface,
    sku: id.replace(/s$/, ""),
    url: "https://www.nitori-net.tw/product/" + id,
    // Product sheets use W × D × H in mm. The studio uses XYZ in metres.
    catalog: [
      name + " " + model,
      width / 1000,
      height / 1000,
      depth / 1000,
      surface,
    ] as const,
  };
}

export const nitori = {
  nitoriPD022: product(
    "PD02-2",
    "耐磨合成皮革3人用沙發",
    "米色 · EPU 合成皮革",
    "2110300029781s",
    [1820, 900, 950],
    "beigeEpu",
    "sofa",
  ),
  nitoriBS12: product(
    "BS12",
    "耐磨耐刮防潑水貓抓布3人用布沙發",
    "淺灰色 · 附抱枕",
    "2190300001000s",
    [2100, 990, 950],
    "greyFabric",
    "sofa",
  ),
  nitoriC113: product(
    "C-113",
    "耐磨耐刮防潑水貓抓布實木餐椅",
    "原木色／米色 · 櫸木",
    "2110100019579s",
    [533, 511, 751],
    "beigeFabric",
    "chair",
  ),
  nitoriTS305: product(
    "TS305",
    "餐椅",
    "深灰色 · 聚酯纖維、鋼",
    "4000502s",
    [500, 550, 790],
    "graphiteFabric",
    "chair",
  ),
  nitoriYA361: product(
    "YA361",
    "餐椅",
    "暗褐色／黑色 · 合成皮革、鋼",
    "2110100027765s",
    [440, 580, 945],
    "brownLeather",
    "chair",
  ),
  nitoriT12150: product(
    "T-12 150A",
    "實木陶板餐桌",
    "原木色／白色 · 櫸木",
    "2190100002993",
    [1500, 900, 700],
    "whiteSlab",
    "dining",
  ),
};
type ProductKind = keyof typeof nitori;
export const productKinds = Object.keys(nitori) as ProductKind[];
export const productCatalog = Object.fromEntries(
  productKinds.map((k) => [k, nitori[k].catalog]),
) as Record<ProductKind, ReturnType<typeof product>["catalog"]>;

export function productOf(kind: string) {
  return Object.hasOwn(nitori, kind) ? nitori[kind as ProductKind] : undefined;
}
