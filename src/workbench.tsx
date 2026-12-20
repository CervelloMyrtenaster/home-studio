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
import { brand, productKinds, productOf } from "./nitori";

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
                const canvas = stage.current?.querySelector<HTMLCanvasElement>(
                  "canvas:not([aria-label])",
                );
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

function dimensions(kind: Kind) {
  const [, w, h, d] = catalog[kind];
  return [w, d, h].map((v) => Math.round(v * 1000)).join(" × ");
}

function originalSpec(piece: Piece, kind: Kind) {
  const [, w, h, d, material] = catalog[kind];
  patchPiece({ ...piece, kind, w, h, d, material, finish: undefined });
}

function searchKey(text: string) {
  return text.normalize("NFKC").toLowerCase().replace(/[\s-]/g, "");
}

export function FurnitureLibrary({
  add,
  current,
}: {
  add: (kind: Kind) => void;
  current?: Piece;
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("全部");
  const groups: Record<string, string[]> = {
    [brand]: productKinds,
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
      ...productKinds,
    ],
  };
  const matches = (Object.keys(catalog) as Kind[]).filter((k) => {
    if (category !== "全部" && !groups[category].includes(k)) return false;
    const product = productOf(k);
    const keywords = product
      ? [brand, "NITORI", product.variant, product.sku, product.model]
      : [];
    const index = searchKey([catalog[k][0], ...keywords].join(" "));
    return query
      .trim()
      .split(/\s+/)
      .every((term) => index.includes(searchKey(term)));
  });
  return (
    <>
      <div className="library-title">
        <h3>家具與系統構件</h3>
        <button
          type="button"
          aria-pressed={category === brand}
          onClick={() => {
            setCategory(category === brand ? "全部" : brand);
            setQuery("");
          }}
        >
          {brand}
        </button>
      </div>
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
        placeholder="搜尋家具、型號或商品編號"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {category === brand && (
        <small>共 {matches.length} 款 · 寬 × 深 × 高（mm）</small>
      )}
      <div className="catalog" key={category + query}>
        {!matches.length && <span>找不到符合的家具</span>}
        {matches.map((k) => {
          const product = productOf(k);
          if (product)
            return (
              <article key={k} className="product-card">
                <button
                  className="product-add"
                  aria-label={"＋ " + catalog[k][0]}
                  onClick={() => add(k)}
                >
                  <img loading="lazy" src={"./models/" + k + ".png"} alt="" />
                  <span>
                    <strong>{product.model}</strong>
                    {product.name}
                    <small>{product.variant}</small>
                    <small>{dimensions(k)} mm</small>
                  </span>
                </button>
                <div>
                  <a
                    href={product.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={product.model + " 宜得利商品頁"}
                  >
                    宜得利商品頁 ↗
                  </a>
                  {current &&
                    current.kind !== k &&
                    (productOf(current.kind)?.type ?? current.kind) ===
                      product.type && (
                      <button
                        disabled={current.locked}
                        aria-label={"以 " + product.model + " 替換所選家具"}
                        onClick={() => originalSpec(current, k)}
                      >
                        原位替換
                      </button>
                    )}
                </div>
              </article>
            );
          return (
            <button
              key={k}
              aria-label={"＋ " + catalog[k][0]}
              onClick={() => add(k)}
            >
              ＋ {catalog[k][0]}
              <small>{dimensions(k)}</small>
            </button>
          );
        })}
      </div>
    </>
  );
}

export function ObjectTools({ piece, step }: { piece: Piece; step: number }) {
  const product = productOf(piece.kind);
  return (
    <div className="object-tools">
      {product && (
        <div className="product-info">
          <a target="_blank" rel="noopener noreferrer" href={product.url}>
            {brand} · {product.model} ↗
          </a>
          <small>
            商品編號 {product.sku} · {product.variant}
          </small>
          <small>原規格 {dimensions(piece.kind)} mm</small>
          <button
            disabled={piece.locked}
            onClick={() => originalSpec(piece, piece.kind)}
          >
            還原商品尺寸與材質
          </button>
        </div>
      )}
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
