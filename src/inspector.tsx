import { useMemo } from "react";
import * as T from "three";
import { boards, systems, type FinishSpec } from "./systems";
import { materials, type Piece } from "./model";
import { patchPiece } from "./store";

export function finishOf(piece: Piece): FinishSpec {
  const m = materials[piece.material];
  return (
    piece.finish ?? {
      color: m.color,
      rough: m.rough,
      metal: m.metal ?? 0,
      opacity: piece.material === "glass" ? 0.38 : 1,
      coat: 0,
    }
  );
}
function kelvinColor(k: number) {
  const t = k / 100;
  const byte = (v: number) => Math.min(255, Math.max(0, v)) / 255;
  return new T.Color().setRGB(
    1,
    byte(99.47 * Math.log(t) - 161.12),
    byte(138.52 * Math.log(t - 10) - 305.04),
    T.SRGBColorSpace,
  );
}
export function FixtureLight({ piece: p }: { piece: Piece }) {
  const light = p.light!;
  const color = kelvinColor(light.kelvin);
  const a = (light.angle * Math.PI) / 360;
  const target = useMemo(() => new T.Object3D(), []);
  const tilt = (light.tilt * Math.PI) / 180;
  target.position.set(0, -Math.cos(tilt), Math.sin(tilt));
  if (light.lumens === 0) return null;
  if (p.kind === "spot")
    return (
      <group position={[0, -0.01, 0]}>
        <primitive object={target} />
        <spotLight
          target={target}
          color={color}
          angle={a}
          penumbra={0.32}
          intensity={(light.lumens / (2 * Math.PI * (1 - Math.cos(a)))) * 0.03}
          distance={7}
        />
      </group>
    );
  return (
    <pointLight
      position={[0, p.kind === "pendant" ? -0.02 : p.h * 0.86, 0]}
      color={color}
      intensity={light.lumens * 0.009}
      distance={5}
    />
  );
}
export function BuiltIn({
  piece: p,
  map,
}: {
  piece: Piece;
  map: T.Texture | null;
}) {
  const spec = finishOf(p);
  return (
    <>
      {boards(p).map((b, i) => {
        const mat = materials[b.finish ?? ""];
        const mirror = b.finish === "mirror",
          lit = b.finish === "light";
        const opacity =
          b.finish === "glass" ? 0.28 : b.finish ? 1 : spec.opacity;
        return (
          <mesh
            key={i}
            position={b.pos}
            castShadow={opacity === 1}
            receiveShadow
          >
            <boxGeometry args={b.size} />
            <meshPhysicalMaterial
              map={b.finish ? null : map}
              color={mirror ? "#eeeeee" : (mat?.color ?? spec.color)}
              metalness={mirror ? 1 : (mat?.metal ?? (mat ? 0 : spec.metal))}
              roughness={mirror ? 0.04 : (mat?.rough ?? spec.rough)}
              clearcoat={spec.coat}
              transparent={opacity < 1}
              opacity={opacity}
              emissive={
                lit && p.light ? kelvinColor(p.light.kelvin) : "#000000"
              }
              emissiveIntensity={lit ? (p.light?.lumens ?? 0) / 300 : 0}
            />
          </mesh>
        );
      })}
    </>
  );
}

export function Inspector({ piece: p }: { piece: Piece }) {
  const spec = finishOf(p),
    build = p.build,
    light = p.light;
  function field(
    label: string,
    value: number,
    min: number,
    max: number,
    change: (n: number) => void,
    step = 1,
  ) {
    return (
      <label key={label}>
        {label}
        <input
          type="number"
          key={p.id + ":" + value}
          defaultValue={value}
          min={min}
          max={max}
          step={step}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
          }}
          onBlur={(e) => {
            const el = e.target;
            if (
              el.validity.valid &&
              Number.isFinite(el.valueAsNumber) &&
              el.valueAsNumber !== value
            )
              change(el.valueAsNumber);
            else el.value = String(value);
          }}
        />
      </label>
    );
  }
  return (
    <div className="inspector">
      <fieldset disabled={!!p.locked}>
        {field("離地高度 mm", Math.round((p.y ?? 0) * 1000), 0, 5000, (y) =>
          patchPiece({ ...p, y: y / 1000 }),
        )}
        {build && (
          <>
            {field("分格數", build.bays, 1, 32, (bays) =>
              patchPiece({ ...p, build: { ...build, bays } }),
            )}
            {field("板厚 mm", build.mm, 5, 60, (mm) =>
              patchPiece({ ...p, build: { ...build, mm } }),
            )}
            {!["slats", "screen", "ceiling", "cove", "workstation"].includes(
              p.kind,
            ) && (
              <>
                {field("每格層板數", build.shelves, 0, 12, (shelves) =>
                  patchPiece({ ...p, build: { ...build, shelves } }),
                )}
                <label>
                  立面形式
                  <select
                    value={build.front}
                    onChange={(e) =>
                      patchPiece({
                        ...p,
                        build: {
                          ...build,
                          front: e.target.value as typeof build.front,
                        },
                      })
                    }
                  >
                    <option value="open">開放</option>
                    <option value="panel">門片</option>
                    <option value="drawer">抽屜</option>
                    <option value="glass">玻璃門</option>
                  </select>
                </label>
              </>
            )}
          </>
        )}
      </fieldset>
      {light && (
        <>
          <h3>燈具設定</h3>
          <div className="spec-grid">
            {field("光通量 lm", light.lumens, 0, 8000, (lumens) =>
              patchPiece({ ...p, light: { ...light, lumens } }),
            )}
            {field("色溫 K", light.kelvin, 2000, 6500, (kelvin) =>
              patchPiece({ ...p, light: { ...light, kelvin } }),
            )}
            {p.kind === "spot" && (
              <>
                {field("光束角 °", light.angle, 10, 120, (angle) =>
                  patchPiece({ ...p, light: { ...light, angle } }),
                )}
                {field("傾角 °", light.tilt, 0, 85, (tilt) =>
                  patchPiece({ ...p, light: { ...light, tilt } }),
                )}
              </>
            )}
          </div>
        </>
      )}
      <details>
        <summary>PBR 表面編輯</summary>
        <label>
          基色
          <input
            type="color"
            key={spec.color}
            defaultValue={spec.color}
            onBlur={(e) => {
              if (e.target.value !== spec.color)
                patchPiece({
                  ...p,
                  finish: { ...spec, color: e.target.value },
                });
            }}
          />
        </label>
        <div className="spec-grid">
          {(["rough", "metal", "coat", "opacity"] as const).map((k, i) =>
            field(
              ["粗糙度", "金屬度", "清漆", "不透明度"][i],
              spec[k],
              0,
              1,
              (value) => patchPiece({ ...p, finish: { ...spec, [k]: value } }),
              0.01,
            ),
          )}
        </div>
        <button onClick={() => patchPiece({ ...p, finish: undefined })}>
          還原材質預設
        </button>
      </details>
      {Object.hasOwn(systems, p.kind) && (
        <small>板件依可用內尺寸生成，共 {boards(p).length} 件</small>
      )}
    </div>
  );
}
