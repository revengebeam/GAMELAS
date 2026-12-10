// Pointer IDs keep the camera, joystick and arc independent during multi-touch.
export function bindInput({ scene, stick, arc, ready, orbit, aim }) {
  const keys = new Set(),
    drive = { x: 0, y: 0 },
    held = new Set();
  let stickId = null,
    camera = null,
    mouse = null,
    gyro = false,
    neutral = null,
    tilt = { x: 0, y: 0 };
  const limit = (n) => Math.max(-1, Math.min(1, n));
  function updateStick(e) {
    const r = stick.getBoundingClientRect();
    drive.x = limit((e.clientX - r.left - r.width / 2) / (r.width * 0.38));
    drive.y = limit((e.clientY - r.top - r.height / 2) / (r.height * 0.38));
    stick.firstElementChild.style.transform = 'translate(' + drive.x * 60 + '%,' + drive.y * 60 + '%)';
  }
  stick.onpointerdown = (e) => {
    if (!ready() || stickId !== null) return;
    stickId = e.pointerId;
    stick.setPointerCapture(stickId);
    updateStick(e);
  };
  stick.onpointermove = (e) => {
    if (e.pointerId === stickId) updateStick(e);
  };
  function center() {
    stickId = null;
    drive.x = drive.y = 0;
    stick.firstElementChild.style.transform = '';
  }
  stick.onlostpointercapture = center;
  arc.onpointerdown = (e) => {
    if (!ready()) return;
    e.preventDefault();
    arc.setPointerCapture(e.pointerId);
    held.add(e.pointerId);
  };
  arc.onlostpointercapture = (e) => held.delete(e.pointerId);
  scene.oncontextmenu = (e) => e.preventDefault();
  scene.addEventListener('pointerdown', (e) => {
    if (!ready() || e.target.tagName !== 'CANVAS') return;
    scene.setPointerCapture(e.pointerId);
    if (e.pointerType === 'mouse' && e.button === 0) {
      mouse = e.pointerId;
      aim(e.clientX, e.clientY);
      held.add('mouse');
    } else if (camera === null) camera = { id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  scene.onpointermove = (e) => {
    if (e.pointerId === mouse) aim(e.clientX, e.clientY);
    if (camera?.id === e.pointerId) {
      orbit((camera.x - e.clientX) * 0.007, (e.clientY - camera.y) * 0.005);
      camera.x = e.clientX;
      camera.y = e.clientY;
    }
  };
  scene.onlostpointercapture = (e) => {
    if (mouse === e.pointerId) {
      mouse = null;
      held.delete('mouse');
    }
    if (camera?.id === e.pointerId) camera = null;
  };
  const controls = [
    'Space',
    'KeyW',
    'KeyA',
    'KeyS',
    'KeyD',
    'ArrowLeft',
    'ArrowRight',
    'ArrowUp',
    'ArrowDown',
  ];
  window.addEventListener('keydown', (e) => {
    if (!ready() || !controls.includes(e.code) || /SELECT|INPUT/.test(e.target.tagName)) return;
    e.preventDefault();
    keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  function clear() {
    held.clear();
    keys.clear();
    camera = mouse = null;
    center();
    neutral = null;
    tilt = { x: 0, y: 0 };
    arc.classList.remove('on');
  }
  window.addEventListener('blur', clear);
  window.addEventListener('deviceorientation', (e) => {
    if (!gyro || !ready() || e.beta == null || e.gamma == null) return;
    if (!neutral) neutral = { b: e.beta, g: e.gamma };
    const angle = ((screen.orientation?.angle ?? window.orientation ?? 0) * Math.PI) / 180;
    const dx = (e.gamma - neutral.g) / 25,
      dy = (e.beta - neutral.b) / 25;
    tilt.x = limit(dx * Math.cos(angle) + dy * Math.sin(angle));
    tilt.y = limit(dy * Math.cos(angle) - dx * Math.sin(angle));
  });
  return {
    clear,
    async toggleGyro() {
      if (!gyro) {
        const sensor = window.DeviceOrientationEvent;
        if (!sensor || !window.isSecureContext) throw Error();
        if (sensor.requestPermission && (await sensor.requestPermission()) !== 'granted') throw Error();
      }
      gyro = !gyro;
      neutral = null;
      tilt = { x: 0, y: 0 };
      return gyro;
    },
    read() {
      const down = (...codes) => Number(codes.some((c) => keys.has(c)));
      const active = held.size > 0 || keys.has('Space');
      arc.classList.toggle('on', active);
      return {
        active,
        x: limit(drive.x + down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft') + tilt.x),
        y: limit(drive.y + down('KeyS', 'ArrowDown') - down('KeyW', 'ArrowUp') + tilt.y),
      };
    },
  };
}
