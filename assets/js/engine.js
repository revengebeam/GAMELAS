import * as T from 'three';
import { RoomEnvironment } from '../vendor/RoomEnvironment.js';
import { vec } from './model.js';
import { makeWorkshop, makeMachine, workY, seamX, seamZ, scaleX, scaleZ } from './workshop.js';
import { makeWorker, makeTool } from './character.js';
import { makeEffects } from './effects.js';
import { createBloom } from './bloom.js';

const profiles = {
  Low: { ratio: 0.85, shadow: 256, sparks: 32, smoke: 8 },
  Medium: { ratio: 1.35, shadow: 1024, sparks: 90, smoke: 24 },
  High: { ratio: 1.9, shadow: 2048, sparks: 170, smoke: 44 },
};
const views = {
  prep: 'Ruang APD',
  machine: 'Panel inverter',
  wide: 'Bengkel',
  welder: 'Welder 3/4',
  close: 'Detail rigi',
  inspect: 'Inspeksi rigi',
};
const $ = (id) => document.getElementById(id);

export function createEngine(state, setAmps) {
  const canvas = document.createElement('canvas');
  canvas.className = 'three-surface';
  canvas.setAttribute('aria-hidden', 'true');
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;

  const scene = new T.Scene();
  scene.background = new T.Color(0x63747b);
  scene.fog = new T.FogExp2(0x73838a, 0.048);

  const pmrem = new T.PMREMGenerator(renderer),
    room = new RoomEnvironment(),
    env = pmrem.fromScene(room, 0.035);
  pmrem.dispose();
  room.dispose();
  scene.environment = env.texture;

  const sky = new T.HemisphereLight(0xe5f0f2, 0xaa9279, 1.26);
  scene.add(sky);
  const key = new T.DirectionalLight(0xffe8b9, 3.15);
  key.position.set(-3.1, 5.7, 3.3);
  key.castShadow = true;
  Object.assign(key.shadow.camera, { left: -3.5, right: 3.5, top: 3.4, bottom: -3.4, far: 14 });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.normalBias = 0.009;
  key.shadow.bias = -0.0003;
  scene.add(key);
  const rim = new T.DirectionalLight(0xbddef9, 1.72);
  rim.position.set(3, 4, -2);
  scene.add(rim);

  const { plates, updatePlate } = makeWorkshop(scene),
    machine = makeMachine(scene),
    worker = makeWorker(scene),
    tool = makeTool(scene),
    effects = makeEffects(scene);

  // Subtle target reticle ring on plate during slag chipping & wire brushing.
  const reticle = new T.Mesh(
    new T.RingGeometry(0.022, 0.03, 28),
    new T.MeshBasicMaterial({ color: 0xffb35c, side: T.DoubleSide, transparent: true, opacity: 0.85 }),
  );
  reticle.rotation.x = -Math.PI / 2;
  reticle.position.y = workY + 0.006;
  reticle.visible = false;
  scene.add(reticle);

  const camera = new T.PerspectiveCamera(38, 1, 0.018, 36),
    ray = new T.Raycaster(),
    ndc = new T.Vector2(),
    plane = new T.Plane(vec(0, 1, 0), -workY);

  const look = vec(),
    goal = vec(),
    focus = vec(),
    temp = vec(),
    tip = vec(),
    worldHit = vec();
  const host = $('scene');
  host.prepend(canvas);

  let yaw = 0,
    pitch = 0,
    inspectZoom = 0.85,
    lastFrameTime = 0,
    lastShadow = 0,
    stage = -1,
    view = '',
    reset = true,
    width = 0,
    height = 0,
    quality,
    bloom = null,
    qualityName = '',
    choice = 'auto',
    intro = null,
    lost = false,
    lastThick = -1;

  const spots = [...document.querySelectorAll('.body-point')];
  const spotPt = {
    head: vec(0, 0.05, 0.1),
    torso: vec(0, 0.31, 0.14),
    hands: vec(0, -0.043, 0.015),
    feet: vec(0, 0.085, 0.06),
  };

  function setQuality(name) {
    if (!profiles[name]) return;
    quality = profiles[name];
    qualityName = name;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, quality.ratio));
    key.shadow.mapSize.set(quality.shadow, quality.shadow);
    if (key.shadow.map) {
      key.shadow.map.dispose();
      key.shadow.map = null;
    }
    if (bloom) {
      bloom.dispose();
      bloom = null;
    }
    if (name === 'High' && renderer.extensions.has('EXT_color_buffer_float')) bloom = createBloom(renderer);
    width = 0;
    scene.traverse((obj) => {
      if (obj.material?.isMeshStandardMaterial)
        obj.material.envMapIntensity = name === 'Low' ? 0.42 : name === 'High' ? 1.14 : 0.85;
    });
  }
  setQuality(state.quality);

  function frame(now, dt, w, visual) {
    if (lost) return;
    const cameraDt = Math.min(1, Math.max(0.001, (now - lastFrameTime) / 1000));
    lastFrameTime = now;

    const stageChanged = stage !== state.stage;
    if (stageChanged) {
      stage = state.stage;
      yaw = stage === 6 ? 0.18 : 0;
      pitch = stage === 6 ? -0.08 : 0;
      inspectZoom = 0.82;
      width = 0;
      reset = true;
      if (stage < 3 || stage === 6) choice = 'auto';
    }

    const W = host.clientWidth,
      H = host.clientHeight;
    if (!W || !H) return;
    if (width !== W || height !== H) {
      width = W;
      height = H;
      camera.aspect = W / H;
      camera.updateProjectionMatrix();
      renderer.setSize(W, H, false);
      bloom?.resize(canvas.width, canvas.height);
    }

    if (stage === 3 && intro !== w) {
      intro = w;
      choice = 'auto';
      reset = true;
      effects.reset();
    }

    const inWork = stage === 3 || stage === 4 || stage === 5;
    view =
      stage === 0
        ? 'wide'
        : stage === 1
          ? 'prep'
          : stage === 2
            ? 'machine'
            : stage === 6
              ? 'inspect'
              : choice === 'auto'
                ? 'welder'
                : choice;

    if (host.dataset.view !== view) {
      host.dataset.view = view;
      const name = host.querySelector('.view-name');
      if (name) name.textContent = views[view] || '';
    }

    const inspect = view === 'inspect';
    const hideBody = inspect;
    const hideTool = !inWork;
    const mode = stage === 4 ? 'chip' : stage === 5 ? 'brush' : 'weld';

    const x = inWork && visual ? seamX(visual.x) : seamX(260),
      z = inWork && visual ? seamZ(visual.y) : 0;
    const liftY = inWork && visual ? visual.lift * 0.0008 : 0;
    tip.set(x, workY + 0.009 + liftY, z);

    tool.pivot.visible = !hideTool;
    tool.cable.visible = stage === 3;
    tool.update(
      mode,
      tip.x,
      tip.y,
      tip.z,
      w?.rodLeft ?? 1,
      w?.wristTilt ?? 0,
      state.dia,
      state.stance,
      visual?.actionPhase ?? 0,
      visual?.strikeFlash ?? 0,
    );

    reticle.visible = stage === 4 || stage === 5;
    if (reticle.visible) {
      reticle.position.set(x, workY + 0.007, z);
      reticle.scale.setScalar(0.95 + Math.sin(now * 0.009) * 0.12);
      reticle.material.color.setHex(stage === 4 ? 0xffaa55 : 0x7be0c3);
    }

    worker.root.visible = stage !== 2 && stage !== 6;
    worker.update(
      state,
      w,
      now / 1000,
      inWork ? tool.targets : null,
      hideBody,
      hideTool && stage !== 0 && stage !== 1,
      tool.orientations,
      tool.poses,
    );

    machine.update(state.amps);
    if (lastThick !== state.thick) {
      lastThick = state.thick;
      updatePlate(state.thick);
    }

    const narrow = Math.max(1, 1.25 / camera.aspect);
    if (view === 'prep') {
      focus.set(-0.06, 0.98, 1.43);
      goal.set(0.45, 1.32, 1.43 + 3.05 * narrow);
    } else if (view === 'machine') {
      focus.set(-1.7, 0.86, -0.35);
      goal.set(-1.7 + 0.65 * narrow, 1.15 + 0.2 * narrow, -0.35 + 1.05 * narrow);
    } else if (view === 'wide') {
      focus.set(-0.22, 1.17, -0.25);
      goal.set(1.68 * narrow, 1.85, 2.95 * narrow);
    } else if (inspect) {
      const fit = Math.max(1, 1.85 / camera.aspect) * inspectZoom;
      focus.set(0, workY + 0.008, 0);
      goal.set(0.12, workY + 0.56 * fit, 0.92 * fit);
    } else if (view === 'close') {
      const track = T.MathUtils.clamp(x, -0.46, 0.46);
      focus.set(track, workY + 0.14, -0.04);
      goal.set(track + 0.14 * narrow, workY + 0.52, 1.12 * narrow);
    } else {
      // 'welder': Balanced 3/4 view showing full plate, ground clamp, arc, AND full welder upper body/helmet/arms!
      const track = T.MathUtils.clamp(x * 0.55, -0.32, 0.32);
      focus.set(track, workY + 0.22, -0.08);
      goal.set(track + 0.22 * narrow, workY + 0.76, 1.78 * narrow);
    }

    if (stage === 0) {
      focus.set(-1.0, 1.16, -0.46);
      goal.set(1.8, 2.05, 3.25);
    }

    if (stage >= 3) {
      temp.copy(goal).sub(focus);
      const radius = temp.length(),
        az = Math.atan2(temp.x, temp.z) + yaw;
      const minElev = stage === 6 ? 0.14 : 0.2;
      const maxElev = stage === 6 ? 1.42 : 1.25;
      const elevation = T.MathUtils.clamp(Math.asin(temp.y / radius) + pitch, minElev, maxElev);
      goal.set(
        focus.x + radius * Math.cos(elevation) * Math.sin(az),
        focus.y + radius * Math.sin(elevation),
        focus.z + radius * Math.cos(elevation) * Math.cos(az),
      );
    }

    const speed = reset ? 1 : 1 - Math.exp(-cameraDt * (view === 'close' ? 6.8 : 5.2));
    camera.position.lerp(goal, speed);
    look.lerp(focus, speed);
    camera.lookAt(look);
    camera.updateMatrixWorld();
    reset = false;

    if (stage === 1) {
      for (const point of spots) {
        const zone = point.dataset.zone;
        temp.copy(spotPt[zone]);
        worker.anchors[zone].localToWorld(temp);
        temp.project(camera);
        const side = zone === 'head' || zone === 'torso' ? -1 : 1;
        const anchor = (temp.x + 1) * 50,
          left = anchor + side * 8,
          top = (1 - temp.y) * 50;
        point.dataset.anchor = anchor;
        if (!point.style.left || (Math.abs(parseFloat(point.style.left) - left) * W) / 100 > 1.8)
          point.style.left = left + '%';
        if (!point.style.top || (Math.abs(parseFloat(point.style.top) - top) * H) / 100 > 1.8)
          point.style.top = top + '%';
        point.style.setProperty('--leader', W * 0.08 + 'px');
      }
    }

    const showWeld = stage >= 3;
    effects.bead.visible = effects.slag.visible = effects.haz.visible = effects.spatter.visible = showWeld;
    effects.update(
      now,
      dt,
      stage === 3 && !!visual?.active,
      tip,
      quality,
      canvas.height,
      w?.f ?? 1,
    );

    renderer.shadowMap.autoUpdate = false;
    if (
      stageChanged ||
      now - lastShadow > (qualityName === 'Low' ? 115 : qualityName === 'High' ? 0 : 45)
    ) {
      renderer.shadowMap.needsUpdate = true;
      lastShadow = now;
    }
    if (bloom) bloom.render(scene, camera);
    else renderer.render(scene, camera);
  }

  function cast(cx, cy, rect) {
    ndc.set(((cx - rect.left) / rect.width) * 2 - 1, (-(cy - rect.top) / rect.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
  }

  const machineHost = host;
  let adjusting = null;
  machineHost.addEventListener('pointerdown', (e) => {
    if (state.paused || stage !== 2 || e.target !== canvas || !e.isPrimary) return;
    cast(e.clientX, e.clientY, machineHost.getBoundingClientRect());
    if (!ray.intersectObject(machine.knob, true).length) return;
    e.preventDefault();
    machineHost.setPointerCapture(e.pointerId);
    adjusting = { id: e.pointerId, y: e.clientY, a: state.amps };
  });
  machineHost.addEventListener('pointermove', (e) => {
    if (adjusting?.id === e.pointerId)
      setAmps(T.MathUtils.clamp(Math.round(adjusting.a + (adjusting.y - e.clientY) * 0.9), 40, 200));
  });
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'])
    machineHost.addEventListener(event, () => {
      adjusting = null;
    });

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    lost = true;
    document.dispatchEvent(new Event('sim-context-lost'));
  });

  function dispose() {
    const mats = new Set(),
      geos = new Set(),
      maps = new Set();
    scene.traverse((o) => {
      if (o.geometry) geos.add(o.geometry);
      if (o.material) mats.add(o.material);
      if (o.isInstancedMesh) o.dispose();
    });
    mats.forEach((m) => {
      for (const k of Object.keys(m)) if (m[k]?.isTexture) maps.add(m[k]);
      m.dispose();
    });
    maps.forEach((t) => t.dispose());
    geos.forEach((g) => g.dispose());
    key.shadow.dispose();
    env.dispose();
    bloom?.dispose();
    renderer.dispose();
    canvas.remove();
  }

  return {
    orbit(dx, dy) {
      const limYaw = stage === 6 ? 1.55 : 0.72;
      const limPitchLo = stage === 6 ? -0.25 : -0.24;
      const limPitchHi = stage === 6 ? 0.65 : 0.42;
      yaw = T.MathUtils.clamp(yaw + dx, -limYaw, limYaw);
      pitch = T.MathUtils.clamp(pitch + dy, limPitchLo, limPitchHi);
    },
    zoomInspect(delta) {
      inspectZoom = T.MathUtils.clamp(inspectZoom + delta, 0.36, 1.45);
    },
    frame,
    setQuality,
    dispose,
    deposit: effects.deposit,
    gap: effects.gap,
    spawnStrike: effects.spawnStrike,
    chipAt: effects.chipAt,
    brushAt: effects.brushAt,
    getCleaningStats: effects.getCleaningStats,
    nextTarget: effects.nextTarget,
    resetEffects: effects.reset,
    choose(name) {
      choice = name;
    },
    getChoice() {
      return choice === 'auto' ? 'welder' : choice;
    },
    reset() {
      choice = 'auto';
    },
    castPoint(cx, cy) {
      cast(cx, cy, host.getBoundingClientRect());
      if (!ray.ray.intersectPlane(plane, worldHit)) return { x: -100, y: -100 };
      return { x: worldHit.x / scaleX + 500, y: worldHit.z / scaleZ + 276 };
    },
    zoneAt(pt) {
      const rect = host.getBoundingClientRect();
      let best = null,
        min = Infinity;
      for (const s of spots) {
        const x = (parseFloat(s.style.left) / 100) * rect.width,
          y = (parseFloat(s.style.top) / 100) * rect.height;
        const dx = Math.min(
          Math.abs(x - (pt.x / 460) * rect.width),
          Math.abs((Number(s.dataset.anchor) / 100) * rect.width - (pt.x / 460) * rect.width),
        );
        const dist = Math.hypot(dx, y - (pt.y / 395) * rect.height);
        if (dist < min && dist < Math.max(22, rect.height * 0.09)) {
          min = dist;
          best = s.dataset.zone;
        }
      }
      return best;
    },
  };
}
