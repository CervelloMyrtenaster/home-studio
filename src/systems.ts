import type { Piece } from "./model";

export const systems = {
  shoe: ["玄關鞋櫃", 1.2, 2.1, 0.36, "oak"],
  entry: ["落塵區收納櫃", 1.2, 0.46, 0.42, "joinery"],
  tvUnit: ["系統電視櫃", 2.1, 0.48, 0.44, "walnut"],
  showcase: ["玻璃展示櫃", 0.95, 2.1, 0.4, "brass"],
  closet: ["系統衣櫃", 1.8, 2.35, 0.6, "oak"],
  dressing: ["更衣室開放櫃", 1.6, 2.2, 0.58, "walnut"],
  storage: ["分格收納櫃", 1.2, 1.6, 0.45, "sage"],
  workstation: ["工作區書桌", 1.5, 0.75, 0.68, "oak"],
  books: ["書櫃", 1.2, 2.1, 0.32, "joinery"],
  upper: ["廚房上櫃", 1.6, 0.74, 0.35, "paint"],
  lower: ["廚房下櫃", 1.8, 0.88, 0.6, "oak"],
  island: ["廚房中島", 1.6, 0.9, 0.86, "walnut"],
  vanity: ["浴室浴櫃", 0.9, 0.55, 0.5, "joinery"],
  mirror: ["浴室鏡櫃", 0.9, 0.8, 0.17, "metal"],
  ceiling: ["木作天花板", 2.4, 0.12, 1.8, "oak"],
  cove: ["間接照明燈槽", 2.4, 0.16, 0.32, "paint"],
  slats: ["木格柵", 1.2, 2.4, 0.09, "oak"],
  screen: ["屏風", 1.5, 1.8, 0.08, "walnut"],
  partition: ["非結構隔間", 2, 2.5, 0.11, "paint"],
  pendant: ["吊燈", 0.48, 0.24, 0.48, "brass"],
  spot: ["可調投射燈", 0.14, 0.17, 0.14, "dark"],
} as const;
export type Build = {
  bays: number;
  shelves: number;
  mm: number;
  front: "open" | "panel" | "glass" | "drawer";
};
export type FinishSpec = {
  color: string;
  rough: number;
  metal: number;
  opacity: number;
  coat: number;
};
export type Lighting = {
  lumens: number;
  kelvin: number;
  angle: number;
  tilt: number;
};
export function settings(kind: Piece["kind"]): Partial<Piece> {
  const elevation: Record<string, number> = {
    upper: 1.5,
    vanity: 0.28,
    mirror: 1.15,
    ceiling: 2.6,
    cove: 2.45,
    pendant: 2.05,
    spot: 2.55,
  };
  const p: Partial<Piece> = {};
  if (kind in elevation) p.y = elevation[kind];
  if (["lamp", "spot", "pendant", "cove"].includes(kind))
    p.light = {
      lumens: kind === "lamp" ? 350 : 800,
      kelvin: 3000,
      angle: 42,
      tilt: 0,
    };
  if (
    Object.hasOwn(systems, kind) &&
    !["pendant", "spot", "partition"].includes(kind)
  ) {
    const open = [
      "books",
      "dressing",
      "workstation",
      "ceiling",
      "cove",
      "slats",
      "screen",
    ];
    p.build = {
      bays:
        kind === "slats"
          ? 16
          : kind === "screen"
            ? 8
            : kind === "workstation"
              ? 1
              : 2,
      shelves:
        kind === "books" || kind === "shoe"
          ? 5
          : [
                "closet",
                "dressing",
                "workstation",
                "ceiling",
                "slats",
                "screen",
                "cove",
              ].includes(kind)
            ? 0
            : 1,
      mm: 18,
      front: open.includes(kind)
        ? "open"
        : kind === "showcase"
          ? "glass"
          : ["lower", "entry", "vanity"].includes(kind)
            ? "drawer"
            : "panel",
    };
  }
  return p;
}
export type Board = {
  name: string;
  size: [number, number, number];
  pos: [number, number, number];
  finish?: string;
};
export function boards(p: Piece) {
  const parts: Board[] = [];
  const part = (
    name: string,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    finish?: string,
  ) => {
    if (Math.min(w, h, d) > 0)
      parts.push({ name, size: [w, h, d], pos: [x, y, z], finish });
  };
  const { w, h, d, kind } = p;
  const { bays, shelves, mm, front } = p.build ?? {
    bays: 1,
    shelves: 0,
    mm: 18,
    front: "open",
  };
  const t = Math.min(
    mm / 1000,
    w / (2 * bays + 2),
    h / (2 * shelves + 4),
    d / 4,
  );
  if (kind === "partition" || kind === "spot" || kind === "pendant") {
    part("本體", w, h, d, 0, h / 2, 0);
  } else if (kind === "slats" || kind === "screen") {
    for (let i = 0; i < bays; i++)
      part("直柵", t, h, d, ((i + 0.5) * w) / bays - w / 2, h / 2, 0);
    if (kind === "screen")
      part("屏板", w, h * 0.76, t, 0, h / 2, -d / 2 + t / 2);
  } else if (kind === "ceiling" || kind === "cove") {
    part("底板", w, t, d, 0, t / 2, 0);
    for (const side of [-1, 1])
      part("邊板", w, h - t, t, 0, (h + t) / 2, (side * (d - t)) / 2);
    if (kind === "ceiling")
      for (let i = 0; i <= bays; i++)
        part(
          "骨架",
          t,
          h - t,
          d - 2 * t,
          (i / bays - 0.5) * (w - t),
          (h + t) / 2,
          0,
        );
    else part("燈帶", w * 0.98, t, t, 0, t * 1.5, 0, "light");
  } else {
    const face = front === "open" ? 0 : t;
    const depth = d - face;
    const width = (w - (bays + 1) * t) / bays;
    const pitch = (h - t) / (shelves + 1);
    for (let i = 0; i <= bays; i++)
      part(
        "側板",
        t,
        h - t,
        depth,
        (i / bays - 0.5) * (w - t),
        (h - t) / 2,
        -face / 2,
      );
    part(
      "頂板",
      w,
      t,
      d,
      0,
      h - t / 2,
      0,
      ["island", "lower", "vanity"].includes(kind) ? "stone" : undefined,
    );
    if (kind !== "workstation")
      part("背板", w - 2 * t, h - t, t, 0, (h - t) / 2, -d / 2 + t / 2);
    for (let i = 0; i < bays; i++) {
      const x = (i + 0.5) * (width + t) - (w - t) / 2;
      if (kind !== "workstation")
        for (let j = 0; j <= shelves; j++)
          part(
            "層板",
            width,
            t,
            depth - t,
            x,
            j * pitch + t / 2,
            (t - face) / 2,
          );
      if (["closet", "dressing"].includes(kind))
        part("吊衣桿", width, t, t, x, h * 0.87, 0, "metal");
      if (face) {
        const rows = front === "drawer" ? shelves + 1 : 1;
        for (let j = 0; j < rows; j++) {
          const y = ((j + 0.5) * (h - t)) / rows;
          part(
            front === "drawer" ? "抽面" : "門片",
            width + t - 0.003,
            (h - t) / rows - 0.003,
            t,
            x,
            y,
            (d - t) / 2,
            kind === "mirror"
              ? "mirror"
              : front === "glass"
                ? "glass"
                : undefined,
          );
          part(
            "把手",
            Math.min(width * 0.45, 0.13),
            0.012,
            0.018,
            x,
            y,
            d / 2 + 0.009,
            "metal",
          );
        }
      }
    }
  }
  return parts;
}
