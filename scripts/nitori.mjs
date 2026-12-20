// Rebuild the six local assets with Node 24+. Dimensions here are millimetres.
// +Z is the front. Each finished file is normalized for the studio's XYZ scale.
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import {
  mergeGeometries,
  mergeVertices,
} from "three/addons/utils/BufferGeometryUtils.js";
import { writeFileSync } from "node:fs";
import { nitori, productMaterials } from "../src/nitori.ts";
import { thumbnail } from "./thumbnail.mjs";

globalThis.FileReader ??= class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend();
  }
};

const { sin, cos, PI, abs } = Math;
const v = (...xyz) => new T.Vector3(...xyz);
const sides = [-1, 1];
const material = (name, color, roughness, metalness = 0) =>
  new T.MeshStandardMaterial({ name, color, roughness, metalness });
const wood = material("beech", "#ce9967", 0.54);
const walnut = material("walnut", "#85543a", 0.56);
const steel = material("steel", "#302f32", 0.34, 0.48);
const parts = new Map();
let fabric;

// Batch permanent parts by material to keep each piece to two or three draws.
function add(geometry, mat, position, rotation) {
  geometry.deleteAttribute("uv");
  geometry.applyQuaternion(rotation);
  geometry.translate(...position);
  if (!parts.has(mat)) parts.set(mat, []);
  parts.get(mat).push(geometry.index ? geometry.toNonIndexed() : geometry);
}
const tilt = (x = 0, y = 0, z = 0) =>
  new T.Quaternion().setFromEuler(new T.Euler(x, y, z));
function board(mat, position, w, h, d, r = 4, rotation = tilt()) {
  add(new RoundedBoxGeometry(w, h, d, 1, r), mat, position, rotation);
}
function post(mat, base, top, r0, r1 = r0) {
  const a = v(...base),
    b = v(...top),
    axis = b.clone().sub(a);
  const geometry = new T.CylinderGeometry(r1, r0, axis.length(), 12);
  add(
    geometry,
    mat,
    a.lerp(b, 0.5).toArray(),
    new T.Quaternion().setFromUnitVectors(v(0, 1, 0), axis.normalize()),
  );
}

// Closed superellipsoids for softly crowned upholstery. A warp bends the whole
// cross section including the back, so the padded shells have real thickness.
const power = (n, k) => (abs(n) < 1e-9 ? 0 : Math.sign(n) * abs(n) ** k);
function cushion(
  position,
  w,
  h,
  d,
  rotation = tilt(),
  e = 0.38,
  warp,
  mat = fabric,
  columns = 24,
) {
  const rows = 18,
    positions = [],
    indices = [];
  for (let j = 0; j <= rows; j++) {
    const lat = (PI / 2) * power((2 * j) / rows - 1, 1.8);
    for (let i = 0; i < columns; i++) {
      const quadrant = Math.floor((i * 4) / columns),
        f = (i * 4) / columns - quadrant;
      const a =
        ((quadrant + (quadrant % 2 ? 1 - (1 - f) ** 1.7 : f ** 1.7)) * PI) / 2;
      const x = power(sin(a) * cos(lat), e),
        y = power(sin(lat), e),
        z = power(cos(a) * cos(lat), e);
      positions.push(
        ...(warp ? warp(x, y, z) : [(w * x) / 2, (h * y) / 2, (d * z) / 2]),
      );
      if (j < rows) {
        const p = j * columns + i,
          q = j * columns + ((i + 1) % columns);
        if (j > 0) indices.push(p, q, p + columns);
        if (j < rows - 1) indices.push(q, q + columns, p + columns);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  g.setIndex(indices);
  const smooth = mergeVertices(g);
  smooth.computeVertexNormals();
  add(smooth, mat, position, rotation);
}

function pd02() {
  board(walnut, [0, 136, 0], 1760, 32, 834, 9);
  board(fabric, [0, 225, 1], 1818, 158, 880, 39);
  board(fabric, [0, 524, -345], 1790, 580, 138, 55, tilt(-0.105));
  for (const s of sides) {
    for (const t of sides)
      post(walnut, [s * 813, 0, t * 366], [s * 786, 127, t * 345], 14, 24);
    board(fabric, [s * 824, 360, -29], 170, 351, 756, 61);
    board(walnut, [s * 839, 433, 345], 122, 83, 26, 12, tilt(0, 0, s * 0.19));
    cushion([s * 774, 515, 72], 281, 141, 662, tilt(-0.08, 0, s * 0.28), 0.56);
  }
  post(steel, [0, 0, 0], [0, 123, 0], 19);
  for (const s of [-1, 0, 1]) {
    const x = s * 489;
    cushion([x, 354, 92], 498, 151, 718, tilt(0.026), 0.42);
    // Outer back pads flare to meet the arms. Narrow stitched tuck down each panel.
    for (const [cy, cz, height, depth, angle] of [
      [476, -156, 221, 236, -0.18],
      [659, -225, 225, 232, -0.2],
      [853, -293, 194, 245, -0.28],
    ]) {
      cushion(
        [s * 566, cy, cz],
        0,
        0,
        0,
        tilt(angle),
        0.39,
        (u, y, z) => [
          u * (s === 0 ? 242 : 329),
          (y * height) / 2,
          (z * depth) / 2 +
            28 * u * u -
            8 * Math.exp(-u * u * 70) * Math.max(0, z),
        ],
        fabric,
        40,
      );
    }
  }
}

function bs12() {
  board(fabric, [0, 153, -6], 1980, 183, 942, 36);
  board(fabric, [0, 446, -390], 1930, 670, 152, 66, tilt(-0.09));
  for (const s of sides) {
    for (const t of sides)
      post(walnut, [s * 934, 0, t * 412], [s * 923, 91, t * 405], 19, 29);
    cushion([s * 943, 295, -1], 195, 471, 970, tilt(-0.022), 0.26);
    cushion([s * 925, 533, 51], 245, 145, 857, tilt(-0.048, 0, s * 0.13), 0.51);
    cushion([s * 420, 336, 113], 851, 208, 766, tilt(), 0.44);
    cushion([s * 457, 497, -155], 930, 216, 297, tilt(-0.19), 0.51);
    // Sculpted two-roll back with a recessed seam that fades near the ends.
    cushion([s * 452, 755, -277], 0, 0, 0, tilt(-0.23), 0.39, (x, y, z) => [
      459 * x,
      191 * y,
      131 * z - 67 * Math.exp(-y * y * 33) * (1 - x ** 6) * Math.max(0, z),
    ]);
  }
  cushion([-675, 577, 26], 322, 325, 146, tilt(-0.33, 0.47, 0.24), 0.49);
}

function c113() {
  for (const s of sides) {
    post(wood, [s * 230, 0, 205], [s * 245, 621, 197], 13, 18);
    post(wood, [s * 204, 0, -226], [s * 164, 710, -205], 13, 18);
    board(wood, [s * 210, 355, 0], 29, 52, 422, 6, tilt(0, s * 0.15));
    board(wood, [0, 357, 185 * s], s === 1 ? 472 : 358, 53, 27, 7);
  }
  cushion([0, 419, 23], 447, 101, 456, tilt(), 0.41);
  // A bent beech band transitions into the two slim arm rests.
  const curve = new T.CatmullRomCurve3(
    [
      [-243, 616, 225],
      [-246, 653, 20],
      [-221, 697, -145],
      [-135, 716, -219],
      [0, 718, -238],
      [135, 716, -219],
      [221, 697, -145],
      [246, 653, 20],
      [243, 616, 225],
    ].map((p) => v(...p)),
  );
  const positions = [],
    indices = [],
    steps = 64,
    ring = 12;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps,
      center = curve.getPointAt(t),
      tangent = curve.getTangentAt(t);
    const back = Math.exp(-(((2 * t - 1) * 2.55) ** 4));
    const across = v(-tangent.z, 0, tangent.x).normalize();
    const up = across.clone().cross(tangent);
    for (let j = 0; j < ring; j++) {
      const a = (j * 2 * PI) / ring;
      const p = center
        .clone()
        .addScaledVector(across, power(cos(a), 0.6) * (21 - 6 * back))
        .addScaledVector(up, power(sin(a), 0.6) * (12 + 21 * back));
      positions.push(...p.toArray());
      const k = i * ring + j,
        l = i * ring + ((j + 1) % ring);
      if (i < steps) indices.push(k, k + ring, l, l, k + ring, l + ring);
      if (j > 0 && j < ring - 1) {
        const end = steps * ring;
        indices.push(0, j, j + 1, end, end + j + 1, end + j);
      }
    }
  }
  const rail = new T.BufferGeometry();
  rail.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  rail.setIndex(indices);
  rail.computeVertexNormals();
  add(rail, wood, [0, 0, 0], tilt());
}

function shellChair(high) {
  for (const s of sides) {
    for (const t of sides) {
      const low = [s * (high ? 202 : 223), 0, t * (high ? 244 : 218)];
      const top = [s * (high ? 161 : 182), 399, t * (high ? 166 : 154)];
      post(steel, low, top, high ? 9 : 10, 11);
      if (high)
        post(steel, [s * 170, 316, t * 182], [-s * 170, 316, -t * 182], 5);
    }
    board(steel, [s * 168, 391, 0], 32, 16, 385, 6);
  }
  cushion(
    [0, high ? 429 : 425, high ? 26 : 33],
    high ? 427 : 485,
    high ? 87 : 70,
    high ? 475 : 479,
    tilt(0.026),
    0.34,
  );
  // Concave backrest with wings sweeping forward along both sides of the seat.
  const top = high ? 945 : 790;
  cushion(
    [0, 0, 0],
    0,
    0,
    0,
    tilt(),
    0.3,
    (x, y, z) => {
      const t = (y + 1) / 2,
        half = high ? 202 : 228,
        side = abs(x) ** 4;
      const bend = (high ? 42 : 65) * side;
      return [
        x * half * (1 - 0.085 * t) - z * side * x * 18,
        390 + t * (top - 390),
        (high ? -192 : -186) - (high ? 70 : 53) * t + bend + 31 * z,
      ];
    },
    fabric,
    48,
  );
  for (const s of sides) {
    cushion([0, 0, 0], 0, 0, 0, tilt(), 0.34, (u, y, z) => {
      const t = (z + 1) / 2;
      const rise = high ? 305 * (1 - t) ** 2 : 170 * (1 - t) + 32;
      return [
        s * ((high ? 198 : 225) + t * 7) + u * (high ? 14 : 18),
        398 + ((y + 1) * rise) / 2,
        (high ? -184 : -171) + t * (high ? 215 : 419) - y * 12,
      ];
    });
  }
}
function t12() {
  board(wood, [0, 678, 0], 1500, 28, 900, 6);
  board(fabric, [0, 696, 0], 1498, 8, 898, 3);
  for (const s of sides) {
    board(wood, [s * 649, 650, 0], 98, 29, 817, 6);
    board(wood, [0, 650, s * 306], 1310, 30, 34);
    for (const t of sides)
      post(wood, [s * 705, 0, t * 405], [s * 651, 651, t * 357], 21, 36);
  }
}

const models = {
  nitoriPD022: pd02,
  nitoriBS12: bs12,
  nitoriC113: c113,
  nitoriTS305: () => shellChair(false),
  nitoriYA361: () => shellChair(true),
  nitoriT12150: t12,
};
for (const [kind, product] of Object.entries(nitori)) {
  parts.clear();
  const spec = productMaterials[product.surface];
  fabric = material("finish", spec.color, spec.rough);
  models[kind]();
  const group = new T.Group();
  for (const [mat, geos] of parts) {
    group.add(new T.Mesh(mergeVertices(mergeGeometries(geos)), mat));
  }
  const bounds = new T.Box3().setFromObject(group, true);
  const size = bounds.getSize(v()),
    center = bounds.getCenter(v());
  center.y = bounds.min.y;
  for (const mesh of group.children) {
    mesh.geometry.translate(-center.x, -center.y, -center.z);
    mesh.geometry.scale(1 / size.x, 1 / size.y, 1 / size.z);
  }
  const path = "public/models/" + kind;
  const glb = await new GLTFExporter().parseAsync(group, { binary: true });
  writeFileSync(path + ".glb", new Uint8Array(glb));
  const [, w, h, d] = product.catalog;
  group.scale.set(w, h, d);
  writeFileSync(path + ".png", thumbnail(group));
  console.log(kind, glb.byteLength);
}
