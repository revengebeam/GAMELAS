import * as T from 'three';
import { RoundedBoxGeometry } from '../vendor/RoundedBoxGeometry.js';

export const vec = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
export function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  parent.add(g);
  g.position.set(x, y, z);
  return g;
}
const shapes = new Map(),
  materials = new Map();
function shape(key, make) {
  if (!shapes.has(key)) shapes.set(key, make());
  return shapes.get(key);
}
export function finish(color, metalness = 0.1, roughness = 0.62) {
  const key = [color, metalness, roughness].join('/');
  if (!materials.has(key)) materials.set(key, new T.MeshStandardMaterial({ color, metalness, roughness }));
  return materials.get(key);
}
function mesh(parent, geometry, material, x, y, z) {
  const m = new T.Mesh(geometry, material);
  m.position.set(x, y, z);
  parent.add(m);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
export function box(p, x, y, z, w, h, d, mat, r = 0) {
  if (r)
    return mesh(
      p,
      shape([w, h, d, r].join(','), () => new RoundedBoxGeometry(w, h, d, 2, r)),
      mat,
      x,
      y,
      z,
    );
  const m = mesh(
    p,
    shape('box', () => new T.BoxGeometry()),
    mat,
    x,
    y,
    z,
  );
  m.scale.set(w, h, d);
  return m;
}
export function oval(p, x, y, z, w, h, d, mat) {
  const m = mesh(
    p,
    shape('oval', () => new T.SphereGeometry(1, 18, 14)),
    mat,
    x,
    y,
    z,
  );
  m.scale.set(w / 2, h / 2, d / 2);
  return m;
}
export function tube(p, x, y, z, rTop, rBottom, h, mat, sides = 20) {
  const m = mesh(
    p,
    shape([rTop, rBottom, h, sides].join(':'), () => new T.CylinderGeometry(rTop, rBottom, h, sides)),
    mat,
    x,
    y,
    z,
  );
  return m;
}
export function wire(p, coords, r, mat, steps = 24) {
  const curve = new T.CatmullRomCurve3(coords.map((v) => vec(...v)));
  return mesh(p, new T.TubeGeometry(curve, steps, r, 7, false), mat, 0, 0, 0);
}
export function pixelMap(w, h, sample) {
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const rgb = sample(x, y),
        i = (y * w + x) * 4;
      data[i] = rgb >> 16;
      data[i + 1] = rgb >> 8;
      data[i + 2] = rgb;
      data[i + 3] = 255;
    }
  const map = new T.DataTexture(data, w, h);
  map.colorSpace = T.SRGBColorSpace;
  map.needsUpdate = true;
  map.magFilter = T.LinearFilter;
  return map;
}
const letters = {
  0: [0, 0, 0, 60, 36, 102, 102, 118, 102, 102, 36, 60, 0, 0, 0],
  1: [0, 0, 0, 30, 24, 24, 24, 24, 24, 24, 24, 126, 0, 0, 0],
  2: [0, 0, 0, 60, 98, 96, 96, 48, 24, 12, 6, 126, 0, 0, 0],
  3: [0, 0, 0, 60, 98, 96, 96, 24, 96, 96, 98, 60, 0, 0, 0],
  4: [0, 0, 0, 48, 56, 56, 52, 54, 50, 126, 48, 48, 0, 0, 0],
  5: [0, 0, 0, 62, 6, 6, 62, 112, 96, 96, 114, 60, 0, 0, 0],
  6: [0, 0, 0, 60, 12, 6, 62, 102, 102, 102, 102, 60, 0, 0, 0],
  7: [0, 0, 0, 126, 96, 112, 48, 48, 24, 24, 24, 12, 0, 0, 0],
  8: [0, 0, 0, 60, 102, 102, 102, 24, 102, 102, 102, 60, 0, 0, 0],
  9: [0, 0, 0, 60, 102, 102, 102, 102, 124, 96, 48, 60, 0, 0, 0],
  A: [0, 0, 0, 24, 24, 24, 60, 60, 36, 60, 102, 102, 0, 0, 0],
  B: [0, 0, 0, 62, 102, 102, 102, 30, 102, 102, 102, 62, 0, 0, 0],
  C: [0, 0, 0, 56, 76, 6, 6, 6, 6, 6, 76, 56, 0, 0, 0],
  D: [0, 0, 0, 30, 54, 102, 102, 102, 102, 102, 54, 30, 0, 0, 0],
  E: [0, 0, 0, 126, 6, 6, 6, 62, 6, 6, 6, 126, 0, 0, 0],
  F: [0, 0, 0, 126, 6, 6, 6, 62, 6, 6, 6, 6, 0, 0, 0],
  G: [0, 0, 0, 56, 76, 6, 6, 6, 118, 102, 108, 120, 0, 0, 0],
  H: [0, 0, 0, 102, 102, 102, 102, 126, 102, 102, 102, 102, 0, 0, 0],
  I: [0, 0, 0, 126, 24, 24, 24, 24, 24, 24, 24, 126, 0, 0, 0],
  J: [0, 0, 0, 120, 96, 96, 96, 96, 96, 96, 98, 60, 0, 0, 0],
  K: [0, 0, 0, 102, 102, 54, 30, 30, 54, 38, 102, 198, 0, 0, 0],
  L: [0, 0, 0, 6, 6, 6, 6, 6, 6, 6, 6, 126, 0, 0, 0],
  M: [0, 0, 0, 66, 102, 126, 126, 126, 102, 102, 102, 102, 0, 0, 0],
  N: [0, 0, 0, 102, 110, 110, 110, 126, 118, 118, 118, 102, 0, 0, 0],
  O: [0, 0, 0, 60, 36, 102, 102, 102, 102, 102, 36, 60, 0, 0, 0],
  P: [0, 0, 0, 62, 102, 102, 102, 62, 6, 6, 6, 6, 0, 0, 0],
  Q: [0, 0, 0, 60, 36, 102, 102, 102, 102, 102, 36, 60, 32, 0, 0],
  R: [0, 0, 0, 62, 102, 102, 102, 30, 54, 102, 102, 198, 0, 0, 0],
  S: [0, 0, 0, 60, 70, 6, 14, 60, 112, 96, 98, 60, 0, 0, 0],
  T: [0, 0, 0, 126, 24, 24, 24, 24, 24, 24, 24, 24, 0, 0, 0],
  U: [0, 0, 0, 102, 102, 102, 102, 102, 102, 102, 102, 60, 0, 0, 0],
  V: [0, 0, 0, 102, 102, 36, 36, 60, 60, 60, 24, 24, 0, 0, 0],
  W: [0, 0, 0, 99, 99, 107, 107, 118, 54, 54, 54, 54, 0, 0, 0],
  X: [0, 0, 0, 102, 36, 60, 24, 24, 24, 60, 36, 102, 0, 0, 0],
  Y: [0, 0, 0, 195, 102, 102, 60, 60, 24, 24, 24, 24, 0, 0, 0],
  Z: [0, 0, 0, 126, 96, 48, 48, 24, 12, 12, 6, 126, 0, 0, 0],
  ' ': [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  '/': [0, 0, 0, 64, 32, 32, 16, 16, 8, 8, 4, 4, 2, 0, 0],
  '-': [0, 0, 0, 0, 0, 0, 0, 60, 60, 0, 0, 0, 0, 0, 0],
};
export function graphic(bg, text, ink = '#efdfbd') {
  const paper = parseInt(bg.slice(1), 16),
    color = parseInt(ink.slice(1), 16);
  return pixelMap(text.length * 8 + 4, 17, (x, y) => {
    const col = x - 2,
      row = 15 - y,
      glyph = letters[text[Math.floor(col / 8)]];
    return glyph && glyph[row] & (1 << col % 8) ? color : paper;
  });
}
export function label(p, x, y, z, w, h, map) {
  const material = new T.MeshBasicMaterial({ map });
  const obj = mesh(p, new T.PlaneGeometry(w, h), material, x, y, z);
  obj.castShadow = false;
  return obj;
}
// Combine repeated workshop pieces once, keeping moving joints and controls separate.
export function batch(root) {
  root.updateWorldMatrix(true, true);
  const inverse = root.matrixWorld.clone().invert(),
    matrix = new T.Matrix4(),
    buckets = new Map();
  root.traverse((m) => {
    if (!m.isMesh || m.material.transparent) return;
    const key = m.geometry.uuid + m.material.uuid;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(m);
  });
  for (const items of buckets.values()) {
    if (items.length < 3) continue;
    const first = items[0],
      instances = new T.InstancedMesh(first.geometry, first.material, items.length);
    instances.castShadow = first.castShadow;
    instances.receiveShadow = true;
    items.forEach((m, i) => {
      instances.setMatrixAt(i, matrix.multiplyMatrices(inverse, m.matrixWorld));
      m.removeFromParent();
    });
    root.add(instances);
  }
}
export const steel = finish(0x52606a, 0.78, 0.42),
  dark = finish(0x29343a, 0.62, 0.46),
  rubber = finish(0x23272b, 0.04, 0.85),
  amber = finish(0xdf8136, 0.48, 0.4),
  brass = finish(0xad8049, 0.7, 0.37),
  bright = finish(0xb7c2c7, 0.86, 0.3);
