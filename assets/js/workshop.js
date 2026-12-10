import * as T from 'three';
import {
  box,
  oval,
  tube,
  wire,
  group,
  finish,
  label,
  graphic,
  pixelMap,
  batch,
  steel,
  dark,
  amber,
  rubber,
  brass,
  bright,
} from './model.js';

function surface(base, metal, repeat, grain) {
  let seed = 12571;
  const random = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const map = pixelMap(256, 256, (x, y) => {
    const v = Math.round(
      178 + random() * 34 + 12 * Math.sin(x / 17) * Math.cos(y / 29) + (grain ? 10 * Math.sin(y * 1.7) : 0),
    );
    return v * 0x010101;
  });
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(...repeat);
  return new T.MeshStandardMaterial({
    color: base,
    map,
    bumpMap: map,
    bumpScale: metal ? 0.003 : 0.035,
    metalness: metal,
    roughness: metal ? 0.44 : 0.88,
  });
}
function hazard(parent, x, y, z, w) {
  label(
    parent,
    x,
    y,
    z,
    w,
    0.095,
    pixelMap(128, 16, (u, v) => ((u + v) % 28 < 14 ? 0xdb9b41 : 0x242a2d)),
  );
}
function cabinet(g, x, z) {
  const blue = finish(0x44575a, 0.52, 0.58);
  for (let i = 0; i < 3; i++) {
    const cx = x + i * 0.52;
    box(g, cx, 1.02, z, 0.5, 1.98, 0.52, blue, 0.025);
    box(g, cx, 1.05, z + 0.272, 0.45, 1.85, 0.026, finish(0x526a6b, 0.5, 0.56), 0.012);
    for (const y of [0.35, 1.7])
      for (let k = 0; k < 4; k++) box(g, cx, y + k * 0.037, z + 0.289, 0.25, 0.012, 0.012, dark);
    box(g, cx + 0.15, 1.08, z + 0.31, 0.024, 0.14, 0.04, bright, 0.008);
    label(g, cx, 1.58, z + 0.292, 0.15, 0.06, graphic('#d3ccb5', 'L–0' + (i + 1), '#273537'), { res: 128 });
  }
}
export const workY = 1.0,
  scaleX = 0.0029,
  scaleZ = 0.0029;
export const seamX = (x) => (x - 500) * scaleX,
  seamZ = (y) => (y - 276) * scaleZ;
export function makeWorkshop(scene) {
  const g = group(scene),
    floor = surface(0x939189, 0, [7, 7], false),
    wall = surface(0x727d7c, 0.18, [4, 2], false);
  const paint = finish(0x67716d, 0.48, 0.58),
    pale = finish(0xbdb8a4, 0.45, 0.58),
    girder = finish(0x444f50, 0.68, 0.5);
  box(g, 0, -0.085, 0, 18, 0.16, 15, floor);
  for (let x = -8; x <= 8; x += 2.6) box(g, x, 0.0004, 0, 0.012, 0.004, 13, dark);
  for (let z = -6; z < 7; z += 2.6) box(g, 0, 0.0006, z, 17, 0.004, 0.012, dark);
  const stripe = finish(0xc19449, 0.16, 0.72);
  for (const x of [-2.55, 2.55]) box(g, x, 0.004, 0.8, 0.064, 0.002, 5.6, stripe);
  box(g, 0, 0.004, 3.6, 5.16, 0.002, 0.065, stripe);
  box(g, 0, 2.65, -4.25, 16, 5.3, 0.18, wall);
  box(g, -7.1, 2.65, 0, 0.16, 5.3, 12, wall);
  for (let i = -65; i <= 65; i++) box(g, i * 0.115, 3.96, -4.14, 0.027, 2.65, 0.038, paint);
  box(g, 0, 1.19, -4.12, 14.2, 2.38, 0.1, finish(0x43575a, 0.35, 0.64));
  box(g, 0, 2.43, -4.03, 14.2, 0.065, 0.06, amber);
  for (let x = -7; x < 8; x += 2.8) {
    box(g, x, 2.6, -3.98, 0.12, 5.2, 0.23, girder);
    box(g, x, 4.86, 0, 0.13, 0.23, 9.4, girder);
    box(g, x, 2.55, -3.845, 0.21, 5.1, 0.036, girder);
  }
  const glass = new T.MeshStandardMaterial({
    color: 0xb9cccc,
    emissive: 0xc0d1cd,
    emissiveIntensity: 0.52,
    roughness: 0.38,
  });
  for (const x of [-4.3, 3.6]) {
    box(g, x, 3.39, -3.95, 3.52, 1.4, 0.11, dark);
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 2; j++)
        box(g, x - 1.43 + i * 0.57, 3.07 + j * 0.655, -3.881, 0.535, 0.605, 0.024, glass);
    box(g, x, 2.66, -3.85, 3.68, 0.08, 0.28, steel);
  }
  label(g, -0.84, 2.98, -3.78, 2.84, 0.48, graphic('#d6c9a7', 'BENGKEL  /  SMAW', '#344246'));
  cabinet(g, -3.35, -2.9);
  // Extraction duct, access flanges and a suspended task light.
  tube(g, 1.7, 2.24, -3.3, 0.15, 0.15, 3.6, steel);
  for (let i = 0; i < 9; i++) tube(g, 1.7, 0.82 + i * 0.38, -3.3, 0.161, 0.161, 0.025, bright);
  wire(
    g,
    [
      [1.7, 4, -3.3],
      [1.7, 4.29, -3.3],
      [2.05, 4.46, -3.3],
      [5.4, 4.46, -3.3],
    ],
    0.15,
    steel,
  );
  for (const x of [-3, 0, 3]) {
    for (const dx of [-0.7, 0.7]) tube(g, x + dx, 4.05, -0.6, 0.009, 0.009, 1.58, dark, 8);
    box(g, x, 3.26, -0.6, 1.85, 0.09, 0.23, girder, 0.025);
    box(
      g,
      x,
      3.205,
      -0.6,
      1.74,
      0.018,
      0.18,
      new T.MeshStandardMaterial({ color: 0xfff4ce, emissive: 0xffe4b7, emissiveIntensity: 1.8 }),
    );
  }
  // Back counter with drawers, a pegboard and hanging steel spanners.
  box(g, 0.65, 0.87, -3.36, 2.4, 0.09, 0.66, pale, 0.02);
  for (let i = 0; i < 3; i++) {
    box(g, -0.15 + i * 0.76, 0.44, -3.37, 0.72, 0.83, 0.54, paint, 0.02);
    for (let k = 0; k < 3; k++) {
      box(g, -0.15 + i * 0.76, 0.25 + 0.22 * k, -3.08, 0.66, 0.19, 0.025, girder, 0.008);
      box(g, -0.15 + i * 0.76, 0.29 + 0.22 * k, -3.048, 0.25, 0.022, 0.042, bright);
    }
  }
  box(g, 0.62, 1.73, -3.94, 2.2, 1.23, 0.1, finish(0x584b3f, 0.5, 0.74));
  for (let i = 0; i < 9; i++)
    for (let j = 0; j < 5; j++) box(g, -0.33 + 0.23 * i, 1.25 + j * 0.22, -3.88, 0.021, 0.021, 0.012, dark);
  for (let i = 0; i < 7; i++) {
    let x = -0.22 + i * 0.258,
      y = 1.92 - i * 0.019;
    box(g, x, y - 0.18, -3.85, 0.036, 0.32 + i * 0.014, 0.036, bright, 0.012);
    oval(g, x, y, -3.85, 0.1, 0.1, 0.04, bright);
    box(g, x, y + 0.037, -3.82, 0.045, 0.055, 0.03, dark);
  }
  for (let i = 0; i < 2; i++) {
    const x = 3.1 + i * 0.37;
    tube(g, x, 0.6, -2.87, 0.16, 0.16, 0.98, finish(i ? 0x547174 : 0x904d36, 0.55, 0.52));
    oval(g, x, 1.09, -2.87, 0.32, 0.22, 0.32, steel);
    tube(g, x, 1.23, -2.87, 0.056, 0.045, 0.18, brass);
    tube(g, x, 0.12, -2.87, 0.17, 0.18, 0.1, dark);
  }
  const scratched = surface(0x969b9b, 0.65, [3, 2], true);
  box(g, 0, 0.906, 0, 2.75, 0.1, 1.16, scratched, 0.024);
  for (const x of [-1.21, 1.21])
    for (const z of [-0.46, 0.46]) {
      box(g, x, 0.438, z, 0.09, 0.84, 0.09, girder, 0.009);
      box(g, x, 0.044, z, 0.16, 0.04, 0.16, dark, 0.008);
    }
  for (const z of [-0.46, 0.46]) box(g, 0, 0.24, z, 2.48, 0.065, 0.055, girder);
  box(g, 0, 0.27, 0, 2.46, 0.035, 0.97, steel);
  hazard(g, 0.56, 0.907, 0.582, 0.65);
  // Anvils, plate edges and shallow tooling sockets on the work surface.
  for (let i = 0; i < 10; i++)
    for (const z of [-0.46, 0.46]) tube(g, -1.16 + i * 0.255, 0.958, z, 0.02, 0.02, 0.003, dark, 12);
  const plates = group(scene);
  const plateMat = surface(0x909caa, 0.76, [1, 1], true);
  const plateMeshes = [-1, 1].map((side) => box(plates, 0, 0.988, side * 0.127, 1.63, 1, 0.249, plateMat));
  // Steel fixture support bars under plates so left overhang allows proper ground clamping.
  const spacers = [-0.48, 0.48].map((sx) => box(scene, sx, 0.966, 0, 0.065, 1, 0.54, girder));

  for (let i = 0; i <= 32; i++) box(g, seamX(260 + i * 15), workY + 0.001, 0, 0.023, 0.002, 0.003, stripe);
  for (const [x, txt] of [
    [seamX(260), 'MULAI'],
    [seamX(740), 'SELESAI'],
  ]) {
    const tag = label(g, x, 1.001, 0.198, 0.18, 0.045, graphic('#354047', txt, '#f2d69b'));
    tag.rotation.x = -Math.PI / 2;
  }

  // Ground clamp gripping the left steel plate edge (-0.815) cleanly clear of MULAI label.
  const clamp = group(scene, -0.852, 0.988, 0.065);
  const upperJaw = group(clamp, 0, 0.012, 0);
  box(upperJaw, 0.045, 0.007, 0, 0.125, 0.013, 0.042, brass, 0.004);
  box(upperJaw, 0.09, 0.001, 0, 0.042, 0.01, 0.044, amber, 0.002);
  const upperGrip = box(upperJaw, -0.06, 0.016, 0, 0.105, 0.02, 0.046, rubber, 0.007);
  upperGrip.rotation.z = -0.24;

  const lowerJaw = group(clamp, 0, -0.012, 0);
  box(lowerJaw, 0.045, -0.007, 0, 0.125, 0.013, 0.042, brass, 0.004);
  box(lowerJaw, 0.09, -0.001, 0, 0.042, 0.01, 0.044, amber, 0.002);
  const lowerGrip = box(lowerJaw, -0.06, -0.006, 0, 0.105, 0.02, 0.046, rubber, 0.007);
  lowerGrip.rotation.z = 0.06;

  // Pivot pin, spring coil, and copper shunt strap on the clamp hinge.
  const pin = tube(clamp, 0, 0, 0, 0.015, 0.015, 0.056, bright);
  pin.rotation.x = Math.PI / 2;
  const springCoil = tube(clamp, -0.018, 0, 0, 0.014, 0.014, 0.046, steel);
  springCoil.rotation.x = Math.PI / 2;

  wire(
    g,
    [
      [-0.96, 0.972, 0.065],
      [-1.32, 0.945, 0.11],
      [-1.46, 0.29, 0.14],
      [-1.59, 0.1, -0.17],
      [-1.64, 0.72, 0.04],
      [-1.64, 0.762, -0.04],
    ],
    0.016,
    rubber,
  );
  batch(g);

  function updatePlate(thick) {
    const plateH = 0.015 + (thick / 6) * 0.018;
    const plateCenter = workY - plateH * 0.5;
    const plateBottom = workY - plateH;
    for (const m of plateMeshes) {
      m.scale.y = plateH;
      m.position.y = plateCenter;
    }
    const spacerH = Math.max(0.004, plateBottom - 0.956);
    for (const s of spacers) {
      s.scale.y = spacerH;
      s.position.y = 0.956 + spacerH * 0.5;
    }
    // Keep upper jaw clamped tight onto top (workY) and lower jaw tight against bottom (plateBottom).
    clamp.position.y = plateCenter;
    upperJaw.position.y = plateH * 0.5 + 0.002;
    lowerJaw.position.y = -plateH * 0.5 - 0.002;
  }
  updatePlate(3);
  return { plates, updatePlate };
}

export function makeMachine(scene) {
  const g = group(scene, -1.7, 0, -0.38),
    shell = group(g);
  // Wheeled cart and inverter with recessed fascia.
  for (const x of [-0.26, 0.26])
    for (const z of [-0.21, 0.21]) {
      const wheel = tube(shell, x, 0.098, z, 0.085, 0.085, 0.052, rubber);
      wheel.rotation.z = Math.PI / 2;
      box(shell, x, 0.385, z, 0.038, 0.49, 0.038, steel);
    }
  box(shell, 0, 0.17, 0, 0.68, 0.048, 0.57, dark, 0.012);
  box(shell, 0, 0.645, 0, 0.72, 0.044, 0.58, bright, 0.018);
  box(shell, 0, 0.875, 0, 0.64, 0.41, 0.5, amber, 0.046);
  box(shell, 0, 0.873, 0.263, 0.58, 0.345, 0.047, dark, 0.028);
  box(shell, 0, 1.115, 0, 0.3, 0.047, 0.063, rubber, 0.02);
  for (const x of [-0.133, 0.133]) box(shell, x, 1.075, 0, 0.044, 0.096, 0.06, rubber, 0.012);
  const display = label(g, -0.079, 0.967, 0.289, 0.215, 0.071, graphic('#122024', '100 A', '#ffb555'));
  const knob = group(g, 0.145, 0.926, 0.296);
  const dial = tube(knob, 0, 0, 0.012, 0.061, 0.061, 0.048, rubber, 30);
  dial.rotation.x = Math.PI / 2;
  box(knob, 0, 0.033, 0.038, 0.009, 0.037, 0.005, amber);
  for (let i = 0; i < 13; i++) {
    const a = (i / 12) * Math.PI * 1.5 - Math.PI * 0.75;
    const tick = box(
      shell,
      0.145 + Math.sin(a) * 0.077,
      0.926 + Math.cos(a) * 0.077,
      0.29,
      0.004,
      0.01,
      0.005,
      bright,
    );
    tick.rotation.z = -a;
  }
  for (let i = 0; i < 7; i++) box(shell, -0.093, 0.821 + i * 0.012, 0.29, 0.21, 0.006, 0.004, rubber);
  for (const [x, col] of [
    [-0.15, 0xba6347],
    [0.06, 0x21262a],
  ]) {
    let term = tube(shell, x, 0.762, 0.303, 0.04, 0.04, 0.036, finish(col));
    term.rotation.x = Math.PI / 2;
    term = tube(shell, x, 0.762, 0.335, 0.023, 0.023, 0.045, brass);
    term.rotation.x = Math.PI / 2;
  }
  const fan = tube(shell, 0.323, 0.87, 0, 0.148, 0.148, 0.011, rubber, 36);
  fan.rotation.z = Math.PI / 2;
  for (let i = 0; i < 7; i++) box(shell, 0.334, 0.77 + i * 0.033, 0, 0.012, 0.01, 0.209, steel);
  oval(shell, 0.242, 0.994, 0.294, 0.016, 0.016, 0.012, new T.MeshBasicMaterial({ color: 0x92f7a4 }));
  label(shell, -0.075, 1.024, 0.288, 0.255, 0.028, graphic('#29343a', 'ARC  /  INVERTER'));
  label(shell, 0.324, 0.865, -0.19, 0.088, 0.04, graphic('#d68536', 'SMAW')).rotation.y = Math.PI / 2;
  batch(shell);
  let last = -1;
  return {
    g,
    knob,
    dial,
    update(amps) {
      if (last === amps) return;
      last = amps;
      knob.rotation.z = ((135 - ((amps - 40) / 160) * 270) * Math.PI) / 180;
      display.material.map.dispose();
      display.material.map = graphic('#102024', amps + ' A', '#ffb55a');
    },
  };
}
