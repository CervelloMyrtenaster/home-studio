import { boards, systems } from "./systems";
import { brand, productOf } from "./nitori";
import {
  catalog,
  footprint,
  materials,
  plan,
  roomAt,
  stats,
  structure,
  type Design,
} from "./model";

export function download(name: string, data: string, type: string) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function schedule(design: Design) {
  const cell = (v: string | number) =>
    '"' +
    (typeof v === "string" && /^[\s]*[=+@-]/.test(v)
      ? "'" + v
      : String(v)
    ).replaceAll('"', '""') +
    '"';
  const rows = design.pieces.map((p) => {
    const product = productOf(p.kind);
    return [
      p.id,
      p.name || catalog[p.kind][0],
      roomAt(p.x, p.z)?.name || "未歸屬",
      ...[p.w, p.d, p.h, p.x, p.z].map((n) => Math.round(n * 1000)),
      p.angle,
      materials[p.material].name,
      p.price ?? "",
      Math.round((p.y ?? 0) * 1000),
      p.build?.bays ?? "",
      p.build?.shelves ?? "",
      p.finish?.color ?? materials[p.material].color,
      p.light?.lumens ?? "",
      p.light?.kelvin ?? "",
      product ? brand : "",
      product?.model ?? "",
      product?.sku ?? "",
      product?.url ?? "",
    ];
  });
  return (
    "\uFEFF" +
    [
      [
        "ID",
        "名稱",
        "空間",
        "寬 mm",
        "深 mm",
        "高 mm",
        "X mm",
        "Z mm",
        "角度",
        "材質",
        "預算 NT$",
        "離地 mm",
        "分格",
        "層板",
        "色碼",
        "光通量 lm",
        "色溫 K",
        "品牌",
        "型號",
        "商品編號",
        "商品連結",
      ],
      ...rows,
    ]
      .map((row) => row.map(cell).join(","))
      .join("\r\n")
  );
}

export function dxf(design: Design) {
  const entities: string[] = [];
  const line = (layer: string, a: number[], b: number[]) =>
    entities.push(
      "0",
      "LINE",
      "8",
      layer,
      "10",
      String(a[0] * 1000),
      "20",
      String(-a[1] * 1000),
      "11",
      String(b[0] * 1000),
      "21",
      String(-b[1] * 1000),
    );
  const polygon = (layer: string, p: number[][]) =>
    p.forEach((a, i) => line(layer, a, p[(i + 1) % p.length]));
  const blocks = [
    ...structure.filter((s) => s.position[1] - s.size[1] / 2 < 0.01),
    ...plan.columns,
  ];
  for (const block of blocks) {
    const [x, , z] = block.position,
      [w, , d] = block.size;
    polygon("WALLS", [
      [x - w / 2, z - d / 2],
      [x + w / 2, z - d / 2],
      [x + w / 2, z + d / 2],
      [x - w / 2, z + d / 2],
    ]);
  }
  for (const piece of design.pieces)
    polygon(
      piece.light ? "LIGHTING" : piece.build ? "JOINERY" : "FURNITURE",
      footprint(piece),
    );
  return [
    "0",
    "SECTION",
    "2",
    "HEADER",
    "9",
    "$INSUNITS",
    "70",
    "4",
    "0",
    "ENDSEC",
    "0",
    "SECTION",
    "2",
    "ENTITIES",
    ...entities,
    "0",
    "ENDSEC",
    "0",
    "EOF",
  ].join("\r\n");
}

export function printPlan(name: string, design: Design) {
  const html = window.open("", "_blank");
  if (!html) return false;
  const doc = html.document;
  doc.title = name;
  const heading = doc.createElement("h1");
  heading.textContent = name;
  const note = doc.createElement("p");
  note.textContent =
    "碧湖海川 12F D｜配置示意 · 尺寸依模型估算｜" +
    new Date().toLocaleDateString("zh-TW");
  const ns = "http://www.w3.org/2000/svg";
  const svg = doc.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "-5.9 -4.85 12 10");
  svg.style.width = "min(100%, 19cm)";
  const poly = (points: number[][], fill: string, stroke: string) => {
    const e = doc.createElementNS(ns, "polygon");
    e.setAttribute("points", points.map((p) => p.join(",")).join(" "));
    e.setAttribute("fill", fill);
    e.setAttribute("stroke", stroke);
    e.setAttribute("stroke-width", ".026");
    svg.append(e);
  };
  const label = (x: number, z: number, text: string, size: string) => {
    const e = doc.createElementNS(ns, "text");
    e.setAttribute("x", String(x));
    e.setAttribute("y", String(z));
    e.setAttribute("font-size", size);
    e.setAttribute("text-anchor", "middle");
    e.textContent = text;
    svg.append(e);
  };
  plan.rooms.forEach((r) => poly(r.polygon, "#f7f4e8", "#63766a"));
  design.pieces.forEach((p, i) => {
    poly(footprint(p), "#dbccc0", "#615b58");
    label(p.x, p.z, String(i + 1), ".20");
  });
  plan.rooms.forEach((r) =>
    label(
      r.anchor[0],
      r.anchor[1] - 0.22,
      r.name + " " + stats(r).area.toFixed(1) + " m²",
      ".19",
    ),
  );
  const list = doc.createElement("ol");
  design.pieces.forEach((p) => {
    const li = doc.createElement("li");
    li.textContent =
      (p.name || catalog[p.kind][0]) +
      " · " +
      [p.w, p.d, p.h].map((n) => Math.round(n * 1000)).join(" × ") +
      " mm";
    list.append(li);
  });
  doc.body.append(heading, note, svg, list);
  html.focus();
  html.print();
  return true;
}
export function partList(design: Design) {
  const lines = ["家具序號,類型,部件,寬 mm,高 mm,深 mm,材質"];
  design.pieces.forEach((p, i) => {
    if (!Object.hasOwn(systems, p.kind)) return;
    for (const b of boards(p)) {
      const material = b.finish ?? p.material;
      lines.push(
        [
          i + 1,
          catalog[p.kind][0],
          b.name,
          ...b.size.map((n) => Math.round(n * 1000)),
          materials[material]?.name ?? (material === "light" ? "燈帶" : "鏡面"),
        ].join(","),
      );
    }
  });
  return "\uFEFF" + lines.join("\r\n");
}

// CAD front elevations in millimetres. Each unit is laid out in its own local frame.
export function elevations(design: Design) {
  const entities: string[] = [];
  let origin = 0;
  function edge(x: number, y: number, u: number, v: number) {
    entities.push(
      "0",
      "LINE",
      "8",
      "ELEVATION",
      "10",
      String(x),
      "20",
      String(y),
      "11",
      String(u),
      "21",
      String(v),
    );
  }
  design.pieces.forEach((p, i) => {
    if (!Object.hasOwn(systems, p.kind)) return;
    for (const b of boards(p)) {
      const x = Math.round(
        origin + (b.pos[0] + p.w / 2 - b.size[0] / 2) * 1000,
      );
      const y = Math.round(((p.y ?? 0) + b.pos[1] - b.size[1] / 2) * 1000);
      const right = x + Math.round(b.size[0] * 1000),
        top = y + Math.round(b.size[1] * 1000);
      edge(x, y, right, y);
      edge(right, y, right, top);
      edge(right, top, x, top);
      edge(x, top, x, y);
    }
    entities.push(
      "0",
      "TEXT",
      "8",
      "LABELS",
      "10",
      String(origin),
      "20",
      "-80",
      "40",
      "35",
      "1",
      "#" +
        (i + 1) +
        "  " +
        [p.w, p.h, p.d].map((v) => Math.round(v * 1000)).join(" x ") +
        " mm",
    );
    origin += Math.max(1500, Math.round(p.w * 1000) + 300);
  });
  return [
    "0",
    "SECTION",
    "2",
    "HEADER",
    "9",
    "$INSUNITS",
    "70",
    "4",
    "0",
    "ENDSEC",
    "0",
    "SECTION",
    "2",
    "ENTITIES",
    ...entities,
    "0",
    "ENDSEC",
    "0",
    "EOF",
  ].join("\r\n");
}
