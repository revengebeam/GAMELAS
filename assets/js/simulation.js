
(() => {
'use strict';

/* ============================================================================
   1. AUDIO ENGINE (Web Audio API — Procedural, Zero Dependencies)
============================================================================ */
const Sound = (() => {
  let ctx = null, muted = false, humNode = null, humGain = null, arcNode = null, arcGain = null;
  function ensure() {
    if (muted) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }
  function tone(freq, dur, type='sine', vol=0.12, slideTo=null) {
    const c = ensure(); if (!c) return;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, c.currentTime);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
    g.gain.setValueAtTime(vol, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    o.connect(g); g.connect(c.destination);
    o.start(); o.stop(c.currentTime + dur);
  }
  function equip() { tone(520, 0.09, 'triangle', 0.14, 780); setTimeout(() => tone(880, 0.12, 'sine', 0.12), 70); }
  function error() { tone(190, 0.18, 'sawtooth', 0.11, 130); setTimeout(() => tone(140, 0.22, 'sawtooth', 0.11, 100), 120); }
  function click() { tone(420, 0.04, 'square', 0.05); }
  function fanfare() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.2, 'triangle', 0.12), i * 95)); }
  function machinePower(on) {
    const c = on ? ensure() : ctx; if (!c) return;
    if (on) {
      tone(110, 0.25, 'sawtooth', 0.075, 220);
      if (humNode) return;
      humNode = c.createOscillator();
      humGain = c.createGain();
      humNode.type = 'sawtooth';
      humNode.frequency.value = 58;
      const filter = c.createBiquadFilter();
      filter.type = 'lowpass'; filter.frequency.value = 175;
      humGain.gain.value = 0.028;
      humNode.connect(filter); filter.connect(humGain); humGain.connect(c.destination);
      humNode.start();
    } else if (humNode) {
      try { humNode.stop(); } catch {}
      humNode = null; humGain = null;
    }
  }
  function setArcSound(active, intensity=1) {
    if (muted || !active) {
      if (arcGain && ctx) arcGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.04);
      return;
    }
    const c = ensure(); if (!c) return;
    if (!arcNode) {
      const bufSize = c.sampleRate * 1.5;
      const buf = c.createBuffer(1, bufSize, c.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        const crackle = Math.random() < 0.06 ? (Math.random() * 2 - 1) * 1.35 : (Math.random() * 2 - 1) * 0.42;
        data[i] = Math.max(-1, Math.min(1, crackle));
      }
      arcNode = c.createBufferSource();
      arcNode.buffer = buf; arcNode.loop = true;
      const bp = c.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.value = 1450; bp.Q.value = 0.7;
      arcGain = c.createGain(); arcGain.gain.value = 0.0001;
      arcNode.connect(bp); bp.connect(arcGain); arcGain.connect(c.destination);
      arcNode.start();
    }
    arcGain.gain.setTargetAtTime(Math.min(0.16, 0.08 * intensity), c.currentTime, 0.03);
  }
  function toggleMute() {
    muted = !muted;
    if (muted) { machinePower(false); setArcSound(false); }
    return muted;
  }
  return { equip, error, click, fanfare, machinePower, setArcSound, toggleMute };
})();

/* ============================================================================
   2. CORE DATA, STATE & DPR CANVAS HELPER
============================================================================ */
const PPE_DATA = [
  { id:'helmet', name:'Helm Las (Shade 10–13)', icon:'🪖', slot:'Kepala', zone:'head', ok:true, col:'left',
    edu:'Melindungi mata dan wajah dari radiasi sinar UV/IR busur las (mencegah "mata kilat"/fotokeratitis) serta percikan terak panas.' },
  { id:'gloves', name:'Sarung Tangan Kulit', icon:'🧤', slot:'Tangan', zone:'hands', ok:true, col:'left',
    edu:'Kulit tebal tahan panas, percikan logam cair, dan memberi isolasi listrik tambahan saat memegang holder elektroda.' },
  { id:'apron', name:'Apron Kulit', icon:'🦺', slot:'Badan Depan', zone:'torso', ok:true, col:'left',
    edu:'Melindungi dada, perut, dan paha dari percikan spatter bersuhu >1500°C dan radiasi panas langsung.' },
  { id:'boots', name:'Sepatu Safety', icon:'🥾', slot:'Kaki', zone:'feet', ok:true, col:'left',
    edu:'Dilengkapi pelindung baja (steel toe) dan sol tahan panas/listrik untuk melindungi kaki dari kejatuhan plat besi atau terak panas.' },
  { id:'shirt', name:'Baju Lengan Panjang Katun', icon:'👕', slot:'Tubuh & Lengan', zone:'torso', ok:true, col:'right',
    edu:'Katun tebal tidak mudah meleleh saat terkena percikan, dan lengan panjang melindungi kulit lengan dari luka bakar sinar UV las.' },
  { id:'sunglasses', name:'Kacamata Hitam Biasa', icon:'🕶️', slot:'Jebakan (Kepala)', zone:'head', ok:false, col:'right',
    edu:'TIDAK AMAN! Kacamata hitam biasa tidak menyaring sinar UV/IR intens busur las dan tidak melindungi wajah dari percikan terak panas.' },
  { id:'nylon', name:'Jaket Nilon / Poliester', icon:'🧥', slot:'Jebakan (Badan)', zone:'torso', ok:false, col:'right',
    edu:'TIDAK AMAN! Bahan sintetis (nilon/poliester) sangat mudah meleleh bila terkena percikan las dan bisa menempel serta membakar kulit!' },
  { id:'sandals', name:'Sandal Jepit', icon:'🩴', slot:'Jebakan (Kaki)', zone:'feet', ok:false, col:'right',
    edu:'TIDAK AMAN! Kaki terbuka sangat berisiko terkena percikan logam cair, terak panas, kejatuhan besi, dan bahaya sengatan listrik.' }
];

const IDEAL = {
  2: { a: 70, minA: 55, maxA: 85, d: 2.0 },
  3: { a: 100, minA: 85, maxA: 115, d: 2.6 },
  6: { a: 130, minA: 115, maxA: 155, d: 3.2 }
};

const state = {
  stage: 1,
  equipped: { helmet:false, gloves:false, apron:false, boots:false, shirt:false },
  trapsTried: new Set(),
  ppeMistakes: 0,
  ppeScore: 100,
  safetyVerified: false,
  selectedItemId: null,
  trapFlash: null,
  equipAnim: null,
  equipParticles: [],
  thumbsUpUntil: 0,
  scanAnimStart: 0,

  thick: 3,
  dia: 2.6,
  amps: 100
};

const $ = id => document.getElementById(id);
let engine = null;
let visual = null;

function prepCanvas(cv, logW, logH) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const tw = Math.round(logW * dpr), th = Math.round(logH * dpr);
  if (cv.width !== tw || cv.height !== th) { cv.width = tw; cv.height = th; }
  const ctx = cv.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
function easeInOut(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }

function setStage(n) {
  state.stage = n;
  [1, 2, 3, 4].forEach(i => {
    $('sec' + i).classList.toggle('hide', i !== n);
    const pill = $('st' + i);
    pill.classList.toggle('active', i === n);
    pill.classList.toggle('done', i < n);
  });
  $('overallPctText').textContent = `Tahap ${n}/4`;
  $('overallFill').style.width = `${n * 25}%`;
  Sound.machinePower(n === 2);
  if (n !== 3) Sound.setArcSound(false);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

$('btnMute').onclick = () => {
  const m = Sound.toggleMute();
  $('btnMute').firstElementChild.style.setProperty('mask-image', m ? "url('assets/icons/volume-x.svg')" : "url('assets/icons/volume-2.svg')");
  $('btnMute').setAttribute('aria-label', m ? 'Aktifkan suara' : 'Matikan suara');
  $('btnMute').title = $('btnMute').getAttribute('aria-label');
  if (!m && state.stage === 2) Sound.machinePower(true);
};

/* ============================================================================
   3. 2.5D WORKER CHARACTER RENDERER (Front Locker & Wide Workshop)
============================================================================ */
function drawWorkerFront(ctx, cx, baseY, t, opts = {}) {
  const {
    equipped = state.equipped,
    reachTarget = null,
    thumbsUp = false,
    highlightZone = null,
    trapFlash = null,
    equipAnim = null
  } = opts;

  const breath = Math.sin(t * 2.4) * 2.1;
  const sway = Math.sin(t * 1.25) * 1.6;
  const headNod = Math.sin(t * 1.7) * 0.04;
  const blink = (t % 4.2) > 4.02;

  // Floor contact shadow
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.46)';
  ctx.beginPath(); ctx.ellipse(cx, baseY + 4, 56, 12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  const hipY = baseY - 108 + breath * 0.35;
  const shoulderY = hipY - 94 + breath;
  const headY = shoulderY - 35;
  const headX = cx + sway * 0.6;

  const pop = (zone) => {
    if (!equipAnim || equipAnim.zone !== zone) return 1;
    const dt = (performance.now() - equipAnim.start) / 380;
    return dt >= 1 ? 1 : 1 + Math.sin(dt * Math.PI) * 0.16;
  };

  // --- LEGS ---
  const lFootX = cx - 25, rFootX = cx + 25, footY = baseY - 4;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const legGrad = ctx.createLinearGradient(cx - 25, hipY, cx + 25, footY);
  legGrad.addColorStop(0, equipped.shirt ? '#1e354d' : '#495057');
  legGrad.addColorStop(1, equipped.shirt ? '#152536' : '#343a40');
  ctx.strokeStyle = legGrad;
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.moveTo(cx - 13, hipY); ctx.lineTo(cx - 19, hipY + 52); ctx.lineTo(lFootX, footY - 12);
  ctx.moveTo(cx + 13, hipY); ctx.lineTo(cx + 19, hipY + 52); ctx.lineTo(rFootX, footY - 12);
  ctx.stroke();

  // --- FEET / BOOTS ---
  const drawBoot = (fx, dir) => {
    ctx.save();
    ctx.translate(fx, footY);
    const s = pop('feet'); ctx.scale(s, s);
    if (trapFlash && trapFlash.zone === 'feet') {
      ctx.fillStyle = '#ef4444';
      ctx.beginPath(); ctx.roundRect(-15, -8, 32, 10, 4); ctx.fill();
      ctx.strokeStyle = '#ffd43b'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-4, -8); ctx.lineTo(4, -16); ctx.lineTo(12, -8); ctx.stroke();
    } else if (equipped.boots) {
      const bg = ctx.createLinearGradient(0, -24, 0, 2);
      bg.addColorStop(0, '#5a381e'); bg.addColorStop(1, '#2b190c');
      ctx.fillStyle = bg;
      ctx.beginPath(); ctx.roundRect(dir < 0 ? -25 : -13, -25, 38, 27, 7); ctx.fill();
      ctx.fillStyle = '#14171d'; ctx.fillRect(dir < 0 ? -26 : -14, -4, 40, 7);
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath(); ctx.arc(dir < 0 ? -17 : 17, -11, 7.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ffd43b'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-5, -19); ctx.lineTo(6, -19); ctx.stroke();
    } else {
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath(); ctx.ellipse(dir * 3, -5, 13, 7, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  };
  drawBoot(lFootX, -1);
  drawBoot(rFootX, 1);

  // --- TORSO ---
  ctx.save();
  const tGrad = ctx.createLinearGradient(cx - 30, shoulderY, cx + 30, hipY);
  if (equipped.shirt) { tGrad.addColorStop(0, '#366596'); tGrad.addColorStop(1, '#1d3b59'); }
  else { tGrad.addColorStop(0, '#94a3b8'); tGrad.addColorStop(1, '#64748b'); }
  ctx.fillStyle = tGrad;
  ctx.beginPath();
  ctx.moveTo(cx - 30 + sway, shoulderY);
  ctx.lineTo(cx + 30 + sway, shoulderY);
  ctx.lineTo(cx + 23, hipY + 9);
  ctx.lineTo(cx - 23, hipY + 9);
  ctx.closePath();
  ctx.fill();

  if (equipped.shirt) {
    ctx.strokeStyle = '#162d45'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#4d88c4';
    ctx.beginPath();
    ctx.moveTo(cx - 13 + sway, shoulderY);
    ctx.lineTo(cx + sway, shoulderY + 15);
    ctx.lineTo(cx + 13 + sway, shoulderY);
    ctx.closePath(); ctx.fill();
    // Center seam buttons
    ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(cx + sway, shoulderY + 15); ctx.lineTo(cx + sway * 0.4, hipY + 6); ctx.stroke();
  }

  if (trapFlash && trapFlash.zone === 'torso') {
    ctx.fillStyle = 'rgba(239, 68, 68, 0.78)';
    ctx.beginPath(); ctx.roundRect(cx - 32 + sway, shoulderY - 2, 64, 100, 10); ctx.fill();
    ctx.fillStyle = '#fde047'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('🔥 MELELEH!', cx + sway, shoulderY + 52);
  }

  if (equipped.apron) {
    ctx.save();
    ctx.translate(cx + sway * 0.5, shoulderY + 14);
    const s = pop('torso'); ctx.scale(s, s);
    const ag = ctx.createLinearGradient(-24, 0, 24, 106);
    ag.addColorStop(0, '#a3521b'); ag.addColorStop(1, '#662f0b');
    ctx.fillStyle = ag;
    ctx.strokeStyle = '#472006'; ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-22, 0); ctx.lineTo(22, 0); ctx.lineTo(27, 105); ctx.lineTo(-27, 105);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-15, 0); ctx.lineTo(-10, -14); ctx.moveTo(15, 0); ctx.lineTo(10, -14); ctx.stroke();
    ctx.fillStyle = '#5c2908'; ctx.fillRect(-14, 30, 28, 22);
    ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 1.4; ctx.strokeRect(-14, 30, 28, 22);
    // Brass rivets
    ctx.fillStyle = '#ffd43b';
    [[-17, 6], [17, 6], [-12, 33], [12, 33]].forEach(([rx, ry]) => {
      ctx.beginPath(); ctx.arc(rx, ry, 2, 0, Math.PI * 2); ctx.fill();
    });
    ctx.restore();
  }
  ctx.restore();

  // --- ARMS & HANDS ---
  const lSh = { x: cx - 28 + sway, y: shoulderY + 7 };
  const rSh = { x: cx + 28 + sway, y: shoulderY + 7 };
  let lEl = { x: cx - 50, y: shoulderY + 48 + Math.sin(t * 2.4) * 2 };
  let lHa = { x: cx - 56, y: hipY - 3 + Math.cos(t * 2) * 3 };
  let rEl = { x: cx + 50, y: shoulderY + 48 + Math.sin(t * 2.4) * 2 };
  let rHa = { x: cx + 56, y: hipY - 3 + Math.cos(t * 2) * 3 };

  if (reachTarget === 'left') {
    lEl = { x: cx - 70, y: shoulderY + 18 };
    lHa = { x: cx - 108, y: shoulderY - 4 + Math.sin(t * 6) * 4 };
  } else if (reachTarget === 'right') {
    rEl = { x: cx + 70, y: shoulderY + 18 };
    rHa = { x: cx + 108, y: shoulderY - 4 + Math.sin(t * 6) * 4 };
  }
  if (thumbsUp) {
    rEl = { x: cx + 60, y: shoulderY + 12 };
    rHa = { x: cx + 78, y: shoulderY - 34 + Math.sin(t * 7) * 4 };
    lEl = { x: cx - 46, y: shoulderY + 34 };
    lHa = { x: cx - 42, y: hipY - 8 };
  }

  const drawArm = (sh, el, ha, isRight) => {
    ctx.strokeStyle = equipped.shirt ? '#29527a' : '#94a3b8';
    ctx.lineWidth = equipped.shirt ? 14 : 10;
    ctx.beginPath(); ctx.moveTo(sh.x, sh.y); ctx.lineTo(el.x, el.y); ctx.lineTo(ha.x, ha.y); ctx.stroke();

    ctx.save();
    ctx.translate(ha.x, ha.y);
    const s = pop('hands'); ctx.scale(s, s);
    if (equipped.gloves) {
      const gg = ctx.createLinearGradient(-11, -11, 11, 13);
      gg.addColorStop(0, '#d9822b'); gg.addColorStop(1, '#8c4a10');
      ctx.fillStyle = gg; ctx.strokeStyle = '#522905'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(-12, -12, 24, 26, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffd43b'; ctx.fillRect(-10, 7, 20, 4);
    } else {
      ctx.fillStyle = '#f1c27d';
      ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill();
    }
    if (thumbsUp && isRight) {
      ctx.fillStyle = equipped.gloves ? '#e69138' : '#f1c27d';
      ctx.strokeStyle = '#522905'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.roundRect(-4, -27, 9, 18, 4); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  };
  drawArm(lSh, lEl, lHa, false);
  drawArm(rSh, rEl, rHa, true);

  // --- NECK & HEAD ---
  ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(cx + sway, shoulderY); ctx.lineTo(headX, headY + 18); ctx.stroke();

  ctx.save();
  ctx.translate(headX, headY);
  ctx.rotate(headNod);
  ctx.fillStyle = '#f8fafc'; ctx.strokeStyle = '#334155'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, 0, 24, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

  if (!equipped.helmet) {
    ctx.fillStyle = '#1e293b';
    if (blink) {
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(-12, -4); ctx.lineTo(-4, -4); ctx.moveTo(4, -4); ctx.lineTo(12, -4); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.arc(-8, -4, 3, 0, Math.PI * 2); ctx.arc(8, -4, 3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = '#475569'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, thumbsUp ? 4 : 5, thumbsUp ? 8 : 6, 0.18, Math.PI - 0.18);
    ctx.stroke();

    if (trapFlash && trapFlash.zone === 'head') {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-19, -11, 16, 10); ctx.fillRect(3, -11, 16, 10); ctx.fillRect(-3, -8, 6, 3);
      ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(0, -5, 29, 0, Math.PI * 2); ctx.stroke();
    }
  } else {
    const s = pop('head'); ctx.scale(s, s);
    const hg = ctx.createLinearGradient(-27, -29, 27, 29);
    hg.addColorStop(0, '#333b4a'); hg.addColorStop(1, '#191e27');
    ctx.fillStyle = hg; ctx.strokeStyle = '#ff6b1a'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.roundRect(-27, -29, 54, 58, 14); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ff6b1a'; ctx.fillRect(-25, -8, 5, 22); ctx.fillRect(20, -8, 5, 22);
    ctx.fillStyle = '#071b14'; ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(-18, -14, 36, 20, 4); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(56,189,248,0.5)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-13, -10); ctx.lineTo(-4, 2); ctx.stroke();
  }
  ctx.restore();

  if (highlightZone) {
    const zones = {
      head:  { x: headX, y: headY, r: 38, lbl: 'KEPALA' },
      torso: { x: cx + sway * 0.5, y: shoulderY + 48, r: 54, lbl: 'BADAN' },
      hands: { x: cx, y: hipY - 3, r: 70, lbl: 'TANGAN' },
      feet:  { x: cx, y: footY - 12, r: 46, lbl: 'KAKI' }
    };
    const z = zones[highlightZone];
    if (z) {
      ctx.save();
      ctx.strokeStyle = '#ffd43b'; ctx.lineWidth = 3; ctx.setLineDash([7, 5]);
      ctx.beginPath(); ctx.arc(z.x, z.y, z.r + Math.sin(t * 7) * 3, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(255,212,59,0.12)'; ctx.fill();
      ctx.fillStyle = '#ffd43b'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('LEPAS DI ' + z.lbl, z.x, z.y - z.r - 8);
      ctx.restore();
    }
  }

  return {
    head:  { x: headX, y: headY, r: 48 },
    torso: { x: cx, y: shoulderY + 48, r: 64 },
    hands: { x: cx, y: hipY - 3, r: 80 },
    feet:  { x: cx, y: footY - 14, r: 58 }
  };
}

/* ============================================================================
   4. STAGE 1: PPE INTERACTIVE DRAG-AND-DROP & TAP SYSTEM
============================================================================ */
let ppeHitboxes = {};
let hoverZone = null;

function renderPpeCards() {
  const left = $('ppeLeft'), right = $('ppeRight');
  left.innerHTML = ''; right.innerHTML = '';

  PPE_DATA.forEach(item => {
    const isEquipped = item.ok && state.equipped[item.id];
    const isTrapCaught = !item.ok && state.trapsTried.has(item.id);
    const isSel = state.selectedItemId === item.id;

    const card = document.createElement('button');
    card.type='button'; card.setAttribute('aria-pressed', String(!!(isSel || isEquipped)));
    card.className = 'ppe-card' +
      (isEquipped ? ' equipped' : '') +
      (isTrapCaught ? ' trap-caught' : '') +
      (isSel ? ' selected' : '');
    card.dataset.id = item.id;

    const itemIcons={helmet:'venetian-mask',gloves:'hand',apron:'shield',boots:'footprints',shirt:'shirt',sunglasses:'glasses',nylon:'shirt',sandals:'footprints'};
    const statusTxt = isEquipped ? 'Terpasang ✓' : isTrapCaught ? 'Tidak Aman ✕' : isSel ? 'Dipilih' : 'Pilih';
    card.innerHTML = `
      <div class="ppe-icon"><i class="icon" style="mask-image:url('assets/icons/${itemIcons[item.id]}.svg')"></i></div>
      <div class="ppe-info">
        <div class="ppe-name">${item.name}</div>
        <div class="ppe-slot">Area: ${item.slot}</div>
      </div>
      <span class="ppe-status">${statusTxt}</span>
    `;
    card.addEventListener('click', e => { if(e.detail===0) { if(state.selectedItemId===item.id)tryEquipItem(item,item.zone); else {state.selectedItemId=item.id;renderPpeCards();} } });
    card.addEventListener('pointerdown', e => startPpePointer(e, item));
    (item.col === 'left' ? left : right).appendChild(card);
  });

  const count = Object.values(state.equipped).filter(Boolean).length;
  $('ppeCountBadge').textContent = `${count} / 5 Terpasang`;
  $('ppeCountBadge').className = 'badge ' + (count === 5 ? 'ok' : 'warn');
  $('globalPpeScore').textContent = `APD: ${count}/5`;
  $('ppeScoreBadge').textContent = `Skor APD: ${state.ppeScore}`;
  $('btnCheckSafety').disabled = count < 5;
  $('btnCheckSafety').classList.toggle('hide',state.safetyVerified);
  const selected=PPE_DATA.find(item=>item.id===state.selectedItemId);
  document.querySelectorAll('.body-point').forEach(el=>el.classList.toggle('target',selected?.zone===el.dataset.zone));
}

function showEdu(title, text, mode = '') {
  const box = $('ppeEduBox');
  box.className = 'ppe-edu-box' + (mode ? ' ' + mode : '');
  $('ppeEduTitle').textContent = title;
  $('ppeEduText').textContent = text;
}

function tryEquipItem(item, droppedZone = null) {
  if (item.ok && state.equipped[item.id]) return;

  if (droppedZone && droppedZone !== item.zone) {
    Sound.error();
    const zoneNames = { head:'kepala', torso:'badan/dada', hands:'tangan', feet:'kaki' };
    showEdu('Posisi Pemasangan Tidak Sesuai', `${item.name} dipasang pada ${zoneNames[item.zone]}, bukan ${zoneNames[droppedZone]}.`, 'bad');
    return;
  }

  if (!item.ok) {
    Sound.error();
    if (!state.trapsTried.has(item.id)) {
      state.trapsTried.add(item.id);
      state.ppeMistakes++;
      state.ppeScore = Math.max(40, 100 - state.ppeMistakes * 15);
    }
    state.trapFlash = { zone: item.zone, until: performance.now() + 1300 };
    state.selectedItemId = null;
    const stage = $('ppeDropStage');
    stage.classList.remove('shake'); void stage.offsetWidth; stage.classList.add('shake');
    showEdu(`⚠️ Peringatan Bahaya: ${item.name}`, item.edu + ' Silakan pilih APD standar yang aman.', 'bad');
    renderPpeCards();
    return;
  }

  state.equipped[item.id] = true;
  state.selectedItemId = null;
  state.equipAnim = { zone: item.zone, start: performance.now() };
  const hb = ppeHitboxes[item.zone];
  if (!engine && hb) {
    for (let k = 0; k < 14; k++) {
      const a = (Math.PI * 2 * k) / 14;
      state.equipParticles.push({ x: hb.x, y: hb.y, vx: Math.cos(a) * 110, vy: Math.sin(a) * 110, life: 0.45 });
    }
  }
  Sound.equip();
  showEdu(`✅ ${item.name} Terpasang!`, item.edu, 'ok');
  renderPpeCards();

  if (Object.values(state.equipped).every(Boolean)) {
    $('ppeHint').textContent = 'Semua APD terpasang! Klik "PERIKSA KESELAMATAN" untuk verifikasi.';
  }
}

function getCanvasLogicalPt(canvas, logW, logH, clientX, clientY) {
  const r = canvas.getBoundingClientRect();
  return {
    x: (clientX - r.left) * (logW / r.width),
    y: (clientY - r.top) * (logH / r.height),
    inside: clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom
  };
}

function findZoneAt(pt) {
  if (!pt.inside) return null;
  if (engine) return engine.zoneAt(pt);
  let best = null, bestD = Infinity;
  for (const [z, box] of Object.entries(ppeHitboxes)) {
    const d = Math.hypot(pt.x - box.x, pt.y - box.y);
    if (d <= box.r && d < bestD) { best = z; bestD = d; }
  }
  return best;
}

function startPpePointer(e, item) {
  if (item.ok && state.equipped[item.id]) return;
  e.preventDefault();
  const startX = e.clientX, startY = e.clientY;
  let dragging = false, ghost = null;

  const onMove = ev => {
    const dist = Math.hypot(ev.clientX - startX, ev.clientY - startY);
    if (!dragging && dist > 7) {
      dragging = true;
      state.selectedItemId = item.id;
      ghost = document.createElement('div');
      ghost.className = 'drag-ghost';
      ghost.innerHTML = `<span style="font-size:20px">${item.icon}</span><span>${item.name}</span>`;
      document.body.appendChild(ghost);
      $('ppeDropStage').classList.add('drag-over');
    }
    if (dragging && ghost) {
      ghost.style.left = ev.clientX + 'px';
      ghost.style.top = ev.clientY + 'px';
      hoverZone = findZoneAt(getCanvasLogicalPt($('ppeCanvas'), 460, 395, ev.clientX, ev.clientY));
    }
  };

  const onUp = ev => {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onUp);
    $('ppeDropStage').classList.remove('drag-over');
    if (ghost) { ghost.remove(); ghost = null; }

    if(ev.type==='pointercancel')return;
    if (dragging) {
      const pt = getCanvasLogicalPt($('ppeCanvas'), 460, 395, ev.clientX, ev.clientY);
      const z = findZoneAt(pt);
      hoverZone = null;
      if (z) tryEquipItem(item, z);
      else if (pt.inside && !engine) tryEquipItem(item, item.zone);
    } else {
      Sound.click();
      if (state.selectedItemId === item.id) {
        tryEquipItem(item, item.zone);
      } else {
        state.selectedItemId = item.id;
        showEdu(`${item.icon} ${item.name} dipilih`, `Ketuk bagian ${item.slot} pada karakter pekerja (atau ketuk item ini sekali lagi) untuk memasang. ${item.edu}`);
        renderPpeCards();
      }
    }
  };

  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
}

$('ppeCanvas').addEventListener('pointerdown', e => {
  if (!state.selectedItemId) return;
  const item = PPE_DATA.find(x => x.id === state.selectedItemId);
  if (!item) return;
  const z = findZoneAt(getCanvasLogicalPt($('ppeCanvas'), 460, 395, e.clientX, e.clientY));
  if (z) tryEquipItem(item, z);
});

$('btnCheckSafety').onclick = () => {
  if (!Object.values(state.equipped).every(Boolean)) return;
  state.safetyVerified = true;
  state.scanAnimStart = performance.now();
  state.thumbsUpUntil = performance.now() + 4500;
  Sound.fanfare();
  showEdu('✅ Pemeriksaan K3 Lulus!', 'APD lengkap! Kamu siap melanjutkan persiapan pengelasan.', 'ok');
  $('ppeHint').textContent = 'APD lengkap! Kamu siap melanjutkan persiapan pengelasan.';
  $('btnToMachine').classList.remove('hide');
  $('btnCheckSafety').classList.add('hide');
};

$('btnToMachine').onclick = () => { setStage(2); updateMachineUI(); };

function renderStage1(now, dt) {
  const ctx = prepCanvas($('ppeCanvas'), 460, 395);
  const t = now / 1000;
  ctx.clearRect(0, 0, 460, 395);

  const bg = ctx.createLinearGradient(0, 0, 0, 395);
  bg.addColorStop(0, '#182233'); bg.addColorStop(0.75, '#0f141f'); bg.addColorStop(1, '#1e2736');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, 460, 395);

  // Locker bay details
  ctx.fillStyle = '#131b29';
  ctx.fillRect(22, 46, 68, 278); ctx.fillRect(370, 46, 68, 278);
  ctx.strokeStyle = '#283548'; ctx.lineWidth = 2;
  ctx.strokeRect(22, 46, 68, 278); ctx.strokeRect(370, 46, 68, 278);

  // Safety floor & hazard stripe
  ctx.fillStyle = '#212936'; ctx.fillRect(0, 326, 460, 69);
  ctx.fillStyle = '#ffd43b';
  for (let x = -20; x < 460; x += 48) {
    ctx.beginPath(); ctx.moveTo(x, 326); ctx.lineTo(x + 22, 326); ctx.lineTo(x + 8, 338); ctx.lineTo(x - 14, 338); ctx.closePath(); ctx.fill();
  }

  const lg = ctx.createRadialGradient(230, 14, 8, 230, 145, 225);
  lg.addColorStop(0, 'rgba(255,214,135,0.18)'); lg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = lg; ctx.fillRect(0, 0, 460, 395);

  const selItem = state.selectedItemId ? PPE_DATA.find(x => x.id === state.selectedItemId) : null;
  ppeHitboxes = drawWorkerFront(ctx, 230, 344, t, {
    equipped: state.equipped,
    reachTarget: selItem ? selItem.col : null,
    thumbsUp: now < state.thumbsUpUntil,
    highlightZone: hoverZone || (selItem ? selItem.zone : null),
    trapFlash: state.trapFlash && now < state.trapFlash.until ? state.trapFlash : null,
    equipAnim: state.equipAnim
  });

  state.equipParticles = state.equipParticles.filter(p => (p.life -= dt) > 0);
  state.equipParticles.forEach(p => {
    p.x += p.vx * dt; p.y += p.vy * dt;
    ctx.fillStyle = `rgba(134,239,172,${p.life * 2.1})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
  });

  if (state.scanAnimStart && now - state.scanAnimStart < 900) {
    const p = (now - state.scanAnimStart) / 900;
    const sy = 44 + p * 296;
    ctx.strokeStyle = 'rgba(34,197,94,0.85)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(95, sy); ctx.lineTo(365, sy); ctx.stroke();
  }
}

/* ============================================================================
   5. STAGE 2: WELDING MACHINE SETUP & LIVE TECHNICAL PREVIEW
============================================================================ */
function updateMachineUI() {
  $('badgeThick').textContent = state.thick + ' mm';
  $('badgeDia').textContent = state.dia.toFixed(1) + ' mm';
  $('ampDigital').textContent = state.amps + ' A';
  $('ampSlider').value = state.amps;

  const ratio = (state.amps - 40) / 160;
  $('ampKnobPtr').style.transform = `rotate(${-135 + ratio * 270}deg)`;

  const i = IDEAL[state.thick], f = state.amps / i.a, diaDiff = state.dia - i.d;
  let cls = 'ok', headline = '✅ Parameter Kalibrasi Optimal';
  const lines = [];

  if (diaDiff > 0.1) {
    cls = 'warn';
    lines.push(`<b>Elektroda terlalu besar (${state.dia.toFixed(1)} mm untuk plat ${state.thick} mm):</b> Panas berlebih berisiko menembus plat tipis.`);
  } else if (diaDiff < -0.1) {
    cls = 'warn';
    lines.push(`<b>Elektroda terlalu kecil (${state.dia.toFixed(1)} mm untuk plat ${state.thick} mm):</b> Laju pengisian logam rendah dan penetrasi kurang dalam.`);
  } else {
    lines.push(`<b>Diameter elektroda cocok:</b> E6013 Ø${state.dia.toFixed(1)} mm ideal untuk plat baja ${state.thick} mm.`);
  }

  if (f > 1.25) {
    cls = 'bad';
    headline = '🔥 Arus Terlalu Tinggi — Risiko Panas Berlebih & Plat Berlubang!';
    lines.push(`<b>Arus ${state.amps} A (rekomendasi ${i.minA}–${i.maxA} A):</b> Masukan panas berlebih membuat kawah las terlalu cair, menimbulkan <i>undercut</i>, percikan liar, dan plat bolong (<i>burn-through</i>).`);
  } else if (f < 0.8) {
    cls = 'bad';
    headline = '❄️ Arus Terlalu Rendah — Risiko Elektroda Lengket & Penetrasi Kurang!';
    lines.push(`<b>Arus ${state.amps} A (rekomendasi ${i.minA}–${i.maxA} A):</b> Energi busur lemah sehingga elektroda mudah menempel pada plat dan rigi tidak menyatu sempurna (<i>cold lap</i>).`);
  } else {
    lines.push(`<b>Arus ${state.amps} A stabil:</b> Mencairkan elektroda dan logam induk secara seimbang untuk penetrasi kuat.`);
  }

  $('techExplain').className = 'tech-box ' + cls;
  $('techExplain').innerHTML = `<div style="font-weight:800;margin-bottom:4px">${headline}</div><div>${lines.join('<br>')}</div>`;
}

$('thickBtns').addEventListener('click', e => {
  const btn = e.target.closest('.seg-btn'); if (!btn) return;
  Sound.click(); state.thick = +btn.dataset.v;
  [...$('thickBtns').children].forEach(b => b.classList.toggle('sel', b === btn));
  updateMachineUI();
});
$('diaBtns').addEventListener('click', e => {
  const btn = e.target.closest('.seg-btn'); if (!btn) return;
  Sound.click(); state.dia = +btn.dataset.v;
  [...$('diaBtns').children].forEach(b => b.classList.toggle('sel', b === btn));
  updateMachineUI();
});
$('ampSlider').addEventListener('input', e => { state.amps = +e.target.value; updateMachineUI(); });
$('ampMinus').onclick = () => { Sound.click(); state.amps = Math.max(40, state.amps - 5); updateMachineUI(); };
$('ampPlus').onclick = () => { Sound.click(); state.amps = Math.min(200, state.amps + 5); updateMachineUI(); };

(() => {
  const knob = $('ampKnob');
  knob.addEventListener('pointerdown', e => {
    e.preventDefault(); knob.setPointerCapture(e.pointerId);
    const startY = e.clientY, startA = state.amps;
    const onMove = ev => { state.amps = clamp(Math.round(startA + (startY - ev.clientY) * 0.9), 40, 200); updateMachineUI(); };
    const onUp = () => { knob.removeEventListener('pointermove', onMove); knob.removeEventListener('pointerup', onUp); knob.removeEventListener('pointercancel', onUp); };
    knob.addEventListener('pointermove', onMove); knob.addEventListener('pointerup', onUp); knob.addEventListener('pointercancel', onUp);
  });
})();

$('btnBackPpe').onclick = () => setStage(1);
$('btnStartWeld').onclick = () => { Sound.equip(); setStage(3); startCinematicWeld(); };

function renderStage2(now) {
  const t = now / 1000;
  if (!engine) {
  const ctx = prepCanvas($('machineCanvas'), 600, 320);
  ctx.clearRect(0, 0, 600, 320);

  ctx.fillStyle = '#0f1623'; ctx.fillRect(0, 0, 600, 320);
  ctx.fillStyle = '#1f293b'; ctx.fillRect(0, 240, 600, 80);
  ctx.fillStyle = '#334155'; ctx.fillRect(0, 236, 600, 6);

  // Machine 2.5D chassis
  const mx = 34, my = 54, mw = 218, mh = 184;
  ctx.fillStyle = '#c2410c'; ctx.beginPath(); ctx.roundRect(mx + 6, my + 4, mw, mh, 12); ctx.fill();
  const mg = ctx.createLinearGradient(mx, my, mx, my + mh);
  mg.addColorStop(0, '#ff7a29'); mg.addColorStop(1, '#d9480f');
  ctx.fillStyle = mg; ctx.beginPath(); ctx.roundRect(mx, my, mw, mh, 12); ctx.fill();
  ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.roundRect(mx + 12, my + 14, mw - 24, mh - 28, 8); ctx.fill();

  ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(mx + 56, my); ctx.lineTo(mx + 56, my - 14); ctx.lineTo(mx + mw - 56, my - 14); ctx.lineTo(mx + mw - 56, my); ctx.stroke();

  ctx.fillStyle = '#ffd43b'; ctx.font = 'bold 11px sans-serif';
  ctx.fillText('INVERTER SMAW-250 PRO', mx + 22, my + 32);

  // Power LED
  ctx.save();
  ctx.fillStyle = '#22c55e'; ctx.shadowColor = '#22c55e'; ctx.shadowBlur = 10 + Math.sin(t * 6) * 4;
  ctx.beginPath(); ctx.arc(mx + 182, my + 28, 6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // Digital readout
  ctx.fillStyle = '#05080d'; ctx.fillRect(mx + 22, my + 45, 112, 44);
  ctx.strokeStyle = '#334155'; ctx.lineWidth = 2; ctx.strokeRect(mx + 22, my + 45, 112, 44);
  ctx.fillStyle = '#ff8033'; ctx.font = 'bold 26px Consolas, monospace';
  ctx.fillText(String(state.amps).padStart(3, ' ') + 'A', mx + 34, my + 76);

  // Cooling fan
  const fx = mx + 165, fy = my + 116, fr = 30;
  ctx.fillStyle = '#090d14'; ctx.beginPath(); ctx.arc(fx, fy, fr, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.translate(fx, fy); ctx.rotate(t * (7.5 + state.amps * 0.03));
  ctx.fillStyle = '#64748b';
  for (let k = 0; k < 5; k++) {
    ctx.rotate((Math.PI * 2) / 5);
    ctx.beginPath(); ctx.ellipse(12, 0, 11, 4.5, 0.3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#ff6b1a'; ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = '#334155'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(fx, fy, fr, 0, Math.PI * 2); ctx.arc(fx, fy, fr * 0.58, 0, Math.PI * 2); ctx.stroke();

  // Terminals & Cables
  ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.arc(mx + 46, my + 148, 10, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#475569'; ctx.beginPath(); ctx.arc(mx + 92, my + 148, 10, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = 'bold 11px sans-serif';
  ctx.fillText('+', mx + 42, my + 152); ctx.fillText('−', mx + 88, my + 152);

  ctx.strokeStyle = '#0b0e14'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(mx + 92, my + 148); ctx.bezierCurveTo(160, 286, 290, 294, 358, 230); ctx.stroke();

  const plateH = state.thick === 2 ? 12 : state.thick === 3 ? 20 : 34;
  const plateY = 236 - plateH;
  const pg = ctx.createLinearGradient(340, plateY, 340, 236);
  pg.addColorStop(0, '#94a3b8'); pg.addColorStop(1, '#475569');
  ctx.fillStyle = pg; ctx.fillRect(340, plateY, 215, plateH);
  ctx.fillStyle = '#cbd5e1'; ctx.font = 'bold 12px sans-serif';
  ctx.fillText(`Plat Baja ${state.thick} mm`, 405, plateY - 9);
  ctx.fillStyle = '#d97706'; ctx.fillRect(336, plateY - 4, 24, plateH + 8);

  ctx.strokeStyle = '#b91c1c'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(mx + 46, my + 148); ctx.bezierCurveTo(85, 312, 480, 312, 502, 138); ctx.stroke();

  ctx.save();
  ctx.translate(496, 138); ctx.rotate(-0.55);
  ctx.fillStyle = '#ff6b1a'; ctx.beginPath(); ctx.roundRect(-8, -22, 16, 48, 5); ctx.fill();
  ctx.fillStyle = '#1e293b'; ctx.fillRect(-10, -24, 20, 14);
  const rodW = state.dia === 2.0 ? 3 : state.dia === 2.6 ? 4.5 : 6.2;
  ctx.fillStyle = '#cbd5e1'; ctx.fillRect(-rodW / 2, -92, rodW, 70);
  ctx.restore();
  ctx.fillStyle = '#ffd43b'; ctx.font = 'bold 11px sans-serif';
  ctx.fillText(`E6013 Ø${state.dia.toFixed(1)}mm`, 462, 62);

  }
  // Arc cross-section preview
  const px = prepCanvas($('arcPreviewCanvas'), 600, 170);
  px.fillStyle = '#090d15'; px.fillRect(0, 0, 600, 170);
  const ideal = IDEAL[state.thick], f = state.amps / ideal.a;
  const pTop = 104, pThick = state.thick === 2 ? 20 : state.thick === 3 ? 28 : 42;
  px.fillStyle = '#475569'; px.fillRect(60, pTop, 480, pThick);

  if (f > 1.25) {
    px.fillStyle = '#090d15';
    px.beginPath(); px.moveTo(276, pTop); px.lineTo(324, pTop); px.lineTo(314, pTop + pThick + 2); px.lineTo(286, pTop + pThick + 2); px.closePath(); px.fill();
    px.fillStyle = 'rgba(255,95,20,0.68)'; px.beginPath(); px.arc(300, pTop + pThick * 0.4, 28, 0, Math.PI * 2); px.fill();
    for (let s = 0; s < 8; s++) {
      px.fillStyle = '#ffd43b';
      px.fillRect(300 + Math.sin(t * 14 + s * 2.1) * 75, pTop - Math.abs(Math.cos(t * 11 + s)) * 55, 3, 3);
    }
    px.fillStyle = '#fca5a5'; px.font = 'bold 12.5px sans-serif';
    px.fillText('SIMULASI ARUS TERLALU TINGGI: Panas berlebih & plat berlubang (Burn-Through)!', 20, 26);
  } else if (f < 0.8) {
    px.fillStyle = '#94a3b8'; px.beginPath(); px.ellipse(300, pTop - 4, 24, 9, 0, 0, Math.PI * 2); px.fill();
    px.strokeStyle = '#ef4444'; px.lineWidth = 4;
    px.beginPath(); px.moveTo(300 + Math.sin(t * 25) * 1.5, pTop - 6); px.lineTo(348, 36); px.stroke();
    px.fillStyle = 'rgba(239,68,68,0.5)'; px.beginPath(); px.arc(300, pTop - 6, 12, 0, Math.PI * 2); px.fill();
    px.fillStyle = '#fde047'; px.font = 'bold 12.5px sans-serif';
    px.fillText('SIMULASI ARUS TERLALU RENDAH: Elektroda lengket & penetrasi dangkal (Cold Lap)!', 20, 26);
  } else {
    px.fillStyle = '#ff7b29'; px.beginPath(); px.ellipse(300, pTop + pThick * 0.35, 28, pThick * 0.45, 0, 0, Math.PI * 2); px.fill();
    px.fillStyle = '#cbd5e1'; px.beginPath(); px.ellipse(300, pTop - 2, 22, 7, 0, 0, Math.PI * 2); px.fill();
    const ag = px.createRadialGradient(300, pTop - 10, 2, 300, pTop - 10, 16 + Math.sin(t * 30) * 3);
    ag.addColorStop(0, '#fff'); ag.addColorStop(0.4, 'rgba(130,210,255,0.85)'); ag.addColorStop(1, 'rgba(255,140,0,0)');
    px.fillStyle = ag; px.fillRect(270, pTop - 38, 60, 56);
    px.strokeStyle = '#cbd5e1'; px.lineWidth = 4;
    px.beginPath(); px.moveTo(300, pTop - 14); px.lineTo(348, 36); px.stroke();
    px.fillStyle = '#86efac'; px.font = 'bold 12.5px sans-serif';
    px.fillText('SIMULASI ARUS OPTIMAL: Penetrasi menyatu sempurna dengan plat & busur stabil!', 20, 26);
  }
}

/* ============================================================================
   6. STAGE 3: 6-ACT CINEMATIC CAMERA + EXTREME CLOSE-UP TWO-HANDED RIG
============================================================================ */
const W_W = 900, W_H = 460;
const PLATE_X0 = 260, PLATE_X1 = 740, PLATE_Y = 276;

const beadCanvas = document.createElement('canvas');
beadCanvas.width = W_W * 2; beadCanvas.height = W_H * 2;
const beadCtx = beadCanvas.getContext('2d');
beadCtx.setTransform(2, 0, 0, 2, 0, 0);

let weld = null;

function startCinematicWeld() {
  const ideal = IDEAL[state.thick], f = state.amps / ideal.a;
  beadCtx.save();
  beadCtx.setTransform(1, 0, 0, 1, 0, 0);
  beadCtx.clearRect(0, 0, beadCanvas.width, beadCanvas.height);
  beadCtx.restore();

  weld = {
    phase: 'wide', // wide -> approach -> closeup -> active -> finishing
    phaseStart: performance.now(),
    cam: { x: 450, y: 230, zoom: 1.0 },
    targetCamX: 430,
    stickX: 135, stickY: 424, crouch: 0, walkCycle: 0,
    bodyAlpha: 1, handsAlpha: 0,
    pointerDown: false, lastClientX: null, lastClientY: null,
    wx: PLATE_X0, wy: PLATE_Y,
    px: PLATE_X0, py: PLATE_Y,
    f, idealSpeed: 105 * clamp(f, 0.65, 1.45), speed: 0,
    maxX: PLATE_X0, rodLeft: 1.0,
    samples: 0, offCount: 0, fastCount: 0, slowCount: 0, holes: 0,
    steadinessSum: 0, lastAngle: null, wristTilt: 0,
    sparks: [], smoke: [], hazGlows: [],
    coolGlow: 0, lastCoachAt: 0, running: true
  };

  $('weldParamTag').textContent = `Plat ${state.thick}mm • E6013 Ø${state.dia.toFixed(1)}mm • ${state.amps}A`;
  $('btnViewReport').classList.add('hide');
  $('sceneTag').textContent = 'ADEGAN 1 — WIDE SHOT';
  $('coachToast').className = 'coach-toast';
  $('coachToast').textContent = 'Pekerja bersiap mengenakan APD lengkap menuju meja las...';
  $('weldSubPrompt').textContent = 'Adegan 1: Memasuki area bengkel pengelasan...';
  resetHud();
}

$('btnReplayIntro').onclick = () => startCinematicWeld();

function resetHud() {
  $('hudSpeed').textContent = '–'; $('barSpeed').style.width = '0%';
  $('hudSteady').textContent = '100%'; $('barSteady').style.width = '100%';
  $('hudArc').textContent = 'Siap'; $('barArc').style.width = '100%';
  $('hudStraight').textContent = '100%'; $('barStraight').style.width = '100%';
  $('hudProg').textContent = '0%'; $('barProg').style.width = '0%';
}

function screenToWorld(clientX, clientY) {
  if(engine)return engine.castPoint(clientX,clientY);
  const cv = $('weldCanvas'), r = cv.getBoundingClientRect();
  const sx = (clientX - r.left) * (W_W / r.width);
  const sy = (clientY - r.top) * (W_H / r.height);
  const c = weld.cam;
  return { x: (sx - W_W / 2) / c.zoom + c.x, y: (sy - W_H / 2) / c.zoom + c.y };
}

$('weldCanvas').addEventListener('pointerdown', e => {
  if (!weld || weld.phase !== 'active' || !e.isPrimary) return;
  $('weldCanvas').setPointerCapture(e.pointerId);
  weld.lastClientX = e.clientX; weld.lastClientY = e.clientY;
  const w = screenToWorld(e.clientX, e.clientY);
  weld.pointerDown = true;
  weld.wx = w.x; weld.wy = w.y;
  weld.px = w.x; weld.py = w.y;
});
$('weldCanvas').addEventListener('pointermove', e => {
  if (!weld || weld.phase !== 'active' || !e.isPrimary) return;
  weld.lastClientX = e.clientX; weld.lastClientY = e.clientY;
  const w = screenToWorld(e.clientX, e.clientY);
  weld.wx = w.x; weld.wy = w.y;
});
const endWeldPointer = () => {
  if (!weld) return;
  weld.pointerDown = false;
  engine?.gap();
  Sound.setArcSound(false);
};
$('weldCanvas').addEventListener('pointerup', endWeldPointer);
$('weldCanvas').addEventListener('pointercancel', endWeldPointer);

/* --- Wide Shot Character Renderer (Fades cleanly before Close-Up!) --- */
function drawWorkshopCharacter(ctx, x, y, crouch, walkPhase, tipX, tipY, alpha, arcGlow) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;

  const stride = Math.sin(walkPhase) * (1 - crouch) * 14;
  const legSpread = 18 + crouch * 14;
  const hipY = y - 92 + crouch * 40;
  const shY = hipY - 78 + crouch * 12;
  const headY = shY - 26;
  const leanX = crouch * 16;

  ctx.fillStyle = 'rgba(0,0,0,0.48)';
  ctx.beginPath(); ctx.ellipse(x, y + 6, 46 + crouch * 12, 12, 0, 0, Math.PI * 2); ctx.fill();

  ctx.strokeStyle = state.equipped.shirt ? '#1e354d' : '#475569';
  ctx.lineWidth = 14; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x - 12, hipY); ctx.lineTo(x - legSpread, y - 46 + crouch * 14); ctx.lineTo(x - legSpread, y + stride);
  ctx.moveTo(x + 12, hipY); ctx.lineTo(x + legSpread, y - 46 + crouch * 14); ctx.lineTo(x + legSpread, y - stride);
  ctx.stroke();

  [x - legSpread, x + legSpread].forEach((bx, idx) => {
    const by = y + (idx === 0 ? stride : -stride);
    ctx.fillStyle = state.equipped.boots ? '#4a2b13' : '#cbd5e1';
    ctx.beginPath(); ctx.roundRect(bx - 12, by - 12, 24, 16, 5); ctx.fill();
    if (state.equipped.boots) { ctx.fillStyle = '#ffd43b'; ctx.fillRect(bx - 9, by - 11, 18, 3); }
  });

  ctx.fillStyle = state.equipped.shirt ? '#29527a' : '#64748b';
  ctx.beginPath();
  ctx.moveTo(x - 27 + leanX, shY); ctx.lineTo(x + 27 + leanX, shY);
  ctx.lineTo(x + 21, hipY + 8); ctx.lineTo(x - 21, hipY + 8);
  ctx.closePath(); ctx.fill();

  if (state.equipped.apron) {
    ctx.strokeStyle = '#9c521b'; ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x - 20 + leanX, shY + 6); ctx.lineTo(x + 20, hipY - 14);
    ctx.moveTo(x + 20 + leanX, shY + 6); ctx.lineTo(x - 20, hipY - 14);
    ctx.stroke();
    ctx.fillStyle = '#8b4513'; ctx.fillRect(x - 21, hipY - 18, 42, 22);
  }

  // Left arm & Right arm reaching toward holder
  const lSh = { x: x - 25 + leanX, y: shY + 8 };
  const lHand = { x: tipX - 18, y: tipY - 34 };
  ctx.strokeStyle = state.equipped.shirt ? '#29527a' : '#94a3b8';
  ctx.lineWidth = 11;
  ctx.beginPath(); ctx.moveTo(lSh.x, lSh.y); ctx.lineTo((lSh.x + lHand.x) * 0.5 - 16, (lSh.y + lHand.y) * 0.5 + 14); ctx.lineTo(lHand.x, lHand.y); ctx.stroke();

  const rSh = { x: x + 25 + leanX, y: shY + 8 };
  const rHand = { x: tipX + 45, y: tipY - 48 };
  ctx.lineWidth = 12;
  ctx.beginPath(); ctx.moveTo(rSh.x, rSh.y); ctx.lineTo((rSh.x + rHand.x) * 0.5 + 16, (rSh.y + rHand.y) * 0.5 + 18); ctx.lineTo(rHand.x, rHand.y); ctx.stroke();

  // Wide-shot gloves, holder & electrode (fades out cleanly as close-up rig takes over)
  ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(tipX, tipY); ctx.lineTo(tipX + 34, tipY - 36); ctx.stroke();
  ctx.strokeStyle = '#ff6b1a'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(tipX + 34, tipY - 36); ctx.lineTo(tipX + 56, tipY - 56); ctx.stroke();
  ctx.fillStyle = state.equipped.gloves ? '#c87528' : '#f1c27d';
  ctx.beginPath(); ctx.arc(lHand.x, lHand.y, 7.5, 0, Math.PI * 2); ctx.arc(rHand.x, rHand.y, 8, 0, Math.PI * 2); ctx.fill();

  // Head + Helmet
  ctx.save();
  ctx.translate(x + leanX * 1.15, headY);
  if (state.equipped.helmet) {
    ctx.fillStyle = '#232a36'; ctx.strokeStyle = '#ff6b1a'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(0, 0, 25, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ff6b1a'; ctx.fillRect(-4, -24, 8, 42);
    if (arcGlow > 0) {
      ctx.strokeStyle = `rgba(160,225,255,${0.7 * arcGlow})`; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, 0, 26, -0.7, 0.9); ctx.stroke();
    }
  } else {
    ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();

  ctx.restore();
}

/* --- Detailed Leather Glove Drawing Helper (Articulated Fingers & Cuff) --- */
function drawDetailedGloveHand(ctx, palmX, palmY, angle, mirror = false, arcLight = 0) {
  ctx.save();
  ctx.translate(palmX, palmY);
  ctx.rotate(angle);
  if (mirror) ctx.scale(1, -1);

  const leather = state.equipped.gloves;
  const baseCol1 = leather ? '#d47c2a' : '#f1c27d';
  const baseCol2 = leather ? '#8c4912' : '#d6a060';
  const cuffCol  = leather ? '#70380a' : '#64748b';
  const sleeveCol = state.equipped.shirt ? '#274e75' : '#64748b';

  // Forearm cotton sleeve entering from rear
  ctx.fillStyle = sleeveCol;
  ctx.strokeStyle = '#14293d'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.roundRect(22, -13, 64, 26, 6); ctx.fill(); ctx.stroke();

  // Heavy Gauntlet Leather Cuff
  ctx.fillStyle = cuffCol; ctx.strokeStyle = '#3d1e04'; ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(10, -14); ctx.lineTo(34, -17); ctx.lineTo(34, 17); ctx.lineTo(10, 14);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  // Safety yellow piping on cuff
  if (leather) {
    ctx.strokeStyle = '#ffd43b'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(14, -13); ctx.lineTo(14, 13); ctx.stroke();
  }

  // Main Palm
  const pg = ctx.createLinearGradient(-14, -13, 14, 13);
  pg.addColorStop(0, baseCol1); pg.addColorStop(1, baseCol2);
  ctx.fillStyle = pg; ctx.strokeStyle = '#472204'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(-14, -12, 28, 24, 8); ctx.fill(); ctx.stroke();

  // Articulated 4 wrapped fingers gripping holder
  for (let i = 0; i < 4; i++) {
    const fy = -9 + i * 5.8;
    ctx.fillStyle = i % 2 === 0 ? baseCol1 : baseCol2;
    ctx.beginPath(); ctx.roundRect(-21, fy, 13, 5.4, 2.5); ctx.fill(); ctx.stroke();
  }

  // Thumb wrapping over top edge
  ctx.fillStyle = baseCol1;
  ctx.beginPath(); ctx.roundRect(-12, -16, 15, 7, 3.5); ctx.fill(); ctx.stroke();

  // Stitched seam highlights + arc reflection
  if (leather) {
    ctx.strokeStyle = 'rgba(255,212,59,0.35)'; ctx.lineWidth = 1; ctx.setLineDash([2, 2]);
    ctx.beginPath(); ctx.moveTo(-6, -9); ctx.lineTo(8, -9); ctx.stroke();
    ctx.setLineDash([]);
  }
  if (arcLight > 0) {
    ctx.strokeStyle = `rgba(175,225,255,${0.65 * arcLight})`; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-20, -10); ctx.lineTo(-10, -14); ctx.stroke();
  }

  ctx.restore();
}

/* --- Extreme Close-Up: Coordinated Two Hands + Holder + E6013 Electrode + Arc --- */
function drawCloseUpWeldingRig(ctx, tipX, tipY, rodRatio, activeArc, flicker, alpha, wristTilt, liftOffset = 0) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;

  const effTipY = tipY - liftOffset;
  const rodLen = 28 + 50 * rodRatio; // Compact realistic stick-out + rod length so holder stays cleanly in frame
  const rodAngle = -0.82 + wristTilt * 0.14; // Consistent ~47 deg drag angle
  const jawX = tipX + Math.cos(rodAngle) * rodLen;
  const jawY = effTipY + Math.sin(rodAngle) * rodLen;

  // --- 1. E6013 Flux-Coated Electrode ---
  const rodW = state.dia === 2.0 ? 2.8 : state.dia === 2.6 ? 4.0 : 5.2;
  ctx.lineCap = 'round';
  // Metallic core tip
  ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = rodW * 0.72;
  ctx.beginPath(); ctx.moveTo(tipX, effTipY); ctx.lineTo(tipX + Math.cos(rodAngle) * 5, effTipY + Math.sin(rodAngle) * 5); ctx.stroke();
  // Gray flux body
  ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = rodW;
  ctx.beginPath(); ctx.moveTo(tipX + Math.cos(rodAngle) * 4, effTipY + Math.sin(rodAngle) * 4); ctx.lineTo(jawX, jawY); ctx.stroke();
  // Glowing molten electrode tip when welding
  if (activeArc) {
    ctx.strokeStyle = '#ff922b'; ctx.lineWidth = rodW + 1.2;
    ctx.beginPath(); ctx.moveTo(tipX, effTipY); ctx.lineTo(tipX + Math.cos(rodAngle) * 7, effTipY + Math.sin(rodAngle) * 7); ctx.stroke();
  }

  // --- 2. Realistic Industrial Welding Holder ---
  const gripAngle = -0.64 + wristTilt * 0.18;
  const gripMidX = jawX + Math.cos(gripAngle) * 26;
  const gripMidY = jawY + Math.sin(gripAngle) * 26;
  const handleEndX = jawX + Math.cos(gripAngle) * 52;
  const handleEndY = jawY + Math.sin(gripAngle) * 52;

  // Heavy trailing electrode cable (smoothly curves down-right)
  ctx.strokeStyle = '#0f141c'; ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(handleEndX, handleEndY);
  ctx.bezierCurveTo(handleEndX + 28, handleEndY + 28, handleEndX + 24, handleEndY + 78, handleEndX + 60, handleEndY + 110);
  ctx.stroke();

  // Copper/Brass Holder Clamping Jaws
  ctx.strokeStyle = '#d97706'; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(jawX - Math.cos(gripAngle) * 5, jawY - Math.sin(gripAngle) * 5); ctx.lineTo(jawX + Math.cos(gripAngle) * 12, jawY + Math.sin(gripAngle) * 12); ctx.stroke();
  // Black Insulator Collar
  ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 13;
  ctx.beginPath(); ctx.moveTo(jawX + Math.cos(gripAngle) * 8, jawY + Math.sin(gripAngle) * 8); ctx.lineTo(jawX + Math.cos(gripAngle) * 18, jawY + Math.sin(gripAngle) * 18); ctx.stroke();
  // Orange Ribbed Insulated Grip
  ctx.strokeStyle = '#ff6b1a'; ctx.lineWidth = 12;
  ctx.beginPath(); ctx.moveTo(jawX + Math.cos(gripAngle) * 16, jawY + Math.sin(gripAngle) * 16); ctx.lineTo(handleEndX, handleEndY); ctx.stroke();

  // --- 3. Supporting Hand (Left Hand stabilizing wrist/forearm from left-below!) ---
  const supX = gripMidX - 36;
  const supY = gripMidY + 26;
  drawDetailedGloveHand(ctx, supX, supY, Math.PI + 0.42, true, flicker);

  // --- 4. Primary Hand (Right Hand firmly gripping the welding holder!) ---
  drawDetailedGloveHand(ctx, gripMidX + 4, gripMidY - 2, gripAngle, false, flicker);

  // --- 5. Electric Arc Plasma + Molten Weld Pool ---
  if (activeArc) {
    // Bright molten pool right at contact point
    const pg = ctx.createRadialGradient(tipX, tipY, 1, tipX, tipY, 14);
    pg.addColorStop(0, '#ffffff'); pg.addColorStop(0.45, '#ffd43b'); pg.addColorStop(1, 'rgba(255,107,26,0)');
    ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(tipX, tipY, 14, 0, Math.PI * 2); ctx.fill();

    // Intense blue-white electric arc flash
    const arcR = 54 + flicker * 26;
    const ag = ctx.createRadialGradient(tipX, (tipY + effTipY) * 0.5, 2, tipX, (tipY + effTipY) * 0.5, arcR);
    ag.addColorStop(0, 'rgba(255,255,255,0.98)');
    ag.addColorStop(0.18, 'rgba(135,215,255,0.88)');
    ag.addColorStop(0.45, 'rgba(255,160,40,0.4)');
    ag.addColorStop(1, 'rgba(255,80,0,0)');
    ctx.fillStyle = ag; ctx.beginPath(); ctx.arc(tipX, (tipY + effTipY) * 0.5, arcR, 0, Math.PI * 2); ctx.fill();
  }

  ctx.restore();
}

function updateLiveCoaching(now, speed, dev, lo, hi, sticking) {
  if (now - weld.lastCoachAt < 820) return;
  weld.lastCoachAt = now;
  const toast = $('coachToast');
  if (sticking && Math.random() < 0.55) {
    toast.className = 'coach-toast bad';
    toast.textContent = '⚡ Arus terlalu rendah! Elektroda lengket — jaga jarak busur tetap stabil.';
  } else if (weld.f > 1.25 && Math.random() < 0.45) {
    toast.className = 'coach-toast bad';
    toast.textContent = '🔥 Panas berlebih! Risiko undercut & plat berlubang — percepat sedikit tarikan.';
  } else if (dev > 14) {
    toast.className = 'coach-toast bad';
    toast.textContent = '🎯 Jalur melenceng! Arahkan ujung elektroda tetap di garis panduan kuning.';
  } else if (speed > hi) {
    toast.className = 'coach-toast bad';
    toast.textContent = '⚡ Gerakan terlalu cepat — rigi las menjadi sempit dan dangkal!';
  } else if (speed < lo && speed > 5) {
    toast.className = 'coach-toast bad';
    toast.textContent = '🐢 Gerakan terlalu lambat — logam cair menumpuk! Pertahankan kecepatan.';
  } else {
    const msgs = [
      '✨ Bagus! Jaga jarak busur tetap stabil (2–3 mm).',
      '👍 Sudut elektroda dan kestabilan kedua tangan sudah baik.',
      '🔥 Pertahankan gerakan konsisten lurus ke kanan!'
    ];
    toast.className = 'coach-toast ok';
    toast.textContent = msgs[Math.floor((now / 1200) % msgs.length)];
  }
}

function renderStage3(now, dt) {
  if (!weld || !weld.running) return;
  const elapsed = (now - weld.phaseStart) / 1000;
  let tipX = PLATE_X0, tipY = PLATE_Y, activeArc = false, liftOffset = 0;

  // --- 6-Act Cinematic State Machine ---
  if (weld.phase === 'wide') {
    const p = Math.min(1, elapsed / 2.2);
    const walkP = Math.min(1, p / 0.65);
    const crouchP = p > 0.65 ? easeInOut((p - 0.65) / 0.35) : 0;

    weld.stickX = 125 + easeInOut(walkP) * 110;
    weld.stickY = 432 - easeInOut(walkP) * 24;
    weld.walkCycle = walkP < 1 ? walkP * Math.PI * 6 : 0;
    weld.crouch = crouchP;
    weld.cam = { x: 450, y: 230, zoom: 1.0 };
    weld.bodyAlpha = 1; weld.handsAlpha = 0;
    tipX = (weld.stickX + 55) * (1 - crouchP) + (PLATE_X0 - 8) * crouchP;
    tipY = (weld.stickY - 95) * (1 - crouchP) + (PLATE_Y - 10) * crouchP;

    if (p >= 1) {
      weld.phase = 'approach'; weld.phaseStart = now;
      $('sceneTag').textContent = 'ADEGAN 2 — CINEMATIC APPROACH';
      $('coachToast').textContent = 'Kamera mendekati area kerja menuju tangan dan ujung elektroda...';
    }
  } else if (weld.phase === 'approach') {
    const p = easeInOut(Math.min(1, elapsed / 1.8));
    weld.crouch = 1;
    weld.cam.x = 450 + p * (430 - 450);
    weld.cam.y = 230 + p * (234 - 230);
    weld.cam.zoom = 1.0 + p * 0.92; // Smooth zoom 1.0 -> 1.92
    // Cross-fade full character OUT and hands-only close-up IN!
    weld.bodyAlpha = clamp(1 - (p - 0.35) / 0.45, 0, 1);
    weld.handsAlpha = easeInOut(clamp((p - 0.30) / 0.50, 0, 1));
    tipX = PLATE_X0; tipY = PLATE_Y; liftOffset = 10 * (1 - p);

    if (p >= 1) {
      weld.phase = 'closeup'; weld.phaseStart = now;
      weld.bodyAlpha = 0; weld.handsAlpha = 1;
      $('sceneTag').textContent = 'ADEGAN 3 — EXTREME CLOSE-UP';
      $('coachToast').className = 'coach-toast ok';
      $('coachToast').textContent = 'Fokus penuh pada kedua tangan, holder, dan sambungan plat. Bersiap mengelas...';
    }
  } else if (weld.phase === 'closeup') {
    weld.cam = { x: 430, y: 234, zoom: 1.92 };
    weld.bodyAlpha = 0; weld.handsAlpha = 1;
    tipX = PLATE_X0; tipY = PLATE_Y; liftOffset = 6;
    if (elapsed >= 0.7) {
      weld.phase = 'active'; weld.phaseStart = now;
      $('sceneTag').textContent = 'ADEGAN 4 — PENGELASAN INTERAKTIF';
      $('weldSubPrompt').textContent = 'Tahan di titik MULAI dan ikuti garis. Lepaskan untuk memusatkan kamera, lalu lanjutkan dari ujung rigi.';
      $('coachToast').className = 'coach-toast ok';
      $('coachToast').textContent = 'Tekan & tahan pada MULAI (kiri) lalu geser perlahan ke kanan!';
    }
  } else if (weld.phase === 'active') {
    weld.bodyAlpha = 0; weld.handsAlpha = 1;

    // Deadzone smooth horizontal camera tracking (zero pointer drift!)
    if (weld.pointerDown) {
      if (weld.wx > weld.cam.x + 95) weld.targetCamX = clamp(weld.wx - 95, 430, 590);
      else if (weld.wx < weld.cam.x - 140) weld.targetCamX = clamp(weld.wx + 140, 430, 590);
    }
    const oldCamX = weld.cam.x;
    weld.cam.x += (weld.targetCamX - weld.cam.x) * (1 - Math.exp(-6 * dt));
    // Re-sync pointer world position if camera shifted so pointer stays 1:1 locked to cursor/finger!
    if (!engine && weld.pointerDown && Math.abs(weld.cam.x - oldCamX) > 0.01 && weld.lastClientX !== null) {
      const w = screenToWorld(weld.lastClientX, weld.lastClientY);
      weld.wx = w.x; weld.wy = w.y;
    }

    tipX = weld.pointerDown ? weld.wx : Math.max(PLATE_X0, weld.maxX);
    tipY = weld.pointerDown ? weld.wy : PLATE_Y;
    liftOffset = weld.pointerDown ? 0 : 7;

    if (weld.pointerDown) {
      const dx = weld.wx - weld.px, dy = weld.wy - weld.py;
      const dist = Math.hypot(dx, dy);
      const instV = dist / dt;
      weld.speed = weld.speed * 0.78 + instV * 0.22;
      weld.wristTilt = weld.wristTilt * 0.85 + clamp(dx * 0.04, -1, 1) * 0.15;

      if (dist > 0.5) {
        const ang = Math.atan2(dy, dx);
        if (weld.lastAngle !== null) {
          const dAng = Math.abs(Math.atan2(Math.sin(ang - weld.lastAngle), Math.cos(ang - weld.lastAngle)));
          weld.steadinessSum += Math.min(1, dAng / 0.8);
        }
        weld.lastAngle = ang;
      }
      weld.px = weld.wx; weld.py = weld.wy;

      if (weld.wx >= PLATE_X0 - 16 && weld.wx <= PLATE_X1 + 16 && Math.abs(weld.wy - PLATE_Y) < 58) {
        activeArc = true;
        const dev = Math.abs(weld.wy - PLATE_Y);
        const lo = weld.idealSpeed * 0.6, hi = weld.idealSpeed * 1.45;
        const s = weld.speed;
        const sticking = weld.f < 0.8;

        weld.samples++;
        if (dev > 14) weld.offCount++;
        if (s > hi) weld.fastCount++;
        else if (s < lo) weld.slowCount++;

        // Bead rendering onto crisp 2x beadCanvas
        const w = clamp(9.5 * Math.pow(weld.idealSpeed / Math.max(s, 28), 0.55), 3.6, 20);
        const prevHoles=weld.holes;
        const grad = beadCtx.createRadialGradient(weld.wx, weld.wy, 0, weld.wx, weld.wy, w);
        grad.addColorStop(0, '#cbd5e1'); grad.addColorStop(0.65, '#86909c'); grad.addColorStop(1, '#475569');
        beadCtx.fillStyle = grad;
        beadCtx.beginPath(); beadCtx.arc(weld.wx, weld.wy, w * 0.62, 0, Math.PI * 2); beadCtx.fill();

        beadCtx.strokeStyle = 'rgba(255,255,255,0.24)'; beadCtx.lineWidth = 1.3;
        beadCtx.beginPath(); beadCtx.arc(weld.wx - 2, weld.wy, w * 0.52, -1.1, 1.1); beadCtx.stroke();

        if (weld.f > 1.25) {
          beadCtx.fillStyle = 'rgba(15,18,24,0.8)';
          beadCtx.fillRect(weld.wx - 2, weld.wy - w * 0.72, 4, 2);
          beadCtx.fillRect(weld.wx - 2, weld.wy + w * 0.62, 4, 2);
          if (Math.random() < 0.04) {
            beadCtx.fillStyle = '#070a0f';
            beadCtx.beginPath(); beadCtx.arc(weld.wx, weld.wy, w * 0.42, 0, Math.PI * 2); beadCtx.fill();
            weld.holes++;
          }
        }
        if (sticking || s > hi) {
          for (let k = 0; k < 2; k++) {
            beadCtx.fillStyle = '#64748b';
            beadCtx.beginPath();
            beadCtx.arc(weld.wx + (Math.random() - 0.5) * 36, weld.wy + (Math.random() - 0.5) * 36, 1.4, 0, Math.PI * 2);
            beadCtx.fill();
          }
        }

        engine?.deposit(weld.wx,weld.wy,w,now,weld.holes>prevHoles);
        if (!engine && weld.hazGlows.length < 80) {
          weld.hazGlows.push({ x: weld.wx, y: weld.wy, r: w * 0.8, life: 1.0 });
        }

        weld.maxX = Math.max(weld.maxX, Math.min(PLATE_X1, weld.wx));
        const prog = clamp((weld.maxX - PLATE_X0) / (PLATE_X1 - PLATE_X0), 0, 1);
        weld.rodLeft = Math.max(0.24, 1.0 - prog * 0.76);

        // Bounded spark & smoke pools
        if(!engine){
        const addSparks = weld.f > 1.25 ? 5 : 3;
        for (let k = 0; k < addSparks && weld.sparks.length < 140; k++) {
          weld.sparks.push({
            x: weld.wx, y: weld.wy,
            vx: (Math.random() - 0.35) * 260, vy: (Math.random() - 0.85) * 230,
            sz: 1.4 + Math.random() * 1.8, life: 0.35 + Math.random() * 0.35
          });
        }
        if (Math.random() < 0.5 && weld.smoke.length < 45) {
          weld.smoke.push({
            x: weld.wx + (Math.random() - 0.5) * 10, y: weld.wy - 8,
            vx: (Math.random() - 0.5) * 16, vy: -30 - Math.random() * 20,
            r: 5 + Math.random() * 6, life: 1.0
          });
        }

        }
        // Telemetry HUD Updates
        const pct = Math.round(prog * 100);
        $('hudProg').textContent = pct + '%'; $('barProg').style.width = pct + '%';

        const spdOk = s >= lo && s <= hi;
        $('hudSpeed').textContent = s > hi ? 'Terlalu Cepat' : s < lo ? 'Terlalu Lambat' : 'Ideal';
        $('barSpeed').style.width = Math.min(100, Math.round((s / (weld.idealSpeed * 2)) * 100)) + '%';
        $('barSpeed').style.background = spdOk ? 'var(--ok)' : 'var(--warn)';

        const straightPct = Math.max(0, Math.round((1 - weld.offCount / Math.max(1, weld.samples)) * 100));
        $('hudStraight').textContent = straightPct + '%';
        $('barStraight').style.width = straightPct + '%';
        $('barStraight').style.background = straightPct >= 80 ? 'var(--ok)' : straightPct >= 55 ? 'var(--warn)' : 'var(--bad)';

        const steadyPct = Math.max(25, Math.round(100 - (weld.steadinessSum / Math.max(1, weld.samples)) * 110));
        $('hudSteady').textContent = steadyPct + '%';
        $('barSteady').style.width = steadyPct + '%';
        $('barSteady').style.background = steadyPct >= 75 ? 'var(--ok)' : 'var(--warn)';

        const arcGood = !sticking && dev < 16;
        $('hudArc').textContent = sticking ? 'Lengket/Lemah' : dev > 16 ? 'Menjauh' : 'Stabil';
        $('barArc').style.width = sticking ? '45%' : dev > 16 ? '55%' : '95%';
        $('barArc').style.background = arcGood ? 'var(--ok)' : 'var(--bad)';

        updateLiveCoaching(now, s, dev, lo, hi, sticking);

        if (weld.maxX >= PLATE_X1 - 2) {
          weld.phase = 'finishing'; weld.phaseStart = now;
          weld.pointerDown = false; weld.coolGlow = 1.0;
          Sound.setArcSound(false); Sound.fanfare();
          $('sceneTag').textContent = 'ADEGAN 5 — FINISHING';
          $('weldSubPrompt').textContent = 'Pengelasan selesai! Mengamati pendinginan rigi las...';
          $('coachToast').className = 'coach-toast ok';
          $('coachToast').textContent = 'Sempurna! Pijaran panas perlahan memudar. Klik tombol laporan untuk melihat evaluasi.';
          $('btnViewReport').classList.remove('hide');
        }
      }
    } else {
      weld.speed *= 0.88;
    }
    Sound.setArcSound(activeArc, weld.f);
  } else if (weld.phase === 'finishing') {
    const p = easeInOut(Math.min(1, elapsed / 1.8));
    weld.bodyAlpha = 0;
    weld.handsAlpha = clamp(1 - p * 1.4, 0, 1); // Hands lift cleanly out of frame
    liftOffset = p * 55;
    weld.cam.x += (500 - weld.cam.x) * (1 - Math.exp(-3.5 * dt));
    weld.cam.y += (266 - weld.cam.y) * (1 - Math.exp(-3.5 * dt));
    weld.cam.zoom += (1.38 - weld.cam.zoom) * (1 - Math.exp(-3.5 * dt));
    weld.coolGlow = Math.max(0, 1 - elapsed / 3.0);
    tipX = PLATE_X1; tipY = PLATE_Y;
  }

  visual = { x:tipX, y:tipY, active:activeArc, lift:liftOffset };
  if (engine) return;
  // --- RENDER WORKSHOP & CAMERA VIEW ---
  const ctx = prepCanvas($('weldCanvas'), W_W, W_H);
  ctx.fillStyle = '#090d14'; ctx.fillRect(0, 0, W_W, W_H);

  ctx.save();
  ctx.translate(W_W / 2, W_H / 2);
  ctx.scale(weld.cam.zoom, weld.cam.zoom);
  ctx.translate(-weld.cam.x, -weld.cam.y);

  // Industrial workshop wall & floor
  ctx.fillStyle = '#131924'; ctx.fillRect(0, 0, W_W, 305);
  ctx.strokeStyle = '#1e2736'; ctx.lineWidth = 2;
  for (let x = 0; x <= W_W; x += 150) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 305); ctx.stroke(); }
  ctx.fillStyle = '#1a212e'; ctx.fillRect(0, 300, W_W, 180);

  // Overhead industrial lamp & warm volumetric cone
  ctx.fillStyle = '#334155';
  ctx.beginPath(); ctx.moveTo(415, 10); ctx.lineTo(545, 10); ctx.lineTo(570, 36); ctx.lineTo(390, 36); ctx.closePath(); ctx.fill();
  const lg = ctx.createRadialGradient(480, 42, 12, 480, 220, 310);
  lg.addColorStop(0, 'rgba(255,220,155,0.22)'); lg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = lg; ctx.fillRect(100, 36, 760, 390);

  // Welding Machine (visible in Wide Shot)
  if (weld.bodyAlpha > 0.05) {
    ctx.save(); ctx.globalAlpha = weld.bodyAlpha;
    ctx.fillStyle = '#d9480f'; ctx.beginPath(); ctx.roundRect(768, 175, 86, 118, 8); ctx.fill();
    ctx.fillStyle = '#111827'; ctx.fillRect(778, 188, 66, 72);
    ctx.fillStyle = '#ff7b29'; ctx.font = 'bold 12px Consolas, monospace'; ctx.fillText(state.amps + 'A', 791, 214);
    ctx.fillStyle = '#22c55e'; ctx.beginPath(); ctx.arc(832, 198, 4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // Heavy 2.5D Steel Welding Workbench
  ctx.fillStyle = '#232b3a'; ctx.fillRect(210, 234, 575, 104);
  ctx.fillStyle = '#333e52'; ctx.fillRect(200, 224, 595, 16);
  ctx.fillStyle = '#151b26'; ctx.fillRect(220, 338, 18, 90); ctx.fillRect(755, 338, 18, 90);

  // 2.5D Brushed Steel Plates & Beveled Joint
  const upperGrad = ctx.createLinearGradient(0, PLATE_Y - 46, 0, PLATE_Y - 2);
  upperGrad.addColorStop(0, '#64748b'); upperGrad.addColorStop(1, '#475569');
  ctx.fillStyle = upperGrad; ctx.fillRect(PLATE_X0 - 26, PLATE_Y - 46, (PLATE_X1 - PLATE_X0) + 52, 44);

  const lowerGrad = ctx.createLinearGradient(0, PLATE_Y + 2, 0, PLATE_Y + 46);
  lowerGrad.addColorStop(0, '#475569'); lowerGrad.addColorStop(1, '#334155');
  ctx.fillStyle = lowerGrad; ctx.fillRect(PLATE_X0 - 26, PLATE_Y + 2, (PLATE_X1 - PLATE_X0) + 52, 44);

  // Plate bevel edges & seam groove
  ctx.fillStyle = '#0f172a'; ctx.fillRect(PLATE_X0 - 26, PLATE_Y - 2, (PLATE_X1 - PLATE_X0) + 52, 4);
  // Ground C-clamp
  ctx.fillStyle = '#d97706'; ctx.fillRect(PLATE_X0 - 34, PLATE_Y - 14, 18, 28);

  // Guide Line (MULAI -> SELESAI)
  ctx.save();
  ctx.setLineDash([7, 6]); ctx.strokeStyle = '#ffd43b'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(PLATE_X0, PLATE_Y); ctx.lineTo(PLATE_X1, PLATE_Y); ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#ffd43b'; ctx.font = 'bold 11px sans-serif';
  ctx.fillText('MULAI', PLATE_X0 - 16, PLATE_Y - 52);
  ctx.fillText('SELESAI', PLATE_X1 - 24, PLATE_Y - 52);

  // Crisp 2x Weld Bead Layer
  ctx.drawImage(beadCanvas, 0, 0, beadCanvas.width, beadCanvas.height, 0, 0, W_W, W_H);

  // Cooling finishing glow along completed seam (Adegan 5)
  if (weld.coolGlow > 0.01) {
    const cg = ctx.createLinearGradient(PLATE_X0, PLATE_Y, PLATE_X1, PLATE_Y);
    cg.addColorStop(0, `rgba(255,90,20,${weld.coolGlow * 0.15})`);
    cg.addColorStop(0.7, `rgba(255,110,20,${weld.coolGlow * 0.42})`);
    cg.addColorStop(1, `rgba(255,180,60,${weld.coolGlow * 0.65})`);
    ctx.strokeStyle = cg; ctx.lineWidth = 10; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(PLATE_X0, PLATE_Y); ctx.lineTo(weld.maxX, PLATE_Y); ctx.stroke();
  }

  // Real-time HAZ thermal glows
  weld.hazGlows = weld.hazGlows.filter(h => (h.life -= dt * 0.75) > 0);
  weld.hazGlows.forEach(h => {
    ctx.fillStyle = `rgba(255,${Math.round(90 + h.life * 110)},20,${h.life * 0.55})`;
    ctx.beginPath(); ctx.arc(h.x, h.y, h.r, 0, Math.PI * 2); ctx.fill();
  });

  const flicker = activeArc ? (0.72 + Math.random() * 0.52) : 0;

  // Ambient arc illumination across steel plates
  if (activeArc) {
    const amb = ctx.createRadialGradient(tipX, tipY, 8, tipX, tipY, 200 * flicker);
    amb.addColorStop(0, 'rgba(170,225,255,0.34)');
    amb.addColorStop(0.45, 'rgba(255,145,40,0.14)');
    amb.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = amb; ctx.fillRect(0, 0, W_W, W_H);
  }

  // Wide Shot Full Worker (ONLY visible in Adegan 1 & early Adegan 2; completely gone in Close-Up!)
  drawWorkshopCharacter(ctx, weld.stickX, weld.stickY, weld.crouch, weld.walkCycle, tipX, tipY, weld.bodyAlpha, flicker);

  // Extreme Close-Up Two-Handed Rig (ONLY hands + gloves + holder + electrode + arc!)
  drawCloseUpWeldingRig(ctx, tipX, tipY, weld.rodLeft, activeArc, flicker, weld.handsAlpha, weld.wristTilt, liftOffset);

  // Sparks & Smoke
  weld.sparks = weld.sparks.filter(sp => (sp.life -= dt) > 0);
  weld.sparks.forEach(sp => {
    sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.vy += 490 * dt;
    if (sp.y > PLATE_Y + 42 && sp.vy > 0) { sp.y = PLATE_Y + 42; sp.vy *= -0.45; sp.vx *= 0.7; }
    ctx.strokeStyle = `rgba(255,${175 + (Math.random() * 70 | 0)},55,${Math.min(1, sp.life * 2.2)})`;
    ctx.lineWidth = sp.sz;
    ctx.beginPath(); ctx.moveTo(sp.x, sp.y); ctx.lineTo(sp.x - sp.vx * 0.025, sp.y - sp.vy * 0.025); ctx.stroke();
  });

  weld.smoke = weld.smoke.filter(sm => (sm.life -= dt * 0.55) > 0);
  weld.smoke.forEach(sm => {
    sm.x += sm.vx * dt; sm.y += sm.vy * dt; sm.r += dt * 9;
    ctx.fillStyle = `rgba(205,215,228,${sm.life * 0.16})`;
    ctx.beginPath(); ctx.arc(sm.x, sm.y, sm.r, 0, Math.PI * 2); ctx.fill();
  });

  ctx.restore();
}

/* ============================================================================
   7. ADEGAN 6: EVALUATION REPORT DASHBOARD
============================================================================ */
$('btnViewReport').onclick = () => { buildEvaluationReport(); setStage(4); };
$('btnRetryMachine').onclick = () => setStage(2);
$('btnRetryAll').onclick = () => {
  state.equipped = { helmet:false, gloves:false, apron:false, boots:false, shirt:false };
  state.trapsTried.clear(); state.ppeMistakes = 0; state.ppeScore = 100;
  state.safetyVerified = false; state.selectedItemId = null; state.thumbsUpUntil = 0;
  $('btnToMachine').classList.add('hide');
  $('btnCheckSafety').textContent = 'Periksa keselamatan';
  $('ppeHint').textContent = 'Pilih perlengkapan, lalu ketuk bagian tubuh pekerja.';
  showEdu('Panduan K3 Pengelasan SMAW', 'Pasang kembali 5 APD standar industri pada tubuh pekerja.');
  renderPpeCards(); setStage(1);
};

function buildEvaluationReport() {
  const n = Math.max(1, weld.samples);
  const ro = weld.offCount / n, rf = weld.fastCount / n, rs = weld.slowCount / n;
  const ideal = IDEAL[state.thick], f = state.amps / ideal.a;

  // Preserved scoring formulas
  const sPpe = state.ppeScore;
  const sAmp = f >= 0.8 && f <= 1.25 ? 100 : Math.max(35, Math.round(100 - Math.abs(f - 1) * 140));
  const sDia = Math.abs(state.dia - ideal.d) < 0.1 ? 100 : 65;
  const sSpeed = Math.max(0, Math.round(100 - (rf + rs) * 85));
  const sStraight = Math.max(0, Math.round(100 - ro * 125));
  const sSteady = Math.max(25, Math.round(100 - (weld.steadinessSum / n) * 110));

  const finalScore = Math.round(
    sPpe * 0.15 + sAmp * 0.20 + sDia * 0.10 + sSpeed * 0.20 + sStraight * 0.20 + sSteady * 0.15
  );

  $('finalScore').textContent = finalScore;
  $('scoreRing').style.setProperty('--pct', finalScore);
  $('reportMeta').textContent = `Material: Plat Baja ${state.thick} mm • Elektroda: E6013 Ø${state.dia.toFixed(1)} mm • Arus: ${state.amps} A`;

  const pBadge = $('predikatBadge');
  if (finalScore >= 85) {
    pBadge.className = 'badge ok'; pBadge.textContent = 'PREDIKAT: SANGAT BAIK (KOMPETEN)';
    $('reportHeadline').textContent = 'Hasil Pengelasan Kelas Profesional!';
    $('reportSummary').textContent = 'Seluruh aspek K3, parameter mesin, dan kestabilan kedua tangan memenuhi standar praktik bengkel las SMK.';
  } else if (finalScore >= 68) {
    pBadge.className = 'badge warn'; pBadge.textContent = 'PREDIKAT: CUKUP BAIK (PERLU PENYEMPURNAAN)';
    $('reportHeadline').textContent = 'Hasil Layak, Masih Ada Beberapa Cacat Minor';
    $('reportSummary').textContent = 'Dasar teknik sudah baik. Perhatikan rekomendasi perbaikan di bawah agar rigi las semakin rata dan kuat.';
  } else {
    pBadge.className = 'badge bad'; pBadge.textContent = 'PREDIKAT: PERLU LATIHAN ULANG';
    $('reportHeadline').textContent = 'Masih Terdapat Cacat Pengelasan Signifikan';
    $('reportSummary').textContent = 'Pelajari penyebab teknis pada laporan ini, kalibrasi ulang mesin las, dan latih kestabilan tarikan tangan.';
  }

  // Competency bar chart
  const bars = [
    { label: 'Ketepatan APD', val: sPpe },
    { label: 'Kesesuaian Ampere', val: sAmp },
    { label: 'Diameter Elektroda', val: sDia },
    { label: 'Kecepatan Mengelas', val: sSpeed },
    { label: 'Kelurusan Jalur', val: sStraight },
    { label: 'Kestabilan Tangan', val: sSteady }
  ];
  $('scoreChart').innerHTML = bars.map(b => {
    const col = b.val >= 80 ? 'var(--ok)' : b.val >= 60 ? 'var(--warn)' : 'var(--bad)';
    return `<div class="chart-row"><span>${b.label}</span><div class="chart-track"><div class="chart-fill" style="width:${b.val}%;background:${col}"></div></div><strong style="text-align:right">${b.val}%</strong></div>`;
  }).join('');

  // High-detail inspection canvas
  const ix = prepCanvas($('inspectCanvas'), 840, 140);
  ix.fillStyle = '#0f1622'; ix.fillRect(0, 0, 840, 140);
  ix.fillStyle = '#475569'; ix.fillRect(20, 20, 800, 48);
  ix.fillStyle = '#334155'; ix.fillRect(20, 72, 800, 48);
  ix.fillStyle = '#0f172a'; ix.fillRect(20, 68, 800, 4);
  ix.setLineDash([6, 6]); ix.strokeStyle = 'rgba(255,212,59,0.55)';
  ix.beginPath(); ix.moveTo(40, 70); ix.lineTo(800, 70); ix.stroke(); ix.setLineDash([]);
  ix.drawImage(beadCanvas, (PLATE_X0 - 20) * 2, (PLATE_Y - 50) * 2, ((PLATE_X1 - PLATE_X0) + 40) * 2, 100 * 2, 30, 20, 780, 100);
  $('inspectMeta').textContent = weld.holes > 0 ? `${weld.holes} titik burn-through terdeteksi` : 'Permukaan rigi las tersimpan';

  const goods = [], bads = [], tips = [];
  if (state.ppeMistakes === 0) goods.push('Memilih 5 APD standar SMAW dengan tepat tanpa jebakan.');
  else bads.push(`<b>Kesalahan Pemilihan APD (${state.ppeMistakes}x):</b> Sempat memilih perlengkapan tidak aman (kacamata biasa/nilon/sandal). Penyebab: kurang memahami bahaya radiasi UV/IR dan bahan sintetis.`);

  if (f >= 0.8 && f <= 1.25) goods.push(`Arus ${state.amps} A sudah sesuai untuk plat baja ${state.thick} mm.`);
  else if (f > 1.25) {
    bads.push(`<b>Arus Terlalu Tinggi (${state.amps} A):</b> Menyebabkan <i>undercut</i> dan risiko plat berlubang. Penyebab: masukan panas berlebih.`);
    tips.push(`Turunkan ampere ke rentang ${ideal.minA}–${ideal.maxA} A untuk plat ${state.thick} mm.`);
  } else {
    bads.push(`<b>Arus Terlalu Rendah (${state.amps} A):</b> Elektroda lengket dan penetrasi kurang (<i>cold lap</i>). Penyebab: panas busur kurang mencukupi.`);
    tips.push(`Naikkan ampere ke rentang ${ideal.minA}–${ideal.maxA} A agar busur menyala stabil.`);
  }

  if (Math.abs(state.dia - ideal.d) < 0.1) goods.push(`Elektroda E6013 Ø${state.dia.toFixed(1)} mm cocok untuk plat ${state.thick} mm.`);
  else {
    bads.push(`<b>Diameter Elektroda Kurang Tepat (Ø${state.dia.toFixed(1)} mm):</b> Plat ${state.thick} mm idealnya menggunakan Ø${ideal.d.toFixed(1)} mm.`);
    tips.push(`Gunakan elektroda E6013 Ø${ideal.d.toFixed(1)} mm untuk ketebalan ${state.thick} mm.`);
  }

  if (ro <= 0.12) goods.push('Kelurusan jalur pengelasan mengikuti garis sambungan dengan baik.');
  else {
    bads.push('<b>Rigi Las Melenceng:</b> Sambungan kurang rapat terisi. Penyebab: fokus mata tidak mengikuti kawah cairan las.');
    tips.push('Arahkan pandangan pada ujung kawah cair (weld pool) tepat di tengah alur sambungan.');
  }

  if (rf <= 0.12 && rs <= 0.12) goods.push('Kecepatan tarikan elektroda terjaga konstan dan merata.');
  else {
    if (rf > 0.12) {
      bads.push('<b>Gerakan Terlalu Cepat:</b> Rigi terlihat sempit dan dangkal. Penyebab: tarikan terlalu buru-buru.');
      tips.push('Perlambat kecepatan gerak sambil memperhatikan lebar kawah las.');
    }
    if (rs > 0.12) {
      bads.push('<b>Gerakan Terlalu Lambat:</b> Cairan las menumpuk (<i>overlap</i>). Penyebab: terlalu lama menahan satu titik.');
      tips.push('Jaga tarikan tetap ajek dan pertahankan sudut tarik elektroda.');
    }
  }

  if (sSteady >= 75) goods.push('Koordinasi kedua tangan menjaga holder tetap stabil.');
  else {
    bads.push('<b>Kestabilan Tangan Kurang:</b> Jalur rigi tampak bergetar. Penyebab: tangan pendukung belum menumpu mantap.');
    tips.push('Gunakan tangan kiri untuk menopang pergelangan tangan kanan agar tarikan mulus.');
  }

  if (!tips.length) {
    tips.push('Pertahankan jarak busur stabil (2–3 mm) dan sudut tarik konsisten.');
    tips.push('Coba tingkatkan tantangan ke plat tebal 6 mm dengan elektroda Ø3.2 mm.');
  }

  $('listGood').innerHTML = (goods.length ? goods : ['Belum ada aspek yang mencapai nilai optimal.']).map(x => `<li>${x}</li>`).join('');
  $('listBad').innerHTML = (bads.length ? bads : ['Tidak ditemukan cacat berarti pada hasil pengelasan!']).map(x => `<li>${x}</li>`).join('');
  $('listTips').innerHTML = tips.map(x => `<li>${x}</li>`).join('');
}

/* ============================================================================
   8. SINGLE UNIFIED ANIMATION LOOP (Tab-Visibility Aware)
============================================================================ */
let lastLoopT = performance.now(), rafId = null;

function tick(now) {
  const dt = Math.min(0.05, (now - lastLoopT) / 1000) || 0.016;
  lastLoopT = now;

  if (!document.hidden) {
    if (state.stage === 1 && !engine) renderStage1(now, dt);
    else if (state.stage === 2) renderStage2(now);
    else if (state.stage === 3) renderStage3(now, dt);
    engine?.frame(now,dt,weld,visual);
  }
  rafId = requestAnimationFrame(tick);
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    endWeldPointer();
    Sound.machinePower(false);
    if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
  } else {
    lastLoopT = performance.now();
    if(state.stage===2)Sound.machinePower(true);
    if (rafId === null) rafId = requestAnimationFrame(tick);
  }
});

/* ============================================================================
   9. BOOTSTRAP
============================================================================ */
const settings=$('settings'),quality=$('quality');
const descriptions={Low:'Resolusi hemat dengan bayangan dan percikan sederhana.',Medium:'Pencahayaan dinamis dengan detail dan percikan sedang.',High:'Refleksi material, bayangan tajam, pijaran busur, dan lebih banyak percikan.'};
try {const saved=localStorage.getItem('smaw-v3-quality');quality.value=descriptions[saved]?saved:(matchMedia('(max-width:650px)').matches?'Low':'Medium');}catch{}
function qualityLabel(){ $('qualityBadge').textContent=engine?quality.value:'2D';$('qualityHelp').textContent=descriptions[quality.value];}
quality.addEventListener('change',()=>{engine?.setQuality(quality.value);qualityLabel();try{localStorage.setItem('smaw-v3-quality',quality.value);}catch{}});
$('settingsOpen').onclick=()=>settings.showModal();$('settingsClose').onclick=()=>settings.close();
settings.addEventListener('click',e=>{if(e.target===settings)settings.close();});
$('viewChoice').onchange=e=>{endWeldPointer();engine?.choose(e.target.value);};
$('resetCam').onclick=()=>{endWeldPointer();engine?.reset();};
$('toggleHud').onclick=()=>{const hidden=$('sec3').classList.toggle('hud-off');$('toggleHud').lastChild.textContent=hidden?'HUD mati':'HUD aktif';$('toggleHud').setAttribute('aria-pressed',String(!hidden));};
for(const button of document.querySelectorAll('.expand')){
  button.onclick=async()=>{
    const view=button.closest('.viewport');
    if(document.fullscreenElement){await document.exitFullscreen();return;}
    if(view.classList.contains('expanded')){view.classList.remove('expanded');return;}
    try{await view.requestFullscreen();}catch{view.classList.add('expanded');}
  };
}
document.addEventListener('keydown',e=>{if(e.key==='Escape')document.querySelector('.expanded')?.classList.remove('expanded');});
for(const button of document.querySelectorAll('.body-point')){
  button.onclick=()=>{const item=PPE_DATA.find(x=>x.id===state.selectedItemId);
    if(item)tryEquipItem(item,button.dataset.zone);else showEdu('Pilih APD terlebih dahulu','Setelah memilih perlengkapan, ketuk penanda pada tubuh pekerja.');};
}
function fallback(message){
  if(engine){engine.dispose();engine=null;}
  document.body.classList.remove('has-webgl');
  $('rendererInfo').textContent=message;quality.disabled=true;
  $('viewChoice').disabled=true;$('resetCam').disabled=true;qualityLabel();
}
document.addEventListener('sim-context-lost',()=>fallback('Konteks WebGL terputus. Latihan dilanjutkan dengan Canvas 2D.'));
import('./engine.js').then(({createEngine})=>{
  engine=createEngine(state,amps=>{state.amps=amps;updateMachineUI();});
  document.body.classList.add('has-webgl');$('rendererInfo').textContent='Three.js r160 · WebGL aktif';qualityLabel();
}).catch(error=>{console.warn('Renderer 3D tidak tersedia.',error);fallback('WebGL tidak tersedia. Mode Canvas 2D aktif.');});
window.addEventListener('pagehide',e=>{if(!e.persisted){cancelAnimationFrame(rafId);engine?.dispose();}});
qualityLabel();

renderPpeCards();
updateMachineUI();
rafId = requestAnimationFrame(tick);
})();
