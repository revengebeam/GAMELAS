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
export function canvasMap(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
export function label(p, x, y, z, w, h, draw, opts = {}) {
  const map = canvasMap(opts.res || 512, Math.max(32, Math.round(((opts.res || 512) * h) / w)), draw);
  const mat = new T.MeshBasicMaterial({
    map,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const m = mesh(p, new T.PlaneGeometry(w, h), mat, x, y, z);
  m.castShadow = false;
  return m;
}
export function graphic(bg, words, ink = '#f0e9d7') {
  return (c, w, h) => {
    c.fillStyle = bg;
    c.fillRect(0, 0, w, h);
    c.fillStyle = ink;
    c.font = 'bold ' + Math.floor(h * 0.72) + 'px sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(words, w / 2, h * 0.54, w * 0.92);
  };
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
