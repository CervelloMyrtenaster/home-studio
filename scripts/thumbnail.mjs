// Offline orthographic preview. No WebGL, browser or vendor images needed.
import * as T from "three";
import { MeshBVH } from "three-mesh-bvh";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { deflateSync, crc32 } from "node:zlib";

function uint(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}
function chunk(name, bytes = Buffer.alloc(0)) {
  const data = Buffer.concat([Buffer.from(name), bytes]);
  return Buffer.concat([uint(bytes.length), data, uint(crc32(data))]);
}

export function thumbnail(group) {
  group.updateMatrixWorld();
  const geometries = group.children.map((m) =>
    m.geometry.clone().applyMatrix4(m.matrixWorld),
  );
  const merged = mergeGeometries(geometries, true);
  const tree = new MeshBVH(merged);
  const materials = group.children.map((m) => m.material);
  const view = new T.Vector3(0.51, 0.33, 1).normalize();
  const right = new T.Vector3(view.z, 0, -view.x).normalize();
  const up = view.clone().cross(right);
  const rect = new T.Box2(),
    point = new T.Vector3();
  for (let i = 0; i < merged.attributes.position.count; i++) {
    point.fromBufferAttribute(merged.attributes.position, i);
    rect.expandByPoint(new T.Vector2(point.dot(right), point.dot(up)));
  }
  const w = 256,
    h = 224,
    stride = w * 4 + 1;
  const size = rect.getSize(new T.Vector2()),
    center = rect.getCenter(new T.Vector2());
  const scale = Math.max(size.x / w, size.y / h) * 1.1;
  const pixels = Buffer.alloc(stride * h);
  const sun = new T.Vector3(-0.65, 1, 0.68).normalize();
  const ray = new T.Ray(new T.Vector3(), view.clone().negate());
  const shadow = new T.Ray(new T.Vector3(), sun);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      ray.origin
        .copy(view)
        .multiplyScalar(4)
        .addScaledVector(right, center.x + (x + 0.5 - w / 2) * scale)
        .addScaledVector(up, center.y - (y + 0.5 - h / 2) * scale);
      const hit = tree.raycastFirst(ray, materials);
      if (!hit) continue;
      const n = hit.normal.normalize();
      const mat = group.children[hit.face.materialIndex].material;
      shadow.origin.copy(hit.point).addScaledVector(n, 0.0002);
      const lit = !tree.raycastFirst(shadow, T.DoubleSide);
      const intensity =
        0.48 +
        0.21 * n.y +
        0.09 * n.dot(view) +
        (lit ? 0.49 : 0) * Math.max(0, n.dot(sun));
      const col = mat.color
        .clone()
        .multiplyScalar(intensity)
        .convertLinearToSRGB();
      const i = y * stride + 1 + x * 4;
      pixels[i] = Math.min(255, Math.round(col.r * 255));
      pixels[i + 1] = Math.min(255, Math.round(col.g * 255));
      pixels[i + 2] = Math.min(255, Math.round(col.b * 255));
      pixels[i + 3] = 255;
    }
  }
  return Buffer.concat([
    Buffer.from("89504e470d0a1a0a", "hex"),
    chunk(
      "IHDR",
      Buffer.concat([uint(w), uint(h), Buffer.from([8, 6, 0, 0, 0])]),
    ),
    chunk("IDAT", deflateSync(pixels)),
    chunk("IEND"),
  ]);
}
