import { createEngine } from './engine.js';
import { bindInput } from './input.js';
import { Sound } from './sound.js';
import { IDEAL, getAmpereGuidance, buildEvaluationReport, buildWeldDiagnosis } from './scoring.js';
import { seamX, seamZ, workY, scaleX, scaleZ } from './workshop.js';

const $ = (id) => document.getElementById(id);
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

const items = [
  ['helmet', 'Helm las', 'head', 'venetian-mask'],
  ['sunglasses', 'Kacamata', 'head', 'glasses'],
  ['gloves', 'Sarung tangan', 'hands', 'hand'],
  ['apron', 'Apron', 'torso', 'shield'],
  ['nylon', 'Jaket nilon', 'torso', 'shirt'],
  ['shirt', 'Baju katun', 'torso', 'shirt'],
  ['boots', 'Sepatu safety', 'feet', 'footprints'],
  ['sandals', 'Sandal', 'feet', 'footprints'],
];
const patterns = [
  ['stringer', 'Lurus'],
  ['zigzag', 'Zig-Zag'],
  ['circular', 'Lingkaran'],
];
const stances = [
  ['brace', 'Topang'],
  ['table', 'Tumpu Meja'],
];
const cameras = [
  ['welder', 'Welder 3/4'],
  ['close', 'Detail Rigi'],
  ['wide', 'Bengkel'],
];

const freshGear = () => ({ helmet: false, gloves: false, shirt: false, apron: false, boots: false });
const state = {
  stage: 0,
  equipped: freshGear(),
  trapsTried: new Set(),
  ppeScore: 100,
  thick: 3,
  dia: 2.6,
  amps: 100,
  pattern: 'stringer',
  stance: 'brace',
  thumbsUpUntil: 0,
  quality: matchMedia('(pointer:coarse)').matches ? 'Low' : 'Medium',
  paused: false,
};

let engine,
  input,
  weld,
  selected,
  drag,
  last = 0,
  raf = null,
  failed = false,
  hintTimer,
  slow = 0,
  calibration = 0;

const portrait = matchMedia('(orientation:portrait)');

function hint(text, ms = 1800) {
  clearTimeout(hintTimer);
  $('hint').textContent = text;
  if (ms > 0) hintTimer = setTimeout(() => ($('hint').textContent = ''), ms);
}

function updateMachineGuide() {
  const g = getAmpereGuidance(state.thick, state.dia, state.amps);
  $('safeRangeText').textContent = g.minA + ' – ' + g.maxA + ' A';
  $('idealAmpText').textContent = 'Ideal ' + g.idealA + ' A';
  $('ampStatus').className = 'guide-status ' + g.status;
  $('ampStatus').textContent = g.statusText;
  $('diaNote').textContent = g.diaText;
  $('diaNote').className = g.diaMatch ? 'dia-note' : 'dia-note warn';
  const leftPct = ((g.minA - 40) / 160) * 100;
  const widthPct = ((g.maxA - g.minA) / 160) * 100;
  $('safeZone').style.left = leftPct + '%';
  $('safeZone').style.width = widthPct + '%';
}

function updateKit() {
  const count = Object.values(state.equipped).filter(Boolean).length;
  $('count').textContent = count + ' / 5';
  $('check').disabled = count !== 5;
  for (const card of $('kit').children) {
    const id = card.dataset.id;
    card.disabled = !!state.equipped[id];
    card.className = card.disabled
      ? 'equipped'
      : selected?.[0] === id
        ? 'sel'
        : state.trapsTried.has(id)
          ? 'trap'
          : '';
  }
  document
    .querySelectorAll('.body-point')
    .forEach((b) => b.classList.toggle('target', b.dataset.zone === selected?.[2]));
}

function equip(item, zone) {
  if (!item || state.stage !== 1) return;
  if (item[2] !== zone) {
    Sound.error();
    hint('Periksa posisi');
    return;
  }
  const id = item[0];
  if (!(id in state.equipped)) {
    state.trapsTried.add(id);
    state.ppeScore = Math.max(40, 100 - state.trapsTried.size * 15);
    Sound.error();
    hint('APD berbahaya');
  } else {
    state.equipped[id] = true;
    state.thumbsUpUntil = performance.now() + 950;
    Sound.equip();
    hint('Terpasang');
  }
  selected = null;
  updateKit();
}

for (const item of items) {
  const card = document.createElement('button');
  card.dataset.id = item[0];
  card.innerHTML = '<img alt="" src="assets/icons/' + item[3] + '.svg">' + item[1];
  $('kit').append(card);
  card.onpointerdown = (e) => {
    if (!e.isPrimary) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    card.setPointerCapture(e.pointerId);
  };
  card.onpointermove = (e) => {
    if (drag?.id !== e.pointerId || Math.hypot(e.clientX - drag.x, e.clientY - drag.y) <= 6) return;
    if (!drag.icon) {
      selected = item;
      updateKit();
      drag.icon = card.querySelector('img').cloneNode();
      drag.icon.className = 'drag-icon';
      $('arena').append(drag.icon);
    }
    const r = $('arena').getBoundingClientRect();
    drag.icon.style.left = e.clientX - r.left + 'px';
    drag.icon.style.top = e.clientY - r.top + 'px';
  };
  card.ondragstart = (e) => e.preventDefault();
  card.onpointerup = (e) => {
    if (drag?.id !== e.pointerId) return;
    const moved = Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 6;
    drag.icon?.remove();
    drag = null;
    if (moved) {
      const r = $('scene').getBoundingClientRect();
      selected = item;
      equip(
        item,
        engine.zoneAt({
          x: ((e.clientX - r.left) / r.width) * 460,
          y: ((e.clientY - r.top) / r.height) * 395,
        }),
      );
    } else if (selected === item) equip(item, item[2]);
    else {
      selected = item;
      Sound.click();
    }
    updateKit();
  };
  card.onpointercancel = () => {
    drag?.icon?.remove();
    drag = null;
  };
  card.onclick = (e) => {
    if (e.detail === 0) {
      if (selected === item) equip(item, item[2]);
      else selected = item;
      updateKit();
    }
  };
}
document
  .querySelectorAll('.body-point')
  .forEach((b) => (b.onclick = () => equip(selected, b.dataset.zone)));

function updateHudLabels() {
  const pat = patterns.find((p) => p[0] === state.pattern) || patterns[0];
  const st = stances.find((s) => s[0] === state.stance) || stances[0];
  const camId = engine ? engine.getChoice() : 'welder';
  const cam = cameras.find((c) => c[0] === camId) || cameras[0];
  $('patternLabel').textContent = pat[1];
  $('stanceLabel').textContent = st[1];
  $('camLabel').textContent = cam[1];
}

function stage(n) {
  input?.clear();
  Sound.setArcSound(false);
  state.stage = n;
  $('arena').dataset.stage = n;
  for (const panel of document.querySelectorAll('[data-for]')) {
    const allowed = panel.dataset.for.split(',').map(Number);
    panel.hidden = !allowed.includes(n);
  }
  $('station').textContent = [
    'BENGKEL VIRTUAL',
    'PERSIAPAN APD',
    'PANEL MESIN',
    'PENGELASAN',
    'KETOK TERAK',
    'SIKAT KAWAT',
    'INSPEKSI HASIL',
  ][n];
  Sound.machinePower(n === 2 && !state.paused);
  $('hint').textContent = '';

  $('weldControls').hidden = n !== 3;
  $('restartSession').hidden = n < 2;
  $('changeApd').hidden = n < 2;

  if (n === 2) updateMachineGuide();

  if (n === 3) {
    const f = state.amps / IDEAL[state.thick].a;
    weld = {
      phase: 'active',
      phaseStart: performance.now(),
      crouch: 1,
      wx: 260,
      wy: 276,
      px: 260,
      py: 276,
      maxX: 260,
      rodLeft: 1,
      wristTilt: 0,
      strikeFlash: 0,
      weaveClock: 0,
      pointerDown: false,
      samples: 0,
      offCount: 0,
      fastCount: 0,
      slowCount: 0,
      steadinessSum: 0,
      lastAngle: null,
      speed: 0,
      idealSpeed: 105 * clamp(f, 0.65, 1.45),
      f,
      doneAt: 0,
      actionPhase: 0,
      lastChipAt: 0,
      lastBrushSound: 0,
      wasHeld: false,
    };
    $('workStepTitle').textContent = '03 / PENGELASAN RIGI';
    $('arc').textContent = 'BUSUR';
    $('keyHint').textContent = 'WASD · Spasi / Seret Mouse';
    meter(0);
    updateHudLabels();
  }

  if (n === 4) {
    // Stage 4: Chipping Hammer (Ketok Terak)
    weld.phase = 'chip';
    weld.actionPhase = 0;
    weld.wasHeld = false;
    weld.doneAt = 0;
    const first = engine.nextTarget('chip');
    if (first) {
      weld.wx = first.x / scaleX + 500;
      weld.wy = first.z / scaleZ + 276;
    }
    $('workStepTitle').textContent = '04 / KETOK TERAK (PALU TERAK)';
    $('arc').textContent = 'KETOK';
    $('keyHint').textContent = 'Klik Terak / Spasi · Geser kursor';
    meter(0);
    hint('Ketok lapisan terak dengan palu terak!', 2600);
  }

  if (n === 5) {
    // Stage 5: Wire Brush (Sikat Kawat)
    weld.phase = 'brush';
    weld.actionPhase = 0;
    weld.wasHeld = false;
    weld.doneAt = 0;
    const first = engine.nextTarget('brush');
    if (first) {
      weld.wx = first.x / scaleX + 500;
      weld.wy = first.z / scaleZ + 276;
    }
    $('workStepTitle').textContent = '05 / SIKAT KAWAT';
    $('arc').textContent = 'SIKAT';
    $('keyHint').textContent = 'Gosok rigi (Seret Mouse / WASD + Spasi)';
    meter(0);
    hint('Sikat hasil las dengan sikat kawat hingga bersih mengilap!', 2600);
  }

  if (n === 1) {
    selected = null;
    state.equipped = freshGear();
    state.trapsTried.clear();
    state.ppeScore = 100;
    updateKit();
  }
  if (n === 0) weld = null;
}

async function fullscreen() {
  try {
    if (!document.fullscreenElement && document.documentElement.requestFullscreen)
      await document.documentElement.requestFullscreen();
  } catch {}
  try {
    await screen.orientation?.lock?.('landscape');
  } catch {}
}

$('play').onclick = () => {
  fullscreen();
  Sound.click();
  stage(1);
};
$('check').onclick = () => {
  if (Object.values(state.equipped).every(Boolean)) {
    Sound.fanfare();
    stage(2);
  }
};

function setAmps(value) {
  state.amps = clamp(Math.round(value), 40, 200);
  $('amps').value = state.amps;
  $('ampsLabel').textContent = state.amps + ' A';
  if (state.stage === 2) updateMachineGuide();
}
$('amps').oninput = (e) => setAmps(+e.target.value);
$('thick').onchange = (e) => {
  state.thick = +e.target.value;
  updateMachineGuide();
};
$('dia').onchange = (e) => {
  state.dia = +e.target.value;
  updateMachineGuide();
};
$('useIdeal').onclick = () => {
  const ideal = IDEAL[state.thick];
  state.dia = ideal.d;
  $('dia').value = String(ideal.d);
  setAmps(ideal.a);
  Sound.equip();
  hint('Disetel ke ' + ideal.a + ' A · Ø ' + ideal.d + ' mm');
};

$('start').onclick = () => {
  Sound.click();
  stage(3);
};

// Fix #4: Ulang Las goes straight to Welding (Stage 3), NOT Pilih APD (Stage 1)!
$('repeat').onclick = () => {
  Sound.click();
  stage(3);
};
$('reconfig').onclick = () => {
  Sound.click();
  stage(2);
};
$('home').onclick = () => {
  Sound.click();
  stage(0);
};
$('restartSession').onclick = () => {
  $('prefs').close();
  Sound.click();
  stage(3);
};
$('changeApd').onclick = () => {
  $('prefs').close();
  Sound.click();
  stage(1);
};

$('patternBtn').onclick = () => {
  const idx = (patterns.findIndex((p) => p[0] === state.pattern) + 1) % patterns.length;
  state.pattern = patterns[idx][0];
  Sound.click();
  updateHudLabels();
  hint('Pola las: ' + patterns[idx][1]);
};
$('stanceBtn').onclick = () => {
  const idx = (stances.findIndex((s) => s[0] === state.stance) + 1) % stances.length;
  state.stance = stances[idx][0];
  Sound.click();
  updateHudLabels();
  hint('Posisi tangan: ' + stances[idx][1]);
};
$('camBtn').onclick = () => {
  const cur = engine.getChoice();
  const idx = (cameras.findIndex((c) => c[0] === cur) + 1) % cameras.length;
  engine.choose(cameras[idx][0]);
  Sound.click();
  updateHudLabels();
};

$('zoomIn').onclick = () => engine.zoomInspect(-0.14);
$('zoomOut').onclick = () => engine.zoomInspect(0.14);

function meter(value) {
  $('progress').style.width = value + '%';
  $('pct').textContent = value + '%';
}

function report() {
  const { finalScore, bars, stars } = buildEvaluationReport(state, weld);
  const notes = buildWeldDiagnosis(state, weld);
  stage(6);
  Sound.fanfare();
  $('score').textContent = finalScore + ' / 100';
  $('stars').textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
  const names = ['APD', 'Ampere', 'Diameter', 'Kecepatan', 'Kelurusan', 'Kestabilan'],
    icons = ['⛑', 'ϟ', 'Ø', '»', '↔', '≈'];
  $('bars').innerHTML = bars
    .map(
      (value, i) =>
        '<div aria-label="' +
        names[i] +
        ' ' +
        value +
        '" title="' +
        names[i] +
        '"><span>' +
        icons[i] +
        '</span><meter value="' +
        value +
        '" max="100"></meter><b>' +
        value +
        '</b></div>',
    )
    .join('');
  $('diagnosis').innerHTML = notes.map((line) => '<div>• ' + line + '</div>').join('');
}

function stepWeld(dt, now) {
  const v = input.read(),
    w = weld;
  if (w.doneAt) {
    Sound.setArcSound(false);
    if (now - w.doneAt > 580) {
      Sound.fanfare();
      stage(4);
    }
    return { x: w.wx, y: w.wy, lift: 18, active: false, strikeFlash: 0 };
  }

  w.wx = clamp(w.wx + v.x * 105 * dt, 244, 756);
  w.wy = clamp(w.wy + v.y * 70 * dt, 209, 343);
  const dx = w.wx - w.px,
    dy = w.wy - w.py,
    dist = Math.hypot(dx, dy),
    dev = Math.abs(w.wy - 276);
  const active = v.active && dev < 58;

  let visX = w.wx,
    visY = w.wy;

  if (active) {
    if (!w.pointerDown) {
      engine.gap();
      w.strikeFlash = 1;
      Sound.arcStrike();
      engine.spawnStrike({ x: seamX(w.wx), y: workY + 0.008, z: seamZ(w.wy) });
      navigator.vibrate?.(18);
    }
    w.weaveClock += dt * (state.pattern === 'circular' ? 14 : 11);
    w.strikeFlash = Math.max(0, w.strikeFlash - dt * 5.5);

    // Varied welding motion animation (visual weave/circular without distorting straightness score!).
    if (state.pattern === 'zigzag') {
      visY += Math.sin(w.weaveClock) * 7.5;
    } else if (state.pattern === 'circular') {
      visX += Math.cos(w.weaveClock) * 4.5;
      visY += Math.sin(w.weaveClock) * 7.2;
    }

    w.speed = w.speed * 0.78 + (dist / dt) * 0.22;
    const weaveTilt =
      state.pattern === 'stringer' ? 0 : Math.cos(w.weaveClock) * 0.35;
    w.wristTilt = w.wristTilt * 0.85 + clamp(dx * 0.04 + weaveTilt, -1, 1) * 0.15;

    if (dist > 0.5) {
      const a = Math.atan2(dy, dx);
      if (w.lastAngle !== null) {
        const diff = a - w.lastAngle;
        w.steadinessSum += Math.min(1, Math.abs(Math.atan2(Math.sin(diff), Math.cos(diff))) / 0.8);
      }
      w.lastAngle = a;
    }
    w.samples++;
    if (dev > 14) w.offCount++;
    if (w.speed > w.idealSpeed * 1.45) w.fastCount++;
    else if (w.speed < w.idealSpeed * 0.6) w.slowCount++;

    const patternWidthBoost = state.pattern === 'stringer' ? 1 : 1.18;
    engine.deposit(
      visX,
      visY,
      clamp(9.5 * Math.pow(w.idealSpeed / Math.max(w.speed, 28), 0.55) * patternWidthBoost, 3.8, 22),
      now,
      w.f > 1.25 && Math.random() < 0.04,
      w.f,
    );
    if (w.wx <= w.maxX + Math.max(18, dt * 180)) w.maxX = Math.max(w.maxX, w.wx);
    const progress = clamp((w.maxX - 260) / 480, 0, 1);
    meter(Math.round(progress * 100));
    w.rodLeft = 1 - progress * 0.76;
  } else {
    if (w.pointerDown) engine.gap();
    w.speed *= 0.88;
    w.strikeFlash = Math.max(0, w.strikeFlash - dt * 5);
  }
  w.px = w.wx;
  w.py = w.wy;
  w.pointerDown = active;
  Sound.setArcSound(active, w.f);
  if (w.maxX >= 738 && !w.doneAt) {
    meter(100);
    w.doneAt = now;
  }
  return { x: visX, y: visY, lift: active ? 0 : 8, active, strikeFlash: w.strikeFlash };
}

function stepChip(dt, now) {
  const v = input.read(),
    w = weld;
  w.wx = clamp(w.wx + v.x * 165 * dt, 244, 756);
  w.wy = clamp(w.wy + v.y * 95 * dt, 220, 332);

  if (w.actionPhase > 0) {
    w.actionPhase = Math.min(1, w.actionPhase + dt * 5.2);
    if (w.actionPhase >= 1) w.actionPhase = 0;
  }

  if (w.doneAt) {
    if (now - w.doneAt > 480) {
      Sound.fanfare();
      stage(5);
    }
    return { x: w.wx, y: w.wy, lift: 10, actionPhase: w.actionPhase };
  }

  const trigger = v.tapped || (v.active && !w.wasHeld) || (v.active && now - w.lastChipAt > 250);
  w.wasHeld = v.active;

  if (trigger) {
    w.lastChipAt = now;
    w.actionPhase = 0.05;
    const res = engine.chipAt(w.wx, w.wy, true);
    if (res.hit) {
      Sound.chipSlag();
      navigator.vibrate?.(15);
      w.wx = res.point.x / scaleX + 500;
      w.wy = res.point.z / scaleZ + 276;
    } else {
      // Guide pointer smoothly toward remaining slag if user presses Space/KETOK!
      const nxt = engine.nextTarget('chip');
      if (nxt) {
        w.wx = nxt.x / scaleX + 500;
        w.wy = nxt.z / scaleZ + 276;
        const r2 = engine.chipAt(w.wx, w.wy, true);
        if (r2.hit) Sound.chipSlag();
      } else {
        Sound.click();
      }
    }
    const stats = engine.getCleaningStats();
    meter(stats.chipProgress);
    if (stats.slagLeft === 0) {
      meter(100);
      w.doneAt = now;
    }
  }
  return { x: w.wx, y: w.wy, lift: 6, actionPhase: w.actionPhase };
}

function stepBrush(dt, now) {
  const v = input.read(),
    w = weld;
  w.wx = clamp(w.wx + v.x * 185 * dt, 244, 756);
  w.wy = clamp(w.wy + v.y * 105 * dt, 220, 332);

  if (w.doneAt) {
    if (now - w.doneAt > 520) report();
    return { x: w.wx, y: w.wy, lift: 8, actionPhase: w.actionPhase };
  }

  if (v.active) {
    // If holding SIKAT/Space without moving cursor, advance smoothly along remaining soot while scrubbing!
    if (Math.hypot(v.x, v.y) < 0.1) {
      const nxt = engine.nextTarget('brush');
      if (nxt) {
        const tx = nxt.x / scaleX + 500;
        const ty = nxt.z / scaleZ + 276;
        const dx = tx - w.wx,
          dy = ty - w.wy,
          d = Math.hypot(dx, dy);
        const step = Math.min(d, 195 * dt);
        if (d > 0.001) {
          w.wx += (dx / d) * step;
          w.wy += (dy / d) * step;
        }
      }
    }
    w.actionPhase += dt * 24;
    const res = engine.brushAt(w.wx, w.wy, true);
    if (res.hit && now - w.lastBrushSound > 145) {
      w.lastBrushSound = now;
      Sound.brushStroke();
      navigator.vibrate?.(8);
    }
    const stats = engine.getCleaningStats();
    meter(stats.brushProgress);
    if (stats.sootLeft === 0) {
      meter(100);
      w.doneAt = now;
    }
  } else {
    w.actionPhase *= 0.85;
  }

  return { x: w.wx, y: w.wy, lift: v.active ? 0 : 8, actionPhase: w.actionPhase };
}

function fail() {
  failed = true;
  sync();
  $('failure').hidden = false;
}

function tick(now) {
  raf = null;
  if (state.paused || failed) return;
  const elapsed = (now - last) / 1000,
    dt = clamp(elapsed, 0.001, 0.08);
  last = now;
  if ($('quality').value === 'Auto' && elapsed < 1) {
    slow += Math.min(elapsed, 0.2);
    calibration++;
    if (calibration === 40) {
      if (slow / calibration > 0.047 && state.quality !== 'Low') {
        state.quality = 'Low';
        engine.setQuality('Low');
      }
      slow = calibration = 0;
    }
  }
  const visual =
    state.stage === 3
      ? stepWeld(dt, now)
      : state.stage === 4
        ? stepChip(dt, now)
        : state.stage === 5
          ? stepBrush(dt, now)
          : null;
  engine.frame(now, dt, weld, visual);
  raf = requestAnimationFrame(tick);
}

function sync() {
  state.paused = failed || document.hidden || portrait.matches || $('prefs').open;
  input?.clear();
  Sound.setArcSound(false);
  if (weld) weld.pointerDown = false;
  if (state.paused) {
    cancelAnimationFrame(raf);
    raf = null;
    Sound.machinePower(false);
  } else if (engine && raf === null) {
    last = performance.now();
    raf = requestAnimationFrame(tick);
    if (state.stage === 2) Sound.machinePower(true);
  }
}

$('options').onclick = () => {
  $('prefs').showModal();
  sync();
};
$('prefs').onclose = sync;
$('full').onclick = fullscreen;
$('mute').onclick = (e) => {
  const m = Sound.toggleMute();
  e.target.textContent = m ? 'Suara mati' : 'Suara aktif';
};
$('gyro').onclick = async (e) => {
  try {
    e.target.textContent = (await input.toggleGyro()) ? 'Gyro aktif' : 'Aktifkan gyro';
  } catch {
    e.target.textContent = 'Gyro tak tersedia';
  }
};
$('quality').onchange = (e) => {
  state.quality =
    e.target.value === 'Auto'
      ? matchMedia('(pointer:coarse)').matches
        ? 'Low'
        : 'Medium'
      : e.target.value;
  engine.setQuality(state.quality);
};

document.addEventListener('sim-context-lost', fail);
portrait.addEventListener('change', sync);
document.addEventListener('visibilitychange', sync);
window.addEventListener('pagehide', (e) => {
  if (!e.persisted) {
    cancelAnimationFrame(raf);
    engine?.dispose();
  }
});

try {
  engine = createEngine(state, setAmps);
  input = bindInput({
    scene: $('scene'),
    stick: $('stick'),
    arc: $('arc'),
    ready: () => (state.stage === 3 || state.stage === 4 || state.stage === 5) && !state.paused,
    canOrbit: () => state.stage === 6 && !state.paused,
    orbit: (x, y) => engine.orbit(x, y),
    zoom: (d) => engine.zoomInspect(d),
    aim: (x, y) => {
      if (!weld) return;
      const p = engine.castPoint(x, y);
      weld.wx = clamp(p.x, 244, 756);
      weld.wy = clamp(p.y, 209, 343);
    },
    hover: (x, y, isTouch) => {
      if (state.stage !== 4 && state.stage !== 5) return false;
      if (!weld) return false;
      const p = engine.castPoint(x, y);
      const nearPlate = p.x >= 210 && p.x <= 790 && p.y >= 180 && p.y <= 370;
      if (!isTouch || nearPlate) {
        weld.wx = clamp(p.x, 244, 756);
        weld.wy = clamp(p.y, 209, 343);
      }
      return nearPlate;
    },
  });
  $('play').disabled = false;
  sync();
} catch (error) {
  console.error(error);
  fail();
}
