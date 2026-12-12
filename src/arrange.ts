import { footprint, type Design, type Piece } from "./model";

type Axis = "x" | "z";
export type Arrangement = "min" | "center" | "max" | "gap";

function extent(piece: Piece, axis: Axis) {
  const coordinates = footprint(piece).map((p) => p[axis === "x" ? 0 : 1]);
  const min = Math.min(...coordinates),
    max = Math.max(...coordinates);
  return { piece, min, max, width: max - min, center: (min + max) / 2 };
}

export function arrange(
  design: Design,
  ids: ReadonlySet<string>,
  axis: Axis,
  mode: Arrangement,
): Design {
  const items = design.pieces
    .filter((p) => ids.has(p.id) && !p.locked)
    .map((p) => extent(p, axis));
  if (items.length < (mode === "gap" ? 3 : 2)) return design;
  const left = Math.min(...items.map((i) => i.min)),
    right = Math.max(...items.map((i) => i.max));
  items.sort((a, b) => a.min - b.min);
  const gap =
    (right - left - items.reduce((sum, i) => sum + i.width, 0)) /
    (items.length - 1);
  if (mode === "gap" && gap < 0) return design;
  const next = new Map<string, number>();
  let cursor = left;
  for (const i of items) {
    const delta =
      mode === "min"
        ? left - i.min
        : mode === "max"
          ? right - i.max
          : mode === "center"
            ? (left + right) / 2 - i.center
            : cursor - i.min;
    next.set(i.piece.id, i.piece[axis] + delta);
    cursor += i.width + gap;
  }
  return {
    ...design,
    pieces: design.pieces.map((p) => {
      const position = next.get(p.id);
      return position === undefined || Math.abs(position - p[axis]) < 1e-9
        ? p
        : { ...p, [axis]: position };
    }),
  };
}
