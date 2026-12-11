// Original unit-scale furniture. Runtime scales the complete model to its metric dimensions.
import { BoxGeometry, CylinderGeometry, SphereGeometry } from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mkdirSync, writeFileSync } from "node:fs";
const solids = [
  new RoundedBoxGeometry(1, 1, 1, 2, 0.06),
  new CylinderGeometry(0.5, 0.5, 1, 20),
  new SphereGeometry(0.5, 20, 12),
  new BoxGeometry(1, 1, 1),
];
const part = (x, y, z, w, h, d, mat = 0, shape = 0) => ({
  x,
  y,
  z,
  w,
  h,
  d,
  mat,
  shape,
});
const legs = (height, width = 0.075) =>
  [-0.39, 0.39].flatMap((x) =>
    [-0.34, 0.34].map((z) =>
      part(x, height / 2, z, width, height, width, 1, 1),
    ),
  );
const models = {
  sofa: [
    ...legs(0.12),
    part(0, 0.38, 0, 1, 0.48, 0.9),
    part(0, 0.73, -0.38, 0.98, 0.53, 0.23),
    ...[-0.455, 0.455].map((x) => part(x, 0.5, 0.02, 0.09, 0.58, 0.96)),
    ...[-0.215, 0.215].map((x) => part(x, 0.57, 0.08, 0.42, 0.16, 0.69)),
  ],
  coffee: [...legs(0.78), part(0, 0.88, 0, 1, 0.24, 1)],
  dining: [...legs(0.88), part(0, 0.94, 0, 1, 0.12, 1)],
  chair: [
    ...legs(0.46),
    part(0, 0.5, 0, 1, 0.13, 1),
    part(0, 0.76, -0.4, 0.92, 0.48, 0.15),
  ],
  media: [
    ...legs(0.14),
    part(0, 0.55, 0, 1, 0.85, 1),
    ...[-0.25, 0.25].map((x) => part(x, 0.56, 0.51, 0.48, 0.73, 0.025, 1)),
  ],
  bed: [
    part(0, 0.23, 0, 1, 0.35, 1, 1),
    part(0, 0.43, 0.02, 0.96, 0.28, 0.94, 2),
    part(0, 0.6, -0.46, 1, 0.8, 0.08),
    part(0, 0.61, 0.15, 0.96, 0.12, 0.65),
    ...[-0.23, 0.23].map((x) => part(x, 0.62, -0.3, 0.39, 0.12, 0.19, 2)),
  ],
  wardrobe: [
    part(0, 0.5, 0, 1, 1, 1),
    ...[-0.025, 0.025].map((x) => part(x, 0.5, 0.51, 0.014, 0.19, 0.03, 1)),
  ],
  desk: [
    ...legs(0.91),
    part(0, 0.955, 0, 1, 0.09, 1),
    part(0.31, 0.7, 0, 0.32, 0.4, 0.82, 1),
  ],
  cabinet: [
    part(0, 0.5, 0, 1, 1, 1),
    ...[-0.24, 0.24].map((x) => part(x, 0.52, 0.51, 0.45, 0.86, 0.035, 1)),
  ],
  lamp: [
    part(0, 0.035, 0, 0.64, 0.07, 0.64, 1, 1),
    part(0, 0.41, 0, 0.06, 0.78, 0.06, 1, 1),
    part(0, 0.86, 0, 1, 0.28, 1, 0, 1),
  ],
  fridge: [
    part(0, 0.5, 0, 1, 1, 1),
    part(0, 0.7, 0.49, 0.99, 0.59, 0.045),
    part(0, 0.195, 0.49, 0.99, 0.37, 0.045),
    part(0.39, 0.52, 0.525, 0.035, 0.24, 0.03, 1),
  ],
};
mkdirSync("public/models", { recursive: true });
for (const [name, parts] of Object.entries(models)) {
  const json = {
    asset: { version: "2.0", generator: "碧湖海川原創家具" },
    scene: 0,
    scenes: [{ nodes: [] }],
    nodes: [],
    meshes: [],
    accessors: [],
    bufferViews: [],
    buffers: [],
    materials: ["finish", "trim", "linen"].map((name, i) => ({
      name,
      pbrMetallicRoughness: {
        baseColorFactor: [
          [0.68, 0.58, 0.44, 1],
          [0.34, 0.27, 0.19, 1],
          [0.9, 0.87, 0.78, 1],
        ][i],
        roughnessFactor: 0.75,
        metallicFactor: 0,
      },
    })),
  };
  const chunks = [];
  let length = 0;
  function accessor(array, type, width, min, max) {
    const b = Buffer.from(array.buffer, array.byteOffset, array.byteLength);
    const view =
      json.bufferViews.push({
        buffer: 0,
        byteOffset: length,
        byteLength: b.length,
      }) - 1;
    const pad = (4 - (b.length % 4)) % 4;
    chunks.push(b, Buffer.alloc(pad));
    length += b.length + pad;
    return (
      json.accessors.push({
        bufferView: view,
        componentType: array instanceof Float32Array ? 5126 : 5123,
        count: array.length / width,
        type,
        min,
        max,
      }) - 1
    );
  }
  const meshIds = new Map(),
    geometry = new Map();
  for (const p of parts) {
    if (!geometry.has(p.shape)) {
      const g = solids[p.shape];
      g.computeBoundingBox();
      const attributes = {
        POSITION: accessor(
          g.attributes.position.array,
          "VEC3",
          3,
          g.boundingBox.min.toArray(),
          g.boundingBox.max.toArray(),
        ),
        NORMAL: accessor(g.attributes.normal.array, "VEC3", 3),
      };
      geometry.set(p.shape, {
        attributes,
        indices: g.index ? accessor(g.index.array, "SCALAR", 1) : undefined,
      });
    }
    const key = p.shape + "-" + p.mat;
    if (!meshIds.has(key))
      meshIds.set(
        key,
        json.meshes.push({
          primitives: [{ ...geometry.get(p.shape), material: p.mat }],
        }) - 1,
      );
    json.scenes[0].nodes.push(
      json.nodes.push({
        mesh: meshIds.get(key),
        translation: [p.x, p.y, p.z],
        scale: [p.w, p.h, p.d],
      }) - 1,
    );
  }
  json.buffers = [{ byteLength: length }];
  const data = Buffer.from(JSON.stringify(json)),
    n = Math.ceil(data.length / 4) * 4;
  const out = Buffer.alloc(28 + n + length);
  out.write("glTF");
  out.writeUInt32LE(2, 4);
  out.writeUInt32LE(out.length, 8);
  out.writeUInt32LE(n, 12);
  out.write("JSON", 16);
  out.fill(32, 20, 20 + n);
  data.copy(out, 20);
  out.writeUInt32LE(length, 20 + n);
  out.write("BIN\0", 24 + n);
  Buffer.concat(chunks).copy(out, 28 + n);
  writeFileSync("public/models/" + name + ".glb", out);
}
