// Passing effects: pouring water, sparkles and picked flowers flying to the basket.
// `scene()` gives whichever place is on screen.
import * as THREE from "three";
import { rand, between } from "./flora.js";
import { canvasTexture, shared } from "./kit.js";
import { SPOUT } from "./folk.js";
import { cut } from "./plants.js";

export function makeEffects(scene) {
  const DROPS = 130;
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.017, 8, 6), new THREE.MeshStandardMaterial({ color: 0xbfe9ff, roughness: 0.06, metalness: 0.2, transparent: true, opacity: 0.82, emissive: 0x2b6f9c, envMapIntensity: 1.6 }), DROPS);
  drops.frustumCulled = false;
  drops.visible = false;
  let pour = null; // { to, t, can, tip(k), fine }
  const from = new THREE.Vector3(), tipAxis = new THREE.Vector3(-0.58, 0, 0.814);
  const offsets = Array.from({ length: DROPS }, () => [rand(), between(-1, 1), between(-1, 1)]);
  const up = new THREE.Vector3(0, 1, 0), here = new THREE.Vector3(), ahead = new THREE.Vector3();
  const dummy = new THREE.Object3D();

  function stopPour() {
    pour?.tip(0);
    pour = null;
    drops.visible = false;
  }
  function water(to, { can, grip, fine, origin }) {
    stopPour();
    scene().add(drops);
    pour = {
      to, t: 0, can, fine, origin,
      tip(k) {
        if (grip) grip.quaternion.setFromAxisAngle(tipAxis, k * 0.42);
        else if (can) can.rotation.x = k * 0.75;
      },
    };
  }
  function updateDrops(dt) {
    if (!pour) return;
    pour.t += dt;
    pour.tip(THREE.MathUtils.smoothstep(pour.t, 0, 0.22) * (1 - THREE.MathUtils.smoothstep(pour.t, 1.05, 1.35)));
    if (pour.t > 1.35) return stopPour();
    if (pour.can) {
      pour.can.updateWorldMatrix(true, false);
      from.copy(SPOUT).applyMatrix4(pour.can.matrixWorld);
    } else from.copy(pour.origin).setY(0.9);
    offsets.forEach(([phase, ox, oz], i) => {
      const u = (phase + pour.t * 1.7) % 1;
      const at = (k, out) => {
        out.lerpVectors(from, pour.to, k);
        out.y += Math.sin(k * Math.PI) * 0.42;
        out.x += ox * k * 0.75;
        out.z += oz * k * 0.6;
        return out;
      };
      at(u, here);
      at(Math.min(1, u + 0.04), ahead).sub(here).normalize();
      dummy.position.copy(here);
      dummy.quaternion.setFromUnitVectors(up, ahead);
      const s = u < pour.t * 1.9 && pour.t < 1.05 + u * 0.25 ? 1 : 0;
      const size = s * (pour.fine ? 0.6 : 1.7); // seen from behind, fine drops would vanish
      dummy.scale.set(size * 0.75, size * (1.2 + u * 1.3), size * 0.75);
      dummy.updateMatrix();
      drops.setMatrixAt(i, dummy.matrix);
    });
    drops.instanceMatrix.needsUpdate = true;
    drops.visible = true;
  }

  const star = canvasTexture(64, 64, (g) => {
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 30);
    r.addColorStop(0, "rgba(255,255,255,1)");
    r.addColorStop(0.25, "rgba(255,236,150,.85)");
    r.addColorStop(1, "rgba(255,200,60,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
  });
  const sparks = [];
  function burst(x, y, z, n = 26, spread = 1) {
    for (let i = 0; i < n; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: star, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
      s.position.set(x + between(-1, 1) * spread, y + between(0, 0.25), z + between(-0.7, 0.7) * spread);
      s.scale.setScalar(0);
      scene().add(s);
      sparks.push({ s, vy: between(0.35, 1.1), age: -between(0, 0.3), size: between(0.07, 0.17) });
    }
  }
  function updateSparks(dt) {
    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i];
      p.age += dt;
      p.s.position.y += p.vy * dt;
      p.s.scale.setScalar(p.age > 0 ? p.size * Math.sin(Math.min(1, p.age / 0.9) * Math.PI) : 0);
      if (p.age > 0.9) {
        p.s.removeFromParent();
        p.s.material.dispose();
        sparks.splice(i, 1);
      }
    }
  }

  const flying = [];
  // blooms leave `places` and arc to `target`, a live position
  function fly(places, kind, target) {
    places.forEach((s, i) => {
      const m = cut(kind, undefined, 1);
      m.position.set(s.x, s.y ?? 0.2, s.z);
      m.rotation.y = s.turn ?? i;
      scene().add(m);
      flying.push({ m, from: m.position.clone(), target, t: -i * 0.05 });
    });
  }
  function updateFlying(dt) {
    const to = new THREE.Vector3();
    for (let i = flying.length - 1; i >= 0; i--) {
      const f = flying[i];
      f.t += dt * 1.6;
      if (f.t <= 0) continue;
      const u = Math.min(f.t, 1);
      f.m.position.lerpVectors(f.from, to.copy(f.target).setY(1.1), u * u);
      f.m.position.y += Math.sin(u * Math.PI) * 1.2;
      f.m.scale.setScalar(1 - 0.7 * u);
      if (f.t >= 1) { f.m.removeFromParent(); flying.splice(i, 1); }
    }
  }

  // ---------- fireworks ----------
  const shells = [];
  const spark = () => shared("spark", () => canvasTexture(64, 64, (g) => { // a clear dot with a bright heart, seen against daylight
    const r = g.createRadialGradient(32, 32, 1, 32, 32, 31);
    r.addColorStop(0, "#fff"); r.addColorStop(0.42, "rgba(255,255,255,1)"); r.addColorStop(0.6, "rgba(235,235,235,.75)"); r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  }));
  function firework(x, y, z, colour) {
    const n = 110, g = new THREE.BufferGeometry(), dirs = [];
    for (let i = 0; i < n; i++) { // evenly over a ball
      const a = i * 2.39996, h = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - h * h), k = between(0.85, 1.1);
      dirs.push([Math.cos(a) * r * k, h * k, Math.sin(a) * r * k]);
    }
    g.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3));
    const m = new THREE.Points(g, new THREE.PointsMaterial({ map: spark(), color: colour, size: 0.42, transparent: true, depthWrite: false, fog: false, toneMapped: false }));
    m.position.set(x, y, z);
    m.frustumCulled = false;
    scene().add(m);
    shells.push({ m, dirs, t: 0 });
  }
  function updateShells(dt) {
    for (let i = shells.length - 1; i >= 0; i--) {
      const f = shells[i], p = f.m.geometry.attributes.position;
      f.t += dt;
      const out = 2.7 * (1 - Math.exp(-f.t * 2.8)), fall = 0.9 * f.t * f.t;
      f.dirs.forEach(([a, b, c], k) => p.setXYZ(k, a * out, b * out - fall, c * out));
      p.needsUpdate = true;
      f.m.material.opacity = Math.max(0, 1 - f.t / 1.7);
      if (f.t > 1.7) { f.m.removeFromParent(); f.m.geometry.dispose(); f.m.material.dispose(); shells.splice(i, 1); }
    }
  }

  return {
    water, burst, fly, firework,
    update(dt) { updateDrops(dt); updateSparks(dt); updateFlying(dt); updateShells(dt); },
    clear() {
      stopPour();
      drops.removeFromParent();
      for (const p of sparks.splice(0)) p.s.removeFromParent();
      for (const f of flying.splice(0)) f.m.removeFromParent();
      for (const f of shells.splice(0)) f.m.removeFromParent();
    },
  };
}
