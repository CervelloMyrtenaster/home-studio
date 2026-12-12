import { RenderPanel } from "./render-panel";
import { BuiltIn, FixtureLight, finishOf } from "./inspector";
import { systems } from "./systems";
import {
  Suspense,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Canvas, useThree, type ThreeEvent } from "@react-three/fiber";
import {
  Html,
  Line,
  OrbitControls,
  useGLTF,
  useTexture,
} from "@react-three/drei";
import * as T from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { OrbitControls as Orbit } from "three-stdlib";
import {
  materials,
  panes,
  plan,
  roomAt,
  rooms,
  stats,
  structure,
  type Design,
  type Piece,
  type Point,
  type Room,
  type Solid,
} from "./model";
import { patchPiece } from "./store";
import { Walker } from "./walk";
export type Mode = "plan" | "house" | "walk" | "design";
export type SceneProps = {
  mode: Mode;
  room: Room;
  focus: number;
  design: Design;
  selected: string | null;
  select: (id: string) => void;
  onRoom: (id: string) => void;
  wall: "cut" | "full" | "none";
  ceiling: boolean;
  overlay: boolean;
  measure: boolean;
  points: Point[];
  pick: (p: Point) => void;
  night: boolean;
  temp: number;
  quality: boolean;
  snap: number;
  draft: boolean;
  eye: number;
  fov: number;
  onPosition: (x: number, z: number, a: number) => void;
  onStatus: (s: string) => void;
};
const textures = new Map<string, T.Texture>();
function texture(key: string) {
  if (!["tile", "stone", "oak", "walnut", "joinery"].includes(key)) return null;
  if (textures.has(key)) return textures.get(key)!;
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, 256, 256);
  if (["tile", "stone"].includes(key)) {
    g.fillStyle = "#b9b9b5";
    g.fillRect(0, 0, 2, 256);
    g.fillRect(0, 0, 256, 2);
  } else {
    for (let n = 0; n < 180; n++) {
      const y = (n * 113) % 256;
      g.strokeStyle = "rgba(86,62,32," + (0.025 + (n % 7) * 0.01) + ")";
      g.beginPath();
      g.moveTo(0, y);
      g.bezierCurveTo(95, y + 8 * Math.sin(n), 165, y - 4, 256, y);
      g.stroke();
    }
    g.strokeStyle = "#c8b8a4";
    for (let n = 0; n < 4; n++) {
      g.strokeRect((n % 2) * 127 - 256, n * 64, 256, 64);
      g.strokeRect((n % 2) * 127, n * 64, 256, 64);
    }
  }
  const tex = new T.CanvasTexture(c);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.colorSpace = T.SRGBColorSpace;
  textures.set(key, tex);
  return tex;
}
function Finish({
  id,
  side = T.FrontSide,
  attach,
}: {
  id: string;
  side?: T.Side;
  attach?: string;
}) {
  const m = materials[id] || materials.paint;
  return (
    <meshStandardMaterial
      attach={attach}
      color={m.color}
      roughness={m.rough}
      metalness={m.metal || 0}
      transparent={id === "glass"}
      opacity={id === "glass" ? 0.32 : 1}
      side={side}
      map={texture(id)}
    />
  );
}
const vec = (v: number[]) => v as [number, number, number];
function Block({
  block,
  cut,
  walls,
}: {
  block: Solid;
  cut: number;
  walls?: Record<string, string>;
}) {
  const [x, y, z] = block.position,
    [w, h, d] = block.size,
    bottom = y - h / 2,
    top = Math.min(y + h / 2, cut);
  if (top <= bottom) return null;
  const colors =
    walls && block.material === "paint"
      ? [
          [x + w / 2 + 0.02, z],
          [x - w / 2 - 0.02, z],
          [x, z],
          [x, z],
          [x, z + d / 2 + 0.02],
          [x, z - d / 2 - 0.02],
        ].map(([a, b]) => walls[roomAt(a, b)?.id || ""] || "paint")
      : null;
  return (
    <mesh position={[x, (bottom + top) / 2, z]} castShadow receiveShadow>
      <boxGeometry args={[w, top - bottom, d]} />
      {colors ? (
        colors.map((id, i) => (
          <Finish key={i} id={id} attach={"material-" + i} />
        ))
      ) : (
        <Finish id={block.material} />
      )}
    </mesh>
  );
}
function Surface({
  room,
  id,
  height = 0,
  onClick,
}: {
  room: Room;
  id: string;
  height?: number;
  onClick?: (e: ThreeEvent<MouseEvent>) => void;
}) {
  const geom = useMemo(() => {
    const s = new T.Shape(room.polygon.map(([x, z]) => new T.Vector2(x, -z)));
    return new T.ShapeGeometry(s);
  }, [room]);
  useEffect(() => () => geom.dispose(), [geom]);
  return (
    <mesh
      geometry={geom}
      rotation={[-Math.PI / 2, 0, 0]}
      position={[0, height, 0]}
      receiveShadow
      onClick={onClick}
    >
      <Finish id={id} side={T.DoubleSide} />
    </mesh>
  );
}
function Asset({ piece }: { piece: Piece }) {
  const gltf = useGLTF("./models/" + piece.kind + ".glb");
  const scene = useMemo(() => {
    const obj = gltf.scene.clone(true),
      m = finishOf(piece);
    obj.traverse((n) => {
      if (n instanceof T.Mesh) {
        n.castShadow = n.receiveShadow = true;
        const mat = n.material as T.MeshStandardMaterial;
        if (mat.name === "finish") {
          const copy = new T.MeshPhysicalMaterial();
          copy.name = "finish";
          copy.clearcoat = m.coat;
          copy.color.set(m.color);
          copy.roughness = m.rough;
          copy.metalness = m.metal || 0;
          copy.transparent = m.opacity < 1;
          copy.opacity = m.opacity;
          n.material = copy;
        }
      }
    });
    return obj;
  }, [gltf, piece.material, piece.finish]);
  useEffect(
    () => () =>
      scene.traverse((n) => {
        if (n instanceof T.Mesh && n.material.name === "finish")
          n.material.dispose();
      }),
    [scene],
  );
  return <primitive object={scene} scale={[piece.w, piece.h, piece.d]} />;
}
function Model({
  piece,
  edit,
  selected,
  select,
  controls,
  snap,
}: {
  piece: Piece;
  edit: boolean;
  selected: boolean;
  select: () => void;
  controls: React.RefObject<Orbit | null>;
  snap: number;
}) {
  const built = Object.hasOwn(systems, piece.kind);
  const group = useRef<T.Group>(null),
    { gl, camera } = useThree();
  const drag = useRef<{ dx: number; dz: number; active: boolean } | null>(null);
  useEffect(() => {
    if (!edit || piece.locked) return;
    const el = gl.domElement,
      ray = new T.Raycaster(),
      plane = new T.Plane(new T.Vector3(0, 1, 0), 0);
    function move(e: PointerEvent) {
      if (!drag.current || !group.current) return;
      const r = el.getBoundingClientRect();
      ray.setFromCamera(
        new T.Vector2(
          ((e.clientX - r.left) / r.width) * 2 - 1,
          1 - ((e.clientY - r.top) / r.height) * 2,
        ),
        camera,
      );
      const p = ray.ray.intersectPlane(plane, new T.Vector3());
      if (!p) return;
      const round = (n: number) =>
        snap ? Math.round(Math.round(n / snap) * snap * 1000) / 1000 : n;
      group.current.position.set(
        round(p.x + drag.current.dx),
        0,
        round(p.z + drag.current.dz),
      );
      drag.current.active = true;
    }
    function end() {
      if (!drag.current || !group.current) return;
      if (drag.current.active)
        patchPiece({
          ...piece,
          x: group.current.position.x,
          z: group.current.position.z,
        });
      drag.current = null;
      if (controls.current) controls.current.enabled = true;
    }
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    function cancel() {
      if (!drag.current) return;
      group.current?.position.set(piece.x, 0, piece.z);
      drag.current = null;
      if (controls.current) controls.current.enabled = true;
    }
    window.addEventListener("pointercancel", cancel);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", cancel);
      if (drag.current && controls.current) controls.current.enabled = true;
    };
  }, [gl, camera, piece, snap, controls, edit]);
  return (
    <group
      ref={group}
      position={[piece.x, 0, piece.z]}
      rotation={[0, (piece.angle * Math.PI) / 180, 0]}
      onPointerDown={(e) => {
        if (!edit || e.button !== 0) return;
        e.stopPropagation();
        select();
        if (piece.locked) return;
        if (controls.current) controls.current.enabled = false;
        const p = e.ray.intersectPlane(
          new T.Plane(new T.Vector3(0, 1, 0), 0),
          new T.Vector3(),
        );
        if (p)
          drag.current = {
            dx: piece.x - p.x,
            dz: piece.z - p.z,
            active: false,
          };
      }}
    >
      <group position={[0, piece.y ?? 0, 0]}>
        {built ? (
          <BuiltIn piece={piece} map={texture(piece.material)} />
        ) : (
          <Asset piece={piece} />
        )}
        {piece.light && <FixtureLight piece={piece} />}
      </group>
      {edit && selected && (
        <Line
          points={[
            [-piece.w / 2, 0.018, -piece.d / 2],
            [piece.w / 2, 0.018, -piece.d / 2],
            [piece.w / 2, 0.018, piece.d / 2],
            [-piece.w / 2, 0.018, piece.d / 2],
            [-piece.w / 2, 0.018, -piece.d / 2],
          ]}
          color="#ad591f"
          lineWidth={3}
        />
      )}
    </group>
  );
}
function Overlay() {
  const image = plan.calibration.overlay,
    tex = useTexture("./" + image.image);
  return (
    <mesh
      position={[image.center[0], 0.026, image.center[1]]}
      rotation={[-Math.PI / 2, 0, 0]}
      raycast={() => {}}
    >
      <planeGeometry args={[image.width, image.depth]} />
      <meshBasicMaterial
        map={tex}
        opacity={0.49}
        transparent
        depthWrite={false}
      />
    </mesh>
  );
}
function WindowView({
  url,
  position,
  width,
  height,
  rotation,
  night,
}: {
  url: string;
  position: [number, number, number];
  width: number;
  height: number;
  rotation: number;
  night: boolean;
}) {
  const map = useTexture("./" + url);
  map.colorSpace = T.SRGBColorSpace;
  return (
    <mesh position={position} rotation={[0, rotation, 0]}>
      <planeGeometry args={[width, height]} />
      <meshBasicMaterial
        map={map}
        color={night ? "#35475b" : "#ffffff"}
        side={T.DoubleSide}
        toneMapped={false}
      />
    </mesh>
  );
}
function Environment() {
  const { gl, scene } = useThree();
  useEffect(() => {
    const gen = new T.PMREMGenerator(gl),
      room = new RoomEnvironment(),
      target = gen.fromScene(room, 0.04);
    scene.environment = target.texture;
    scene.environmentIntensity = 0.32;
    return () => {
      scene.environment = null;
      target.dispose();
      gen.dispose();
      room.dispose();
    };
  }, [gl, scene]);
  return null;
}
function Content(p: SceneProps & { portal: React.RefObject<HTMLDivElement> }) {
  const { camera, size } = useThree(),
    controls = useRef<Orbit>(null),
    top = p.mode === "plan" || p.draft,
    walking = p.mode === "walk",
    editing = p.mode === "design";
  const cut = top ? 0.16 : walking || p.wall === "full" ? Infinity : 0.86;
  const tint = new T.Color().setHSL(
    0.105,
    (0.7 * (6500 - p.temp)) / 3800,
    0.97 - (0.15 * (6500 - p.temp)) / 3800,
  );
  useLayoutEffect(() => {
    if (walking) return;
    const a = p.focus > 0 ? p.room.anchor : [0, 0],
      r = p.focus > 0 ? 6 : 11.5;
    if (top) {
      const c = camera as T.OrthographicCamera;
      c.zoom = Math.min(
        size.width / (p.focus ? 7.8 : 13.2),
        size.height / (p.focus ? 6 : 10.8),
      );
      c.position.set(a[0], 15, a[1] + 0.0001);
      c.up.set(0, 1, 0);
      c.updateProjectionMatrix();
    } else {
      const factor = Math.max(1, (1.15 / size.width) * size.height);
      camera.position.set(
        a[0] + r * 0.72 * factor,
        r * 0.97 * factor,
        a[1] + r * 0.86 * factor,
      );
    }
    camera.lookAt(a[0], 0, a[1]);
    controls.current?.target.set(a[0], 0, a[1]);
    controls.current?.update();
  }, [p.focus, camera, top, walking, size.width, size.height]);
  return (
    <>
      <color attach="background" args={[p.night ? "#333e43" : "#e8e8df"]} />
      <Environment />
      {(editing || p.mode === "house") && <RenderPanel />}
      <hemisphereLight
        args={[
          p.night ? "#a8bccf" : "#fff9e9",
          "#afa997",
          p.night ? 0.2 : 0.75,
        ]}
      />
      <directionalLight
        position={[-5, 12, 6]}
        color={tint}
        intensity={p.night ? 0.25 : 1.68}
        castShadow={p.quality}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-left={-9}
        shadow-camera-right={9}
        shadow-camera-top={9}
        shadow-camera-bottom={-9}
        shadow-bias={-0.00045}
      />
      {["dining", "living", "main", "small", "kitchen"].map((id) => {
        const r = rooms.find((v) => v.id === id)!;
        return (
          <pointLight
            key={id}
            position={[r.anchor[0], 2.43, r.anchor[1]]}
            color={tint}
            intensity={p.night ? 9 : 0.5}
            distance={5}
            decay={2}
          />
        );
      })}
      {!walking && (
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, -0.08, 0]}
          receiveShadow
        >
          <planeGeometry args={[200, 200]} />
          <meshStandardMaterial
            color={p.night ? "#444c4b" : "#ddded4"}
            roughness={1}
          />
        </mesh>
      )}
      {walking &&
        plan.walls.flatMap((w) =>
          w.openings.map((o) => {
            if (!("exterior" in o) || !o.exterior) return null;
            const dx = w.end[0] - w.start[0],
              dz = w.end[1] - w.start[1];
            const t = (o.offset + o.width / 2) / Math.hypot(dx, dz);
            return (
              <WindowView
                key={w.id}
                url={o.exterior}
                width={o.width}
                height={o.top - o.sill}
                position={[
                  w.start[0] + dx * t - (dz ? 0.05 : 0),
                  (o.sill + o.top) / 2,
                  w.start[1] + dz * t + (dx ? 0.05 : 0),
                ]}
                rotation={dx ? Math.PI : Math.PI / 2}
                night={p.night}
              />
            );
          }),
        )}
      {plan.floors.map((f) => {
        const r = rooms.find((q) => q.id === f.room)!;
        return (
          <Surface
            key={f.id}
            room={r}
            height={f.elevation}
            id={p.design.floors[r.id] || f.material}
            onClick={(e) => {
              if (walking || e.delta > 4) return;
              e.stopPropagation();
              if (top && p.measure) p.pick([e.point.x, e.point.z]);
              else if (!editing) p.onRoom(r.id);
            }}
          />
        );
      })}
      {(p.wall !== "none" || walking || top) &&
        [...structure, ...panes, ...plan.columns, ...plan.beams].map((b, i) => (
          <Block key={i} block={b} cut={cut} walls={p.design.walls} />
        ))}
      {plan.fixtures
        .filter(
          (b) =>
            walking || p.wall !== "cut" || b.position[1] - b.size[1] / 2 < 1.6,
        )
        .map((b) => (
          <Block key={b.id} block={b} cut={top ? 2.5 : Infinity} />
        ))}
      {(walking || p.ceiling) &&
        !top &&
        plan.ceilings.map((c) => (
          <Surface
            key={c.id}
            room={rooms.find((r) => r.id === c.room)!}
            height={c.elevation}
            id="paint"
          />
        ))}
      {p.design.pieces.map((q) => (
        <Model
          key={q.id}
          piece={q}
          edit={editing}
          selected={p.selected === q.id}
          select={() => p.select(q.id)}
          snap={p.snap}
          controls={controls}
        />
      ))}
      {!editing && top && p.overlay && <Overlay />}
      {!editing &&
        top &&
        !p.measure &&
        rooms.map((r) => {
          const a = stats(r);
          return (
            <Html
              portal={p.portal}
              key={r.id}
              position={[r.anchor[0], 0.55, r.anchor[1]]}
              center
              zIndexRange={[3, 0]}
            >
              <button className="map-label" onClick={() => p.onRoom(r.id)}>
                {r.name}
                <small>
                  {a.width.toFixed(1)} × {a.depth.toFixed(1)} m ·{" "}
                  {a.area.toFixed(1)} m²
                </small>
              </button>
            </Html>
          );
        })}
      {!editing && top && p.measure && (
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 3, 0]}
          onClick={(e) => {
            if (e.delta < 5) {
              e.stopPropagation();
              p.pick([e.point.x, e.point.z]);
            }
          }}
        >
          <planeGeometry args={[18, 15]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      )}
      {!editing &&
        top &&
        p.measure &&
        p.points.map(([x, z], i) => (
          <mesh position={[x, 3.02, z]} key={i}>
            <sphereGeometry args={[0.065]} />
            <meshBasicMaterial color="#a04e24" />
          </mesh>
        ))}
      {!editing && top && p.measure && p.points.length === 2 && (
        <Line
          points={p.points.map(([x, z]) => [x, 3.02, z])}
          color="#a04e24"
          lineWidth={3}
        />
      )}
      {!walking && (
        <OrbitControls
          ref={controls}
          makeDefault
          enableDamping
          enableRotate={!top}
          maxPolarAngle={Math.PI * 0.481}
          minDistance={2.5}
          maxDistance={35}
          minZoom={12}
          maxZoom={300}
        />
      )}
      {walking && (
        <Walker
          key={p.focus}
          room={p.room}
          pieces={p.design.pieces}
          eye={p.eye}
          fov={p.fov}
          onPosition={p.onPosition}
          onStatus={p.onStatus}
        />
      )}
    </>
  );
}
export function View(p: SceneProps) {
  const [ready, setReady] = useState(false),
    portal = useRef<HTMLDivElement>(null);
  return (
    <>
      <div className="label-layer" ref={portal} />
      <Canvas
        key={p.mode + String(p.draft)}
        orthographic={p.mode === "plan" || p.draft}
        shadows={p.quality}
        dpr={p.quality ? [1, 1.65] : 1}
        gl={{ antialias: p.quality, preserveDrawingBuffer: true }}
        camera={{
          position: [9, 11, 10],
          near: 0.035,
          far: 180,
          ...(p.mode === "plan" || p.draft ? { zoom: 54 } : { fov: 42 }),
        }}
        onCreated={() => setReady(true)}
      >
        <Suspense fallback={null}>
          <Content {...p} portal={portal as React.RefObject<HTMLDivElement>} />
        </Suspense>
      </Canvas>
      {!ready && <span className="loading">正在開啟住宅模型…</span>}
    </>
  );
}
