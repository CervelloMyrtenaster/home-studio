import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Euler, PerspectiveCamera } from "three";
import { obstacles, roomAt, type Room, type Piece } from "./model";
import type RAPIER from "@dimforge/rapier3d-compat";
export const stick = { x: 0, y: 0 };
let initialized: Promise<typeof RAPIER> | undefined;
function physics() {
  return (initialized ??= import("@dimforge/rapier3d-compat").then(
    async ({ default: R }) => {
      await R.init();
      return R;
    },
  ));
}
type Sim = {
  world: RAPIER.World;
  body: RAPIER.RigidBody;
  collider: RAPIER.Collider;
  controller: RAPIER.KinematicCharacterController;
};
export function Walker({
  room,
  pieces,
  eye,
  fov,
  onPosition,
  onStatus,
}: {
  room: Room;
  pieces: Piece[];
  eye: number;
  fov: number;
  onPosition: (x: number, z: number, a: number) => void;
  onStatus: (s: string) => void;
}) {
  const { camera, gl } = useThree(),
    sim = useRef<Sim | null>(null),
    keys = useRef(new Set<string>()),
    angles = useRef({ yaw: 0, pitch: 0 }),
    elapsed = useRef(0);
  useEffect(() => {
    const cam = camera as PerspectiveCamera;
    cam.fov = fov;
    cam.updateProjectionMatrix();
  }, [camera, fov]);
  useEffect(() => {
    let live = true;
    onStatus("載入碰撞模型…");
    physics()
      .then((R) => {
        if (!live) return;
        const world = new R.World({ x: 0, y: 0, z: 0 });
        for (const o of obstacles) {
          const [x, y, z] = o.position,
            [w, h, d] = o.size;
          world.createCollider(
            R.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setTranslation(x, y, z),
          );
        }
        for (const p of pieces) {
          const a = (p.angle * Math.PI) / 360;
          world.createCollider(
            R.ColliderDesc.cuboid(p.w / 2, p.h / 2, p.d / 2)
              .setTranslation(p.x, (p.y ?? 0) + p.h / 2, p.z)
              .setRotation({ x: 0, y: Math.sin(a), z: 0, w: Math.cos(a) }),
          );
        }
        world.step();
        const capsule = new R.Capsule(0.55, 0.19);
        let spawn: number[] | undefined;
        for (let radius = 0; radius < 5 && !spawn; radius += 0.18) {
          for (let i = 0; i < (radius ? 32 : 1); i++) {
            const x = room.anchor[0] + Math.cos((i * Math.PI) / 16) * radius,
              z = room.anchor[1] + Math.sin((i * Math.PI) / 16) * radius;
            if (
              roomAt(x, z)?.id === room.id &&
              world.intersectionWithShape(
                { x, y: 0.8, z },
                { x: 0, y: 0, z: 0, w: 1 },
                capsule,
              ) === null
            ) {
              spawn = [x, z];
              break;
            }
          }
        }
        if (!spawn) {
          world.free();
          onStatus("此空間無可站立位置，請選其他房間。");
          return;
        }
        const [x, z] = spawn,
          body = world.createRigidBody(
            R.RigidBodyDesc.kinematicPositionBased().setTranslation(x, 0.8, z),
          );
        const collider = world.createCollider(
          R.ColliderDesc.capsule(0.55, 0.19),
          body,
        );
        sim.current = {
          world,
          body,
          collider,
          controller: world.createCharacterController(0.012),
        };
        world.step();
        angles.current = {
          yaw: ["living", "small", "main", "dining"].includes(room.id)
            ? Math.PI
            : 0,
          pitch: -0.04,
        };
        camera.position.set(x, eye, z);
        onPosition(x, z, angles.current.yaw);
        onStatus("");
      })
      .catch(() => {
        if (live) onStatus("碰撞模型載入失敗，請重新整理。");
      });
    return () => {
      live = false;
      sim.current?.world.free();
      sim.current = null;
    };
  }, [room, pieces, camera]);
  useEffect(() => {
    const el = gl.domElement;
    let pointer: number | null = null,
      lastX = 0,
      lastY = 0;
    const key = (e: KeyboardEvent, down: boolean) => {
      if ((e.target as HTMLElement).closest("input,select,textarea")) return;
      if (
        [
          "KeyW",
          "KeyS",
          "KeyA",
          "KeyD",
          "ArrowUp",
          "ArrowDown",
          "ArrowLeft",
          "ArrowRight",
        ].includes(e.code)
      ) {
        e.preventDefault();
        if (down) keys.current.add(e.code);
        else keys.current.delete(e.code);
      }
    };
    const kd = (e: KeyboardEvent) => key(e, true),
      ku = (e: KeyboardEvent) => key(e, false),
      blur = () => {
        keys.current.clear();
        stick.x = stick.y = 0;
      };
    const start = (e: PointerEvent) => {
      pointer = e.pointerId;
      lastX = e.clientX;
      lastY = e.clientY;
      el.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      const locked = document.pointerLockElement === el;
      if (!locked && e.pointerId !== pointer) return;
      const dx = locked ? e.movementX : e.clientX - lastX,
        dy = locked ? e.movementY : e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      angles.current.yaw -= dx * 0.004;
      angles.current.pitch = Math.max(
        -1.35,
        Math.min(1.35, angles.current.pitch - dy * 0.004),
      );
    };
    const end = () => {
      pointer = null;
    };
    window.addEventListener("keydown", kd);
    window.addEventListener("keyup", ku);
    window.addEventListener("blur", blur);
    el.addEventListener("pointerdown", start);
    el.addEventListener("pointermove", move);
    el.addEventListener("lostpointercapture", end);
    return () => {
      blur();
      if (document.pointerLockElement === el) document.exitPointerLock();
      window.removeEventListener("keydown", kd);
      window.removeEventListener("keyup", ku);
      window.removeEventListener("blur", blur);
      el.removeEventListener("pointerdown", start);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("lostpointercapture", end);
    };
  }, [gl]);
  useFrame((_, dt) => {
    const s = sim.current;
    if (!s) return;
    const k = keys.current,
      { yaw, pitch } = angles.current;
    let x =
        stick.x +
        Number(k.has("KeyD") || k.has("ArrowRight")) -
        Number(k.has("KeyA") || k.has("ArrowLeft")),
      z =
        stick.y +
        Number(k.has("KeyS") || k.has("ArrowDown")) -
        Number(k.has("KeyW") || k.has("ArrowUp"));
    const speed = (1.75 * Math.min(dt, 0.05)) / Math.max(1, Math.hypot(x, z));
    x *= speed;
    z *= speed;
    s.controller.computeColliderMovement(s.collider, {
      x: x * Math.cos(yaw) + z * Math.sin(yaw),
      y: 0,
      z: -x * Math.sin(yaw) + z * Math.cos(yaw),
    });
    const delta = s.controller.computedMovement(),
      pos = s.body.translation(),
      nx = pos.x + delta.x,
      nz = pos.z + delta.z;
    if (roomAt(nx, nz))
      s.body.setNextKinematicTranslation({ x: nx, y: 0.8, z: nz });
    s.world.step();
    const p = s.body.translation();
    camera.position.set(p.x, eye, p.z);
    camera.quaternion.setFromEuler(new Euler(pitch, yaw, 0, "YXZ"));
    elapsed.current += dt;
    if (elapsed.current > 0.09) {
      onPosition(p.x, p.z, yaw);
      elapsed.current = 0;
    }
  });
  return null;
}
