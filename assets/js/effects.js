import * as T from 'three';
import { vec, oval, tube, finish } from './model.js';
import { workY, seamX, seamZ } from './workshop.js';

// Particle system supporting welding sparks, rising fumes, slag chip shards, and brushing soot dust.
function particles(scene, mode) {
  const max = mode === 'smoke' ? 48 : mode === 'chips' ? 96 : mode === 'dust' ? 64 : 180;
  const geometry = new T.BufferGeometry(),
    positions = new Float32Array(max * 3),
    ages = new Float32Array(max),
    velocities = new Float32Array(max * 3),
    sizes = new Float32Array(max),
    life = new Float32Array(max);
  geometry.setAttribute('position', new T.BufferAttribute(positions, 3).setUsage(T.DynamicDrawUsage));
  geometry.setAttribute('alpha', new T.BufferAttribute(ages, 1).setUsage(T.DynamicDrawUsage));
  geometry.setAttribute('size', new T.BufferAttribute(sizes, 1).setUsage(T.DynamicDrawUsage));

  const isAdditive = mode === 'sparks';
  const modeNum = mode === 'smoke' ? 1 : mode === 'chips' ? 2 : mode === 'dust' ? 3 : 0;
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: isAdditive ? T.AdditiveBlending : T.NormalBlending,
    uniforms: { pixels: { value: 400 }, mode: { value: modeNum } },
    vertexShader: `attribute float alpha,size;varying float opacity;uniform float pixels;
      void main(){vec4 pos=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*pos;
      gl_PointSize=clamp(size*pixels/max(.02,-pos.z),1.,100.);opacity=alpha;}`,
    fragmentShader: `varying float opacity;uniform float mode;
      void main(){vec2 p=gl_PointCoord-0.5;float r=dot(p,p)*4.;if(r>=1.||opacity<=0.)discard;
      float a=1.-smoothstep(.15,1.,r);
      vec3 col=vec3(1.);
      if(mode>.5&&mode<1.5){a=pow(1.-r,2.)*.30;col=vec3(.46,.53,.56);}
      else if(mode>=1.5&&mode<2.5){a=step(r,.75);col=vec3(.18,.14,.12);}
      else if(mode>=2.5){a=pow(1.-r,1.6)*.45;col=vec3(.36,.36,.38);}
      else{col=mix(vec3(1.,.24,.025),vec3(2.2,1.5,.68),1.-r);}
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
    burst(origin, count, spread = 1) {
      for (let k = 0; k < count; k++) {
        const i = next++ % max,
          j = i * 3;
        positions[j] = origin.x + (Math.random() - 0.5) * 0.03;
        positions[j + 1] = origin.y + 0.005;
        positions[j + 2] = origin.z + (Math.random() - 0.5) * 0.02;
        if (mode === 'chips') {
          velocities[j] = (Math.random() - 0.5) * 1.45 * spread;
          velocities[j + 1] = 0.55 + Math.random() * 1.15;
          velocities[j + 2] = (Math.random() - 0.5) * 1.35 * spread;
          life[i] = 0.45 + Math.random() * 0.35;
          sizes[i] = 0.007 + Math.random() * 0.008;
        } else if (mode === 'dust') {
          velocities[j] = (Math.random() - 0.5) * 0.48;
          velocities[j + 1] = 0.14 + Math.random() * 0.25;
          velocities[j + 2] = (Math.random() - 0.5) * 0.42;
          life[i] = 0.35 + Math.random() * 0.3;
          sizes[i] = 0.026 + Math.random() * 0.022;
        } else {
          velocities[j] = (Math.random() - 0.5) * 1.9 * spread;
          velocities[j + 1] = 0.38 + Math.random() * 1.35;
          velocities[j + 2] = (Math.random() - 0.5) * 1.7 * spread;
          life[i] = 0.25 + Math.random() * 0.28;
          sizes[i] = 0.004 + Math.random() * 0.006;
        }
      }
    },
    update(dt, active, start, budget, height, boost = 1) {
      const cap = Math.min(max, budget);
      geometry.setDrawRange(0, cap);
      material.uniforms.pixels.value = height;
      if (active) {
        carry += dt * (mode === 'smoke' ? cap * 0.65 : cap * 2.8 * boost);
        while (carry >= 1) {
          carry--;
          const i = next++ % cap,
            j = i * 3;
          positions[j] = start.x;
          positions[j + 1] = start.y;
          positions[j + 2] = start.z;
          velocities[j] = (Math.random() - 0.46) * (mode === 'smoke' ? 0.09 : 1.5 * boost);
          velocities[j + 1] =
            (mode === 'smoke' ? 0.18 : 0.32) + Math.random() * (mode === 'smoke' ? 0.11 : 1.35);
          velocities[j + 2] = (Math.random() - 0.5) * (mode === 'smoke' ? 0.07 : 1.3 * boost);
          life[i] = mode === 'smoke' ? 1.45 : 0.34 + Math.random() * 0.36;
          sizes[i] = mode === 'smoke' ? 0.048 : 0.004 + Math.random() * 0.0075;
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
        if (mode === 'smoke') {
          sizes[i] += 0.12 * dt;
          velocities[j] += (0.032 + Math.sin(life[i] * 6 + i) * 0.025) * dt;
        } else if (mode === 'dust') {
          sizes[i] += 0.06 * dt;
          velocities[j] *= 0.96;
          velocities[j + 2] *= 0.96;
        } else {
          velocities[j + 1] -= (mode === 'chips' ? 4.4 : 3.2) * dt;
          // Bounce sparks and slag shards realistically off steel plate/table surface!
          if (positions[j + 1] < workY + 0.002) {
            positions[j + 1] = workY + 0.002;
            velocities[j + 1] = Math.abs(velocities[j + 1]) * (mode === 'chips' ? 0.25 : 0.42);
            velocities[j] *= 0.72;
            velocities[j + 2] *= 0.72;
          }
        }
        ages[i] = Math.max(0, Math.min(1, life[i] * (mode === 'smoke' ? 0.68 : 3.5)));
      }
      for (const name of ['alpha', 'position', 'size']) geometry.attributes[name].needsUpdate = true;
    },
  };
}

export function makeEffects(scene) {
  const spots = particles(scene, 'sparks'),
    smoke = particles(scene, 'smoke'),
    chips = particles(scene, 'chips'),
    dust = particles(scene, 'dust');

  const arc = new T.PointLight(0x9bd2ff, 0, 1.55, 2);
  scene.add(arc);

  const pool = oval(
    scene,
    0,
    1,
    0,
    0.058,
    0.01,
    0.038,
    new T.MeshBasicMaterial({ color: new T.Color(3.6, 1.05, 0.12) }),
  );
  const core = oval(
    scene,
    0,
    1,
    0,
    0.018,
    0.022,
    0.018,
    new T.MeshBasicMaterial({ color: new T.Color(6.2, 8.2, 10.5) }),
  );
  const arcConeMat = new T.MeshBasicMaterial({
    color: new T.Color(1.4, 2.5, 4.5),
    transparent: true,
    opacity: 0.75,
  });
  const arcCone = tube(scene, 0, 1, 0, 0.004, 0.015, 0.024, arcConeMat, 10);

  const capacity = 3200;
  const rippleGeo = new T.SphereGeometry(1, 14, 9);
  const spatterGeo = new T.SphereGeometry(1, 8, 6);
  const hazGeo = new T.CylinderGeometry(1, 1, 1, 12);

  // Underlying metallic weld bead ripples (sisik las).
  const bead = new T.InstancedMesh(rippleGeo, finish(0xffffff, 0.84, 0.28), capacity);
  bead.instanceMatrix.setUsage(T.DynamicDrawUsage);
  bead.count = 0;
  bead.castShadow = bead.receiveShadow = true;
  bead.frustumCulled = false;
  scene.add(bead);

  // Crusty dark matte slag layer sitting directly over the weld bead until chipped off!
  const slag = new T.InstancedMesh(rippleGeo, finish(0xffffff, 0.14, 0.94), capacity);
  slag.instanceMatrix.setUsage(T.DynamicDrawUsage);
  slag.count = 0;
  slag.castShadow = slag.receiveShadow = true;
  slag.frustumCulled = false;
  scene.add(slag);

  // Heat-affected zone & soot halo along weld toes.
  const haz = new T.InstancedMesh(hazGeo, finish(0xffffff, 0.45, 0.65), capacity);
  haz.instanceMatrix.setUsage(T.DynamicDrawUsage);
  haz.count = 0;
  haz.receiveShadow = true;
  haz.frustumCulled = false;
  scene.add(haz);

  // Scattered spatter BBs stuck around the seam (especially at high amperage).
  const spatterCap = 600;
  const spatter = new T.InstancedMesh(spatterGeo, finish(0xffffff, 0.68, 0.45), spatterCap);
  spatter.instanceMatrix.setUsage(T.DynamicDrawUsage);
  spatter.count = 0;
  spatter.frustumCulled = false;
  scene.add(spatter);

  const stamp = new T.Object3D(),
    zeroStamp = new T.Object3D(),
    hot = new T.Color(2.9, 0.72, 0.08),
    hotSlag = new T.Color(2.3, 0.5, 0.06),
    slagCrust = new T.Color(0.15, 0.13, 0.12),
    beadSoot = new T.Color(0.32, 0.34, 0.36),
    beadClean = new T.Color(0xbfc9d2),
    beadUndercut = new T.Color(0x5b6068),
    hazSoot = new T.Color(0x2d2d30),
    hazTemper = new T.Color(0x6c595e),
    spatterCol = new T.Color(0x464a4f),
    color = new T.Color();

  zeroStamp.scale.set(0, 0, 0);
  zeroStamp.updateMatrix();

  const cells = new Map(),
    cooling = new Map(),
    records = [], // { index, x, z, width, heading, defect, chipped, brushed }
    spatterList = [], // { index, x, z, brushed }
    position = vec(),
    last = vec(99, 0, 0);

  let lastWidth = 0,
    next = 0,
    spatterNext = 0;
  const keys = new Array(capacity);

  function updateBeadColor(rec, heat) {
    const baseCol = rec.defect
      ? beadUndercut
      : rec.brushed
        ? beadClean
        : beadSoot;
    color.copy(baseCol).lerp(hot, heat * heat);
    bead.setColorAt(rec.index, color);

    const hazBase = rec.brushed ? hazTemper : hazSoot;
    color.copy(hazBase).lerp(hot, heat * heat * 0.55);
    haz.setColorAt(rec.index, color);

    if (!rec.chipped) {
      color.copy(slagCrust).lerp(hotSlag, heat * heat * 0.85);
      slag.setColorAt(rec.index, color);
    }
  }

  function depositPoint(x, z, width, heading, now, defect, fAmp) {
    const key = Math.round(x / 0.0055) + ',' + Math.round(z / 0.0055);
    let index = cells.get(key);
    let rec;
    if (index === undefined) {
      index = next++ % capacity;
      if (keys[index] !== undefined) cells.delete(keys[index]);
      keys[index] = key;
      cells.set(key, index);
      bead.count = slag.count = haz.count = Math.min(capacity, Math.max(bead.count, index + 1));
      rec = { index, x, z, width, heading, defect, chipped: false, brushed: false, now };
      records[index] = rec;
    } else {
      rec = records[index];
      rec.width = Math.max(rec.width, width);
      rec.heading = heading;
      rec.defect = rec.defect || defect;
      rec.chipped = false;
      rec.brushed = false;
      rec.now = now;
    }

    // 1. Sculpted overlapping crescent fish-scale ripple (sisik las) tilted along weld heading.
    const rippleHeight = defect ? 0.0022 : 0.0044 + width * 0.14;
    stamp.position.set(x, workY + 0.001, z);
    stamp.scale.set(width * 0.64, rippleHeight, width * 1.04);
    stamp.rotation.set(0, -heading, 0.28);
    stamp.updateMatrix();
    bead.setMatrixAt(index, stamp.matrix);
    bead.instanceMatrix.needsUpdate = true;

    // 2. Heat-affected zone & soot halo on steel plate beside the ripple.
    stamp.position.set(x, workY + 0.0005, z);
    stamp.scale.set(width * 1.55, 0.0008, width * 1.9);
    stamp.rotation.set(0, -heading, 0);
    stamp.updateMatrix();
    haz.setMatrixAt(index, stamp.matrix);
    haz.instanceMatrix.needsUpdate = true;

    // 3. Crusty thicker matte slag shell sitting directly ON TOP of the weld ripple.
    stamp.position.set(x, workY + 0.0032, z + Math.sin(index * 1.7) * 0.0012);
    stamp.scale.set(width * 0.82, rippleHeight * 1.25 + 0.002, width * 1.15);
    stamp.rotation.set(0.05 * Math.sin(index * 2.1), -heading, 0.12);
    stamp.updateMatrix();
    slag.setMatrixAt(index, stamp.matrix);
    slag.instanceMatrix.needsUpdate = true;

    // 4. Optional spatter droplets around the bead (heavier at high current / defects).
    const spatterChance = fAmp > 1.18 ? 0.45 : defect ? 0.35 : 0.08;
    if (Math.random() < spatterChance) {
      const si = spatterNext++ % spatterCap;
      spatter.count = Math.min(spatterCap, Math.max(spatter.count, si + 1));
      const side = (Math.random() < 0.5 ? -1 : 1) * (width * 1.25 + Math.random() * 0.036);
      const sx = x + (Math.random() - 0.5) * 0.018;
      const sz = z + side;
      const sr = 0.0014 + Math.random() * 0.0018;
      stamp.position.set(sx, workY + 0.0008, sz);
      stamp.scale.set(sr * 1.2, sr * 0.65, sr);
      stamp.rotation.set(0, Math.random() * 3, 0);
      stamp.updateMatrix();
      spatter.setMatrixAt(si, stamp.matrix);
      spatter.setColorAt(si, spatterCol);
      spatter.instanceMatrix.needsUpdate = true;
      if (spatter.instanceColor) spatter.instanceColor.needsUpdate = true;
      spatterList[si] = { index: si, x: sx, z: sz, brushed: false, stuck: fAmp > 1.25 && Math.random() < 0.45 };
    }

    updateBeadColor(rec, 1);
    cooling.set(index, rec);
  }

  return {
    bead,
    slag,
    haz,
    spatter,
    reset() {
      bead.count = slag.count = haz.count = spatter.count = 0;
      next = spatterNext = 0;
      keys.fill(undefined);
      records.length = 0;
      spatterList.length = 0;
      cells.clear();
      cooling.clear();
      last.set(99, 0, 0);
      spots.reset();
      smoke.reset();
      chips.reset();
      dust.reset();
    },
    gap() {
      last.x = 99;
    },
    spawnStrike(tip) {
      spots.burst(tip, 28, 1.3);
    },
    deposit(wx, wy, width, now, defect, fAmp = 1) {
      const x = seamX(wx),
        z = seamZ(wy),
        w = width * 0.0022;
      const distance = Math.hypot(x - last.x, z - last.z);
      if (distance < 0.004 && Math.abs(lastWidth - w) < 0.005) return;
      const heading = last.x < 50 && distance > 0.001 ? Math.atan2(z - last.z, x - last.x) : 0;
      const steps = distance < 0.12 ? Math.max(1, Math.ceil(distance / 0.005)) : 1;
      for (let i = 1; i <= steps; i++) {
        depositPoint(
          T.MathUtils.lerp(last.x, x, i / steps),
          T.MathUtils.lerp(last.z, z, i / steps),
          w,
          heading,
          now,
          defect,
          fAmp,
        );
      }
      last.set(x, 0, z);
      lastWidth = w;
    },
    getCleaningStats() {
      let slagLeft = 0,
        sootLeft = 0;
      const total = records.length;
      for (let i = 0; i < total; i++) {
        if (!records[i].chipped) slagLeft++;
        if (!records[i].brushed) sootLeft++;
      }
      return {
        total,
        slagLeft,
        sootLeft,
        chipProgress: total ? Math.round(((total - slagLeft) / total) * 100) : 100,
        brushProgress: total ? Math.round(((total - sootLeft) / total) * 100) : 100,
      };
    },
    nextTarget(kind) {
      // Find leftmost uncleaned segment so keyboard/button actions guide smoothly left-to-right.
      let best = null;
      for (let i = 0; i < records.length; i++) {
        const r = records[i];
        const pending = kind === 'chip' ? !r.chipped : !r.brushed;
        if (pending && (!best || r.x < best.x)) best = r;
      }
      return best ? vec(best.x, workY + 0.008, best.z) : null;
    },
    chipAt(wx, wy, allowNearest = true) {
      const tx = seamX(wx),
        tz = seamZ(wy);
      let cx = tx,
        cz = tz;
      let hitCount = 0;
      const radiusSq = 0.082 * 0.082; // ~8cm shatter span along seam per hammer strike
      for (let i = 0; i < records.length; i++) {
        const r = records[i];
        if (r.chipped) continue;
        const d2 = (r.x - cx) ** 2 + (r.z - cz) ** 2;
        if (d2 <= radiusSq) {
          r.chipped = true;
          slag.setMatrixAt(r.index, zeroStamp.matrix);
          hitCount++;
        }
      }
      if (!hitCount && allowNearest) {
        let best = null,
          bestD2 = Infinity;
        for (let i = 0; i < records.length; i++) {
          const r = records[i];
          if (r.chipped) continue;
          const d2 = (r.x - tx) ** 2 + (r.z - tz) ** 2;
          if (d2 < bestD2) {
            bestD2 = d2;
            best = r;
          }
        }
        if (best && bestD2 < 0.24 * 0.24) {
          cx = best.x;
          cz = best.z;
          for (let i = 0; i < records.length; i++) {
            const r = records[i];
            if (!r.chipped && (r.x - cx) ** 2 + (r.z - cz) ** 2 <= radiusSq) {
              r.chipped = true;
              slag.setMatrixAt(r.index, zeroStamp.matrix);
              hitCount++;
            }
          }
        }
      }
      if (hitCount > 0) {
        slag.instanceMatrix.needsUpdate = true;
        const pt = vec(cx, workY + 0.008, cz);
        chips.burst(pt, 24, 1.1);
        spots.burst(pt, 6, 0.5);
        return { hit: true, point: pt };
      }
      return { hit: false, point: vec(cx, workY + 0.008, cz) };
    },
    brushAt(wx, wy, allowNearest = false) {
      const tx = seamX(wx),
        tz = seamZ(wy);
      let cx = tx,
        cz = tz;
      let hitCount = 0;
      const radiusSq = 0.095 * 0.095;
      for (let i = 0; i < records.length; i++) {
        const r = records[i];
        if (!r.chipped || r.brushed) continue;
        if ((r.x - cx) ** 2 + (r.z - cz) ** 2 <= radiusSq) {
          r.brushed = true;
          updateBeadColor(r, 0);
          hitCount++;
        }
      }
      if (!hitCount && allowNearest) {
        let best = null,
          bestD2 = Infinity;
        for (let i = 0; i < records.length; i++) {
          const r = records[i];
          if (!r.brushed) {
            const d2 = (r.x - tx) ** 2 + (r.z - tz) ** 2;
            if (d2 < bestD2) {
              bestD2 = d2;
              best = r;
            }
          }
        }
        if (best && bestD2 < 0.22 * 0.22) {
          cx = best.x;
          cz = best.z;
          for (let i = 0; i < records.length; i++) {
            const r = records[i];
            if (!r.brushed && (r.x - cx) ** 2 + (r.z - cz) ** 2 <= radiusSq) {
              r.brushed = true;
              updateBeadColor(r, 0);
              hitCount++;
            }
          }
        }
      }
      // Sweep loose spatter BBs away when brushed!
      let spatterMoved = false;
      for (let i = 0; i < spatterList.length; i++) {
        const sp = spatterList[i];
        if (!sp || sp.brushed || sp.stuck) continue;
        if ((sp.x - cx) ** 2 + (sp.z - cz) ** 2 <= 0.085 * 0.085) {
          sp.brushed = true;
          spatter.setMatrixAt(sp.index, zeroStamp.matrix);
          spatterMoved = true;
        }
      }
      if (spatterMoved) spatter.instanceMatrix.needsUpdate = true;

      if (hitCount > 0 || spatterMoved) {
        if (bead.instanceColor) bead.instanceColor.needsUpdate = true;
        if (haz.instanceColor) haz.instanceColor.needsUpdate = true;
        const pt = vec(cx, workY + 0.008, cz);
        dust.burst(pt, 9, 0.8);
        spots.burst(pt, 3, 0.4);
        return { hit: true, point: pt };
      }
      return { hit: false, point: vec(cx, workY + 0.008, cz) };
    },
    update(now, dt, active, tip, quality, height, ampRatio = 1) {
      position.copy(tip);
      position.y = workY + 0.008;
      for (const [index, rec] of cooling) {
        const heat = Math.max(0, 1 - (now - rec.now) / 1900);
        updateBeadColor(rec, heat);
        if (!heat) cooling.delete(index);
      }
      if (bead.count > 0) {
        if (bead.instanceColor) bead.instanceColor.needsUpdate = true;
        if (slag.instanceColor) slag.instanceColor.needsUpdate = true;
        if (haz.instanceColor) haz.instanceColor.needsUpdate = true;
      }

      // Dynamic flickering electric arc cone & molten pool.
      const flicker = active ? 0.78 + Math.sin(now * 0.075) * 0.14 + Math.random() * 0.25 : 0;
      pool.visible = core.visible = arcCone.visible = active;
      if (active) {
        const poolScale = 0.85 + 0.22 * ampRatio + Math.sin(now * 0.03) * 0.08;
        pool.position.copy(position);
        pool.scale.set(0.029 * poolScale, 0.0055, 0.019 * poolScale);
        core.position.copy(tip);
        core.scale.setScalar(0.009 * flicker);
        arcCone.position.set(tip.x, (tip.y + position.y) * 0.5, tip.z);
        arcCone.scale.set(flicker, Math.max(0.4, (tip.y - workY) / 0.015), flicker);
        arc.position.set(tip.x, tip.y + 0.04, tip.z);
        arc.intensity = (0.75 + 0.35 * ampRatio) * flicker;
      } else {
        arc.intensity = 0;
      }

      spots.update(dt, active, position, quality.sparks, height, Math.max(0.8, ampRatio));
      smoke.update(dt, active, position, quality.smoke, height, 1);
      chips.update(dt, false, position, 96, height);
      dust.update(dt, false, position, 64, height);
    },
  };
}
