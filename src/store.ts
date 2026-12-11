import { create } from "zustand";
import { catalog, defaults, materials, type Design, type Piece } from "./model";
const key = "bihu-12d-model-v1";
function read(): Design {
  try {
    const d = JSON.parse(localStorage.getItem(key) || "null");
    if (
      d &&
      Array.isArray(d.pieces) &&
      d.pieces.every(
        (p: Piece) =>
          p &&
          typeof p.id === "string" &&
          Object.hasOwn(catalog, p.kind) &&
          [p.x, p.z, p.w, p.h, p.d, p.angle].every(Number.isFinite) &&
          Math.min(p.w, p.h, p.d) > 0 &&
          Object.hasOwn(materials, p.material),
      ) &&
      [d.floors, d.walls].every(
        (v) =>
          v &&
          typeof v === "object" &&
          Object.values(v).every(
            (m) => typeof m === "string" && Object.hasOwn(materials, m),
          ),
      )
    )
      return d;
  } catch {}
  return defaults();
}
type State = {
  design: Design;
  past: Design[];
  future: Design[];
  status: string;
  change: (d: Design) => void;
  undo: () => void;
  redo: () => void;
};
function persist(d: Design) {
  try {
    localStorage.setItem(key, JSON.stringify(d));
    return "已儲存在此裝置";
  } catch {
    return "此瀏覽器無法儲存配置";
  }
}
export const useDesign = create<State>((set, get) => ({
  design: read(),
  past: [],
  future: [],
  status: "本機配置",
  change: (design) => {
    const s = get();
    set({
      design,
      past: [...s.past.slice(-49), s.design],
      future: [],
      status: persist(design),
    });
  },
  undo: () => {
    const s = get(),
      design = s.past.at(-1);
    if (design)
      set({
        design,
        past: s.past.slice(0, -1),
        future: [s.design, ...s.future],
        status: persist(design),
      });
  },
  redo: () => {
    const s = get(),
      design = s.future[0];
    if (design)
      set({
        design,
        past: [...s.past, s.design],
        future: s.future.slice(1),
        status: persist(design),
      });
  },
}));
export function patchPiece(p: Piece) {
  const s = useDesign.getState();
  s.change({
    ...s.design,
    pieces: s.design.pieces.map((q) => (q.id === p.id ? p : q)),
  });
}
