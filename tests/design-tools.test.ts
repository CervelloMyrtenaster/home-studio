import { expect, it } from "vitest";
import { arrange } from "../src/arrange";
import { createPiece, footprint, type Design } from "../src/model";
import { encodeBackup, mergeBackup, type Project } from "../src/project";

const design: Design = {
  floors: {},
  walls: {},
  pieces: [
    createPiece("desk", 0, 0, 90),
    createPiece("chair", 1, 0),
    createPiece("sofa", 4, 0),
    { ...createPiece("cabinet", 6, 0), locked: true },
  ],
};
const ids = new Set(design.pieces.map((p) => p.id));
const range = (i: number, d: Design) => {
  const x = footprint(d.pieces[i]).map((p) => p[0]);
  return [Math.min(...x), Math.max(...x)];
};

it("對齊旋轉後外框並保留鎖定物件", () => {
  const result = arrange(design, ids, "x", "min");
  for (const i of [0, 1, 2])
    expect(range(i, result)[0]).toBeCloseTo(range(0, design)[0]);
  expect(result.pieces[3]).toBe(design.pieces[3]);
});

it("以外框淨距等距排列，保留兩端", () => {
  const result = arrange(design, ids, "x", "gap");
  expect(range(1, result)[0] - range(0, result)[1]).toBeCloseTo(
    range(2, result)[0] - range(1, result)[1],
  );
  expect(result.pieces[0]).toBe(design.pieces[0]);
  expect(result.pieces[2]).toBe(design.pieces[2]);
});

it("備份匯入加入獨立方案、保留物件資料並拒絕損毀備份", () => {
  const project: Project = {
    active: "a",
    scenarios: [{ id: "a", name: "設計 A", design }],
  };
  const merged = mergeBackup(project, encodeBackup(project));
  expect(merged.scenarios).toHaveLength(2);
  expect(merged.scenarios[0]).toBe(project.scenarios[0]);
  expect(merged.active).not.toBe("a");
  expect(merged.scenarios[1].design).toEqual(design);
  expect(() =>
    mergeBackup(project, encodeBackup({ ...project, active: "missing" })),
  ).toThrow();
  const invalid = {
    ...design,
    pieces: [{ ...design.pieces[0], material: "missing" }],
  };
  expect(() =>
    mergeBackup(
      project,
      encodeBackup({
        ...project,
        scenarios: [{ id: "a", name: "A", design: invalid }],
      }),
    ),
  ).toThrow();
});
