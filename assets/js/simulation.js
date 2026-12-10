import { createEngine } from './engine.js';
import { bindInput } from './input.js';
import { Sound } from './sound.js';
import { IDEAL, buildEvaluationReport } from './scoring.js';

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
const freshGear = () => ({ helmet: false, gloves: false, shirt: false, apron: false, boots: false });
const state = {
  stage: 0,
  equipped: freshGear(),
  trapsTried: new Set(),
  ppeScore: 100,
  thick: 3,
  dia: 2.6,
  amps: 100,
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
function hint(text) {
  clearTimeout(hintTimer);
  $('hint').textContent = text;
  hintTimer = setTimeout(() => ($('hint').textContent = ''), 1500);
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
function stage(n) {
  input?.clear();
  Sound.setArcSound(false);
  state.stage = n;
  $('arena').dataset.stage = n;
  for (const panel of document.querySelectorAll('[data-for]')) {
    panel.hidden = Number(panel.dataset.for) !== n;
  }
  $('station').textContent = [
    'BENGKEL VIRTUAL',
    'PERSIAPAN APD',
    'PANEL MESIN',
    'PENGELASAN',
    'HASIL LATIHAN',
    'BERSIHKAN LAS',
  ][n];
  Sound.machinePower(n === 2 && !state.paused);
  $('hint').textContent = '';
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
    };
    meter(0);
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
  guide();
}
function guide() {
  const r = IDEAL[state.thick], ok = state.amps >= r.minA && state.amps <= r.maxA;
  $('safe-amp').textContent = `Aman ${r.minA}–${r.maxA} A (ideal ${r.a} A, Ø ${r.d} mm). ` +
    (ok ? '✓ Arus aman' : state.amps < r.minA ? '⚠ Terlalu rendah' : '⚠ Terlalu tinggi');
  $('safe-amp').style.color = ok ? '#9fe0b8' : '#ff9d7d';
}
$('amps').oninput = (e) => setAmps(+e.target.value);
$('thick').onchange = (e) => {
  state.thick = +e.target.value;
  guide();
};
guide();
$('dia').onchange = (e) => (state.dia = +e.target.value);
$('start').onclick = () => stage(3);
$('repeat').onclick = () => stage(2);
$('see').onclick = () => stage(4);
let mode = 'chip';
function scrub(e) {
  if (state.stage !== 5 || state.paused || !e.buttons) return;
  const p = engine.castPoint(e.clientX, e.clientY);
  const done = engine.clean((p.x - 500) * 0.0029, mode);
  $('cleanText').textContent = (mode === 'chip' ? 'Ketok terak: ' : 'Sikat kawat: ') + Math.round(done * 100) + '%';
  if (mode === 'chip') Sound.click();
  if (done < 0.9) return;
  if (mode === 'chip') mode = 'brush';
  else $('see').disabled = false;
}
$('scene').addEventListener('pointerdown', scrub);
$('scene').addEventListener('pointermove', scrub);
$('home').onclick = () => stage(0);
function meter(value) {
  $('progress').style.width = value + '%';
  $('pct').textContent = value + '%';
}
function report() {
  const { finalScore, bars, stars } = buildEvaluationReport(state, weld);
  mode = 'chip';
  $('see').disabled = true;
  $('cleanText').textContent = 'Ketuk / geser di atas las untuk mengetok terak';
  stage(5);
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
}
function step(dt, now) {
  const v = input.read(),
    w = weld;
  w.wx = clamp(w.wx + v.x * 105 * dt, 244, 756);
  w.wy = clamp(w.wy + v.y * 70 * dt, 209, 343);
  const dx = w.wx - w.px,
    dy = w.wy - w.py,
    dist = Math.hypot(dx, dy),
    dev = Math.abs(w.wy - 276);
  const active = v.active && dev < 58;
  if (active) {
    if (!w.pointerDown) {
      engine.gap();
      navigator.vibrate?.(18);
    }
    w.speed = w.speed * 0.78 + (dist / dt) * 0.22;
    w.wristTilt = w.wristTilt * 0.85 + clamp(dx * 0.04, -1, 1) * 0.15;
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
    const k = w.wx * 0.16, weave = $('weave').value;
    const ox = weave === 'circle' ? Math.cos(k * 2) * 5 : 0,
      oy = weave === 'zig' ? Math.asin(Math.sin(k)) * 5 : weave === 'circle' ? Math.sin(k * 2) * 6 : 0;
    w.off = [ox, oy];
    engine.deposit(
      w.wx + ox,
      w.wy + oy,
      clamp(9.5 * Math.pow(w.idealSpeed / Math.max(w.speed, 28), 0.55), 3.6, 20),
      now,
      w.f > 1.25 && Math.random() < 0.04,
    );
    if (w.wx <= w.maxX + Math.max(18, dt * 180)) w.maxX = Math.max(w.maxX, w.wx);
    const progress = clamp((w.maxX - 260) / 480, 0, 1);
    meter(Math.round(progress * 100));
    w.rodLeft = 1 - progress * 0.76;
  } else {
    if (w.pointerDown) engine.gap();
    w.speed *= 0.88;
  }
  w.px = w.wx;
  w.py = w.wy;
  w.pointerDown = active;
  Sound.setArcSound(active, w.f);
  if (w.maxX >= 738) {
    meter(100);
    report();
  }
  const [vx, vy] = (active && w.off) || [0, 0];
  return { x: w.wx + vx, y: w.wy + vy, lift: active ? 0 : 7, active };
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
  const visual = state.stage === 3 ? step(dt, now) : null;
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
    ready: () => state.stage === 3 && !state.paused,
    orbit: (x, y) => engine.orbit(x, y),
    aim: (x, y) => {
      const p = engine.castPoint(x, y);
      weld.wx = clamp(p.x, 244, 756);
      weld.wy = clamp(p.y, 209, 343);
    },
  });
  $('play').disabled = false;
  sync();
} catch (error) {
  console.error(error);
  fail();
}
