import { expect, it } from "vitest";
import { boards, systems } from "../src/systems";
import { createPiece, warnings, type Kind } from "../src/model";
import { partList, schedule, dxf } from "../src/exports";
import { validDesign } from "../src/project";

it("所有系統物件都有正尺寸板件且可還原", () => {
  const pieces = (Object.keys(systems) as Kind[]).map((k) =>
    createPiece(k, 3, 1),
  );
  for (const p of pieces) {
    const parts = boards(p);
    expect(parts.length).toBeGreaterThan(0);
    expect(
      parts.every((b) => b.size.every((n) => Number.isFinite(n) && n > 0)),
    ).toBe(true);
  }
  const d = { pieces, floors: {}, walls: {} };
  expect(validDesign(JSON.parse(JSON.stringify(d)))).toBe(true);
  expect(partList(d)).toContain("玄關鞋櫃");
  expect(schedule(d)).toContain("光通量");
  expect(dxf(d)).toContain("LIGHTING");
});
it("上下櫃垂直淨距與板件參數", () => {
  const lower = createPiece("lower", 3.8, 1.2),
    upper = createPiece("upper", 3.8, 1.2);
  expect(warnings(lower, [upper])).not.toContain("與家具重疊");
  expect(warnings(lower, [{ ...upper, y: 0.3 }])).toContain("與家具重疊");
  expect(
    boards({ ...lower, build: { ...lower.build!, bays: 3 } }).length,
  ).toBeGreaterThan(boards(lower).length);
  expect(
    validDesign({
      pieces: [{ ...lower, build: { ...lower.build, bays: 0 } }],
      walls: {},
      floors: {},
    }),
  ).toBe(false);
});
