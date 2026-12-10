import * as T from 'three';
import {
  group,
  box,
  tube,
  oval,
  wire,
  vec,
  finish,
  pixelMap,
  steel,
  rubber,
  bright,
  brass,
} from './model.js';

const cloth = finish(0x425d69, 0.04, 0.88),
  shadows = finish(0x304651, 0.06, 0.87),
  pants = finish(0x34434b, 0.06, 0.87),
  leather = finish(0x925d38, 0.06, 0.72),
  leatherDark = finish(0x62452f, 0.05, 0.76),
  stitch = finish(0xc69762, 0.05, 0.73),
  skin = finish(0xab7356, 0.03, 0.72),
  hair = finish(0x362d29, 0.05, 0.85),
  orange = finish(0xc77839, 0.2, 0.55);
const UP = vec(0, 1, 0),
  a = vec(),
  b = vec(),
  c = vec(),
  d = vec(),
  base = vec(),
  hint = vec(),
  aim = vec(),
  mid = vec(),
  end = vec(),
  offset = vec();
const weave = pixelMap(96, 96, (x, y) => (202 + ((x + y) % 3) * 12 + ((x * y) % 11)) * 0x010101);
weave.wrapS = weave.wrapT = T.RepeatWrapping;
weave.repeat.set(3, 3);
for (const m of [cloth, shadows, pants, leather, leatherDark]) {
  m.map = weave;
  m.bumpMap = weave;
  m.bumpScale = 0.0012;
}
const ax = vec(),
  az = vec(),
  front = vec(0, 0, 1),
  basis = new T.Matrix4();
function cut(p, x, y, z, profile, depth, mat) {
  const geo = new T.LatheGeometry(
    [[0, profile[0][1]], ...profile, [0, profile[profile.length - 1][1]]].map(
      ([radius, height]) => new T.Vector2(radius, height),
    ),
    24,
  );
  const m = new T.Mesh(geo, mat);
  p.add(m);
  m.position.set(x, y, z);
  m.scale.z = depth;
  m.castShadow = m.receiveShadow = true;
  return m;
}
function glove(p, side) {
  const palm = group(p);
  oval(palm, 0, -0.025, 0, 0.098, 0.117, 0.061, leather);
  cut(
    palm,
    0,
    0,
    0,
    [
      [0.049, 0.006],
      [0.052, 0.02],
      [0.057, 0.095],
      [0.06, 0.102],
    ],
    0.72,
    leatherDark,
  );
  cut(
    palm,
    0,
    0,
    0,
    [
      [0.059, 0.091],
      [0.06, 0.096],
    ],
    0.73,
    stitch,
  );
  for (let i = 0; i < 4; i++)
    box(palm, (i - 1.5) * 0.018, -0.045, -0.029, 0.008, 0.032, 0.004, leatherDark, 0.002);
  box(palm, 0, -0.014, -0.026, 0.072, 0.066, 0.018, stitch, 0.009);
  for (let i = 0; i < 4; i++) {
    const y = -0.066 + (0.5 - Math.abs(i - 1.4)) * 0.005,
      x = (i - 1.5) * 0.021;
    const digit = group(palm, x, y, 0);
    oval(digit, 0, -0.018, 0.009, 0.024, 0.047, 0.027, leather);
    const tip = oval(digit, 0, -0.033, 0.027, 0.022, 0.029, 0.037, leather);
    tip.rotation.x = -0.38;
    oval(digit, 0, -0.027, 0.046, 0.021, 0.023, 0.023, leatherDark);
  }
  const thumb = oval(palm, side * 0.049, -0.021, 0.013, 0.034, 0.073, 0.042, leather);
  thumb.rotation.z = 0.48 * side;
  oval(palm, side * 0.052, -0.047, 0.032, 0.032, 0.034, 0.037, leather);
  return palm;
}
function limb(parent, upper, lower, sleeveMat, trouser = false) {
  const top = group(parent),
    bottom = group(parent);
  cut(
    top,
    0,
    0,
    0,
    [
      [upper * 0.51, -0.025],
      [upper * 0.91, 0.035],
      [upper, 0.16],
      [upper * 0.93, 0.46],
      [upper * 0.81, 0.74],
      [upper * 0.75, 0.91],
      [upper * 0.67, 1.035],
    ],
    0.92,
    sleeveMat,
  );
  cut(
    bottom,
    0,
    0,
    0,
    [
      [lower * 0.68, -0.05],
      [lower * 0.94, 0.035],
      [lower, 0.18],
      [lower * 0.96, 0.33],
      [lower * 0.81, 0.62],
      [lower * 0.74, 0.82],
      [lower * 0.8, 0.94],
      [lower * 0.71, 1.02],
    ],
    0.94,
    sleeveMat,
  );
  const seam = torsoSeam(bottom, lower, trouser ? shadows : stitch);
  return { top, bottom, seam };
}
function torsoSeam(p, r, mat) {
  return box(p, r * 0.69, 0.53, 0.012, 0.003, 0.68, 0.005, mat);
}
function segment(g, from, to) {
  d.subVectors(to, from);
  const len = d.length();
  g.position.copy(from);
  g.scale.y = len;
  if (len > 0.00001) {
    d.multiplyScalar(1 / len);
    ax.crossVectors(d, front).normalize();
    az.crossVectors(ax, d);
    g.quaternion.setFromRotationMatrix(basis.makeBasis(ax, d, az));
  }
}
function solveArm(arm, shoulder, target, side) {
  // Two-bone analytic IK, elbow pole pointing out from the rib cage.
  aim.subVectors(target, shoulder);
  const reach = Math.max(0.001, aim.length());
  aim.multiplyScalar(1 / reach);
  hint.set(side * 0.75, -0.9, -0.42);
  hint.addScaledVector(aim, -hint.dot(aim)).normalize();
  const u = 0.315,
    l = 0.305,
    span = Math.min(reach, u + l - 0.001);
  const along = (u * u - l * l + span * span) / (2 * span);
  mid
    .copy(shoulder)
    .addScaledVector(aim, along)
    .addScaledVector(hint, Math.sqrt(Math.max(0, u * u - along * along)));
  segment(arm.top, shoulder, mid);
  segment(arm.bottom, mid, target);
}
export function makeWorker(scene) {
  const root = group(scene),
    body = group(root),
    torso = group(body, 0, 0.91, 0);
  cut(
    torso,
    0,
    0,
    0,
    [
      [0.166, 0],
      [0.19, 0.06],
      [0.186, 0.16],
      [0.225, 0.37],
      [0.247, 0.46],
      [0.222, 0.5],
      [0.096, 0.55],
    ],
    0.66,
    cloth,
  );
  const baseShirt = group(torso);
  for (const s of [-1, 1]) {
    const flap = box(baseShirt, s * 0.115, 0.334, 0.111, 0.095, 0.066, 0.024, shadows, 0.009);
    flap.rotation.y = s * 0.38;
    box(baseShirt, s * 0.115, 0.368, 0.121, 0.101, 0.016, 0.015, cloth, 0.004).rotation.y = s * 0.38;
    wire(
      baseShirt,
      [
        [s * 0.087, 0.52, 0.058],
        [s * 0.128, 0.47, 0.097],
        [s * 0.169, 0.453, 0.1],
      ],
      0.004,
      shadows,
    );
  }
  box(baseShirt, 0, 0.251, 0.137, 0.016, 0.5, 0.012, shadows, 0.003);
  for (let i = 0; i < 5; i++) oval(baseShirt, 0, 0.065 + i * 0.088, 0.145, 0.01, 0.01, 0.008, brass);
  const jacket = group(torso);
  jacket.scale.set(1.035, 1, 1.05);
  const pockets = group(jacket);
  cut(
    jacket,
    0,
    0,
    0,
    [
      [0.178, 0.015],
      [0.198, 0.055],
      [0.201, 0.22],
      [0.234, 0.38],
      [0.248, 0.45],
      [0.236, 0.49],
      [0.088, 0.555],
    ],
    0.67,
    shadows,
  );
  for (const s of [-1, 1]) {
    const collar = box(jacket, s * 0.064, 0.495, 0.09, 0.089, 0.083, 0.025, cloth, 0.008);
    collar.rotation.z = -s * 0.35;
    box(pockets, s * 0.134, 0.337, 0.126, 0.101, 0.081, 0.017, cloth, 0.014);
    box(pockets, s * 0.134, 0.371, 0.14, 0.109, 0.022, 0.009, shadows, 0.005);
  }
  box(jacket, 0, 0.235, 0.142, 0.008, 0.42, 0.009, steel);
  tube(torso, 0, 0.553, 0, 0.071, 0.087, 0.122, skin);
  const head = group(torso, 0, 0.65, 0);
  oval(head, 0, 0.018, 0, 0.217, 0.284, 0.218, skin);
  for (const s of [-1, 1]) {
    oval(head, s * 0.107, 0.018, 0, 0.035, 0.061, 0.035, skin);
    oval(head, s * 0.042, 0.04, 0.101, 0.028, 0.009, 0.014, hair);
    box(head, s * 0.043, 0.058, 0.101, 0.045, 0.008, 0.01, hair, 0.003).rotation.z = s * 0.065;
  }
  oval(head, 0, 0.013, 0.107, 0.033, 0.052, 0.038, skin);
  box(head, 0, -0.044, 0.097, 0.048, 0.005, 0.007, leatherDark, 0.002);
  oval(head, 0, 0.108, -0.008, 0.221, 0.144, 0.218, hair);
  const cap = finish(0x384957, 0.08, 0.88);
  oval(head, 0, 0.124, -0.004, 0.232, 0.148, 0.23, cap);
  const brim = oval(head, 0, 0.105, 0.074, 0.225, 0.026, 0.178, cap);
  torso.scale.set(1.13, 1.04, 1.03);
  head.scale.set(0.9, 0.95, 0.96);
  for (const s of [-1, 1]) oval(torso, s * 0.205, 0.44, 0, 0.15, 0.13, 0.16, cloth);
  const mask = group(head);
  cut(
    mask,
    0,
    0,
    0.009,
    [
      [0.085, -0.147],
      [0.123, -0.086],
      [0.143, 0.065],
      [0.131, 0.161],
      [0.08, 0.184],
      [0.01, 0.19],
    ],
    1.03,
    finish(0x263239, 0.43, 0.45),
  );
  const shell = box(mask, 0, -0.003, 0.124, 0.226, 0.225, 0.068, finish(0x34434a, 0.47, 0.4), 0.032);
  shell.rotation.x = -0.12;
  box(mask, 0, 0.048, 0.159, 0.199, 0.091, 0.029, rubber, 0.018);
  box(mask, 0, 0.049, 0.177, 0.165, 0.058, 0.008, finish(0x234854, 0.85, 0.13), 0.01);
  box(mask, -0.012, 0.065, 0.182, 0.131, 0.006, 0.003, finish(0x89a7a5, 0.76, 0.23));
  for (const s of [-1, 1]) {
    oval(mask, s * 0.137, 0.027, 0, 0.032, 0.073, 0.073, orange);
    const marking = box(mask, s * 0.085, -0.066, 0.163, 0.018, 0.055, 0.007, orange, 0.004);
    marking.rotation.z = s * -0.28;
  }
  const apron = group(torso);
  const bib = cut(
    apron,
    0,
    0,
    0.028,
    [
      [0.215, -0.212],
      [0.215, -0.18],
      [0.187, 0.09],
      [0.2, 0.29],
      [0.16, 0.38],
      [0.137, 0.423],
    ],
    0.75,
    leather,
  );
  // celemek hanya panel depan, sedikit di luar jaket
  bib.geometry.dispose();
  bib.geometry = new T.LatheGeometry([[.222,-.212],[.215,-.05],[.222,.09],[.25,.29],[.255,.38],[.19,.43]].map(([r,y]) => new T.Vector2(r,y)), 20, -1.1, 2.2);
  bib.material = leather.clone();
  bib.material.side = T.DoubleSide;
  bib.position.z = 0.012;
  for (const s of [-1, 1]) wire(apron, [[s*.1,.42,.17],[s*.13,.5,.12],[s*.14,.545,.02],[s*.12,.48,-.13]], .013, leatherDark);
  box(apron, 0, 0.1, 0.2, 0.15, 0.095, 0.012, leatherDark, 0.006);
  cut(
    torso,
    0,
    0,
    0,
    [
      [0.17, -0.108],
      [0.192, -0.048],
      [0.182, 0.018],
    ],
    0.73,
    pants,
  );
  cut(
    torso,
    0,
    0,
    0,
    [
      [0.19, -0.002],
      [0.19, 0.035],
    ],
    0.74,
    rubber,
  );
  box(torso, 0, 0.016, 0.141, 0.057, 0.034, 0.014, bright, 0.005);
  const sides = [-1, 1],
    arms = [],
    legs = [],
    boots = [],
    hands = [],
    bare = [],
    armCuffs = [];
  for (const s of sides) {
    const arm = limb(body, 0.092, 0.075, cloth);
    arms.push(arm);
    const sleeve = group(arm.bottom);
    cut(
      sleeve,
      0,
      0,
      0,
      [
        [0.066, 0.02],
        [0.071, 0.24],
        [0.059, 0.84],
        [0.057, 1],
      ],
      0.92,
      shadows,
    );
    armCuffs.push(sleeve);
    const leg = limb(body, 0.104, 0.086, pants, true);
    legs.push(leg);
    const pocket = box(leg.top, s * 0.077, 0.35, 0.008, 0.036, 0.3, 0.128, shadows, 0.014);
    box(leg.top, s * 0.098, 0.24, 0.011, 0.013, 0.066, 0.13, cloth, 0.004);
    box(leg.bottom, 0, 0.145, 0.06, 0.095, 0.21, 0.024, shadows, 0.012);
    for (let k = 0; k < 3; k++) box(leg.bottom, 0, 0.12 + k * 0.06, 0.074, 0.087, 0.016, 0.006, cloth);
    for (let k = 0; k < 2; k++) box(leg.bottom, 0, 0.88 + k * 0.035, 0.051, 0.08, 0.014, 0.006, shadows);
    const boot = group(body);
    boots.push(boot);
    tube(boot, 0, 0.103, 0, 0.087, 0.081, 0.136, leatherDark);
    box(boot, 0, 0.071, 0.037, 0.16, 0.113, 0.282, leatherDark, 0.038);
    box(boot, 0, 0.027, 0.042, 0.169, 0.033, 0.289, rubber, 0.012);
    box(boot, 0, 0.078, 0.126, 0.158, 0.078, 0.116, rubber, 0.025);
    for (let i = 0; i < 3; i++) box(boot, 0, 0.135, 0.021 + i * 0.026, 0.085, 0.006, 0.012, stitch);
    const hand = glove(root, s);
    hands.push(hand);
    const palm = group(root);
    oval(palm, 0, -0.03, 0, 0.085, 0.123, 0.054, skin);
    bare.push(palm);
    for (let k = 0; k < 4; k++) oval(palm, (k - 1.5) * 0.017, -0.077, 0.008, 0.017, 0.049, 0.022, skin);
    oval(palm, s * 0.042, -0.038, 0.018, 0.024, 0.049, 0.024, skin);
    for (let k = 0; k < 2; k++)
      box(arm.top, s * 0.071, 0.26 + k * 0.055, 0, 0.011, 0.023, 0.066, k ? shadows : orange);
  }
  const anchors = { head: head, torso: torso, hands: hands[1], feet: boots[1] };
  return {
    root,
    body,
    hands,
    anchors,
    update(state, w, time, targets, close, inspect, orientations) {
      const prep = state.stage === 1,
        walking = !prep && w?.phase === 'wide',
        cycle = walking ? w.walkCycle : 0,
        position = walking ? (w.stickX - 125) / 110 : 1,
        bend = prep ? 0 : w?.crouch || 0;
      const workX = targets ? targets[0].x + 0.2 : -0.52,
        wobble = Math.sin(time * 1.7) * 0.005;
      root.position.set(prep ? 0 : workX - (1 - position) * 1.52, 0, prep ? 1.44 : -0.5);
      root.rotation.y = prep ? -0.12 : 0;
      body.visible = !inspect;
      torso.position.y = 0.911 + wobble - bend * 0.06 + Math.abs(Math.sin(cycle)) * 0.02;
      torso.rotation.x = 0.02 + bend * 0.44;
      head.rotation.x = 0.02 + bend * 0.14;
      baseShirt.visible = !state.equipped.shirt;
      mask.visible = state.equipped.helmet;
      brim.visible = !mask.visible;
      pockets.visible = !state.equipped.apron;
      jacket.visible = state.equipped.shirt;
      apron.visible = state.equipped.apron;
      root.updateWorldMatrix(true, true);
      sides.forEach((s, i) => {
        const swing =
          Math.sin(cycle + s * Math.PI * 0.5) *
          Math.min(1, Math.abs(cycle)) *
          Math.min(1, (1 - position) * 8);
        a.set(s * 0.117, torso.position.y - 0.05, -0.01);
        b.set(s * 0.137, 0.48 - bend * 0.045, 0.035 + swing * 0.118 + bend * 0.13);
        c.set(s * 0.15, 0.12, -0.018 + swing * 0.2);
        segment(legs[i].top, a, b);
        segment(legs[i].bottom, b, c);
        boots[i].position.set(c.x, Math.max(0, swing) * 0.04, c.z);
        boots[i].scale.setScalar(state.equipped.boots ? 1 : 0.82);
        armCuffs[i].visible = state.equipped.shirt;
        a.set(s * 0.208, 0.445, 0.0);
        torso.localToWorld(a);
        root.worldToLocal(a);
        b.set(s * 0.34, 0.9 + wobble + swing * 0.034, 0.034 - swing * 0.16);
        if (prep && state.thumbsUpUntil > time * 1000 && i === 1) b.set(0.35, 1.32, 0.17);
        if (!prep && targets) {
          end.copy(targets[i]);
          root.worldToLocal(end);
          b.lerp(end, Math.min(1, bend * 1.3));
        }
        solveArm(arms[i], a, b, s);
        hands[i].position.copy(b);
        bare[i].position.copy(b);
        hands[i].rotation.set(prep ? -0.1 : -0.66, prep ? -s * 0.2 : -s * 0.35, prep ? s * 0.09 : s * 0.5);
        if (!prep && orientations) hands[i].quaternion.slerp(orientations[i], Math.min(1, bend * 1.3));
        hands[i].visible = state.equipped.gloves && !inspect;
        bare[i].visible = !state.equipped.gloves && !inspect;
      });
    },
  };
}

export function makeTool(scene) {
  // The electrode tip is the local origin. Changing its angle rotates the entire grip about the arc.
  const pivot = group(scene),
    head = group(pivot),
    holder = group(head);
  holder.rotation.z = -0.89;
  const insulator = finish(0x3e4648, 0.2, 0.58);
  tube(holder, 0, 0.036, 0, 0.028, 0.032, 0.18, insulator);
  for (let i = 0; i < 7; i++) tube(holder, 0, -0.031 + i * 0.019, 0, 0.032, 0.032, 0.008, rubber);
  box(holder, 0, -0.066, 0, 0.061, 0.063, 0.056, brass, 0.012);
  box(holder, 0, -0.091, 0, 0.065, 0.024, 0.061, rubber, 0.007);
  const lever = box(holder, 0.041, 0.008, 0, 0.016, 0.128, 0.037, orange, 0.007);
  lever.rotation.z = -0.1;
  const rod = tube(pivot, 0, 0.08, 0, 0.0043, 0.0041, 0.16, finish(0xc1b59c, 0.36, 0.69), 14);
  const electrodeEnd = group(holder, 0, 0.126, 0);
  const contact = [group(holder, 0.073, 0.009, -0.044), group(holder, -0.023, 0.103, -0.037)];
  contact[0].rotation.set(0.06, 0, -Math.PI * 0.5);
  contact[1].rotation.set(-0.26, 0.12, Math.PI * 0.48);
  const orientations = [new T.Quaternion(), new T.Quaternion()];
  tube(holder, 0, 0.125, 0, 0.021, 0.017, 0.023, rubber);
  const targets = [vec(), vec()],
    cableEnd = vec();
  const cablePoints = [
    vec(-1.85, 0.762, -0.04),
    vec(-1.82, 0.38, 0.19),
    vec(-1.5, 0.13, 0.47),
    vec(-1.18, 0.34, 0.74),
    vec(),
    vec(),
    vec(),
  ];
  const curve = new T.CatmullRomCurve3(cablePoints);
  const cable = new T.Mesh(new T.TubeGeometry(curve, 32, 0.011, 7, false), rubber);
  scene.add(cable);
  cable.castShadow = true;
  const cableAttr = cable.geometry.attributes.position,
    normAttr = cable.geometry.attributes.normal;
  const radial = vec(),
    n = vec(),
    v = vec(),
    dir = vec(),
    point = vec(),
    before = vec(100, 100, 100);
  function flexCable() {
    electrodeEnd.getWorldPosition(cableEnd);
    if (cableEnd.distanceToSquared(before) < 0.000003) return;
    before.copy(cableEnd);
    cablePoints[4].set(cableEnd.x - 0.38, 1.002, 0.599);
    cablePoints[5].set(cableEnd.x + 0.1, 1.037, cableEnd.z + 0.34);
    cablePoints[6].copy(cableEnd);
    for (let i = 0; i <= 32; i++) {
      curve.getPoint(i / 32, point);
      curve.getTangent(i / 32, dir);
      n.crossVectors(dir, UP);
      if (n.lengthSq() < 0.0001) n.set(1, 0, 0);
      n.normalize();
      v.crossVectors(dir, n).normalize();
      for (let j = 0; j <= 7; j++) {
        const angle = (j / 7) * Math.PI * 2;
        radial.copy(n).multiplyScalar(Math.cos(angle)).addScaledVector(v, Math.sin(angle));
        const k = i * 8 + j;
        cableAttr.setXYZ(
          k,
          point.x + 0.011 * radial.x,
          point.y + 0.011 * radial.y,
          point.z + 0.011 * radial.z,
        );
        normAttr.setXYZ(k, radial.x, radial.y, radial.z);
      }
    }
    cableAttr.needsUpdate = normAttr.needsUpdate = true;
    cable.geometry.computeBoundingSphere();
  }
  return {
    pivot,
    targets,
    cable,
    orientations,
    update(x, y, z, ratio, tilt, dia) {
      const pose = Math.floor(((1 - ratio) / 0.76) * 3.99) % 3;
      pivot.position.set(x, y, z);
      pivot.rotation.set([-0.29, -0.4, -0.2][pose], 0, [-0.26, -0.4, -0.14][pose] + tilt * 0.17);
      const len = 0.165 + 0.13 * ratio;
      rod.position.y = len / 2;
      rod.scale.set(dia / 2.6, len / 0.16, dia / 2.6);
      head.position.set(0.064, len + 0.052, 0);
      pivot.updateWorldMatrix(true, true);
      // tangan utama membungkus gagang: sumbu jari = sumbu holder
      const hx = vec(0, 1, 0).applyQuaternion(holder.getWorldQuaternion(new T.Quaternion()));
      const hy = vec(-0.2, 0.55, -0.8);
      hy.addScaledVector(hx, -hy.dot(hx)).normalize();
      const hz = vec().crossVectors(hx, hy);
      if (hz.y > 0) { hx.negate(); hz.negate(); }
      orientations[0].setFromRotationMatrix(new T.Matrix4().makeBasis(hx, hy, hz));
      holder.localToWorld(targets[0].set(0, 0.025, 0)).sub(vec(0, -0.048, 0.042).applyQuaternion(orientations[0]));
      const t = targets[0];
      const goal = [vec(t.x - 0.04, t.y - 0.075, t.z - 0.05), vec(x - 0.3, 1.04, -0.24), vec(t.x + 0.13, t.y - 0.02, t.z - 0.1)][pose];
      if (targets[1].lengthSq()) targets[1].lerp(goal, 0.08);
      else targets[1].copy(goal);
      orientations[1].setFromEuler(new T.Euler(...[[-1.2, 0.3, 0.9], [-1.5, 0, 0.2], [-0.8, -0.4, -0.7]][pose]));
      flexCable();
    },
  };
}
