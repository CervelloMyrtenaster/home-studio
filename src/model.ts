import {
  systems,
  settings,
  type Lighting,
  type FinishSpec,
  type Build,
} from "./systems";
import data from "./floorplan.json";
import { productCatalog, productMaterials } from "./nitori";
export const plan = data;
export type Point = [number, number];
export type Room = (typeof plan.rooms)[number];
export type Solid = (typeof plan.fixtures)[number];
export const rooms = plan.rooms;
export const roomAt = (x: number, z: number) =>
  rooms.find((r) => inside(x, z, r.polygon));
export function inside(x: number, z: number, p: number[][]) {
  let hit = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [a, b] = p[i],
      [c, d] = p[j];
    if (b > z !== d > z && x < ((c - a) * (z - b)) / (d - b) + a) hit = !hit;
  }
  return hit;
}
export function stats(r: Room) {
  const p = r.polygon,
    x = p.map((q) => q[0]),
    z = p.map((q) => q[1]);
  return {
    width: Math.max(...x) - Math.min(...x),
    depth: Math.max(...z) - Math.min(...z),
    area:
      Math.abs(
        p.reduce(
          (v, [a, b], i) =>
            v + a * p[(i + 1) % p.length][1] - b * p[(i + 1) % p.length][0],
          0,
        ),
      ) / 2,
  };
}
export const materials: Record<
  string,
  { name: string; color: string; rough: number; metal?: number }
> = {
  paint: { name: "暖白塗料", color: "#eee8dd", rough: 0.94 },
  sage: { name: "鼠尾草漆", color: "#a8b3a2", rough: 0.9 },
  oak: { name: "白橡木", color: "#d1b998", rough: 0.72 },
  walnut: { name: "胡桃木地板", color: "#937056", rough: 0.65 },
  tile: { name: "米色磁磚", color: "#ded8cb", rough: 0.36 },
  stone: { name: "霧灰石材", color: "#adb1a9", rough: 0.52 },
  joinery: { name: "原木木作", color: "#be9872", rough: 0.66 },
  glass: { name: "清玻璃", color: "#b7d9d8", rough: 0.12 },
  metal: { name: "霧銀金屬", color: "#a3abae", rough: 0.34, metal: 0.82 },
  brass: { name: "拉絲黃銅", color: "#b1935f", rough: 0.35, metal: 0.7 },
  linen: { name: "米白亞麻", color: "#dfd5c2", rough: 0.96 },
  dark: { name: "炭灰", color: "#444744", rough: 0.6 },
  ceramic: { name: "白瓷", color: "#f5f4eb", rough: 0.21 },
  ...productMaterials,
};
export const catalog = {
  ...systems,
  sofa: ["雙人沙發", 1.85, 0.85, 0.86, "linen"],
  coffee: ["茶几", 0.88, 0.46, 0.52, "walnut"],
  dining: ["餐桌", 1.35, 0.75, 0.78, "oak"],
  chair: ["餐椅", 0.45, 0.83, 0.5, "sage"],
  media: ["電視櫃", 1.65, 0.46, 0.4, "walnut"],
  bed: ["雙人床組", 1.52, 1.02, 1.97, "linen"],
  wardrobe: ["衣櫃", 1.4, 2.1, 0.58, "oak"],
  desk: ["書桌", 1.14, 0.75, 0.56, "joinery"],
  cabinet: ["收納櫃", 0.82, 0.99, 0.38, "sage"],
  lamp: ["立燈", 0.36, 1.48, 0.36, "linen"],
  fridge: ["冰箱", 0.68, 1.73, 0.68, "metal"],
  ...productCatalog,
} as const;
export type Kind = keyof typeof catalog;
export type Piece = {
  y?: number;
  build?: Build;
  finish?: FinishSpec;
  light?: Lighting;
  name?: string;
  locked?: boolean;
  id: string;
  kind: Kind;
  x: number;
  z: number;
  w: number;
  h: number;
  d: number;
  angle: number;
  material: string;
  price?: number;
};
export type Design = {
  pieces: Piece[];
  floors: Record<string, string>;
  walls: Record<string, string>;
};
export const styles: Record<string, string[]> = {
  現代簡約: ["tile", "paint", "dark", "linen"],
  日式無印: ["oak", "paint", "joinery", "linen"],
  北歐: ["oak", "sage", "oak", "sage"],
  奶油風: ["tile", "paint", "oak", "linen"],
  現代輕奢: ["stone", "paint", "brass", "dark"],
};
export function createPiece(
  kind: Kind,
  x: number,
  z: number,
  angle = 0,
): Piece {
  const [, w, h, d, material] = catalog[kind];
  return {
    id: crypto.randomUUID(),
    kind,
    x,
    z,
    w,
    h,
    d,
    angle,
    material,
    ...settings(kind),
  };
}
export const defaults = (): Design => ({
  floors: {},
  walls: {},
  pieces: [
    createPiece("sofa", 2.43, 1.78, 90),
    createPiece("coffee", 3.57, 1.76, 90),
    createPiece("media", 5.02, 1.77, 90),
    createPiece("dining", 3.31, -2.45, 90),
    createPiece("chair", 2.63, -2.45, 90),
    createPiece("chair", 3.99, -2.45, -90),
    createPiece("bed", -2.54, 2.34, 90),
    createPiece("bed", 0.64, 2.13),
    createPiece("desk", -0.12, 0.26),
    createPiece("lamp", 2.48, 0.1),
  ],
});
export const structure: Solid[] = [];
export const panes: Solid[] = [];
for (const w of plan.walls) {
  const dx = w.end[0] - w.start[0],
    dz = w.end[1] - w.start[1],
    length = Math.hypot(dx, dz);
  function segment(
    a: number,
    b: number,
    y: number,
    top: number,
    material = "paint",
    thin = w.thickness,
    list = structure,
  ) {
    if (b - a < 0.001 || top - y < 0.001) return;
    const c = (a + b) / 2 / length;
    list.push({
      id: w.id + "-" + a + "-" + y,
      position: [w.start[0] + c * dx, (y + top) / 2, w.start[1] + c * dz],
      size: [dx ? b - a : thin, top - y, dz ? b - a : thin],
      material,
    });
  }
  let cursor = 0;
  for (const o of w.openings) {
    const end = o.offset + o.width;
    segment(cursor, o.offset, 0, w.height);
    segment(o.offset, end, 0, o.sill);
    segment(o.offset, end, o.top, w.height);
    if (o.kind === "entry")
      segment(o.offset, end, 0, o.top, "dark", 0.06, panes);
    if ("swing" in o && o.swing) {
      const hinge = o.hinge === "start" ? o.offset : end;
      const [sx, sz] = o.swing;
      const x = w.start[0] + (dx * hinge) / length;
      const z = w.start[1] + (dz * hinge) / length;
      panes.push({
        id: w.id + "-leaf",
        position: [x + (sx * o.width) / 2, o.top / 2, z + (sz * o.width) / 2],
        size: [sx ? o.width : 0.04, o.top - 0.025, sz ? o.width : 0.04],
        material: "joinery",
      });
      segment(o.offset, o.offset + 0.03, 0, o.top, "joinery", 0.14, panes);
      segment(end - 0.03, end, 0, o.top, "joinery", 0.14, panes);
    }
    if (o.kind === "window" || o.kind === "sliding") {
      const glassEnd = o.kind === "sliding" ? o.offset + o.width * 0.46 : end;
      segment(o.offset, glassEnd, o.sill, o.top, "glass", 0.035, panes);
      segment(o.offset, o.offset + 0.035, o.sill, o.top, "dark", 0.065, panes);
      segment(glassEnd - 0.035, glassEnd, o.sill, o.top, "dark", 0.065, panes);
      segment(o.offset, glassEnd, o.sill, o.sill + 0.04, "dark", 0.065, panes);
      segment(o.offset, glassEnd, o.top - 0.04, o.top, "dark", 0.065, panes);
    }
    cursor = end;
  }
  segment(cursor, length, 0, w.height);
}
export function footprint(p: Piece, pad = 0): Point[] {
  const a = (p.angle * Math.PI) / 180,
    c = Math.cos(a),
    s = Math.sin(a);
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([i, j]) => {
    const x = i * (p.w / 2 + pad),
      z = j * (p.d / 2 + pad);
    return [p.x + c * x + s * z, p.z - s * x + c * z];
  });
}
function intersects(a: Point[], b: Point[]) {
  return [a, b].every((poly) =>
    poly.slice(0, 2).every(([x, z], i) => {
      const q = poly[i + 1],
        nx = q[1] - z,
        nz = x - q[0],
        project = (p: Point[]) => p.map(([u, v]) => nx * u + nz * v);
      const u = project(a),
        v = project(b);
      return (
        Math.max(...u) > Math.min(...v) + 0.00001 &&
        Math.max(...v) > Math.min(...u) + 0.00001
      );
    }),
  );
}
export const obstacles = [
  ...structure,
  ...panes,
  ...plan.columns,
  ...plan.fixtures,
].filter((s) => s.position[1] - s.size[1] / 2 < 1.95);
export function warnings(p: Piece, others: Piece[]) {
  const shape = footprint(p),
    alert: string[] = [];
  if (![...shape, [p.x, p.z]].every(([x, z]) => roomAt(x, z)))
    alert.push("超出住宅範圍");
  const y = p.y ?? 0;
  const overlapsHeight = (base: number, height: number) =>
    base < y + p.h - 0.0001 && y < base + height - 0.0001;
  const hits = (pad: number) =>
    others.some(
      (o) =>
        o.id !== p.id &&
        overlapsHeight(o.y ?? 0, o.h) &&
        intersects(footprint(p, pad), footprint(o)),
    );
  if (hits(0)) alert.push("與家具重疊");
  const nearWall = (pad: number) =>
    [
      ...structure,
      ...panes,
      ...plan.columns,
      ...plan.fixtures,
      ...plan.beams,
    ].some((o) => {
      if (!overlapsHeight(o.position[1] - o.size[1] / 2, o.size[1]))
        return false;
      const [x, , z] = o.position,
        [w, , d] = o.size;
      return intersects(footprint(p, pad), [
        [x - w / 2, z - d / 2],
        [x + w / 2, z - d / 2],
        [x + w / 2, z + d / 2],
        [x - w / 2, z + d / 2],
      ]);
    });
  if (nearWall(0)) alert.push("碰到牆面或設備");
  if (!hits(0) && hits(0.6)) alert.push("家具間距小於 60 cm");
  const ceiling = plan.ceilings.find((c) => c.room === roomAt(p.x, p.z)?.id);
  if (ceiling && y + p.h > ceiling.elevation + 0.0001)
    alert.push("超過天花板高度");
  if (
    ["desk", "workstation"].includes(p.kind) &&
    (y + p.h < 0.68 || y + p.h > 0.8)
  )
    alert.push("桌面超出 68–80 cm 參考範圍");
  if (p.build && ["panel", "drawer"].includes(p.build.front)) {
    const angle = (p.angle * Math.PI) / 180;
    const front = {
      ...p,
      d: 0.75,
      x: p.x + (Math.sin(angle) * (p.d + 0.75)) / 2,
      z: p.z + (Math.cos(angle) * (p.d + 0.75)) / 2,
    };
    if (
      others.some(
        (o) =>
          o.id !== p.id &&
          overlapsHeight(o.y ?? 0, o.h) &&
          intersects(footprint(front), footprint(o)),
      )
    )
      alert.push("櫃前 75 cm 操作區有家具");
  }
  return alert;
}
export function aligned(p: Piece): Piece {
  const candidates = plan.walls
    .map((w) => {
      const dx = w.end[0] - w.start[0],
        dz = w.end[1] - w.start[1],
        t = Math.max(
          0,
          Math.min(
            1,
            ((p.x - w.start[0]) * dx + (p.z - w.start[1]) * dz) /
              (dx * dx + dz * dz),
          ),
        );
      const x = w.start[0] + dx * t,
        z = w.start[1] + dz * t;
      return {
        w,
        x,
        z,
        dist: Math.hypot(p.x - x, p.z - z),
        horizontal: Math.abs(dx) > Math.abs(dz),
      };
    })
    .sort((a, b) => a.dist - b.dist);
  const { w, x, z, horizontal } = candidates[0],
    offset = w.thickness / 2 + p.d / 2 + 0.015;
  return {
    ...p,
    x: horizontal ? p.x : x + (p.x >= x ? 1 : -1) * offset,
    z: horizontal ? z + (p.z >= z ? 1 : -1) * offset : p.z,
    angle: horizontal ? 0 : 90,
  };
}
