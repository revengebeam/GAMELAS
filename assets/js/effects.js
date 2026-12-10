import * as T from 'three';
import { vec, oval, finish } from './model.js';
import { workY, seamX, seamZ } from './workshop.js';

function particles(scene, smoke) {
  const max = smoke ? 42 : 160,
    geometry = new T.BufferGeometry(),
    positions = new Float32Array(max * 3),
    ages = new Float32Array(max),
    velocities = new Float32Array(max * 3),
    sizes = new Float32Array(max),
    life = new Float32Array(max);
  geometry.setAttribute('position', new T.BufferAttribute(positions, 3).setUsage(T.DynamicDrawUsage));
  geometry.setAttribute('alpha', new T.BufferAttribute(ages, 1).setUsage(T.DynamicDrawUsage));
  geometry.setAttribute('size', new T.BufferAttribute(sizes, 1).setUsage(T.DynamicDrawUsage));
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: smoke ? T.NormalBlending : T.AdditiveBlending,
    uniforms: { pixels: { value: 400 }, smoke: { value: smoke ? 1 : 0 } },
    vertexShader: `attribute float alpha,size;varying float opacity;uniform float pixels;
      void main(){vec4 pos=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*pos;
      gl_PointSize=clamp(size*pixels/max(.02,-pos.z),1.,100.);opacity=alpha;}`,
    fragmentShader: `varying float opacity;uniform float smoke;
      void main(){vec2 p=gl_PointCoord-0.5;float r=dot(p,p)*4.;if(r>=1.||opacity<=0.)discard;
      float a=smoke>.5?pow(1.-r,2.)*.32:1.-smoothstep(.14,1.,r);
      vec3 col=smoke>.5?vec3(.46,.54,.56):mix(vec3(1.,.24,.025),vec3(2.,1.42,.60),1.-r);
      gl_FragColor=vec4(col,a*opacity);
      #include <colorspace_fragment>
      }`,
  });
  const points = new T.Points(geometry, material);
  points.frustumCulled = false;
  scene.add(points);
  let next = 0,
    carry = 0;
  return {
    reset() {
      life.fill(0);
      ages.fill(0);
      carry = 0;
    },
    update(dt, active, start, budget, height) {
      const cap = Math.min(max, budget);
      geometry.setDrawRange(0, cap);
      material.uniforms.pixels.value = height;
      if (active) {
        carry += dt * (smoke ? cap * 0.62 : cap * 2.6);
        while (carry >= 1) {
          carry--;
          const i = next++ % cap,
            j = i * 3;
          positions[j] = start.x;
          positions[j + 1] = start.y;
          positions[j + 2] = start.z;
          velocities[j] = (Math.random() - 0.45) * (smoke ? 0.08 : 1.38);
          velocities[j + 1] = (smoke ? 0.17 : 0.29) + Math.random() * (smoke ? 0.1 : 1.25);
          velocities[j + 2] = (Math.random() - 0.5) * (smoke ? 0.06 : 1.15);
          life[i] = smoke ? 1.35 : 0.32 + Math.random() * 0.34;
          sizes[i] = smoke ? 0.046 : 0.004 + Math.random() * 0.007;
        }
      }
      for (let i = 0; i < cap; i++) {
        if (life[i] <= 0) {
          ages[i] = 0;
          continue;
        }
        life[i] -= dt;
        const j = i * 3;
        positions[j] += velocities[j] * dt;
        positions[j + 1] += velocities[j + 1] * dt;
        positions[j + 2] += velocities[j + 2] * dt;
        if (smoke) {
          sizes[i] += 0.115 * dt;
          velocities[j] += 0.032 * dt;
        } else velocities[j + 1] -= 2.7 * dt;
        ages[i] = Math.max(0, Math.min(1, life[i] * (smoke ? 0.72 : 4)));
      }
      for (const name of ['alpha', 'position', 'size']) geometry.attributes[name].needsUpdate = true;
    },
  };
}
export function makeEffects(scene) {
  const spots = particles(scene, false),
    smoke = particles(scene, true);
  const arc = new T.PointLight(0xa6d7ff, 0, 1.45, 2);
  scene.add(arc);
  const pool = oval(
    scene,
    0,
    1,
    0,
    0.061,
    0.011,
    0.04,
    new T.MeshBasicMaterial({ color: new T.Color(3.7, 1.0, 0.1) }),
  );
  const core = oval(
    scene,
    0,
    1,
    0,
    0.019,
    0.022,
    0.019,
    new T.MeshBasicMaterial({ color: new T.Color(6, 8, 10) }),
  );
  const capacity = 4096,
    geometry = new T.SphereGeometry(1, 14, 9);
  const bead = new T.InstancedMesh(geometry, finish(0xffffff, 0.74, 0.38), capacity);
  bead.instanceMatrix.setUsage(T.DynamicDrawUsage);
  bead.count = 0;
  bead.castShadow = bead.receiveShadow = true;
  bead.frustumCulled = false;
  scene.add(bead);
  const stamp = new T.Object3D(),
    hot = new T.Color(2.9, 0.68, 0.07),
    cold = new T.Color(0.42, 0.47, 0.52),
    color = new T.Color();
  const cells = new Map(),
    cooling = new Map(),
    position = vec(),
    last = vec(99, 0, 0);
  let lastWidth = 0,
    next = 0;
  const keys = new Array(capacity);
  const slag = new T.InstancedMesh(new T.DodecahedronGeometry(1), finish(0x3b2f28, 0.25, 0.9), 220);
  slag.frustumCulled = false;
  scene.add(slag);
  const hammer = new T.Group(), brush = new T.Group();
  oval(hammer, 0, 0.03, 0, 0.11, 0.045, 0.045, finish(0x59636b, 0.8, 0.35));
  oval(hammer, 0, 0.04, 0.13, 0.025, 0.025, 0.25, finish(0x8a5a34, 0.1, 0.7));
  oval(brush, 0, 0.04, 0, 0.13, 0.025, 0.05, finish(0x8a5a34, 0.1, 0.7));
  for (let i = 0; i < 18; i++)
    oval(brush, -0.05 + (i % 9) * 0.0125, 0.018, i < 9 ? -0.012 : 0.012, 0.004, 0.035, 0.004, finish(0xc9ced1, 0.9, 0.3));
  hammer.visible = brush.visible = false;
  scene.add(hammer, brush);
  let chips = [], total = 0;
  const shiny = new T.Color(0.72, 0.75, 0.78);
  function place(i, c) {
    stamp.position.set(c.x, c.y, c.z);
    stamp.rotation.set(i, i * 2, 0);
    stamp.scale.set(c.s, c.s * 0.45, c.s);
    stamp.updateMatrix();
    slag.setMatrixAt(i, stamp.matrix);
    slag.instanceMatrix.needsUpdate = true;
  }
  function cover() {
    const m = new T.Matrix4(), p = vec();
    total = chips.length = 0;
    for (let i = 0; i < 220 && bead.count; i++) {
      bead.getMatrixAt(Math.floor((i / 220) * bead.count), m);
      p.setFromMatrixPosition(m);
      const spatter = i % 6 === 0;
      const c = { x: p.x, y: workY + (spatter ? 0.003 : 0.014), z: p.z + (Math.random() - 0.5) * (spatter ? 0.16 : 0.035), s: spatter ? 0.005 : 0.018, on: true };
      chips.push(c);
      place(i, c);
    }
    slag.count = total = chips.length;
  }
  function clean(x, mode, now) {
    hammer.visible = brush.visible = false;
    if (mode === 'hide') return 0;
    const tool = mode === 'chip' ? hammer : brush;
    tool.visible = true;
    tool.position.set(x, workY + 0.02, 0);
    tool.rotation.x = mode === 'chip' ? -Math.random() * 0.4 : 0;
    chips.forEach((c, i) => {
      if (!c.on || Math.abs(c.x - x) > 0.09) return;
      if (mode === 'chip' ? i % 6 === 0 : i % 6 !== 0) return;
      c.on = false;
      c.z += (Math.random() < 0.5 ? -1 : 1) * (0.09 + Math.random() * 0.12);
      c.y = workY + 0.004;
      if (mode !== 'chip') c.s = 0;
      place(i, c);
    });
    if (mode === 'brush') {
      const m = new T.Matrix4(), p = vec();
      for (let i = 0; i < bead.count; i++) {
        bead.getMatrixAt(i, m);
        if (Math.abs(p.setFromMatrixPosition(m).x - x) < 0.09) { cooling.delete(i); bead.setColorAt(i, shiny); }
      }
      if (bead.instanceColor) bead.instanceColor.needsUpdate = true;
    }
    const part = chips.filter((c, i) => (mode === 'chip') === (i % 6 !== 0));
    return part.length ? 1 - part.filter((c) => c.on).length / part.length : 1;
  }
  function deposit(x, z, width, now, defect) {
    const key = Math.round(x / 0.006) + ',' + Math.round(z / 0.006);
    let index = cells.get(key);
    if (index === undefined) {
      index = next++ % capacity;
      if (keys[index] !== undefined) cells.delete(keys[index]);
      keys[index] = key;
      cells.set(key, index);
      bead.count = Math.min(capacity, Math.max(bead.count, index + 1));
    }
    stamp.position.set(x, workY + 0.001, z);
    stamp.scale.set(width * 0.76, defect ? 0.0015 : 0.0038 + width * 0.1, width);
    stamp.rotation.set(0.02, 0.035 * Math.sin(index * 3.82), 0.16);
    stamp.updateMatrix();
    bead.setMatrixAt(index, stamp.matrix);
    bead.setColorAt(index, hot);
    bead.instanceMatrix.needsUpdate = true;
    cooling.set(index, { now, defect });
  }
  return {
    bead,
    cover,
    clean,
    reset() {
      slag.count = 0;
      hammer.visible = brush.visible = false;
      bead.count = 0;
      next = 0;
      keys.fill(undefined);
      cells.clear();
      cooling.clear();
      last.set(99, 0, 0);
      spots.reset();
      smoke.reset();
    },
    gap() {
      last.x = 99;
    },
    deposit(wx, wy, width, now, defect) {
      const x = seamX(wx),
        z = seamZ(wy),
        w = width * 0.0022;
      const distance = Math.hypot(x - last.x, z - last.z);
      if (distance < 0.004 && Math.abs(lastWidth - w) < 0.005) return;
      const steps = distance < 0.12 ? Math.max(1, Math.ceil(distance / 0.006)) : 1;
      for (let i = 1; i <= steps; i++)
        deposit(
          T.MathUtils.lerp(last.x, x, i / steps),
          T.MathUtils.lerp(last.z, z, i / steps),
          w,
          now,
          defect,
        );
      last.set(x, 0, z);
      lastWidth = w;
    },
    update(now, dt, active, tip, quality, height) {
      position.copy(tip);
      position.y = workY + 0.008;
      for (const [index, record] of cooling) {
        const heat = Math.max(0, 1 - (now - record.now) / 1700);
        color
          .copy(cold)
          .multiplyScalar(record.defect ? 0.25 : 1)
          .lerp(hot, heat * heat);
        bead.setColorAt(index, color);
        if (!heat) cooling.delete(index);
      }
      if (bead.instanceColor && cooling.size + bead.count > 0) bead.instanceColor.needsUpdate = true;
      slag.visible = bead.visible;
      pool.visible = core.visible = active;
      pool.position.copy(position);
      core.position.copy(tip);
      arc.position.copy(tip);
      arc.position.y += 0.035;
      arc.intensity = active ? 0.82 : 0;
      spots.update(dt, active, position, quality.sparks, height);
      smoke.update(dt, active, position, quality.smoke, height);
    },
  };
}
