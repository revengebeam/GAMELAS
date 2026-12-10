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
  dark,
  rubber,
  bright,
  brass,
} from './model.js';

// Distinct, high-contrast materials so leather gloves never blend into bare skin.
const baseTee = finish(0x2e3b43, 0.05, 0.86),
  baseTeeTrim = finish(0x212a30, 0.06, 0.85),
  cloth = finish(0x3a5664, 0.05, 0.84),
  shadows = finish(0x293e49, 0.07, 0.84),
  pants = finish(0x2e3a42, 0.06, 0.86),
  leather = finish(0x7c4627, 0.08, 0.72),
  leatherDark = finish(0x4c2b19, 0.06, 0.76),
  palmPad = finish(0x282625, 0.05, 0.84),
  stitch = finish(0xd6a45b, 0.06, 0.7),
  skin = finish(0xb57b59, 0.04, 0.68),
  hair = finish(0x231d1a, 0.08, 0.82),
  stubble = finish(0x3a2e28, 0.04, 0.88),
  eyeWhite = finish(0xe8e4dc, 0.02, 0.4),
  eyeDark = finish(0x1b1a19, 0.1, 0.25),
  orange = finish(0xd47e37, 0.22, 0.5),
  woodHandle = finish(0x8e5630, 0.06, 0.68),
  wireBristle = finish(0xc49c4b, 0.78, 0.36);

const apronMat = new T.MeshStandardMaterial({
  color: 0x864c2b,
  metalness: 0.06,
  roughness: 0.74,
  side: T.DoubleSide,
});

const UP = vec(0, 1, 0),
  a = vec(),
  b = vec(),
  c = vec(),
  d = vec(),
  base = vec(),
  hint = vec(),
  aim = vec(),
  mid = vec(),
  end = vec();

const weave = pixelMap(96, 96, (x, y) => (202 + ((x + y) % 3) * 12 + ((x * y) % 11)) * 0x010101);
weave.wrapS = weave.wrapT = T.RepeatWrapping;
weave.repeat.set(3, 3);
for (const m of [baseTee, cloth, shadows, pants, leather, leatherDark, apronMat]) {
  m.map = weave;
  m.bumpMap = weave;
  m.bumpScale = 0.0012;
}

const ax = vec(),
  az = vec(),
  front = vec(0, 0, 1),
  basis = new T.Matrix4(),
  tmpMat = new T.Matrix4(),
  tmpQ = new T.Quaternion(),
  tmpV1 = vec(),
  tmpV2 = vec(),
  tmpV3 = vec();

function cut(p, x, y, z, profile, depth, mat, phiStart = 0, phiLength = Math.PI * 2, closeCaps = true) {
  const pts = closeCaps
    ? [[0, profile[0][1]], ...profile, [0, profile[profile.length - 1][1]]]
    : profile;
  const geo = new T.LatheGeometry(
    pts.map(([radius, height]) => new T.Vector2(radius, height)),
    24,
    phiStart,
    phiLength,
  );
  const m = new T.Mesh(geo, mat);
  p.add(m);
  m.position.set(x, y, z);
  m.scale.z = depth;
  m.castShadow = m.receiveShadow = true;
  return m;
}

// Articulated hand supporting relaxed, thumbsUp, fist, openBrace, and tool-grip poses.
function makeHand(p, side, isGlove) {
  const root = group(p);
  const matMain = isGlove ? leather : skin;
  const matAccent = isGlove ? palmPad : skin;
  const matBack = isGlove ? leatherDark : skin;

  // Palm seated just below wrist pivot (0,0,0), slightly flattened along Z.
  const palmW = isGlove ? 0.094 : 0.082;
  const palmH = isGlove ? 0.104 : 0.096;
  const palmD = isGlove ? 0.044 : 0.036;
  oval(root, 0, -0.046, 0.002, palmW, palmH, palmD, matMain);

  if (isGlove) {
    // Sleek recessed palm reinforcement & knuckle seam (zero blocky protrusions on fist).
    oval(root, 0, -0.046, 0.015, palmW * 0.72, palmH * 0.64, 0.016, matAccent);
    box(root, 0, -0.04, -0.019, palmW * 0.78, 0.022, 0.008, matBack, 0.004);
    box(root, 0, -0.006, 0, palmW * 0.9, 0.012, palmD * 1.02, stitch, 0.004);
  }

  // Articulated 4 fingers hinged at knuckle line (seamless overlapping segments).
  const fingerPivots = [];
  const tipPivots = [];
  for (let i = 0; i < 4; i++) {
    const fx = (i - 1.5) * (isGlove ? 0.0215 : 0.0185);
    const fy = -0.08 + (0.5 - Math.abs(i - 1.5)) * 0.006;
    const lenScale = 1 - Math.abs(i - 1.2) * 0.08;
    const fBase = group(root, fx, fy, 0.002);
    const fW = isGlove ? 0.0235 : 0.0175;
    const seg1H = (isGlove ? 0.046 : 0.038) * lenScale;
    oval(fBase, 0, -seg1H * 0.45, 0, fW, seg1H, fW * 1.04, matMain);
    const fTip = group(fBase, 0, -seg1H * 0.78, 0);
    const seg2H = (isGlove ? 0.04 : 0.034) * lenScale;
    oval(fTip, 0, -seg2H * 0.45, 0, fW * 0.94, seg2H, fW * 0.96, isGlove ? matBack : matMain);
    fingerPivots.push(fBase);
    tipPivots.push(fTip);
  }

  // Articulated thumb on lateral side (+side * X).
  const thumbBase = group(root, side * (isGlove ? 0.042 : 0.037), -0.032, 0.006);
  const tW = isGlove ? 0.026 : 0.02;
  oval(thumbBase, 0, -0.022, 0, tW, 0.048, tW, matMain);
  const thumbTip = group(thumbBase, 0, -0.038, 0);
  oval(thumbTip, 0, -0.018, 0, tW * 0.92, 0.036, tW * 0.92, isGlove ? matBack : matMain);

  function setPose(pose) {
    let baseCurl = -0.28,
      tipCurl = -0.35,
      thumbZ = side * 0.45,
      thumbX = -0.22,
      thumbTipX = -0.25;

    if (pose === 'fist') {
      baseCurl = -1.28;
      tipCurl = -1.35;
      thumbZ = side * 0.12;
      thumbX = -0.82;
      thumbTipX = -0.75;
    } else if (pose === 'grip') {
      // Snug wrap around cylindrical handle (~26-30mm radius) placed along X at palm +Z.
      baseCurl = -1.05;
      tipCurl = -1.18;
      thumbZ = side * 0.16;
      thumbX = -0.74;
      thumbTipX = -0.58;
    } else if (pose === 'brace') {
      // Open cupped support palm.
      baseCurl = -0.36;
      tipCurl = -0.28;
      thumbZ = side * 0.5;
      thumbX = -0.18;
      thumbTipX = -0.15;
    } else if (pose === 'table') {
      // Relaxed fingers resting cleanly on workbench.
      baseCurl = -0.22;
      tipCurl = -0.2;
      thumbZ = side * 0.48;
      thumbX = -0.1;
      thumbTipX = -0.1;
    } else if (pose === 'thumbsUp') {
      baseCurl = -1.38;
      tipCurl = -1.42;
      thumbZ = side * 0.92;
      thumbX = 0.25;
      thumbTipX = 0.1;
    }

    for (let i = 0; i < 4; i++) {
      // Curl fingers toward +Z (palm side) -> positive rotation around X moves -Y toward +Z.
      fingerPivots[i].rotation.x = -baseCurl;
      tipPivots[i].rotation.x = -tipCurl;
    }
    thumbBase.rotation.set(-thumbX, 0, thumbZ);
    thumbTip.rotation.set(-thumbTipX, -side * 0.35, -side * 0.25);
  }

  setPose('relaxed');
  return { root, setPose };
}

function makeArmPair(parent, side) {
  const bareTop = group(parent);
  const bareBottom = group(parent);
  const jacketTop = group(parent);
  const jacketBottom = group(parent);

  // Athletic muscular bare arm + fitted short t-shirt sleeve on upper half of bareTop.
  cut(
    bareTop,
    0,
    0,
    0,
    [
      [0.056, -0.02],
      [0.072, 0.06],
      [0.074, 0.24],
      [0.07, 0.44],
      [0.068, 0.49],
    ],
    0.92,
    baseTee,
  );
  cut(
    bareTop,
    0,
    0,
    0,
    [
      [0.071, 0.45],
      [0.072, 0.485],
    ],
    0.92,
    baseTeeTrim,
  );
  cut(
    bareTop,
    0,
    0,
    0,
    [
      [0.062, 0.46],
      [0.064, 0.65],
      [0.058, 0.86],
      [0.051, 1.02],
    ],
    0.92,
    skin,
  );
  cut(
    bareBottom,
    0,
    0,
    0,
    [
      [0.049, -0.04],
      [0.057, 0.14],
      [0.058, 0.3],
      [0.048, 0.62],
      [0.041, 0.88],
      [0.039, 1.01],
    ],
    0.9,
    skin,
  );

  // FR Cotton Welding Jacket sleeves (mutually exclusive with bare arm -> zero overlap!).
  cut(
    jacketTop,
    0,
    0,
    0,
    [
      [0.058, -0.02],
      [0.077, 0.06],
      [0.079, 0.22],
      [0.074, 0.56],
      [0.066, 0.88],
      [0.06, 1.03],
    ],
    0.94,
    cloth,
  );
  for (let k = 0; k < 2; k++)
    box(jacketTop, side * 0.074, 0.25 + k * 0.055, 0, 0.01, 0.022, 0.062, k ? shadows : orange, 0.003);

  cut(
    jacketBottom,
    0,
    0,
    0,
    [
      [0.058, -0.04],
      [0.065, 0.15],
      [0.063, 0.42],
      [0.054, 0.76],
      [0.049, 0.94],
      [0.052, 0.99],
      [0.046, 1.02],
    ],
    0.93,
    cloth,
  );
  // Crisp folded jacket wrist cuff & seam.
  cut(
    jacketBottom,
    0,
    0,
    0,
    [
      [0.05, 0.9],
      [0.053, 0.97],
      [0.048, 1.015],
    ],
    0.94,
    shadows,
  );
  box(jacketBottom, side * 0.046, 0.52, 0.008, 0.004, 0.68, 0.005, stitch);

  // Flared leather gauntlet cuff mounted directly on forearm bone so it NEVER detaches from wrist!
  const gauntletCuff = group(parent);
  cut(
    gauntletCuff,
    0,
    0,
    0,
    [
      [0.069, 0.55],
      [0.066, 0.65],
      [0.059, 0.84],
      [0.057, 1.015],
    ],
    0.9,
    leatherDark,
  );
  cut(
    gauntletCuff,
    0,
    0,
    0,
    [
      [0.07, 0.55],
      [0.07, 0.575],
    ],
    0.9,
    stitch,
  );

  return { bareTop, bareBottom, jacketTop, jacketBottom, gauntletCuff };
}

function makeLegPair(parent, side) {
  const top = group(parent);
  const bottom = group(parent);

  // Athletic thigh & calf trousers (ending cleanly at y = 0.935 into boot top / shoe collar).
  cut(
    top,
    0,
    0,
    0,
    [
      [0.068, -0.02],
      [0.095, 0.08],
      [0.098, 0.28],
      [0.09, 0.62],
      [0.076, 0.9],
      [0.07, 1.03],
    ],
    0.95,
    pants,
  );
  // Cargo pocket on outer thigh (note: segment() flips X when pointing downward).
  box(top, -side * 0.076, 0.42, 0.006, 0.032, 0.25, 0.118, shadows, 0.012);
  box(top, -side * 0.094, 0.52, 0.006, 0.01, 0.048, 0.12, cloth, 0.004);

  cut(
    bottom,
    0,
    0,
    0,
    [
      [0.068, -0.04],
      [0.078, 0.14],
      [0.076, 0.38],
      [0.067, 0.66],
      [0.063, 0.88],
      [0.065, 0.97],
      [0.058, 1.01],
    ],
    0.95,
    pants,
  );
  // Knee reinforcement & lower trouser hem.
  box(bottom, 0, 0.15, 0.058, 0.088, 0.18, 0.018, shadows, 0.009);
  box(bottom, side * 0.052, 0.5, 0.008, 0.004, 0.72, 0.005, shadows);

  return { top, bottom };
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

function solveArm(arm, shoulder, target, side, elbowOut = 0.8) {
  aim.subVectors(target, shoulder);
  const reach = Math.max(0.001, aim.length());
  aim.multiplyScalar(1 / reach);
  hint.set(side * elbowOut, -0.85, -0.48);
  hint.addScaledVector(aim, -hint.dot(aim)).normalize();
  const u = 0.315,
    l = 0.295,
    span = Math.min(reach, u + l - 0.002);
  const along = (u * u - l * l + span * span) / (2 * span);
  mid
    .copy(shoulder)
    .addScaledVector(aim, along)
    .addScaledVector(hint, Math.sqrt(Math.max(0, u * u - along * along)));
  segment(arm.bareTop, shoulder, mid);
  segment(arm.bareBottom, mid, target);
  segment(arm.jacketTop, shoulder, mid);
  segment(arm.jacketBottom, mid, target);
  segment(arm.gauntletCuff, mid, target);
}

export function makeWorker(scene) {
  const root = group(scene);
  const body = group(root);
  const torso = group(body, 0, 0.96, 0);

  // Layer 0: Base Athletic T-shirt Torso (ONLY visible when !equipped.shirt -> zero clipping!)
  const baseTorso = group(torso);
  cut(
    baseTorso,
    0,
    0,
    0,
    [
      [0.146, 0],
      [0.149, 0.09],
      [0.172, 0.21],
      [0.228, 0.37],
      [0.246, 0.46],
      [0.224, 0.515],
      [0.082, 0.565],
    ],
    0.62,
    baseTee,
  );
  // Subtle athletic chest seam & collar trim.
  cut(
    baseTorso,
    0,
    0,
    0,
    [
      [0.084, 0.54],
      [0.088, 0.568],
      [0.076, 0.575],
    ],
    0.66,
    baseTeeTrim,
  );
  box(baseTorso, 0, 0.29, 0.132, 0.24, 0.006, 0.01, baseTeeTrim);

  // Layer 1: FR Cotton Welding Jacket Torso (ONLY visible when equipped.shirt -> zero overlap!)
  const jacketTorso = group(torso);
  cut(
    jacketTorso,
    0,
    0,
    0,
    [
      [0.156, 0.005],
      [0.159, 0.095],
      [0.184, 0.22],
      [0.24, 0.375],
      [0.256, 0.46],
      [0.236, 0.515],
      [0.089, 0.568],
    ],
    0.64,
    cloth,
  );
  // Tailored flat storm placket, buttons, collar, and low-profile flat chest pockets (z <= 0.155).
  box(jacketTorso, 0, 0.27, 0.146, 0.032, 0.52, 0.01, shadows, 0.004);
  for (let i = 0; i < 5; i++) oval(jacketTorso, 0, 0.075 + i * 0.095, 0.153, 0.012, 0.012, 0.007, brass);
  for (const s of [-1, 1]) {
    const collar = box(jacketTorso, s * 0.062, 0.528, 0.076, 0.084, 0.068, 0.022, shadows, 0.007);
    collar.rotation.set(0.18, s * 0.25, -s * 0.32);
    // Flat-stitched chest pocket with subtle flap (max z = 0.148, safely inside apron!).
    const pocket = box(jacketTorso, s * 0.118, 0.335, 0.128, 0.09, 0.078, 0.014, shadows, 0.006);
    pocket.rotation.y = s * 0.32;
    const flap = box(jacketTorso, s * 0.118, 0.372, 0.136, 0.094, 0.018, 0.012, cloth, 0.004);
    flap.rotation.y = s * 0.32;
    // Defined shoulder pad cap for commanding silhouette.
    oval(jacketTorso, s * 0.23, 0.46, 0.005, 0.09, 0.085, 0.125, cloth);
  }

  // Pelvis & sleek utility belt (hidden/flush behind apron when apron equipped).
  cut(
    torso,
    0,
    0,
    0,
    [
      [0.152, -0.11],
      [0.172, -0.05],
      [0.16, 0.018],
    ],
    0.66,
    pants,
  );
  const belt = group(torso);
  cut(
    belt,
    0,
    0,
    0,
    [
      [0.164, -0.004],
      [0.164, 0.036],
    ],
    0.66,
    rubber,
  );
  const beltBuckle = box(belt, 0, 0.016, 0.116, 0.054, 0.034, 0.012, bright, 0.005);

  // Layer 2: Open-back Front Curved Leather Welding Apron (strictly outside chest & pockets!).
  const apron = group(torso);
  cut(
    apron,
    0,
    0,
    0.044,
    [
      [0.21, -0.27],
      [0.205, -0.1],
      [0.196, 0.08],
      [0.214, 0.26],
      [0.222, 0.38],
      [0.185, 0.435],
    ],
    0.69,
    apronMat,
    -Math.PI * 0.36,
    Math.PI * 0.72,
    false,
  );
  // Leather bib top border & front chest pocket on apron.
  box(apron, 0, 0.433, 0.172, 0.17, 0.012, 0.01, leatherDark, 0.004);
  box(apron, 0, 0.18, 0.186, 0.15, 0.095, 0.014, leatherDark, 0.01);
  box(apron, 0, 0.223, 0.194, 0.142, 0.008, 0.004, stitch);
  // Over-shoulder cross harness straps & waist tie straps routed cleanly outside torso.
  for (const s of [-1, 1]) {
    wire(
      apron,
      [
        [s * 0.09, 0.428, 0.165],
        [s * 0.125, 0.515, 0.118],
        [s * 0.135, 0.545, 0.02],
        [s * 0.11, 0.485, -0.135],
        [-s * 0.09, 0.22, -0.148],
      ],
      0.013,
      leatherDark,
    );
    oval(apron, s * 0.092, 0.422, 0.17, 0.02, 0.02, 0.012, brass);
    // Side waist tie strap curving cleanly around waist.
    wire(
      apron,
      [
        [s * 0.182, 0.055, 0.105],
        [s * 0.188, 0.05, 0.0],
        [s * 0.15, 0.045, -0.128],
        [0, 0.042, -0.135],
      ],
      0.011,
      leatherDark,
    );
  }

  // Athletic Neck & Sculpted Masculine Head/Face.
  tube(torso, 0, 0.568, 0, 0.06, 0.075, 0.115, skin);
  const head = group(torso, 0, 0.655, 0);
  // Cranium + squared masculine jaw + defined chin.
  oval(head, 0, 0.032, -0.005, 0.174, 0.21, 0.192, skin);
  box(head, 0, -0.036, 0.018, 0.12, 0.088, 0.132, skin, 0.028);
  oval(head, 0, -0.068, 0.062, 0.068, 0.042, 0.052, skin);
  // Ears grouped so they hide cleanly when welding helmet is equipped.
  const earsGroup = group(head);
  for (const s of [-1, 1]) {
    oval(earsGroup, s * 0.086, 0.016, -0.005, 0.022, 0.048, 0.026, skin);
    // Focused eyes & sculpted eyebrows.
    oval(head, s * 0.036, 0.032, 0.088, 0.025, 0.013, 0.012, eyeWhite);
    oval(head, s * 0.036, 0.032, 0.092, 0.013, 0.012, 0.01, eyeDark);
    const brow = box(head, s * 0.037, 0.048, 0.09, 0.038, 0.009, 0.014, hair, 0.003);
    brow.rotation.z = s * -0.08;
  }
  // Defined nose bridge & calm confident mouth + jaw stubble accent.
  const nose = box(head, 0, 0.014, 0.095, 0.022, 0.044, 0.024, skin, 0.007);
  nose.rotation.x = -0.14;
  box(head, 0, -0.034, 0.087, 0.042, 0.006, 0.008, stubble, 0.002);
  box(head, 0, -0.056, 0.072, 0.088, 0.03, 0.054, stubble, 0.014);
  // Short-cropped hair + sleek low-profile welding skullcap (hidden when helmet is worn to prevent clipping).
  const headGear = group(head);
  oval(headGear, 0, 0.094, -0.012, 0.18, 0.11, 0.194, hair);
  const capMat = finish(0x2a3943, 0.08, 0.85);
  oval(headGear, 0, 0.106, -0.01, 0.186, 0.112, 0.198, capMat);
  box(headGear, 0, 0.068, -0.092, 0.12, 0.032, 0.024, orange, 0.008);

  // Sleek Auto-Darkening Welding Helmet (ample internal clearance -> zero ear/nose clipping!).
  const mask = group(head);
  cut(
    mask,
    0,
    0,
    0.005,
    [
      [0.095, -0.145],
      [0.132, -0.085],
      [0.146, 0.045],
      [0.136, 0.15],
      [0.085, 0.184],
      [0.01, 0.19],
    ],
    1.08,
    finish(0x222d33, 0.45, 0.42),
  );
  const visorPivot = group(mask, 0, 0.05, 0.02);
  const shell = box(visorPivot, 0, -0.045, 0.118, 0.23, 0.228, 0.066, finish(0x2f3e46, 0.48, 0.38), 0.03);
  shell.rotation.x = -0.1;
  box(visorPivot, 0, 0.006, 0.152, 0.198, 0.09, 0.026, rubber, 0.014);
  box(visorPivot, 0, 0.007, 0.167, 0.164, 0.056, 0.008, finish(0x1f4957, 0.88, 0.12), 0.008);
  box(visorPivot, -0.014, 0.021, 0.172, 0.126, 0.005, 0.003, finish(0x95b8b6, 0.78, 0.22));
  for (const s of [-1, 1]) {
    oval(mask, s * 0.141, 0.025, 0, 0.026, 0.064, 0.064, dark);
    oval(mask, s * 0.152, 0.025, 0, 0.008, 0.024, 0.024, orange);
    const marking = box(visorPivot, s * 0.086, -0.105, 0.154, 0.018, 0.054, 0.007, orange, 0.004);
    marking.rotation.z = s * -0.28;
  }

  const sides = [-1, 1];
  const arms = [];
  const legs = [];
  const safetyBoots = [];
  const casualShoes = [];
  const gloveHands = [];
  const bareHands = [];

  for (const s of sides) {
    arms.push(makeArmPair(body, s));
    legs.push(makeLegPair(body, s));

    // Mutually exclusive footwear: Casual Workshop Sneakers vs Rugged Steel-Toe Safety Boots!
    const shoe = group(body);
    casualShoes.push(shoe);
    tube(shoe, 0, 0.062, 0, 0.058, 0.056, 0.075, dark);
    box(shoe, 0, 0.044, 0.032, 0.12, 0.064, 0.236, finish(0x3a4248, 0.06, 0.8), 0.024);
    box(shoe, 0, 0.016, 0.032, 0.124, 0.024, 0.242, finish(0xc4c0b4, 0.04, 0.85), 0.008);
    box(shoe, 0, 0.06, 0.078, 0.072, 0.016, 0.06, bright, 0.004);

    const boot = group(body);
    safetyBoots.push(boot);
    tube(boot, 0, 0.115, 0, 0.068, 0.066, 0.16, leatherDark);
    tube(boot, 0, 0.188, 0, 0.072, 0.069, 0.028, rubber);
    box(boot, 0, 0.068, 0.038, 0.146, 0.105, 0.27, leatherDark, 0.034);
    box(boot, 0, 0.022, 0.042, 0.155, 0.034, 0.278, rubber, 0.012);
    // Steel-toe cap & lace hooks.
    box(boot, 0, 0.068, 0.124, 0.144, 0.076, 0.102, finish(0x282b2e, 0.42, 0.52), 0.024);
    for (let i = 0; i < 3; i++) box(boot, 0, 0.132, 0.018 + i * 0.026, 0.076, 0.006, 0.012, stitch);

    // Articulated bare hands & welding gloves parented to body (so body.visible controls entire character!).
    bareHands.push(makeHand(body, s, false));
    gloveHands.push(makeHand(body, s, true));
  }

  const anchors = { head, torso, hands: gloveHands[1].root, feet: safetyBoots[1] };

  return {
    root,
    body,
    anchors,
    update(state, w, time, targets, hideBody, hideHands, orientations, poses) {
      const prep = state.stage === 1 || state.stage === 0;
      const stage = state.stage;
      const bend = prep ? 0 : w?.crouch || 0;
      const progress = w ? Math.max(0, Math.min(1, (w.maxX - 260) / 480)) : 0;
      const travelX = targets ? targets[0].x + 0.08 : -0.52;
      const wobble = Math.sin(time * 1.7) * 0.004;

      // In prep/menu stand front-center; in welding/cleaning track smoothly behind workbench.
      const standX = prep ? 0 : T.MathUtils.clamp(travelX, -0.55, 0.55);
      root.position.set(standX, 0, prep ? 1.44 : -0.52);
      root.rotation.y = prep ? -0.14 : Math.sin(progress * Math.PI) * 0.04;

      body.visible = !hideBody;

      // Subtle breathing & natural athletic stance shift in prep/idle.
      const breath = Math.sin(time * 2.1) * 0.004;
      torso.position.y = 0.96 + breath - bend * 0.05;
      torso.rotation.x = prep ? -0.02 : 0.14 + bend * 0.22;
      torso.rotation.y = prep ? Math.sin(time * 0.7) * 0.04 : (travelX - standX) * 0.35;
      head.rotation.x = prep ? 0.02 + Math.sin(time * 0.9) * 0.025 : 0.26 + bend * 0.14;
      head.rotation.y = prep ? Math.sin(time * 0.65) * 0.06 : 0;

      // Mutual-exclusion garment toggles -> ZERO clipping / z-fighting!
      const hasShirt = !!state.equipped.shirt;
      const hasApron = !!state.equipped.apron;
      const hasHelmet = !!state.equipped.helmet;
      const hasGloves = !!state.equipped.gloves;
      const hasBoots = !!state.equipped.boots;

      baseTorso.visible = !hasShirt;
      jacketTorso.visible = hasShirt;
      apron.visible = hasApron;
      beltBuckle.visible = !hasApron;
      mask.visible = hasHelmet;
      earsGroup.visible = !hasHelmet;
      headGear.visible = !hasHelmet;
      // Nod helmet visor slightly down when actively welding.
      visorPivot.rotation.x = stage === 3 ? 0.08 : 0;

      root.updateWorldMatrix(true, true);

      sides.forEach((s, i) => {
        const footWiden = prep ? 0.152 : 0.185;
        // Hip, knee, ankle placement (long athletic legs, slight outward turn-out on boots).
        a.set(s * 0.105, torso.position.y - 0.045, -0.005);
        b.set(s * (footWiden - 0.018), 0.51 - bend * 0.045, 0.035 + bend * 0.08);
        c.set(s * footWiden, 0.125, -0.015);
        segment(legs[i].top, a, b);
        segment(legs[i].bottom, b, c);

        safetyBoots[i].position.set(c.x, 0, c.z);
        safetyBoots[i].rotation.y = s * 0.11;
        safetyBoots[i].visible = hasBoots;

        casualShoes[i].position.set(c.x, 0, c.z);
        casualShoes[i].rotation.y = s * 0.11;
        casualShoes[i].visible = !hasBoots;

        // Mutually exclusive sleeves & gauntlet cuff alignment.
        arms[i].bareTop.visible = !hasShirt;
        arms[i].bareBottom.visible = !hasShirt;
        arms[i].jacketTop.visible = hasShirt;
        arms[i].jacketBottom.visible = hasShirt;
        arms[i].gauntletCuff.visible = hasGloves;

        // Shoulder joint in root-local space.
        a.set(s * 0.232, 0.455, 0.005);
        torso.localToWorld(a);
        root.worldToLocal(a);

        // Varied, commanding idle/prep arm poses with smooth natural transitions.
        let handPose = 'relaxed';
        if (prep) {
          const cycleWave = Math.sin(time * 0.9 + i * 1.4);
          if (state.thumbsUpUntil > time * 1000 && i === 1) {
            b.set(0.33, 1.38, 0.21);
            handPose = 'thumbsUp';
          } else {
            const blend = i === 0 ? T.MathUtils.smoothstep(Math.sin(time * 0.45), 0.35, 0.75) : 0;
            const bx = T.MathUtils.lerp(s * 0.295, -0.235, blend);
            const by = T.MathUtils.lerp(0.89 + wobble + cycleWave * 0.012, 1.01 + wobble, blend);
            const bz = T.MathUtils.lerp(0.065 + cycleWave * 0.018, 0.115, blend);
            b.set(bx, by, bz);
            handPose = 'fist';
          }
        } else if (targets) {
          end.copy(targets[i]);
          root.worldToLocal(end);
          b.copy(end);
          handPose = poses?.[i] || (i === 0 ? 'grip' : 'brace');
        }

        solveArm(arms[i], a, b, s, prep ? 0.72 : 0.85);

        const gHand = gloveHands[i];
        const bHand = bareHands[i];
        gHand.root.position.copy(b);
        bHand.root.position.copy(b);

        if (prep) {
          if (handPose === 'thumbsUp') {
            gHand.root.rotation.set(-0.45, -0.35, -0.25);
          } else {
            gHand.root.rotation.set(-0.18, -s * 0.25, s * 0.08);
          }
        } else if (orientations?.[i]) {
          tmpQ.copy(orientations[i]);
          // Convert world quaternion to root-local quaternion.
          root.getWorldQuaternion(bHand.root.quaternion).invert().multiply(tmpQ);
          gHand.root.quaternion.copy(bHand.root.quaternion);
        }

        if (prep) bHand.root.quaternion.copy(gHand.root.quaternion);
        gHand.setPose(handPose);
        bHand.setPose(handPose);

        gHand.root.visible = hasGloves && !hideHands;
        bHand.root.visible = !hasGloves && !hideHands;
      });
    },
  };
}

// Place & orient a hand socket so local grip point (0, -0.055, 0.036) sits squarely on gripCenter along handleAxis.
function placeGripSocket(sock, gripCenter, handleAxis, wristBackHint, gripLocal = vec(0, -0.055, 0.036)) {
  tmpV1.copy(handleAxis).normalize(); // sock +X
  tmpV2.copy(wristBackHint).addScaledVector(tmpV1, -wristBackHint.dot(tmpV1)).normalize(); // sock +Y (toward elbow)
  tmpV3.crossVectors(tmpV1, tmpV2).normalize(); // sock +Z (palm face toward handle)
  tmpMat.makeBasis(tmpV1, tmpV2, tmpV3);
  sock.quaternion.setFromRotationMatrix(tmpMat);
  // Offset wrist position so rotating gripLocal into parent space lands exactly at gripCenter.
  const worldOffset = gripLocal.clone().applyQuaternion(sock.quaternion);
  sock.position.copy(gripCenter).sub(worldOffset);
}

export function makeTool(scene) {
  const pivot = group(scene);

  // --- 1. ELECTRODE HOLDER (Stinger) ---
  const stingerGroup = group(pivot);
  const head = group(stingerGroup);
  const holder = group(head);
  // Jaw sits at holder (0,0,0), handle extends along +Y back toward welder (-Z) and right side (-X).
  holder.rotation.set(-1.12, 0, 0.42);

  const insulator = finish(0x3b4448, 0.22, 0.56);
  box(holder, 0, 0.002, 0, 0.052, 0.056, 0.048, brass, 0.01);
  box(holder, 0, 0.025, 0, 0.058, 0.022, 0.054, rubber, 0.006);
  tube(holder, 0, 0.118, 0, 0.025, 0.028, 0.17, insulator);
  for (let i = 0; i < 7; i++) tube(holder, 0, 0.052 + i * 0.018, 0, 0.029, 0.029, 0.007, rubber);
  const lever = box(holder, 0.036, 0.088, 0, 0.014, 0.118, 0.032, orange, 0.006);
  lever.rotation.z = -0.1;
  tube(holder, 0, 0.208, 0, 0.019, 0.015, 0.022, rubber);

  const rod = tube(stingerGroup, 0, 0.08, 0, 0.0042, 0.004, 0.16, finish(0xc5b89e, 0.36, 0.68), 14);
  const electrodeEnd = group(holder, 0, 0.214, 0);

  // Right Hand (index 0, s=-1, thumb on -X): grips middle of ribbed rubber handle cleanly.
  const stingerRightSock = group(holder);
  placeGripSocket(stingerRightSock, vec(0, 0.125, 0), vec(0, 1, 0), vec(-0.68, 0.35, -0.65));

  // Left Hand (index 1, s=+1, thumb on +X): Cups smoothly below & right of right forearm without clipping chest!
  const braceHelper = group(scene);
  placeGripSocket(
    braceHelper,
    vec(0, 0, 0),
    vec(-0.35, 0.15, -0.92),
    vec(0.85, 0.32, -0.42),
    vec(0, -0.042, 0.024),
  );
  // Table Brace option: Left hand rests flat cleanly ON TOP of steel workbench/plate corner.
  const tableBrace = group(scene);
  placeGripSocket(
    tableBrace,
    vec(0, 0, 0),
    vec(0.95, 0, 0.28),
    vec(0.22, 0.58, -0.78),
    vec(0, -0.05, 0.025),
  );

  // --- 2. CHIPPING HAMMER (Palu Terak) ---
  const hammerGroup = group(pivot);
  const hammerPivot = group(hammerGroup, 0, 0.08, 0);
  // Shaft runs from head at (0,0,0) back along -Z toward welder's right hand.
  const hammerShaft = tube(hammerPivot, 0, 0, -0.13, 0.012, 0.012, 0.28, steel);
  hammerShaft.rotation.x = Math.PI / 2;
  tube(hammerPivot, 0, 0, -0.2, 0.019, 0.019, 0.13, rubber).rotation.x = Math.PI / 2;
  for (let i = 0; i < 6; i++)
    tube(hammerPivot, 0, 0, -0.15 - i * 0.02, 0.021, 0.021, 0.008, dark).rotation.x = Math.PI / 2;
  box(hammerPivot, 0, 0.016, 0, 0.026, 0.062, 0.03, steel, 0.006);
  const pick = tube(hammerPivot, 0, -0.048, 0, 0.013, 0.002, 0.072, bright, 12);
  pick.rotation.x = Math.PI;
  const chisel = box(hammerPivot, 0, 0.064, 0, 0.024, 0.036, 0.008, bright, 0.002);
  chisel.rotation.y = Math.PI * 0.5;
  const hammerRightSock = group(hammerPivot);
  placeGripSocket(hammerRightSock, vec(0, 0, -0.2), vec(0, 0, 1), vec(-0.55, 0.72, -0.4));

  // --- 3. WIRE BRUSH (Sikat Kawat) ---
  const brushGroup = group(pivot);
  const brushPivot = group(brushGroup, 0, 0.045, 0);
  box(brushPivot, 0, 0.012, 0, 0.14, 0.02, 0.034, woodHandle, 0.006);
  const bNeck = box(brushPivot, -0.09, 0.028, -0.032, 0.075, 0.019, 0.028, woodHandle, 0.006);
  bNeck.rotation.y = -0.52;
  bNeck.rotation.z = -0.22;
  const bGrip = box(brushPivot, -0.15, 0.042, -0.068, 0.11, 0.021, 0.027, woodHandle, 0.008);
  bGrip.rotation.y = -0.52;
  for (let row = -1; row <= 1; row++) {
    for (let col = -5; col <= 5; col++) {
      box(brushPivot, col * 0.012, -0.016, row * 0.009, 0.008, 0.034, 0.006, wireBristle);
    }
  }
  const brushRightSock = group(brushPivot);
  placeGripSocket(brushRightSock, vec(-0.15, 0.042, -0.068), vec(0.86, 0, 0.5), vec(-0.35, 0.55, -0.76));

  // Dynamic Welding Cable from machine positive terminal (-1.85, 0.762, -0.04) to stinger tail.
  const targets = [vec(), vec()];
  const orientations = [new T.Quaternion(), new T.Quaternion()];
  const poses = ['grip', 'brace'];
  const cableEnd = vec();
  const cablePoints = [
    vec(-1.85, 0.762, -0.04),
    vec(-1.8, 0.36, 0.16),
    vec(-1.46, 0.14, 0.42),
    vec(-1.12, 0.36, 0.56),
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
    cablePoints[4].set(cableEnd.x - 0.32, Math.max(0.55, cableEnd.y - 0.25), cableEnd.z + 0.16);
    cablePoints[5].set(cableEnd.x - 0.08, cableEnd.y - 0.04, cableEnd.z + 0.08);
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
    poses,
    update(mode, x, y, z, ratio, tilt, dia, stance = 'brace', actionPhase = 0, strikeFlash = 0) {
      pivot.position.set(x, y, z);
      stingerGroup.visible = mode === 'weld';
      hammerGroup.visible = mode === 'chip';
      brushGroup.visible = mode === 'brush';

      if (mode === 'weld') {
        // SMAW ~16 deg drag angle toward travel direction + weave/strike wrist tilt.
        pivot.rotation.set(-0.22 - strikeFlash * 0.14, 0, -0.26 + tilt * 0.22);
        const len = 0.165 + 0.125 * ratio;
        rod.position.y = len / 2;
        rod.scale.set(dia / 2.6, len / 0.16, dia / 2.6);
        head.position.set(0, len, 0);
        pivot.updateWorldMatrix(true, true);

        stingerRightSock.getWorldPosition(targets[0]);
        stingerRightSock.getWorldQuaternion(orientations[0]);
        poses[0] = 'grip';

        if (stance === 'table') {
          tableBrace.position.set(Math.max(0.24, x + 0.34), 1.057, 0.085);
          tableBrace.updateWorldMatrix(true, true);
          tableBrace.getWorldPosition(targets[1]);
          tableBrace.getWorldQuaternion(orientations[1]);
          poses[1] = 'table';
        } else {
          // Support cleanly below and slightly right of right wrist/forearm (in front of apron!).
          braceHelper.position.set(targets[0].x + 0.058, targets[0].y - 0.055, targets[0].z - 0.025);
          braceHelper.updateWorldMatrix(true, true);
          braceHelper.getWorldPosition(targets[1]);
          braceHelper.getWorldQuaternion(orientations[1]);
          poses[1] = 'brace';
        }
        flexCable();
      } else if (mode === 'chip') {
        pivot.rotation.set(0, 0, 0);
        // Swing hammer briskly down onto slag! actionPhase: 0..1 strike curve.
        const lift = Math.sin(actionPhase * Math.PI);
        hammerPivot.position.set(0, 0.08 + lift * 0.14, -0.02);
        hammerPivot.rotation.set(-0.22 + lift * 0.65, 0.12, 0.06);
        pivot.updateWorldMatrix(true, true);

        hammerRightSock.getWorldPosition(targets[0]);
        hammerRightSock.getWorldQuaternion(orientations[0]);
        poses[0] = 'grip';

        tableBrace.position.set(Math.max(0.26, x + 0.35), 1.057, 0.09);
        tableBrace.updateWorldMatrix(true, true);
        tableBrace.getWorldPosition(targets[1]);
        tableBrace.getWorldQuaternion(orientations[1]);
        poses[1] = 'table';
      } else if (mode === 'brush') {
        pivot.rotation.set(0, 0, 0);
        // Scrub wire brush back-and-forth along seam!
        const scrub = Math.sin(actionPhase) * 0.065;
        brushPivot.position.set(scrub, 0.032 + Math.abs(Math.cos(actionPhase)) * 0.012, 0);
        brushPivot.rotation.set(0, 0.05, Math.sin(actionPhase) * 0.08);
        pivot.updateWorldMatrix(true, true);

        brushRightSock.getWorldPosition(targets[0]);
        brushRightSock.getWorldQuaternion(orientations[0]);
        poses[0] = 'grip';

        tableBrace.position.set(Math.max(0.28, x + 0.36), 1.057, 0.09);
        tableBrace.updateWorldMatrix(true, true);
        tableBrace.getWorldPosition(targets[1]);
        tableBrace.getWorldQuaternion(orientations[1]);
        poses[1] = 'table';
      }
    },
  };
}
