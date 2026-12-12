import { useState } from "react";
import { catalog, roomAt, rooms } from "./model";
import { arrange, type Arrangement } from "./arrange";
import { useDesign } from "./store";

export function ArrangementPanel() {
  const { design, change } = useDesign();
  const [ids, setIds] = useState<Set<string>>(() => new Set());
  const [room, setRoom] = useState("");
  const [message, setMessage] = useState("");
  const shown = design.pieces.filter(
    (p) => !room || roomAt(p.x, p.z)?.id === room,
  );
  const selection = new Set(
    shown.filter((p) => ids.has(p.id) && !p.locked).map((p) => p.id),
  );
  function apply(axis: "x" | "z", tool: Arrangement) {
    const next = arrange(design, selection, axis, tool);
    if (next === design) {
      setMessage("所選範圍容不下等距排列。");
      return;
    }
    if (next.pieces.every((p, i) => p === design.pieces[i])) {
      setMessage("物件已在指定位置。");
      return;
    }
    change(next);
    setMessage("已排列 " + selection.size + " 件物件，可一次復原。");
  }
  return (
    <details className="arrangement">
      <summary>多選與排列</summary>
      <label>
        依空間篩選
        <select
          aria-label="排列空間"
          value={room}
          onChange={(e) => {
            setRoom(e.target.value);
            setIds(new Set());
            setMessage("");
          }}
        >
          <option value="">全戶</option>
          {rooms.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
      </label>
      <div className="row">
        <button
          onClick={() =>
            setIds(new Set(shown.filter((p) => !p.locked).map((p) => p.id)))
          }
        >
          全選可移動物件
        </button>
        <button onClick={() => setIds(new Set())}>取消選取</button>
      </div>
      <div className="arrangement-list">
        {shown.length === 0 && <small>此空間尚無家具</small>}
        {shown.map((p) => (
          <label key={p.id} className="check">
            <input
              type="checkbox"
              checked={ids.has(p.id) && !p.locked}
              disabled={p.locked}
              onChange={(e) => {
                const next = new Set(ids);
                if (e.target.checked) next.add(p.id);
                else next.delete(p.id);
                setIds(next);
              }}
            />
            {p.name || catalog[p.kind][0]}
            {p.locked ? "・已鎖定" : ""}
          </label>
        ))}
      </div>
      {(["x", "z"] as const).map((axis) => (
        <div key={axis} className="row wrap">
          {(
            [
              ["min", axis === "x" ? "靠左" : "靠上"],
              ["center", axis === "x" ? "X 置中" : "Z 置中"],
              ["max", axis === "x" ? "靠右" : "靠下"],
              ["gap", axis === "x" ? "X 等距" : "Z 等距"],
            ] as const
          ).map(([tool, label]) => (
            <button
              key={tool}
              disabled={selection.size < (tool === "gap" ? 3 : 2)}
              onClick={() => apply(axis, tool)}
            >
              {label}
            </button>
          ))}
        </div>
      ))}
      <small role="status">
        {message || "依旋轉後的外框對齊。等距需選取至少三件。"}
      </small>
    </details>
  );
}
