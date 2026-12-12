import { create } from "zustand";
import { defaults, type Design, type Piece } from "./model";
import { readProject, saveProject, validDesign, type Project } from "./project";
const key = "bihu-12d-model-v1";
function read(): Design {
  try {
    const d = JSON.parse(localStorage.getItem(key) || "null");
    if (validDesign(d)) return d;
  } catch {}
  return defaults();
}
type State = {
  design: Design;
  project: Project;
  openProject: (p: Project) => void;
  past: Design[];
  future: Design[];
  status: string;
  change: (d: Design) => void;
  undo: () => void;
  redo: () => void;
};
function persist(d: Design, project: Project) {
  try {
    saveProject(project);
    localStorage.setItem(key, JSON.stringify(d));
    return "已儲存在此裝置";
  } catch {
    return "此瀏覽器無法儲存配置";
  }
}
const initial = readProject(read());
const sync = (p: Project, design: Design) => ({
  ...p,
  scenarios: p.scenarios.map((s) => (s.id === p.active ? { ...s, design } : s)),
});
export const useDesign = create<State>((set, get) => ({
  project: initial,
  design: initial.scenarios.find((s) => s.id === initial.active)!.design,
  openProject: (project) => {
    const design = project.scenarios.find(
      (s) => s.id === project.active,
    )!.design;
    set({
      project,
      design,
      past: [],
      future: [],
      status: persist(design, project),
    });
  },
  past: [],
  future: [],
  status: "本機配置",
  change: (design) => {
    const s = get();
    set({
      design,
      past: [...s.past.slice(-49), s.design],
      future: [],
      project: sync(s.project, design),
      status: persist(design, sync(s.project, design)),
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
        project: sync(s.project, design),
        status: persist(design, sync(s.project, design)),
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
        project: sync(s.project, design),
        status: persist(design, sync(s.project, design)),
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
