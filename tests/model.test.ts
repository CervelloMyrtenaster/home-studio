import { describe, it, expect } from "vitest";
import {
  plan,
  rooms,
  roomAt,
  stats,
  createPiece,
  warnings,
  aligned,
} from "../src/model";
describe("公尺模型", () => {
  it("每個房間的標記與表面一致", () => {
    for (const r of rooms) {
      expect(roomAt(r.anchor[0], r.anchor[1])?.id).toBe(r.id);
      expect(stats(r).area).toBeGreaterThan(0.3);
      expect(plan.floors.find((f) => f.room === r.id)).toBeTruthy();
    }
  });
  it("牆上開口在牆面範圍內", () => {
    for (const w of plan.walls)
      for (const o of w.openings) {
        expect(o.offset + o.width).toBeLessThanOrEqual(
          Math.hypot(w.end[0] - w.start[0], w.end[1] - w.start[1]) + 0.0001,
        );
        expect(o.top).toBeLessThanOrEqual(w.height);
      }
  });
  it("旋轉家具可檢出重疊與住宅邊界", () => {
    const p = createPiece("desk", 3, 1, 45);
    expect(warnings(p, [{ ...p, id: "other" }])).toContain("與家具重疊");
    expect(warnings({ ...p, x: 20 }, [])).toContain("超出住宅範圍");
    expect(aligned(p).angle % 90).toBe(0);
  });
});
