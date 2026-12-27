// The stone fountain: three tiers of rounded blocks and water that really runs. Everything is
// built one unit wide with gravity 1, then scaled; `uRate` turns seconds into that time, so a
// small fountain splashes quicker than a large one, as it should.
import * as THREE from "three";
import { mergeGeometries, lotus } from "./flora.js";
import { patch, time, worldUV } from "./gfx.js";
import { shared, paintColor } from "./kit.js";
import { reseed, rnd, span, smooth, mix } from "./living.js";

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
// water levels, and where each fall leaves its bowl and lands
const LOW = 0.15, MID = 0.425, TOP = 0.612;
const FALLS = [
  { angles: [45, 135, 225, 315], half: 0.052, from: 0.283, r0: 0.19, y: MID, to: LOW, out: 0.075 },
  { angles: [0, 90, 180, 270], half: 0.031, from: 0.154, r0: 0.092, y: TOP, to: MID, out: 0.055 },
];
const landing = (f) => f.from + f.out * Math.sqrt(2 * (f.y - f.to));
const JET = 0.62; // speed of the little jet on top

// ---------------------------------------------------------------- stone
// A closed outline with its corners rounded off.
function rounded(corners, r, steps = 2) {
  const out = [], n = corners.length;
  corners.forEach((c, i) => {
    const p = new THREE.Vector2(...c), a = new THREE.Vector2(...corners[(i + n - 1) % n]).sub(p), b = new THREE.Vector2(...corners[(i + 1) % n]).sub(p);
    const k = Math.min(r, a.length() * 0.45, b.length() * 0.45);
    const from = p.clone().addScaledVector(a.normalize(), k), to = p.clone().addScaledVector(b.normalize(), k);
    for (let j = 0; j <= steps; j++) {
      const t = j / steps, q = from.clone().multiplyScalar((1 - t) ** 2).addScaledVector(p, 2 * t * (1 - t)).addScaledVector(to, t * t);
      out.push(q);
    }
  });
  return out;
}

// One block: the outline swept round the middle from angle a0 to a1, its ends rounded too.
function block(outline, a0, a1, round, stride = 0.19) {
  const mid = outline.reduce((s, p) => s.add(p), new THREE.Vector2()).divideScalar(outline.length);
  const reach = Math.max(...outline.map((p) => p.distanceTo(mid))), e = Math.min(round / mid.x, (a1 - a0) * 0.3);
  const rings = [[a0, 0], [a0, 1 - round / reach], [a0 + e * 0.3, 1 - (round / reach) * 0.3], [a0 + e, 1]];
  const steps = Math.max(1, Math.round((a1 - a0 - e * 2) / stride));
  for (let i = 1; i < steps; i++) rings.push([mix(a0 + e, a1 - e, i / steps), 1]);
  rings.push([a1 - e, 1], [a1 - e * 0.3, 1 - (round / reach) * 0.3], [a1, 1 - round / reach], [a1, 0]);
  const pos = [], idx = [], n = outline.length;
  for (const [a, k] of rings)
    for (const p of outline) {
      const r = mid.x + (p.x - mid.x) * k;
      pos.push(Math.sin(a) * r, mid.y + (p.y - mid.y) * k, Math.cos(a) * r);
    }
  for (let i = 0; i + 1 < rings.length; i++)
    for (let j = 0; j < n; j++) {
      const a = i * n + j, b = i * n + ((j + 1) % n), c = a + n, d = b + n;
      idx.push(a, c, b, b, c, d);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const HONEY = [[1.62, 1.08, 0.6], [1.45, 0.98, 0.58], [1.7, 1.2, 0.74], [1.36, 0.9, 0.52], [1.56, 1.14, 0.74]];
function masonry() {
  reseed(21);
  const parts = [];
  const lay = (corners, a0, a1, round = 0.015, gap = 0.0035) => {
    const dr = span(-0.003, 0.003), dy = span(-0.0025, 0.0025), g = gap / corners[1][0];
    const shape = block(rounded(corners.map(([r, y]) => [r + dr, y + dy]), round), a0 + g, a1 - g, round * 0.85);
    const p = shape.attributes.position, colour = new Float32Array(p.count * 3), c = HONEY[Math.floor(rnd() * HONEY.length)], k = span(0.88, 1.08);
    const [y0, y1] = [corners[0][1], corners[2][1]];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(x, z);
      const u = (((Math.atan2(x, z) - a0) % TAU) + TAU) % TAU / (a1 - a0);
      let shade = k * mix(0.62, 1, smooth(Math.min(u, 1 - u), 0, 0.07)) * mix(0.7, 1, smooth(y, y0, y0 + (y1 - y0) * 0.3)); // darker in the joints
      // wet where the water stands or runs
      const wet = Math.max(...[[LOW, 0.4], [MID, 0.215], [TOP, 0.112]].map(([level, edge]) => (r < edge ? 1 - smooth(y, level, level + 0.02) : 0)));
      shade *= mix(1, 0.55, Math.max(0, wet));
      colour.set([c[0] * shade, c[1] * shade, c[2] * shade], i * 3);
    }
    shape.setAttribute("color", new THREE.BufferAttribute(colour, 3));
    parts.push(shape.toNonIndexed());
  };
  // what shows in the joints: one dark ring a little inside the blocks
  const mortar = (corners, k = 0.83) => {
    const mid = corners.reduce((s, c) => [s[0] + c[0] / 4, s[1] + c[1] / 4], [0, 0]);
    const g = block(rounded(corners.map(([r, y]) => [mid[0] + (r - mid[0]) * k, mid[1] + (y - mid[1]) * k]), 0.01, 1), 0, TAU, 0.002, 0.27).toNonIndexed();
    const c = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < c.length; i += 3) c.set([0.52, 0.38, 0.24], i);
    g.setAttribute("color", new THREE.BufferAttribute(c, 3));
    parts.push(g);
  };
  const ring = (corners, n, turn = 0, round) => {
    mortar(corners);
    for (let i = 0; i < n; i++) lay(corners, ((i + turn) / n) * TAU, ((i + 1 + turn) / n) * TAU, round);
  };
  // a rim with low stones where the water leaves
  const rim = ([r0, r1, y0, y1], fall, sill, wide, between) => {
    mortar([[r0, y0], [r1, y0], [r1, sill], [r0, sill]], 0.62);
    fall.angles.forEach((deg, i) => {
      const a = deg * DEG, next = (fall.angles[(i + 1) % 4] + (i === 3 ? 360 : 0)) * DEG;
      lay([[r0, y0], [r1, y0], [r1, sill], [r0, sill]], a - wide, a + wide, 0.01);
      for (let k = 0; k < between; k++) {
        const from = mix(a + wide, next - wide, k / between), to = mix(a + wide, next - wide, (k + 1) / between);
        lay([[r0, y0], [r1 - 0.006, y0], [r1, y1], [r0 + 0.006, y1]], from, to, 0.018);
      }
    });
  };
  ring([[0.392, -0.03], [0.47, -0.03], [0.478, 0.105], [0.392, 0.105]], 13, 0.3);
  ring([[0.386, 0.102], [0.49, 0.102], [0.499, 0.208], [0.392, 0.208]], 12, 0, 0.022);
  ring([[0.03, 0.1], [0.118, 0.1], [0.082, 0.29], [0.03, 0.29]], 6, 0.2, 0.012);
  ring([[0.05, 0.282], [0.1, 0.282], [0.262, 0.372], [0.05, 0.372]], 9, 0.1, 0.014);
  rim([0.205, 0.285, 0.368, 0.456], FALLS[0], MID - 0.012, 0.2, 2);
  ring([[0.018, 0.4], [0.064, 0.4], [0.046, 0.512], [0.018, 0.512]], 5, 0.4, 0.008);
  ring([[0.02, 0.504], [0.058, 0.504], [0.142, 0.572], [0.02, 0.572]], 7, 0, 0.01);
  rim([0.104, 0.156, 0.568, 0.632], FALLS[1], TOP - 0.009, 0.23, 1);
  return mergeGeometries(parts);
}

// ---------------------------------------------------------------- water
const NOISE = /* glsl */ `
  float wh(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float wn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(wh(i), wh(i + vec2(1.0, 0.0)), f.x), mix(wh(i + vec2(0.0, 1.0)), wh(i + 1.0), f.x), f.y); }`;
const CAP = "outgoingLight = min(outgoingLight, vec3(3.2));\n#include <opaque_fragment>"; // the sun's mirror image is held to a sparkle

// A still pool: rings run out from wherever water drops in, light dances on the floor.
function poolSkin(points, radius, core, rate) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.07, metalness: 0, envMapIntensity: 1.5 });
  return patch(m, `pool${points.length}|${radius}`, (s) => {
    Object.assign(s.uniforms, { uTime: time, uRate: { value: rate }, uDrops: { value: points } });
    s.vertexShader = "varying vec2 vP;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvP = position.xz;");
    s.fragmentShader = `varying vec2 vP;\nuniform float uTime, uRate;\nuniform vec3 uDrops[${points.length}];\n${NOISE}\n` + s.fragmentShader
      .replace("#include <map_fragment>", `
        float t = uTime * uRate, white = 0.0;
        vec2 slope = vec2(0.0);
        for (int i = 0; i < ${points.length}; i++) {
          vec2 d = vP - uDrops[i].xy; float l = max(length(d), 1e-4), size = uDrops[i].z;
          float phase = l * 210.0 - t * 15.0 + float(i) * 1.7;
          slope += d / l * cos(phase) * exp(-l * 11.0) * size * 1.25;
          float lace = wn(d / l * 5.0 + vec2(l * 60.0 - t * 5.0, float(i) * 9.0)) * 0.6 + wn(vP * 130.0 + t * 1.3) * 0.4;
          white = max(white, smoothstep(0.06 * size + 0.03, 0.01, l + (lace - 0.5) * 0.07 * size));
          white = max(white, 0.5 * smoothstep(0.62, 0.8, lace) * smoothstep(0.13 * size + 0.03, 0.02, l));
        }
        slope += vec2(wn(vP * 46.0 + vec2(t * 1.1, 0.0)) - 0.5, wn(vP * 46.0 + vec2(7.0, -t * 1.2)) - 0.5) * 0.16;
        float r = length(vP) / ${radius.toFixed(3)};
        // the net of light on the floor
        vec2 q = vP * 34.0 + slope * 1.6, k = q; float net = 1.0;
        for (int n = 0; n < 3; n++) {
          float w = t * 0.35 * (1.0 - 3.5 / float(n + 1));
          k = q + vec2(cos(w - k.x) + sin(w + k.y), sin(w - k.y) + cos(w + k.x));
          net += 1.0 / length(vec2(q.x / (sin(k.x + w) * 200.0), q.y / (cos(k.y + w) * 200.0)));
        }
        net = pow(abs(1.17 - pow(net / 3.0, 1.4)), 8.0);
        vec3 water = mix(vec3(0.02, 0.21, 0.27), vec3(0.075, 0.4, 0.43), smoothstep(0.25, 0.95, r));
        water += vec3(0.2, 0.4, 0.36) * clamp(net, 0.0, 1.0) * 0.8;
        water *= mix(0.5, 1.0, smoothstep(1.0, 0.9, r)) * mix(0.55, 1.0, smoothstep(${(core / radius).toFixed(3)}, ${((core / radius) * 1.5).toFixed(3)}, r));
        diffuseColor.rgb = mix(water, vec3(0.9, 0.97, 0.98), clamp(white, 0.0, 1.0) * 0.9);`)
      .replace("#include <normal_fragment_maps>", "normal = normalize((viewMatrix * vec4(-slope.x, 1.0, -slope.y, 0.0)).xyz);")
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(roughness, 0.7, clamp(white, 0.0, 1.0));")
      .replace("#include <opaque_fragment>", CAP);
  });
}

// One sheet of falling water. aFlow: across (-1..1), seconds since it left the bowl, how far down (0..1).
function sheet(fall, deg) {
  const ROWS = 26, SIDES = 14, a0 = deg * DEG, pos = [], flow = [], idx = [];
  const T = Math.sqrt(2 * (fall.y - fall.to)) * 1.02, lead = (fall.from - fall.r0) / 0.16;
  const at = (i) => {
    const s = i / ROWS;
    if (s < 0.22) return { r: mix(fall.r0, fall.from, s / 0.22), y: fall.y, t: (s / 0.22 - 1) * lead, down: 0 };
    const t = ((s - 0.22) / 0.78) * T;
    return { r: fall.from + fall.out * t, y: fall.y - t * t / 2, t, down: t / T };
  };
  for (let i = 0; i <= ROWS; i++) {
    const c = at(i), p = at(Math.max(0, i - 1)), n = at(Math.min(ROWS, i + 1));
    const len = Math.hypot(n.r - p.r, n.y - p.y) || 1, nr = -(n.y - p.y) / len, ny = (n.r - p.r) / len;
    const lip = smooth(i / ROWS, 0, 0.08);
    const half = fall.half * (1 - 0.2 * smooth(c.down, 0, 0.5) + 0.26 * smooth(c.down, 0.72, 1));
    const thick = fall.half * mix(0.02, 1, lip) * (0.19 - 0.06 * smooth(c.down, 0, 0.6) + 0.12 * smooth(c.down, 0.8, 1));
    for (let j = 0; j < SIDES; j++) {
      const a = (j / SIDES) * TAU, u = Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.75, h = Math.sin(a) * thick;
      const r = c.r + nr * h, y = c.y + ny * h, turn = a0 + (u * half) / Math.max(c.r, 0.08);
      pos.push(Math.sin(turn) * r, y, Math.cos(turn) * r);
      flow.push(u, c.t, c.down);
    }
  }
  for (let i = 0; i < ROWS; i++)
    for (let j = 0; j < SIDES; j++) {
      const a = i * SIDES + j, b = i * SIDES + ((j + 1) % SIDES), c = a + SIDES, d = b + SIDES;
      idx.push(a, c, b, b, c, d);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("aFlow", new THREE.Float32BufferAttribute(flow, 3));
  g.setAttribute("aSeed", new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3).fill(rnd() * 40), 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// The little jet: a stem of water rising from the top bowl, thinning out as it slows.
function stem() {
  const ROWS = 12, SIDES = 10, T = JET * 0.8, pos = [], flow = [], idx = [];
  for (let i = 0; i <= ROWS; i++) {
    const t = (i / ROWS) * T, y = TOP - 0.004 + JET * t - (t * t) / 2, r = mix(0.0075, 0.0022, i / ROWS) + 0.008 * (1 - smooth(i, 0, 2));
    for (let j = 0; j < SIDES; j++) {
      const a = (j / SIDES) * TAU;
      pos.push(Math.cos(a) * r, y, -Math.sin(a) * r);
      flow.push(Math.cos(a) * 0.5, t, 0.3 * (i / ROWS));
    }
  }
  for (let i = 0; i < ROWS; i++)
    for (let j = 0; j < SIDES; j++) {
      const a = i * SIDES + j, b = i * SIDES + ((j + 1) % SIDES), c = a + SIDES, d = b + SIDES;
      idx.push(a, b, c, b, d, c);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("aFlow", new THREE.Float32BufferAttribute(flow, 3));
  g.setAttribute("aSeed", new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3).fill(3), 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function sheetSkin(rate) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.1, metalness: 0, envMapIntensity: 1.5, transparent: true });
  return patch(m, "sheet", (s) => {
    Object.assign(s.uniforms, { uTime: time, uRate: { value: rate } });
    s.vertexShader = `attribute vec3 aFlow;\nattribute float aSeed;\nvarying vec4 vFlow;\nuniform float uTime, uRate;\n${NOISE}\n` + s.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
      vFlow = vec4(aFlow, aSeed);
      { // lumps in the water ride down with it
        float w = aFlow.y - uTime * uRate;
        transformed += normal * (wn(vec2(aFlow.x * 2.2 + aSeed, w * 9.0)) - 0.45) * 0.0085 * smoothstep(-0.1, 0.25, aFlow.y);
      }`);
    s.fragmentShader = `varying vec4 vFlow;\nuniform float uTime, uRate;\n${NOISE}\n` + s.fragmentShader
      .replace("#include <map_fragment>", `
        float w = vFlow.y - uTime * uRate, down = vFlow.z;
        float rope = wn(vec2(vFlow.x * 5.0 + vFlow.w, w * 5.0)), thread = wn(vec2(vFlow.x * 14.0 + vFlow.w * 3.0, w * 7.0));
        float streak = rope * 0.55 + thread * 0.45;
        float froth = smoothstep(0.62, 1.0, down + (wn(vec2(vFlow.x * 7.0, w * 16.0)) - 0.5) * 0.4);
        float bright = clamp(smoothstep(0.42, 0.78, streak) * mix(0.35, 1.0, smoothstep(0.0, 0.35, down)) + froth, 0.0, 1.0);
        diffuseColor.rgb = mix(vec3(0.16, 0.52, 0.58), vec3(0.9, 0.98, 1.0), bright);
        diffuseColor.a = mix(0.62, 0.95, bright) * smoothstep(-0.62, -0.35, vFlow.y);`)
      .replace("#include <normal_fragment_maps>", `
        {
          float high = (rope * 0.7 + thread * 0.3) * 0.012;
          vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), r1 = cross(py, normal), r2 = cross(normal, px);
          float det = dot(px, r1), size = max(length(px), length(py)) * 0.35;
          vec2 dh = clamp(vec2(dFdx(high), dFdy(high)) * uScaleUp, -size, size);
          normal = normalize(abs(det) * normal - sign(det) * (dh.x * r1 + dh.y * r2));
        }`)
      .replace("#include <emissivemap_fragment>", `
        // the low sun shines through from behind
        totalEmissiveRadiance += diffuseColor.rgb * mix(0.16, 0.3, bright);`)
      .replace("#include <opaque_fragment>", CAP);
    s.fragmentShader = "uniform float uScaleUp;\n" + s.fragmentShader;
    s.uniforms.uScaleUp = { value: 9.8 / rate ** 2 }; // how large one unit is in the world
  });
}

// Every drop flies its own arc for ever; the graphics chip works them all out.
function spray() {
  reseed(77);
  const from = [], speed = [], life = [];
  const drop = (p, v, seconds, size) => { from.push(...p); speed.push(...v); life.push(seconds, rnd(), size); };
  for (let i = 0; i < 150; i++) { // the jet opens into a little crown
    const a = rnd() * TAU, r = span(0.015, 0.1), v = JET * span(0.82, 1.02);
    drop([0, TOP, 0], [Math.cos(a) * r, v, Math.sin(a) * r], v * 2, span(0.0014, 0.0029));
  }
  for (const [n, f] of FALLS.entries())
    for (const deg of f.angles) {
      const a = deg * DEG, sin = Math.sin(a), cos = Math.cos(a), r = landing(f), k = n ? 0.6 : 1;
      for (let i = 0; i < (n ? 12 : 24); i++) { // splashes where it lands
        const b = rnd() * TAU, u = rnd() * k * 0.075, v = span(0.1, 0.3) * k ** 0.5, side = span(-1, 1) * f.half;
        drop([sin * r + cos * side, f.to, cos * r - sin * side], [Math.sin(b) * u, v, Math.cos(b) * u], v * 2, span(0.0012, 0.0028) * (n ? 0.8 : 1));
      }
      for (let i = 0; i < (n ? 6 : 12); i++) { // strays beside the sheet
        const side = (i % 2 ? 1 : -1) * f.half * span(0.7, 1.08), T = Math.sqrt(2 * (f.y - f.to)), out = f.out * span(0.9, 1.5);
        drop([sin * f.from + cos * side, f.y - 0.004, cos * f.from - sin * side], [sin * out + cos * side * 0.25, 0, cos * out - sin * side * 0.25], T, span(0.0013, 0.0024));
      }
    }
  const g = new THREE.InstancedBufferGeometry(), ball = new THREE.OctahedronGeometry(1, 1);
  g.setAttribute("position", ball.attributes.position);
  g.setAttribute("normal", new THREE.BufferAttribute(ball.attributes.position.array.slice(), 3));
  g.setAttribute("aFrom", new THREE.InstancedBufferAttribute(new Float32Array(from), 3));
  g.setAttribute("aSpeed", new THREE.InstancedBufferAttribute(new Float32Array(speed), 3));
  g.setAttribute("aLife", new THREE.InstancedBufferAttribute(new Float32Array(life), 3));
  g.instanceCount = from.length / 3;
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.45, 0), 0.75);
  return g;
}
function dropSkin(rate) {
  const m = new THREE.MeshStandardMaterial({ color: 0xe4f6fb, roughness: 0.12, metalness: 0, emissive: 0x9fdcea, emissiveIntensity: 0.32, envMapIntensity: 1.7 });
  return patch(m, "drops", (s) => {
    Object.assign(s.uniforms, { uTime: time, uRate: { value: rate } });
    s.vertexShader = "attribute vec3 aFrom, aSpeed, aLife;\nuniform float uTime, uRate;\n" + s.vertexShader.replace("#include <begin_vertex>", `
      float u = fract(uTime * uRate / aLife.x + aLife.y), t = u * aLife.x;
      vec3 v = vec3(aSpeed.x, aSpeed.y - t, aSpeed.z), along = normalize(v + vec3(0.0, 1e-4, 0.0));
      vec3 transformed = position * aLife.z * smoothstep(0.0, 0.06, u) * (1.0 - smoothstep(0.93, 1.0, u));
      transformed += along * dot(transformed, along) * min(2.4, length(v) * 3.4); // stretched along its flight
      transformed += aFrom + vec3(aSpeed.x * t, aSpeed.y * t - 0.5 * t * t, aSpeed.z * t);`);
    s.fragmentShader = s.fragmentShader.replace("#include <opaque_fragment>", CAP);
  });
}

// ---------------------------------------------------------------- put together
// Made once for each size. The falls' landing places are shared by the pools and the splashes.
const parts = (width) => shared(`fountain-${width}`, () => {
  reseed(3);
  const rate = Math.sqrt(9.8 / width);
  const spots = (f, size) => f.angles.map((d) => new THREE.Vector3(Math.sin(d * DEG) * landing(f), Math.cos(d * DEG) * landing(f), size));
  const disc = (r, y) => new THREE.CircleGeometry(r, 48).rotateX(-Math.PI / 2).translate(0, y, 0);
  return {
    stone: worldUV(masonry().scale(width, width, width), 1.3),
    pools: [
      [disc(0.4, LOW), poolSkin(spots(FALLS[0], 1), 0.4, 0.112, rate)],
      [disc(0.214, MID), poolSkin(spots(FALLS[1], 0.6), 0.214, 0.06, rate)],
      [disc(0.112, TOP), poolSkin([new THREE.Vector3(0, 0, 0.7)], 0.112, 0.001, rate)],
    ],
    falls: mergeGeometries([...FALLS.flatMap((f) => f.angles.map((d) => sheet(f, d))), stem()]),
    fallSkin: sheetSkin(rate),
    spray: spray(),
    dropSkin: dropSkin(rate),
  };
});

export function fountain(stage, tex, { x, z, width }) {
  const p = parts(width), y = stage.height(x, z);
  const stone = stage.still(new THREE.Mesh(p.stone, stage.surface(tex.stone, { roughness: 0.72 })));
  stone.position.set(x, y, z);
  stone.updateMatrix();
  stage.casters.add(stone);

  const water = new THREE.Group();
  water.position.set(x, y, z);
  water.scale.setScalar(width);
  for (const [shape, skin] of p.pools) {
    const m = new THREE.Mesh(shape, skin);
    m.receiveShadow = true;
    water.add(m);
  }
  const falls = new THREE.Mesh(p.falls, p.fallSkin);
  falls.renderOrder = 2;
  water.add(falls, new THREE.Mesh(p.spray, p.dropSkin));

  // lilies between the falls, rocking on the rings
  reseed(12);
  const pads = [], blooms = [];
  for (const [deg, r, size, flower] of [[8, 0.29, 0.05, 1], [88, 0.31, 0.044, 0], [102, 0.245, 0.034, 0], [172, 0.3, 0.05, 1], [262, 0.3, 0.05, 1], [278, 0.24, 0.032, 0], [352, 0.235, 0.034, 0]]) {
    const px = Math.sin(deg * DEG) * r, pz = Math.cos(deg * DEG) * r;
    const pad = new THREE.CircleGeometry(size, 18, 0.35, TAU - 0.5).rotateX(-Math.PI / 2).rotateY(rnd() * 6).translate(px, LOW + 0.004 + rnd() * 0.001, pz);
    pads.push(paintColor(pad.toNonIndexed(), pads.length % 2 ? 0x3f8f34 : 0x57a83c));
    if (flower) blooms.push(lotus().scale(0.36, 0.36, 0.36).rotateY(rnd() * 6).translate(px, LOW + 0.005, pz));
  }
  const float = new THREE.Group();
  float.add(
    new THREE.Mesh(mergeGeometries(pads), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, side: THREE.DoubleSide })),
    new THREE.Mesh(mergeGeometries(blooms), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide })),
  );
  for (const m of float.children) m.receiveShadow = true;
  water.add(float);
  stage.animators.push((t) => {
    float.rotation.set(Math.sin(t * 1.9) * 0.005, Math.sin(t * 0.23) * 0.05, Math.sin(t * 1.5 + 1) * 0.005);
  });
  stage.scene.add(water);
  (stage.sounds ??= []).push({ x, z, size: width });
}
