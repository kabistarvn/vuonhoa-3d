// The people, their little hedgehogs, and the player's own hand seen in first person.
import * as THREE from "three";
import { mergeGeometries } from "./flora.js";
import { stand } from "./models.js";
import { time, patch, glow, flatShadow } from "./gfx.js";
import { shared, canvasTexture } from "./kit.js";
import { wear, WEAR } from "./wear.js";

const CAN_TURN = Math.PI; // the model's spout points to +z; she faces -z
const SKIN = 0xf6c29c, SLEEVE = 0xeee3a8;
export const SPOUT = new THREE.Vector3(0, 0.45, 0.46); // the rose of the can, in the can's own units

const turnTo = (from, to, k) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * Math.min(1, k);

const blob = () =>
  shared("blob", () => {
    const t = canvasTexture(64, 64, (g) => {
      const r = g.createRadialGradient(32, 32, 4, 32, 32, 31);
      r.addColorStop(0, "rgba(14,30,6,.55)");
      r.addColorStop(1, "rgba(14,30,6,0)");
      g.fillStyle = r;
      g.fillRect(0, 0, 64, 64);
    });
    return new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, fog: false });
  });

// Turns the colours of the dress and ribbon round the colour wheel; skin and straw stay.
const OUTFIT = `#include <map_fragment>
  {
    vec3 c = sqrt(max(diffuseColor.rgb, 0.0));
    float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b)), d = mx - mn;
    float s = mx > 0.0 ? d / mx : 0.0, h = 0.0;
    if (d > 1e-4) {
      if (mx == c.r) h = mod((c.g - c.b) / d, 6.0);
      else if (mx == c.g) h = (c.b - c.r) / d + 2.0;
      else h = (c.r - c.g) / d + 4.0;
      h /= 6.0;
    }
    float cloth = smoothstep(0.27, 0.34, h) * (1.0 - smoothstep(0.64, 0.7, h)) * smoothstep(0.08, 0.18, s);
    float ribbon = max(smoothstep(0.87, 0.91, h), 1.0 - smoothstep(0.012, 0.03, h)) * smoothstep(0.4, 0.52, s);
    float k = clamp(cloth + ribbon, 0.0, 1.0) * step(0.001, uHue);
    if (k > 0.0) {
      vec3 rgb = clamp(abs(mod(fract(h + uHue) * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
      vec3 n = mx * mix(vec3(1.0), rgb, s);
      diffuseColor.rgb = mix(diffuseColor.rgb, n * n, k);
    }
    // the straw of the hat, in the colour a player goes by
    float straw = smoothstep(0.7, 0.745, vTall) * smoothstep(0.03, 0.05, h) * (1.0 - smoothstep(0.2, 0.25, h)) * smoothstep(0.5, 0.66, mx) * uHatOn;
    diffuseColor.rgb = mix(diffuseColor.rgb, uHat * mx * mx * 1.25 + 0.03 * mx, straw);
  }`;

export function makeFolk(env) {
  const { models } = env;

  // hand: the vertex furthest to her left side, below the hat
  let hand = null;
  if (models.gardener) {
    const probe = stand(models.gardener, { height: 1.6, turn: Math.PI });
    probe.updateMatrix();
    const at = models.gardener.geometry.attributes.position, p = new THREE.Vector3();
    hand = new THREE.Vector3();
    for (let i = 0; i < at.count; i++) {
      p.fromBufferAttribute(at, i).applyMatrix4(probe.matrix);
      if (p.y > 0.3 && p.y < 0.85 && p.x < hand.x) hand.copy(p);
    }
  }

  function person({ hue = 0, height = 1.6, can = false, shadow = "blob", hat = null, who = -1 } = {}) {
    const u = { uStride: { value: 0 }, uAmp: { value: 0 }, uHue: { value: hue }, uHat: { value: new THREE.Color(hat ?? 0xffffff) }, uHatOn: { value: hat === null ? 0 : 1 } };
    // No skeleton: the feet step and the free arm swings by moving those vertices.
    const strider = (material) =>
      patch(material, "stride", (s) => {
        s.uniforms.uStride = u.uStride;
        s.uniforms.uAmp = u.uAmp;
        s.vertexShader = "uniform float uStride, uAmp;\n" + s.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
          {
            float side = sign(position.x), swing = sin(uStride) * uAmp;
            float leg = 1.0 - smoothstep(0.06, 0.2, position.y);
            transformed.z += side * swing * leg * 0.12;
            transformed.y += max(0.0, side * swing) * leg * 0.06;
            float arm = max(0.0, abs(position.x) - 0.17) * step(position.y, 0.55) * step(0.22, position.y);
            if (position.x < 0.0) transformed.z += swing * arm * 0.9;
          }`);
      });
    const root = new THREE.Group(), body = new THREE.Group();
    root.add(body);
    let herCan = null, spot = null;
    if (models.gardener) {
      const girl = stand(models.gardener, { height, turn: Math.PI, shadow: false });
      girl.material = strider(models.gardener.material.clone());
      patch(girl.material, "outfit", (s) => {
        s.uniforms.uHue = u.uHue;
        s.uniforms.uHat = u.uHat;
        s.uniforms.uHatOn = u.uHatOn;
        s.vertexShader = "varying float vTall;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n  vTall = position.y;");
        s.fragmentShader = "uniform float uHue, uHatOn;\nuniform vec3 uHat;\nvarying float vTall;\n" + s.fragmentShader.replace("#include <map_fragment>", OUTFIT);
      });
      girl.receiveShadow = true;
      body.add(girl);
      if (shadow === "flat") flatShadow(girl, strider);
      else {
        spot = new THREE.Mesh(shared("blob-plane", () => new THREE.PlaneGeometry(0.9, 0.9).rotateX(-Math.PI / 2)), blob());
        spot.position.y = 0.062;
        spot.renderOrder = 1;
        root.add(spot);
      }
      if (can && models.can) {
        const k = height / 1.6;
        herCan = stand(models.can, { x: (hand.x + 0.02) * k, y: (hand.y - 0.24) * k, z: (hand.z - 0.05) * k, height: 0.31 * k, turn: CAN_TURN, shadow: false });
        herCan.rotation.order = "YXZ";
        body.add(herCan);
        if (shadow === "flat") flatShadow(herCan);
      }
    }
    let going = 0, worn = null, wears = -1;
    const dress = (n) => { // ears, wings and the like
      if (n === wears) return;
      wears = n;
      worn?.removeFromParent();
      worn = n >= 0 && n < WEAR ? wear(env, n) : null;
      if (worn) { worn.scale.setScalar(height / 1.6); body.add(worn); }
    };
    dress(who);
    return {
      wear: dress,
      setHat(colour) { u.uHatOn.value = colour === null ? 0 : 1; if (colour !== null) u.uHat.value.set(colour); },
      root, body, can: herCan, spot, height,
      get position() { return root.position; },
      setHue: (v) => (u.uHue.value = v),
      face(angle, dt) { root.rotation.y = turnTo(root.rotation.y, angle, dt * 12); },
      // `walked` is the distance covered this frame
      step(dt, walked) {
        u.uStride.value += walked * 7;
        going += ((walked > 1e-4 ? 1 : 0) - going) * Math.min(1, dt * 9);
        u.uAmp.value = going;
        const stride = u.uStride.value;
        body.position.y = Math.abs(Math.cos(stride)) * 0.04 * going + Math.sin(time.value * 2.2 + root.id) * 0.005;
        body.rotation.z = Math.sin(stride) * 0.035 * going;
        body.rotation.x = -0.05 * going;
      },
      hop(t) { body.position.y += Math.max(0, Math.sin(t * 9)) * 0.14; },
    };
  }

  // a small companion that trots along
  function pet(tint) {
    if (!models.hedgehog) return null;
    const root = new THREE.Group();
    const skin = stand(models.hedgehog, { height: 0.44, turn: Math.PI, shadow: false });
    if (tint) {
      skin.material = models.hedgehog.material.clone();
      skin.material.color.setHex(tint);
    }
    skin.receiveShadow = true;
    flatShadow(skin);
    root.add(skin);
    const base = skin.scale.x;
    let hop = 0;
    return {
      root,
      follow(dt, tx, tz, watcher) {
        const dx = tx - root.position.x, dz = tz - root.position.z, gap = Math.hypot(dx, dz);
        if (gap > 0.08) {
          const step = Math.min(gap, gap * 4 * dt);
          root.position.x += (dx / gap) * step;
          root.position.z += (dz / gap) * step;
          root.rotation.y = turnTo(root.rotation.y, Math.atan2(-dx, -dz), dt * 10);
          hop += step * 11;
        } else {
          hop = 0;
          // standing still it looks round at whoever is watching
          if (watcher) root.rotation.y = turnTo(root.rotation.y, Math.atan2(root.position.x - watcher.x, root.position.z - watcher.z) + 0.75, dt * 3);
        }
        const lift = Math.abs(Math.sin(hop)), breathe = Math.sin(time.value * 3) * 0.012;
        skin.position.y = lift * 0.09;
        skin.scale.set(base * (1.04 - lift * 0.06 - breathe), base * (0.95 + lift * 0.09 + breathe), base * (1.04 - lift * 0.06 - breathe));
      },
    };
  }

  // the right hand and can for the first-person camera
  function hands() {
    const group = new THREE.Group();
    if (!models.can) return { group, can: null, grip: null };
    const skin = glow(new THREE.MeshStandardMaterial({ color: SKIN, roughness: 0.55 }), 0.06);
    const cloth = new THREE.MeshStandardMaterial({ color: SLEEVE, roughness: 0.9, normalMap: env.tex.paint.normalMap });
    const can = stand(models.can, { x: 0.035, y: -0.415, z: -0.76, height: 0.196, turn: CAN_TURN + 0.95, shadow: false });
    group.add(can);

    // fingers wrapped round the handle, built in the can's own units (handle top at y 0.73, z -0.18)
    const bar = (z) => new THREE.Vector3(0, 0.728 - 1.5 * (z + 0.18) ** 2, z);
    const around = (z, deg, r) => bar(z).add(new THREE.Vector3(Math.cos((deg * Math.PI) / 180) * r, Math.sin((deg * Math.PI) / 180) * r, 0));
    const parts = [];
    const limb = (points, r0, r1) => {
      const curve = new THREE.CatmullRomCurve3(points);
      const seg = 18, radial = 10;
      const g = new THREE.TubeGeometry(curve, seg, 1, radial);
      const p = g.attributes.position, c = new THREE.Vector3();
      for (let i = 0; i <= seg; i++) {
        curve.getPointAt(i / seg, c);
        const t = i / seg, r = (r0 + (r1 - r0) * t) * (1 + 0.07 * Math.sin(t * Math.PI * 3) ** 2);
        for (let j = 0; j <= radial; j++) {
          const k = i * (radial + 1) + j;
          p.setXYZ(k, c.x + (p.getX(k) - c.x) * r, c.y + (p.getY(k) - c.y) * r, c.z + (p.getZ(k) - c.z) * r);
        }
      }
      g.computeVertexNormals();
      const end = curve.getPointAt(1), head = curve.getPointAt(0);
      parts.push(g.toNonIndexed(), new THREE.SphereGeometry(r1, 10, 8).translate(end.x, end.y, end.z).toNonIndexed(), new THREE.SphereGeometry(r0, 10, 8).translate(head.x, head.y, head.z).toNonIndexed());
    };
    [[-0.082, 0.03], [-0.145, 0.032], [-0.208, 0.031], [-0.266, 0.027]].forEach(([z, r]) => {
      const R = 0.034 + r;
      limb([around(z, 25, R + 0.035), around(z, 80, R + 0.012), around(z, 135, R), around(z, 195, R), around(z, 250, R)], r * 1.18, r * 0.86);
    });
    limb([around(-0.14, 8, 0.12), around(-0.085, -35, 0.088), around(-0.05, -80, 0.07), around(-0.04, -120, 0.068)], 0.05, 0.028);
    const palmAt = around(-0.175, 28, 0.128);
    parts.push(new THREE.SphereGeometry(1, 18, 14).scale(0.062, 0.075, 0.14).rotateZ(-0.5).translate(palmAt.x, palmAt.y, palmAt.z).toNonIndexed());
    for (const g of parts) g.deleteAttribute("uv");
    can.add(new THREE.Mesh(mergeGeometries(parts), skin));

    // wrist and sleeve run from the palm down out of the picture
    can.updateMatrix();
    const wrist = palmAt.clone().applyMatrix4(can.matrix), elbow = new THREE.Vector3(0.36, -0.7, -0.38);
    const along = elbow.clone().sub(wrist), len = along.length();
    const tube = (from, to, r0, r1, material) => {
      const a = wrist.clone().addScaledVector(along, from), b = wrist.clone().addScaledVector(along, to);
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, len * (to - from), 16, 1, false), material);
      m.position.copy(a).add(b).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.clone().normalize());
      group.add(m);
    };
    tube(0, 0.14, 0.019, 0.024, skin);
    tube(0.11, 0.19, 0.036, 0.038, cloth); // turned-up cuff
    tube(0.17, 1.1, 0.031, 0.062, cloth);
    // the can and the fingers tip together about the wrist, so the arm stays joined
    const grip = new THREE.Group();
    grip.position.copy(wrist);
    can.position.sub(wrist);
    grip.add(can);
    group.add(grip);
    group.traverse((o) => { o.frustumCulled = false; });
    return { group, can, grip };
  }

  return { person, pet, hands };
}
