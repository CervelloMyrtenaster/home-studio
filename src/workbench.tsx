import { useState, type RefObject } from "react";
import { catalog, warnings, type Kind, type Piece } from "./model";
import { encodeBackup, fork, mergeBackup } from "./project";
import {
  elevations,
  partList,
  download,
  dxf,
  printPlan,
  schedule,
} from "./exports";
import { patchPiece, useDesign } from "./store";

export function ProjectBar({
  clear,
  stage,
}: {
  clear: () => void;
  stage: RefObject<HTMLDivElement | null>;
}) {
  const { project, openProject, design } = useDesign();
  const active = project.scenarios.find((s) => s.id === project.active)!;
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const issues = design.pieces.filter(
    (p) => warnings(p, design.pieces).length,
  ).length;
  const total = design.pieces.reduce((sum, p) => sum + (p.price || 0), 0);
  function create(empty: boolean) {
    openProject(
      fork(
        project,
        name.trim() || "方案 " + (project.scenarios.length + 1),
        empty,
      ),
    );
    setName("");
    clear();
  }

  async function importBackup(file: File) {
    try {
      if (file.size > 5 * 1024 * 1024) {
        setMessage("備份檔案須小於 5 MB");
        return;
      }
      const source = await file.text();
      const state = useDesign.getState();
      const next = mergeBackup(state.project, source);
      state.openProject(next);
      clear();
      setMessage(
        "已匯入 " +
          (next.scenarios.length - state.project.scenarios.length) +
          " 個方案",
      );
    } catch {
      setMessage("無法匯入。請選擇有效的居所誌專案備份。");
    }
  }
  return (
    <section className="projectbar" aria-label="設計專案">
      <div className="project-summary">
        <b>{active.name}</b>
        <span>
          {design.pieces.length} 件物件 · {issues} 件需檢查 · NT${" "}
          {total.toLocaleString("zh-TW")}
        </span>
      </div>
      <div className="project-controls">
        <label>
          設計方案
          <select
            aria-label="設計方案"
            value={project.active}
            onChange={(e) => {
              openProject({ ...project, active: e.target.value });
              clear();
            }}
          >
            {project.scenarios.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <details>
          <summary>管理方案</summary>
          <div className="popover">
            <label>
              方案名稱
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={60}
                placeholder={active.name}
              />
            </label>
            <button onClick={() => create(false)}>複製目前方案</button>
            <button onClick={() => create(true)}>新增空白方案</button>
            <button
              disabled={!name.trim()}
              onClick={() => {
                openProject({
                  ...project,
                  scenarios: project.scenarios.map((s) =>
                    s.id === active.id ? { ...s, name: name.trim() } : s,
                  ),
                });
                setName("");
              }}
            >
              重新命名
            </button>
            <button
              onClick={() =>
                download(
                  "居所誌-專案備份.json",
                  encodeBackup(project),
                  "application/json",
                )
              }
            >
              下載全專案備份
            </button>
            <label>
              匯入備份方案
              <input
                type="file"
                accept=".json,application/json"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file) void importBackup(file);
                }}
              />
            </label>
          </div>
        </details>
        <details>
          <summary>輸出文件</summary>
          <div className="popover">
            <button
              onClick={() =>
                download(active.name + ".dxf", dxf(design), "application/dxf")
              }
            >
              CAD 平面 DXF
            </button>
            <button
              disabled={!design.pieces.some((p) => p.build)}
              onClick={() =>
                download(
                  active.name + "-立面.dxf",
                  elevations(design),
                  "application/dxf",
                )
              }
            >
              系統櫃立面 DXF
            </button>
            <button
              onClick={() =>
                download(
                  active.name + "-板件.csv",
                  partList(design),
                  "text/csv;charset=utf-8",
                )
              }
            >
              系統板件 CSV
            </button>
            <button
              onClick={() =>
                download(
                  active.name + ".csv",
                  schedule(design),
                  "text/csv;charset=utf-8",
                )
              }
            >
              家具明細 CSV
            </button>
            <button
              onClick={() =>
                setMessage(
                  printPlan(active.name, design) ? "" : "請允許開啟列印視窗",
                )
              }
            >
              列印配置／PDF
            </button>
            <button
              onClick={() => {
                const canvas = stage.current?.querySelector<HTMLCanvasElement>("canvas:not([aria-label])");
                if (!canvas) return;
                const a = document.createElement("a");
                a.href = canvas.toDataURL("image/png");
                a.download = active.name + ".png";
                a.click();
              }}
            >
              目前視角 PNG
            </button>
          </div>
        </details>
        <span role="status">{message}</span>
      </div>
    </section>
  );
}

export function FurnitureLibrary({ add }: { add: (kind: Kind) => void }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("全部");
  const groups: Record<string, string[]> = {
    櫃體: [
      "shoe",
      "entry",
      "tvUnit",
      "showcase",
      "closet",
      "dressing",
      "storage",
      "books",
      "cabinet",
      "wardrobe",
    ],
    廚衛: ["upper", "lower", "island", "vanity", "mirror", "fridge"],
    照明: ["lamp", "pendant", "spot", "cove"],
    木作隔間: ["slats", "partition", "screen", "ceiling"],
    活動家具: [
      "sofa",
      "coffee",
      "dining",
      "chair",
      "bed",
      "desk",
      "workstation",
      "media",
    ],
  };
  return (
    <>
      <h3>家具與系統構件</h3>
      <select
        aria-label="素材分類"
        value={category}
        onChange={(e) => setCategory(e.target.value)}
      >
        {["全部", ...Object.keys(groups)].map((g) => (
          <option key={g}>{g}</option>
        ))}
      </select>
      <input
        aria-label="搜尋家具"
        type="search"
        placeholder="搜尋家具名稱"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <div className="catalog">
        {(Object.keys(catalog) as Kind[])
          .filter(
            (k) =>
              (category === "全部" || groups[category].includes(k)) &&
              catalog[k][0].includes(query.trim()),
          )
          .map((k) => (
            <button
              key={k}
              aria-label={"＋ " + catalog[k][0]}
              onClick={() => add(k)}
            >
              ＋ {catalog[k][0]}
              <small>
                {[catalog[k][1], catalog[k][3], catalog[k][2]]
                  .map((v) => Math.round(v * 1000))
                  .join(" × ")}
              </small>
            </button>
          ))}
      </div>
    </>
  );
}

export function ObjectTools({ piece, step }: { piece: Piece; step: number }) {
  return (
    <div className="object-tools">
      <label>
        物件名稱
        <input
          key={piece.id + piece.name}
          defaultValue={piece.name || ""}
          maxLength={80}
          placeholder={catalog[piece.kind][0]}
          onBlur={(e) => {
            const name = e.target.value.trim();
            if (name !== (piece.name || "")) patchPiece({ ...piece, name });
          }}
        />
      </label>
      <label className="check">
        <input
          type="checkbox"
          checked={!!piece.locked}
          onChange={(e) => patchPiece({ ...piece, locked: e.target.checked })}
        />
        鎖定位置與尺寸
      </label>
      <div className="nudge" aria-label="精密微移">
        {(
          [
            ["←", -1, 0],
            ["↑", 0, -1],
            ["↓", 0, 1],
            ["→", 1, 0],
          ] as const
        ).map(([label, x, z]) => (
          <button
            key={label}
            disabled={piece.locked}
            onClick={() =>
              patchPiece({
                ...piece,
                x: Math.round((piece.x + x * step) * 1000) / 1000,
                z: Math.round((piece.z + z * step) * 1000) / 1000,
              })
            }
          >
            {label}
          </button>
        ))}
        <small>{Math.round(step * 1000)} mm／次</small>
      </div>
    </div>
  );
}
