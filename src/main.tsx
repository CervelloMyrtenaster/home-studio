import { Inspector } from "./inspector";
import { ArrangementPanel } from "./arrangement-panel";
import { FurnitureLibrary, ObjectTools, ProjectBar } from "./workbench";
import { productOf } from "./nitori";
import React, { useState, useRef, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  aligned,
  catalog,
  createPiece,
  materials,
  plan,
  roomAt,
  rooms,
  stats,
  styles,
  warnings,
  type Kind,
  type Piece,
  type Point,
} from "./model";
import { useDesign, patchPiece } from "./store";
import { View, type Mode } from "./scene";
import { stick } from "./walk";
import "./style.css";
const modes: Record<Mode, string> = {
  house: "3D 鳥瞰",
  plan: "2D 平面",
  walk: "第一人稱",
  design: "裝潢設計",
};
const hints: Record<Mode, string> = {
  house: "拖曳旋轉 · 滾輪縮放 · 右鍵平移",
  plan: "點選房間聚焦 · 滾輪縮放",
  walk: "WASD 移動 · 拖曳環視",
  design: "拖曳家具調整位置 · 點選編輯尺寸",
};
const paths = {
  house: "m2 8 10-5 10 5-10 5-10-5zm0 0v9l10 5 10-5V8m-10 5v9",
  plan: "M3 3h18v18H3z M10 3v10H3m7 0h11m-6 0v8",
  walk: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
  design: "m3 17 12-12 4 4L7 21H3v-4zm10-10 4 4M4 3l4 4m9 10 4 4",
  photo: "M3 6h5l2-2h4l2 2h5v14H3z M15 13a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
  reset: "M4 11a8 8 0 1 1 2 7 M4 5v6h6",
  sun: "M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2m-3 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0",
};
function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg
      aria-hidden="true"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.55"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}
function Numeric({
  label,
  value,
  change,
  min = -15,
  max = 15,
  step = 0.01,
}: {
  label: string;
  value: number;
  change: (n: number) => void;
  min?: number;
  max?: number;
  step?: number;
}) {
  return (
    <label className="numeric">
      {label}
      <input
        key={value}
        type="number"
        defaultValue={Number(value.toFixed(3))}
        min={min}
        max={max}
        step={step}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }}
        onBlur={(e) => {
          const n = e.target.valueAsNumber;
          if (Number.isFinite(n) && n >= min && n <= max && n !== value)
            change(n);
          else e.currentTarget.value = String(value);
        }}
      />
    </label>
  );
}
function Mini({ pos }: { pos: number[] }) {
  return (
    <svg className="mini" viewBox="-6 -5 12 10" aria-label="漫遊即時位置">
      <title>目前位置</title>
      {rooms.map((r) => (
        <polygon
          key={r.id}
          points={r.polygon.map((v) => v.join(",")).join(" ")}
          fill={roomAt(pos[0], pos[1])?.id === r.id ? "#d5bf89" : "#d9dfcf"}
          stroke="#526558"
          strokeWidth=".06"
        />
      ))}
      <g
        transform={
          "translate(" +
          pos[0] +
          " " +
          pos[1] +
          ") rotate(" +
          (-pos[2] * 180) / Math.PI +
          ")"
        }
      >
        <circle r=".24" fill="#263f34" stroke="white" strokeWidth=".05" />
        <path d="M0 -.58 L-.19 -.19 L.19 -.19Z" fill="#263f34" />
      </g>
    </svg>
  );
}
function Joystick() {
  const [p, set] = useState([0, 0]);
  function update(e: React.PointerEvent<HTMLDivElement>) {
    const r = e.currentTarget.getBoundingClientRect(),
      x = (e.clientX - r.left - r.width / 2) / (r.width * 0.38),
      y = (e.clientY - r.top - r.height / 2) / (r.height * 0.38),
      d = Math.max(1, Math.hypot(x, y));
    stick.x = x / d;
    stick.y = y / d;
    set([stick.x, stick.y]);
  }
  return (
    <div
      role="group"
      aria-label="移動搖桿"
      className="joystick"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        update(e);
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) update(e);
      }}
      onLostPointerCapture={() => {
        stick.x = stick.y = 0;
        set([0, 0]);
      }}
    >
      <i
        style={{
          transform: "translate(" + p[0] * 22 + "px," + p[1] * 22 + "px)",
        }}
      />
    </div>
  );
}
class Boundary extends React.Component<
  { children: React.ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <div className="fallback">
        無法開啟 WebGL 住宅模型。請啟用瀏覽器硬體加速，或
        <a href="./site/index.html">開啟實拍導覽</a>。
      </div>
    ) : (
      this.props.children
    );
  }
}
function App() {
  const [mode, setMode] = useState<Mode>("house"),
    [rid, setRoom] = useState("living"),
    [focus, setFocus] = useState(0),
    [wall, setWall] = useState<"cut" | "full" | "none">("cut"),
    [ceiling, setCeiling] = useState(false),
    [overlay, setOverlay] = useState(false),
    [measure, setMeasure] = useState(false),
    [points, setPoints] = useState<Point[]>([]),
    [night, setNight] = useState(false),
    [temp, setTemp] = useState(4000),
    [quality, setQuality] = useState(() => innerWidth > 760),
    [eye, setEye] = useState(1.6),
    [fov, setFov] = useState(68),
    [pos, setPos] = useState([0, 0, 0]),
    [message, setMessage] = useState(""),
    [snap, setSnap] = useState(true),
    [step, setStep] = useState(0.1),
    [draft, setDraft] = useState(false),
    [selected, select] = useState<string | null>(null),
    [style, setStyle] = useState("日式無印"),
    [photo, setPhoto] = useState(0),
    [settings, openSettings] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null),
    stage = useRef<HTMLDivElement>(null);
  const { design, change, undo, redo, past, future, status } = useDesign(),
    room = rooms.find((r) => r.id === rid)!,
    active = mode === "walk" ? roomAt(pos[0], pos[1]) || room : room;
  const current = design.pieces.find((q) => q.id === selected),
    metrics = stats(active),
    pic = active.photos[photo % active.photos.length];
  function switchRoom(id: string) {
    setRoom(id);
    setPhoto(0);
    setFocus((n) => n + 1);
  }
  function switchMode(m: Mode) {
    setMode(m);
    setFocus(0);
    setMessage("");
    setPoints([]);
    openSettings(false);
  }
  function add(kind: Kind) {
    const [x, z] = room.anchor,
      p = createPiece(kind, x, z);
    change({ ...design, pieces: [...design.pieces, p] });
    select(p.id);
  }
  function update(p: Partial<Piece>) {
    if (current) patchPiece({ ...current, ...p });
  }
  function remove() {
    change({
      ...design,
      pieces: design.pieces.filter((q) => q.id !== selected),
    });
    select(null);
  }
  function applyStyle() {
    const [floor, paint, wood, soft] = styles[style];
    change({
      ...design,
      floors: Object.fromEntries(
        rooms.map((r) => [
          r.id,
          ["bath", "ensuite", "balcony", "service"].includes(r.id)
            ? "stone"
            : floor,
        ]),
      ),
      walls: Object.fromEntries(rooms.map((r) => [r.id, paint])),
      pieces: design.pieces.map((p) => ({
        ...p,
        finish: undefined,
        material: ["bed", "sofa", "chair", "lamp"].includes(
          productOf(p.kind)?.type ?? p.kind,
        )
          ? soft
          : p.kind === "fridge"
            ? "metal"
            : wood,
      })),
    });
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        mode !== "design" ||
        (e.target as HTMLElement).closest("input,select,textarea")
      )
        return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      }
      if (e.key === "Delete" && selected) remove();
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [mode, design, selected]);
  const projectId = useDesign((state) => state.project.active);
  const errs = current ? warnings(current, design.pieces) : [];
  const options = (ids: string[]) =>
    ids.map((k) => (
      <option key={k} value={k}>
        {materials[k].name}
      </option>
    ));
  return (
    <>
      <header>
        <div className="brand">
          <b>
            <Icon name="house" />
          </b>
          <span>
            居所誌<small>DWELLING STUDIO</small>
          </span>
        </div>
        <a href="./site/index.html">
          <Icon name="photo" /> 實拍與原始圖面 ↗
        </a>
      </header>
      <main>
        <section className="intro">
          <div>
            <div className="overline">RESIDENCE STUDIO</div>
            <h1>碧湖海川</h1>
          </div>
          <div className="facts">
            <span>
              樓層<strong>12F</strong>
            </span>
            <span>
              戶別<strong>D</strong>
            </span>
            <span>
              格局<strong>2 房 2 衛</strong>
            </span>
          </div>
        </section>
        <div className="toolbar">
          <nav>
            {(Object.keys(modes) as Mode[]).map((m) => (
              <button
                key={m}
                aria-pressed={m === mode}
                onClick={() => switchMode(m)}
              >
                <Icon name={m} />
                {modes[m]}
              </button>
            ))}
          </nav>
          <button
            className="light"
            aria-expanded={settings}
            onClick={() => openSettings(!settings)}
          >
            <Icon name="sun" />
            光線與畫質
          </button>
        </div>
        {settings && (
          <section className="settings">
            <label>
              光照
              <select
                value={night ? "night" : "day"}
                onChange={(e) => setNight(e.target.value === "night")}
              >
                <option value="day">日間</option>
                <option value="night">夜間</option>
              </select>
            </label>
            <label>
              色溫 {temp} K
              <input
                type="range"
                min="2700"
                max="6500"
                step="100"
                value={temp}
                onChange={(e) => setTemp(+e.target.value)}
              />
            </label>
            <label>
              畫質
              <select
                value={quality ? "high" : "low"}
                onChange={(e) => setQuality(e.target.value === "high")}
              >
                <option value="high">細緻陰影</option>
                <option value="low">行動省電</option>
              </select>
            </label>
          </section>
        )}
        {mode === "design" && (
          <ProjectBar clear={() => select(null)} stage={stage} />
        )}
        <div
          className={
            mode === "design" ? "workspace design-workspace" : "workspace"
          }
        >
          <section className="viewport">
            <div className="view-head">
              <h2>{modes[mode]}</h2>
              <small>12F · D 戶</small>
            </div>
            <div className={"scene " + mode} ref={stage}>
              <Boundary>
                <View
                  {...{
                    mode,
                    room,
                    focus,
                    design,
                    selected,
                    select,
                    wall,
                    ceiling,
                    overlay,
                    measure,
                    points,
                    night,
                    temp,
                    quality,
                    snap: snap ? step : 0,
                    draft: mode === "design" && draft,
                    eye,
                    fov,
                  }}
                  onRoom={switchRoom}
                  pick={(v) =>
                    setPoints((prev) =>
                      prev.length === 1 ? [prev[0], v] : [v],
                    )
                  }
                  onPosition={(x, z, a) => setPos([x, z, a])}
                  onStatus={setMessage}
                />
              </Boundary>
              {mode === "walk" && (
                <>
                  <Mini pos={pos} />
                  <Joystick />
                </>
              )}
              {mode !== "walk" && (
                <button
                  className="home-view"
                  onClick={() => {
                    setFocus(-1);
                    requestAnimationFrame(() => setFocus(0));
                  }}
                  aria-label="全戶視角"
                >
                  <Icon name="reset" />
                  全戶
                </button>
              )}
              {message && mode === "walk" && (
                <div className="loading" role="status">
                  {message}
                </div>
              )}
            </div>
            <div className="view-foot">
              <span>
                {mode === "plan" && measure
                  ? points.length === 2
                    ? "測距 " +
                      Math.hypot(
                        points[1][0] - points[0][0],
                        points[1][1] - points[0][1],
                      ).toFixed(2) +
                      " m · 可重新取點"
                    : points.length
                      ? "請點選終點"
                      : "請點選起點"
                  : hints[mode]}
              </span>
              <small>單位 m</small>
            </div>
          </section>
          <aside>
            <section className="card">
              <div className="section-line">
                <h2>{mode === "walk" ? "快速傳送" : "空間選擇"}</h2>
                <small>{rooms.length} 個空間</small>
              </div>
              <select
                aria-label="選擇空間"
                value={rid}
                onChange={(e) => switchRoom(e.target.value)}
              >
                {rooms.map((r) => (
                  <option value={r.id} key={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
              {mode === "walk" && (
                <button
                  onClick={() => {
                    setFocus((n) => n + 1);
                  }}
                >
                  回到選定位置
                </button>
              )}
              <div className="metrics">
                <span>
                  目前空間<b>{active.name}</b>
                </span>
                <span>
                  估算面積<b>{metrics.area.toFixed(1)} m²</b>
                </span>
              </div>
              {mode !== "design" && (
                <button
                  className="photo-card"
                  onClick={() => dialog.current?.showModal()}
                >
                  <img src={"./site/assets/" + pic[0] + ".webp"} alt={pic[1]} />
                  <span>
                    <Icon name="photo" />
                    對照現場照片 ↗
                  </span>
                </button>
              )}
            </section>
            <section className="card">
              <h2>{mode === "design" ? "配置工具" : "視圖設定"}</h2>
              {(mode === "house" || mode === "design") && (
                <>
                  <label>
                    牆面顯示
                    <select
                      value={wall}
                      onChange={(e) => setWall(e.target.value as typeof wall)}
                    >
                      <option value="cut">剖視</option>
                      <option value="full">完整高度</option>
                      <option value="none">隱藏</option>
                    </select>
                  </label>
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={ceiling}
                      onChange={(e) => setCeiling(e.target.checked)}
                    />
                    顯示天花板
                  </label>
                </>
              )}
              {mode === "plan" && (
                <>
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={overlay}
                      onChange={(e) => setOverlay(e.target.checked)}
                    />
                    疊合客變原圖
                  </label>
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={measure}
                      onChange={(e) => {
                        setMeasure(e.target.checked);
                        setPoints([]);
                      }}
                    />
                    兩點距離丈量
                  </label>
                </>
              )}
              {mode === "walk" && (
                <>
                  <label>
                    視點高度 {eye.toFixed(2)} m
                    <input
                      type="range"
                      min="1"
                      max="1.95"
                      step=".05"
                      value={eye}
                      onChange={(e) => setEye(+e.target.value)}
                    />
                  </label>
                  <label>
                    視野 {fov}°
                    <input
                      type="range"
                      min="42"
                      max="100"
                      value={fov}
                      onChange={(e) => setFov(+e.target.value)}
                    />
                  </label>
                  <button
                    onClick={() =>
                      stage.current
                        ?.querySelector("canvas")
                        ?.requestPointerLock?.()
                        ?.catch(() => setMessage("請拖曳畫面環視"))
                    }
                  >
                    鎖定滑鼠環視
                  </button>
                </>
              )}
              {mode === "design" && (
                <>
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={snap}
                      onChange={(e) => setSnap(e.target.checked)}
                    />
                    拖曳吸附網格
                  </label>
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={draft}
                      onChange={(e) => setDraft(e.target.checked)}
                    />
                    正交俯視編輯
                  </label>
                  <label>
                    精度
                    <select
                      aria-label="精度"
                      value={step}
                      onChange={(e) => setStep(+e.target.value)}
                    >
                      {[0.001, 0.005, 0.01, 0.025, 0.05, 0.1].map((m) => (
                        <option key={m} value={m}>
                          {m * 1000} mm
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="row">
                    <button disabled={!past.length} onClick={undo}>
                      復原
                    </button>
                    <button disabled={!future.length} onClick={redo}>
                      重做
                    </button>
                  </div>
                  <label>
                    全戶裝潢風格
                    <select
                      value={style}
                      onChange={(e) => setStyle(e.target.value)}
                    >
                      {Object.keys(styles).map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </label>
                  <button onClick={applyStyle}>套用至全戶</button>
                  <div className="row">
                    {(["floors", "walls"] as const).map((k) => (
                      <label key={k}>
                        {room.name}
                        {k === "floors" ? "地坪" : "牆面"}
                        <select
                          value={
                            design[k][rid] ||
                            (k === "walls"
                              ? "paint"
                              : plan.floors.find((f) => f.room === rid)!
                                  .material)
                          }
                          onChange={(e) =>
                            change({
                              ...design,
                              [k]: { ...design[k], [rid]: e.target.value },
                            })
                          }
                        >
                          {options(
                            k === "walls"
                              ? ["paint", "sage", "stone", "joinery"]
                              : ["oak", "walnut", "tile", "stone"],
                          )}
                        </select>
                      </label>
                    ))}
                  </div>
                  <FurnitureLibrary add={add} current={current} />
                  <ArrangementPanel key={projectId} />
                  <details className="arrangement">
                    <summary>空間與人體工學檢查</summary>
                    {design.pieces.map((p, i) => {
                      const alerts = warnings(p, design.pieces);
                      return alerts.length ? (
                        <button
                          className="issue-row"
                          key={p.id}
                          onClick={() => select(p.id)}
                        >
                          {i + 1} · {p.name || catalog[p.kind][0]}
                          <small>{alerts.join(" · ")}</small>
                        </button>
                      ) : null;
                    })}
                    <small>間距與桌高採設計參考值，點選項目可編輯物件。</small>
                  </details>
                  <label>
                    編輯家具
                    <select
                      value={current?.id || ""}
                      onChange={(e) => select(e.target.value || null)}
                    >
                      <option value="">選擇物件</option>
                      {design.pieces.map((q, i) => (
                        <option key={q.id} value={q.id}>
                          {i + 1} · {q.name || catalog[q.kind][0]}{" "}
                          {q.locked ? "・已鎖定" : ""}
                        </option>
                      ))}
                    </select>
                  </label>
                  {current && (
                    <>
                      <ObjectTools piece={current} step={step} />
                      <Inspector piece={current} />
                      <fieldset className="numbers" disabled={current.locked}>
                        {(["w", "d", "h", "x", "z", "angle"] as const).map(
                          (k, i) => (
                            <Numeric
                              key={current.id + k}
                              label={
                                [
                                  "寬 m",
                                  "深 m",
                                  "高 m",
                                  "X m",
                                  "Z m",
                                  "旋轉 °",
                                ][i]
                              }
                              value={current[k]}
                              step={i === 5 ? 1 : 0.001}
                              min={i < 3 ? 0.05 : i === 5 ? -360 : -15}
                              max={i === 5 ? 360 : 15}
                              change={(n) => update({ [k]: n })}
                            />
                          ),
                        )}
                      </fieldset>
                      <label>
                        家具材質
                        <select
                          value={current.material}
                          onChange={(e) =>
                            update({
                              material: e.target.value,
                              finish: undefined,
                            })
                          }
                        >
                          {options(Object.keys(materials))}
                        </select>
                      </label>
                      <Numeric
                        label="預算 NT$（選填）"
                        value={current.price || 0}
                        min={0}
                        max={99999999}
                        change={(n) => update({ price: n })}
                      />
                      <div className="row wrap">
                        <button
                          disabled={current.locked}
                          onClick={() => patchPiece(aligned(current))}
                        >
                          貼齊最近牆面
                        </button>
                        <button
                          onClick={() =>
                            !current.locked &&
                            update({ angle: (current.angle + 90) % 360 })
                          }
                        >
                          旋轉 90°
                        </button>
                        <button
                          onClick={() => {
                            const q = {
                              ...current,
                              id: crypto.randomUUID(),
                              locked: false,
                              x: current.x + 0.25,
                              z: current.z + 0.25,
                            };
                            change({
                              ...design,
                              pieces: [...design.pieces, q],
                            });
                            select(q.id);
                          }}
                        >
                          複製
                        </button>
                        <button onClick={remove}>刪除</button>
                      </div>
                      {errs.length > 0 && (
                        <p className="notice" role="status">
                          {errs.join(" · ")}
                        </p>
                      )}
                    </>
                  )}
                </>
              )}{" "}
            </section>
          </aside>
        </div>
        <footer>
          <span>{plan.calibration.note}</span>
          <span>{mode === "design" ? status : "碧湖海川 · 住宅數位模型"}</span>
        </footer>
      </main>
      <dialog ref={dialog}>
        <div className="section-line">
          <h2>{active.name} · 現場實拍</h2>
          <button onClick={() => dialog.current?.close()}>關閉</button>
        </div>
        <img src={"./site/assets/" + pic[0] + ".webp"} alt={pic[1]} />
        <div className="section-line">
          <button
            onClick={() =>
              setPhoto(
                (photo + active.photos.length - 1) % active.photos.length,
              )
            }
          >
            上一張
          </button>
          {pic[1]}
          <button onClick={() => setPhoto((photo + 1) % active.photos.length)}>
            下一張
          </button>
        </div>
      </dialog>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
