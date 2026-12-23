// Turns the per-part STL files exported from 3D Builds into one small GLB.
//   node scripts/stl-to-glb.mjs plane
// Millimetres become scene units (100 mm = 1), Z-up becomes Y-up, triangles are reduced, normals are smoothed
// up to a crease angle, and every part keeps its name and its own pivot. No UVs: the web materials are triplanar.
import { readFileSync, writeFileSync } from 'node:fs';
import { Document, NodeIO } from '@gltf-transform/core';
import { MeshoptSimplifier } from 'meshoptimizer';

const name = process.argv[2];
if (!name) throw new Error('Usage: node scripts/stl-to-glb.mjs <model>');
const dir = new URL(`../assets/models/${name}/`, import.meta.url);
const SCALE = 0.01;
const CREASE = Math.cos((38 * Math.PI) / 180);
const MAX_ERROR = 0.0007; // scene units: under a tenth of a millimetre on the model

const toYUp = ([x, y, z]) => [x, z, -y];

function readStl(file) {
  const b = readFileSync(file);
  const count = b.readUInt32LE(80);
  if (b.length !== 84 + count * 50) throw new Error(`${file} is not a binary STL`);
  const ids = new Map(), pos = [], index = [];
  for (let t = 0; t < count; t++) {
    const tri = [];
    for (let v = 0; v < 3; v++) {
      const o = 84 + t * 50 + 12 + v * 12;
      const p = [b.readFloatLE(o), b.readFloatLE(o + 4), b.readFloatLE(o + 8)];
      const key = p.map((n) => Math.round(n * 1000)).join();
      if (!ids.has(key)) { ids.set(key, pos.length / 3); pos.push(...toYUp(p).map((n) => n * SCALE)); }
      tri.push(ids.get(key));
    }
    if (new Set(tri).size === 3) index.push(...tri);
  }
  return { pos: new Float32Array(pos), index: new Uint32Array(index) };
}

/** Splits vertices at creases and averages normals, weighted by area, everywhere else. */
function smooth({ pos, index }) {
  const at = (i) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
  const faces = [], touching = new Map();
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [at(index[i]), at(index[i + 1]), at(index[i + 2])];
    const u = b.map((n, k) => n - a[k]), v = c.map((n, k) => n - a[k]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const len = Math.hypot(...n) || 1e-12;
    faces.push({ n, unit: n.map((x) => x / len) });
    for (let k = 0; k < 3; k++) {
      const id = index[i + k];
      if (!touching.has(id)) touching.set(id, []);
      touching.get(id).push(i / 3);
    }
  }
  const seen = new Map(), outPos = [], outNormal = [], outIndex = [];
  for (let i = 0; i < index.length; i++) {
    const id = index[i], own = faces[Math.floor(i / 3)].unit, sum = [0, 0, 0];
    for (const f of touching.get(id)) {
      const { n, unit } = faces[f];
      if (own[0] * unit[0] + own[1] * unit[1] + own[2] * unit[2] > CREASE) for (let k = 0; k < 3; k++) sum[k] += n[k];
    }
    const len = Math.hypot(...sum) || 1;
    const q = sum.map((x) => Math.max(-127, Math.min(127, Math.round((x / len) * 127))));
    const key = `${id}|${q}`;
    if (!seen.has(key)) { seen.set(key, outPos.length / 3); outPos.push(...at(id)); outNormal.push(...q, 0); }
    outIndex.push(seen.get(key));
  }
  return { pos: new Float32Array(outPos), normal: new Int8Array(outNormal), index: new Uint16Array(outIndex) };
}

await MeshoptSimplifier.ready;
const placements = JSON.parse(readFileSync(new URL('placements.json', dir)));
const doc = new Document();
const buffer = doc.createBuffer();
const scene = doc.createScene(name);
const meshes = new Map();

for (const part of new Set(placements.map((p) => p.part))) {
  const raw = readStl(new URL(`stl/${part}.stl`, dir));
  const [index] = MeshoptSimplifier.simplify(raw.index, raw.pos, 3, 0, MAX_ERROR, ['ErrorAbsolute']);
  const m = smooth({ pos: raw.pos, index });
  if (m.pos.length / 3 > 65535) throw new Error(`${part} has too many vertices`);
  const prim = doc.createPrimitive()
    .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(m.pos).setBuffer(buffer))
    .setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setNormalized(true).setArray(new Int8Array(m.normal.filter((_, i) => i % 4 !== 3))).setBuffer(buffer))
    .setIndices(doc.createAccessor().setType('SCALAR').setArray(m.index).setBuffer(buffer));
  meshes.set(part, doc.createMesh(part).addPrimitive(prim));
  console.log(part.padEnd(12), `${raw.index.length / 3} -> ${m.index.length / 3} triangles`);
}

for (const p of placements) {
  // Columns of the part's rotation, moved from the modeller's Z-up axes into ours.
  const z = p.z, x = p.x, y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
  const [cx, cy, cz] = [toYUp(x), toYUp(z), toYUp(y.map((n) => -n))];
  const [tx, ty, tz] = toYUp(p.origin).map((n) => n * SCALE);
  scene.addChild(doc.createNode(p.name).setMesh(meshes.get(p.part)).setMatrix([...cx, 0, ...cy, 0, ...cz, 0, tx, ty, tz, 1]));
}
const out = new URL(`../public/models/${name}.glb`, import.meta.url);
const bytes = await new NodeIO().writeBinary(doc);
writeFileSync(out, bytes);
console.log(`${name}.glb: ${(bytes.length / 1024).toFixed(0)} KB`);
