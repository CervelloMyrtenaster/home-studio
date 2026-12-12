import { catalog, materials, rooms, type Design } from "./model";

export type Scenario = { id: string; name: string; design: Design };
export type Project = { active: string; scenarios: Scenario[] };
const key = "bihu-12d-project-v2";

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function finite(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export function validDesign(value: unknown): value is Design {
  if (!record(value) || !Array.isArray(value.pieces)) return false;
  const ids = new Set<string>();
  for (const p of value.pieces) {
    if (
      !record(p) ||
      typeof p.id !== "string" ||
      !p.id ||
      ids.has(p.id) ||
      !validSpecs(p) ||
      typeof p.kind !== "string" ||
      !Object.hasOwn(catalog, p.kind) ||
      typeof p.material !== "string" ||
      !Object.hasOwn(materials, p.material) ||
      ![p.x, p.z, p.angle].every(finite) ||
      ![p.w, p.h, p.d].every((n) => finite(n) && n > 0) ||
      (p.price !== undefined && (!finite(p.price) || p.price < 0)) ||
      (p.name !== undefined && typeof p.name !== "string") ||
      (p.locked !== undefined && typeof p.locked !== "boolean")
    )
      return false;
    ids.add(p.id);
  }
  return [value.floors, value.walls].every(
    (v) =>
      record(v) &&
      Object.entries(v).every(
        ([room, mat]) =>
          rooms.some((r) => r.id === room) &&
          typeof mat === "string" &&
          Object.hasOwn(materials, mat),
      ),
  );
}

function validProject(value: unknown): value is Project {
  if (!record(value) || !Array.isArray(value.scenarios)) return false;
  const ids = new Set<string>();
  for (const s of value.scenarios) {
    if (
      !record(s) ||
      typeof s.id !== "string" ||
      !s.id ||
      ids.has(s.id) ||
      typeof s.name !== "string" ||
      !s.name.trim() ||
      !validDesign(s.design)
    )
      return false;
    ids.add(s.id);
  }
  return typeof value.active === "string" && ids.has(value.active);
}

export function encodeBackup(project: Project) {
  return JSON.stringify(
    { format: "bihu-12d-design", version: 1, project },
    null,
    2,
  );
}

export function mergeBackup(current: Project, source: string): Project {
  const data: unknown = JSON.parse(source);
  if (
    !record(data) ||
    data.format !== "bihu-12d-design" ||
    data.version !== 1 ||
    !validProject(data.project)
  )
    throw new Error("無法讀取此專案備份");
  const backup = data.project;
  const imported = backup.scenarios.map((s) => ({
    ...s,
    id: crypto.randomUUID(),
  }));
  return {
    active:
      imported[backup.scenarios.findIndex((s) => s.id === backup.active)].id,
    scenarios: [...current.scenarios, ...imported],
  };
}

export function readProject(legacy: Design): Project {
  try {
    const p: unknown = JSON.parse(localStorage.getItem(key) || "null");
    if (validProject(p)) return p;
  } catch {}
  return {
    active: "original",
    scenarios: [{ id: "original", name: "原始配置", design: legacy }],
  };
}

export function saveProject(project: Project) {
  localStorage.setItem(key, JSON.stringify(project));
}

export function fork(project: Project, name: string, empty: boolean): Project {
  const design = empty
    ? { floors: {}, walls: {}, pieces: [] }
    : project.scenarios.find((s) => s.id === project.active)!.design;
  const id = crypto.randomUUID();
  return {
    active: id,
    scenarios: [...project.scenarios, { id, name, design }],
  };
}
function validSpecs(p: Record<string, unknown>) {
  const { build: b, light: l, finish: f, y } = p;
  const inRange = (v: unknown, min: number, max: number) =>
    finite(v) && v >= min && v <= max;
  const integer = (v: unknown, min: number, max: number) =>
    Number.isInteger(v) && inRange(v, min, max);
  if (y !== undefined && !inRange(y, 0, 5)) return false;
  if (
    b !== undefined &&
    (!record(b) ||
      !integer(b.bays, 1, 32) ||
      !integer(b.mm, 5, 60) ||
      !integer(b.shelves, 0, 12) ||
      typeof b.front !== "string" ||
      !["open", "glass", "drawer", "panel"].includes(b.front))
  )
    return false;
  if (
    l !== undefined &&
    (!record(l) ||
      !inRange(l.lumens, 0, 8000) ||
      !inRange(l.kelvin, 2000, 6500) ||
      !inRange(l.angle, 10, 120) ||
      !inRange(l.tilt, 0, 85))
  )
    return false;
  return (
    f === undefined ||
    (record(f) &&
      typeof f.color === "string" &&
      /^#[0-9a-f]{6}$/i.test(f.color) &&
      [f.rough, f.metal, f.coat, f.opacity].every((n) => inRange(n, 0, 1)))
  );
}
