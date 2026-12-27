// The rose bloom, petal by petal: a tight heart, petals that open and roll back at the rim.
// Also what every flower shares: petal and leaf skins, dew and glints.
import * as THREE from "three";
import { mergeGeometries } from "./flora.js";
import { SUN, time, patch } from "./gfx.js";
import { thin, breeze, drawing, bumps, leafPath, rnd, span, smooth, mix, reseed } from "./living.js";

// ---------- one petal ----------
// t: 0 the innermost, 1 the outermost. Everything in units of the bloom's radius.
function petal(t, open, turn, su, sv) {
  const pos = [], uv = [], depth = [], light = [], idx = [];
  const len = mix(0.62, 1.12, Math.pow(t, 0.7)), half = mix(0.34, 0.74, Math.pow(t, 0.6));
  const low = mix(0.42, 0.95, t) * mix(0.65, 1.15, open); // lean just above the base
  const high = mix(-0.5, 1.2, Math.pow(t, 0.8)) * mix(0.7, 1.12, open) + mix(0, -0.06, t);
  const roll = mix(0.12, 1.25, t) * span(0.8, 1.25); // how far the rim turns back
  const bend = mix(0.2, 0.86, Math.pow(t, 0.8)); // radius the petal is curved round
  const wave = span(0, 6.3), waves = span(2.2, 3.6), tilt = span(-0.09, 0.09);
  const point = t > 0.35 ? span(0.03, 0.09) : 0.02;
  const shift = span(-0.07, 0.07); // no two petals quite the same colour
  const spine = [];
  let r = mix(0.015, 0.1, t), y = mix(0.05, -0.02, t);
  const fine = 24;
  for (let i = 0; i <= fine; i++) {
    const u = i / fine, lean = mix(low, high, smooth(u, 0.05, 0.75)) + roll * Math.pow(smooth(u, 0.6, 1.0), 1.6);
    if (i) { r += (Math.sin(lean) * len) / fine; y += (Math.cos(lean) * len) / fine; }
    spine.push([r, y, lean]);
  }
  for (let i = 0; i <= su; i++)
    for (let j = 0; j <= sv; j++) {
      const v0 = (j / sv) * 2 - 1, u0 = i / su;
      // the upper half of the grid is laid out as half a disc, so the free edge is one round arc,
      // with a small point in the middle
      const s0 = Math.max(0, (u0 - 0.42) / 0.58);
      const v = v0 * Math.sqrt(1 - s0 * s0 * 0.5), av = Math.abs(v0);
      const u = Math.min(1, (u0 < 0.42 ? u0 : 0.42 + 0.58 * s0 * Math.sqrt(1 - v0 * v0 * 0.5)) * (1 - point) + point * s0 * Math.exp(-v * v * 22));
      const k = u * fine, a = Math.min(fine - 1, Math.floor(k)), f = k - a;
      const sr = mix(spine[a][0], spine[a + 1][0], f), sy = mix(spine[a][1], spine[a + 1][1], f), lean = mix(spine[a][2], spine[a + 1][2], f);
      const wide = half * (0.26 + 0.74 * Math.sin(Math.min(1, u * 1.28 + 0.03) * Math.PI * 0.5)) ;
      const s = (v * wide) / bend, side = bend * Math.sin(s), cup = bend * (1 - Math.cos(s));
      const edge = Math.pow(smooth(av, 0.45, 1), 2) * smooth(u, 0.2, 0.7);
      const off = cup * mix(1, 0.75, t) - edge * mix(0.02, 0.27, t) + Math.sin(v * waves + wave) * 0.03 * u * u * (0.4 + t) + Math.sin(v * 9 + wave * 2) * 0.012 * u * u * u;
      const px = sr - Math.cos(lean) * off, py = sy + Math.sin(lean) * off + tilt * side;
      pos.push(px * Math.cos(turn) - side * Math.sin(turn), py, px * Math.sin(turn) + side * Math.cos(turn));
      uv.push(0.5 + v0 * 0.49, u0 * 0.98 + 0.01);
      const buried = (1 - smooth(u, 0.05, 0.85)) * mix(1, 0.75, t) + (1 - smooth(t, 0, 0.4)) * 0.45 * (1 - u * 0.5);
      depth.push(Math.min(1.2, buried) + shift);
      light.push(mix(1, 0.32, Math.min(1, buried)));
    }
  for (let i = 0; i < su; i++)
    for (let j = 0; j < sv; j++) {
      const p = i * (sv + 1) + j, q = p + sv + 1;
      idx.push(p, q, p + 1, p + 1, q, q + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute("aDepth", new THREE.Float32BufferAttribute(depth, 1));
  g.setAttribute("aThin", new THREE.Float32BufferAttribute(light, 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// open 0: a half-closed cup, 1: a full bloom.
// detail 2 near, 1 a few steps off, 0 far
export function bloomGeometry(open, detail = 1, which = 1) {
  reseed(97 + which * 131);
  const n = Math.round(mix(17, 34, open) * [0.42, 0.72, 1][detail]), parts = [];
  let turn = span(0, 6.3);
  for (let i = 0; i < n; i++) {
    const t = Math.pow(i / (n - 1), 1.05) * mix(0.72, 1, open);
    turn += 2.39996 + span(-0.16, 0.16);
    const big = t > 0.45;
    parts.push(petal(t, open, turn, [3, 4, big ? 11 : 9][detail], [3, 4, big ? 10 : 8][detail]));
  }
  return crowd(mergeGeometries(parts));
}
// How hemmed in each point is by the other petals: creases go deep, open faces stay light.
function crowd(g) {
  const p = g.attributes.position.array, n = g.attributes.normal.array, count = p.length / 3, pick = Math.max(1, Math.round(count / 900));
  const depth = g.attributes.aDepth.array, light = g.attributes.aThin.array, near = 0.42;
  for (let i = 0; i < count; i++) {
    const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2];
    let nx = n[i * 3], ny = n[i * 3 + 1], nz = n[i * 3 + 2];
    if (ny - (nx * x + nz * z) * 0.8 < 0) { nx = -nx; ny = -ny; nz = -nz; }
    let sum = 0;
    for (let j = 0; j < count; j += pick) {
      const dx = p[j * 3] - x, dy = p[j * 3 + 1] - y, dz = p[j * 3 + 2] - z, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > near * near || d2 < 0.0016) continue;
      const d = Math.sqrt(d2), c = (dx * nx + dy * ny + dz * nz) / d;
      if (c > 0.12) sum += c * (1 - d / near) * (1 - d / near);
    }
    const k = 1 - Math.exp((-sum * pick * 900) / count / 15);
    depth[i] = depth[i] * 0.62 + k * 0.72;
    light[i] = light[i] * (1 - 0.6 * k);
  }
  return g;
}

// ---------- pictures: petal skin and rose leaf ----------
function petalSkin() {
  reseed(31);
  return drawing(512, 512, (g, w, h) => {
    const down = g.createLinearGradient(0, h, 0, 0);
    down.addColorStop(0, "#e9e2c4");
    down.addColorStop(0.16, "#f3e6dd");
    down.addColorStop(0.7, "#f6f1f0");
    down.addColorStop(1, "#ffffff");
    g.fillStyle = down;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 700; i++) { // cloudy colour, like real petal flesh
      g.fillStyle = `rgba(${rnd() < 0.5 ? "255,255,255" : "205,150,160"},${span(0.012, 0.04)})`;
      g.beginPath();
      g.ellipse(rnd() * w, rnd() * h, span(8, 50), span(20, 90), span(-0.3, 0.3), 0, 7);
      g.fill();
    }
    // veins fan out from the base and fork twice
    const vein = (x, y, a, len, wide, forks) => {
      const steps = 14;
      for (let i = 0; i < steps; i++) {
        const nx = x + Math.cos(a) * (len / steps), ny = y + Math.sin(a) * (len / steps);
        g.strokeStyle = `rgba(150,60,84,${0.2 * (1 - (i / steps) * 0.6)})`;
        g.lineWidth = Math.max(0.6, wide * (1 - (i / steps) * 0.6));
        g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke();
        x = nx; y = ny;
        a += span(-0.035, 0.035) + (a + Math.PI / 2) * -0.012;
        if (forks && (i === 4 || i === 8)) vein(x, y, a + (rnd() < 0.5 ? -1 : 1) * span(0.12, 0.26), len * (1 - i / steps) * 0.95, wide * 0.6, forks - 1);
      }
    };
    for (let i = 0; i < 25; i++) {
      const v = (i / 24) * 2 - 1;
      vein(w / 2 + v * 70, h + 4, -Math.PI / 2 + v * 0.72, h * span(0.9, 1.05), 2.5, 2);
    }
  });
}
function leafSkin(alpha) {
  reseed(63);
  return drawing(256, 512, (g, w, h) => {
    g.fillStyle = alpha ? "#000" : "#5d9a35";
    g.fillRect(0, 0, w, h);
    g.translate(w / 2, h - 4);
    g.rotate(-Math.PI / 2);
    const len = h - 10, wide = w * 0.4;
    leafPath(g, len, wide, 13);
    if (alpha) { g.fillStyle = "#fff"; g.fill(); return; }
    g.save();
    g.clip();
    const across = g.createLinearGradient(0, -wide, 0, wide);
    across.addColorStop(0, "#7ab347"); across.addColorStop(0.47, "#5f9c38"); across.addColorStop(0.53, "#549033"); across.addColorStop(1, "#70a941");
    g.fillStyle = across;
    g.fillRect(0, -w, len, w * 2);
    for (let i = 0; i < 260; i++) {
      g.fillStyle = `rgba(${rnd() < 0.5 ? "120,170,60" : "10,45,20"},${span(0.03, 0.1)})`;
      g.beginPath(); g.ellipse(rnd() * len, span(-wide, wide), span(4, 22), span(3, 12), span(0, 3), 0, 7); g.fill();
    }
    g.lineCap = "round";
    for (const s of [-1, 1])
      for (let i = 0; i < 9; i++) {
        const x = len * (0.07 + i * 0.1), reach = wide * 1.1;
        g.strokeStyle = "rgba(40,84,24,.28)"; g.lineWidth = 9;
        g.beginPath(); g.moveTo(x + 4, 0); g.quadraticCurveTo(x + reach * 0.42, s * reach * 0.4, x + reach * 0.95, s * reach); g.stroke();
        g.strokeStyle = "rgba(178,212,116,.4)"; g.lineWidth = 2.6;
        g.beginPath(); g.moveTo(x, 0); g.quadraticCurveTo(x + reach * 0.38, s * reach * 0.4, x + reach * 0.9, s * reach); g.stroke();
      }
    g.strokeStyle = "rgba(176,206,112,.75)"; g.lineWidth = 5;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(len, 0); g.stroke();
    g.restore();
    leafPath(g, len, wide, 13);
    g.strokeStyle = "rgba(126,52,40,.55)"; g.lineWidth = 5; g.stroke(); // reddish rim of young rose leaves
  }, { srgb: !alpha });
}

// ---------- leaf of five leaflets ----------
export function leaflet(len, x, y, z, turn, droop, across = 2, along = 5) {
  const g = new THREE.PlaneGeometry(1, 1, across, along), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const v = p.getX(i) * 2, u = p.getY(i) + 0.5;
    p.setXYZ(i, v * len * 0.42, Math.abs(v) * len * 0.16 + Math.sin(u * 7 + v * 2) * len * 0.02 - droop * len * Math.pow(u, 2.4), u * len);
  }
  g.computeVertexNormals();
  return g.rotateY(turn).translate(x, y, z);
}
export function leafGeometry(across = 2, along = 5) {
  const parts = [leaflet(0.95, 0, -0.06, 1.25, 0, 0.32, across, along)];
  for (const s of [-1, 1]) parts.push(leaflet(0.8, s * 0.03, -0.02, 1.12, s * 1.12, 0.26, across, along), leaflet(0.62, s * 0.03, 0.02, 0.56, s * 1.25, 0.24, across, along));
  // the stalk is a sliver of the same picture, taken along the midrib
  const stalk = new THREE.PlaneGeometry(0.03, 1.3, 1, 2).rotateX(-Math.PI / 2).rotateY(Math.PI).translate(0, 0, 0.62), suv = stalk.attributes.uv;
  for (let i = 0; i < suv.count; i++) suv.setXY(i, 0.49 + suv.getX(i) * 0.02, 0.2 + suv.getY(i) * 0.2);
  parts.push(stalk);
  const g = mergeGeometries(parts), n = g.attributes.position.count;
  g.setAttribute("aThin", new THREE.BufferAttribute(new Float32Array(n).fill(1), 1));
  return g;
}

// ---------- the living skins ----------
let skins = null;
export function skinsOnce() {
  if (skins) return skins;
  const skin = petalSkin();
  const makeFlesh = (shine) => {
  const flesh = new THREE.MeshStandardMaterial({ vertexColors: true, map: skin, normalMap: bumps(skin, 2.2), normalScale: new THREE.Vector2(0.55, 0.55), side: THREE.DoubleSide, roughness: 0.56, envMapIntensity: 0.85 });
  const keep = flesh.onBeforeCompile;
  flesh.onBeforeCompile = (s, r) => {
    keep.call(flesh, s, r);
    // where petals crowd, light bounces between them: the colour gets deeper, not grey
    s.vertexShader = "attribute float aDepth;\nvarying float vDepth;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvDepth = aDepth;");
    s.fragmentShader = "varying float vDepth;\n" + s.fragmentShader.replace("#include <color_fragment>", `
      // at the very rim the smoothing of edges can carry these values past their range
      vec3 tint = clamp(vColor.rgb, 0.004, 1.2);
      float deep = clamp(vDepth, -0.1, 1.4);
      diffuseColor.rgb *= pow(tint, vec3(0.82 + 1.75 * deep)) * mix(1.0, 0.62, clamp(deep, 0.0, 1.0));
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.12, 1.02, 0.86), clamp(deep - 0.45, 0.0, 1.0));
      float rimmed = smoothstep(0.86, 1.0, max(vMapUv.y, abs(vMapUv.x - 0.5) * 2.0 * smoothstep(0.3, 0.7, vMapUv.y)));
      diffuseColor.rgb = mix(diffuseColor.rgb, sqrt(diffuseColor.rgb), rimmed * 0.38 + (gl_FrontFacing ? 0.0 : 0.16));`);
  };
  flesh.customProgramCacheKey = () => "petal";
  thin(flesh, { through: [1.3, 0.78, 0.68], amount: 1.45, soft: 0.17, velvet: 0.05, pale: true });
  breeze(flesh, 0.02, 0.45);
  if (shine) patch(flesh, "shine", (s) => { // some crosses give off a soft light of their own
    s.uniforms.uTime ??= time;
    s.fragmentShader = "uniform float uTime;\n" + s.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\nvec3 lit = clamp(diffuseColor.rgb, 0.0, 1.0);\ntotalEmissiveRadiance += lit * lit * (1.0 + 0.4 * sin(uTime * 1.7));");
  });
  return flesh;
  };
  const flesh = makeFlesh(false), shining = makeFlesh(true);
  const leafMap = leafSkin(false);
  const green = new THREE.MeshStandardMaterial({ vertexColors: true, map: leafMap, alphaMap: leafSkin(true), normalMap: bumps(leafMap, 0.9), alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide, color: new THREE.Color(1.05, 0.95, 0.5), roughness: 0.46, envMapIntensity: 0.9 });
  thin(green, { through: [1.5, 1.45, 0.4], amount: 1.35, soft: 0.1 });
  breeze(green, 0.02, 0.45);
  return (skins = { flesh, shining, green });
}

// ---------- dew ----------
export function dewMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, premultipliedAlpha: true,
    uniforms: { uTime: time, uSun: { value: SUN } },
    vertexShader: `
      varying vec3 vN, vV; varying float vId;
      void main(){
        vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
        vV = normalize(cameraPosition - w.xyz);
        vId = fract(sin(dot(instanceMatrix[3].xz, vec2(127.1, 311.7))) * 43758.5);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `
      varying vec3 vN, vV; varying float vId; uniform vec3 uSun; uniform float uTime;
      void main(){
        vec3 n = normalize(vN), v = normalize(vV);
        float f = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 2.6);
        float spec = pow(clamp(dot(reflect(-uSun, n), v), 0.0, 1.0), 220.0);
        // the sun is gathered into a bright crescent on the far side of the drop
        float lens = pow(clamp(dot(n, normalize(-uSun + v * 0.55)), 0.0, 1.0), 5.0);
        vec3 sky = mix(vec3(0.25, 0.3, 0.2), vec3(0.75, 0.88, 1.0), n.y * 0.5 + 0.5);
        vec3 c = sky * f * 0.75 + vec3(1.0, 0.93, 0.8) * (spec * 9.0 + lens * 0.55);
        gl_FragColor = vec4(c, clamp(f * 0.6 + 0.1 + spec, 0.0, 1.0));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}
// Little four-pointed glints that wink on and off where drops catch the sun.
export const glintPixels = { value: 800 }; // height of the picture, for their size on screen
export function glints(points, size = 0.1, rate = 1) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(points.flat(), 3));
  g.setAttribute("aId", new THREE.Float32BufferAttribute(points.map(() => rnd()), 1));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: time, uSize: { value: size }, uPx: glintPixels },
    vertexShader: `attribute float aId; varying float vOn; uniform float uTime, uSize, uPx;
      void main(){
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float look = sin(aId * 91.0 + cameraPosition.x * 9.0 + cameraPosition.y * 7.0 + cameraPosition.z * 8.0);
        vOn = pow(max(0.0, sin(uTime * ${(1.5 * rate).toFixed(2)} * (0.6 + aId) + aId * 40.0) * 0.75 + look * 0.35), 7.0);
        gl_PointSize = min(90.0, uSize * (0.5 + 0.7 * fract(aId * 7.3)) * uPx * projectionMatrix[1][1] * 0.5 / -mv.z);
        mv.z += 0.03;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `varying float vOn;
      void main(){
        vec2 p = gl_PointCoord * 2.0 - 1.0; float r = length(p);
        float star = max(0.0, 1.0 - abs(p.x) * 13.0 * (0.25 + abs(p.x))  - abs(p.y) * 1.05) + max(0.0, 1.0 - abs(p.y) * 13.0 * (0.25 + abs(p.y)) - abs(p.x) * 1.05);
        float a = (star * 0.75 + exp(-r * r * 26.0) * 1.6) * (1.0 - smoothstep(0.75, 1.0, r)) * vOn;
        gl_FragColor = vec4(vec3(1.0, 0.95, 0.84) * min(a * a * 2.4, 9.0), 1.0);
      }`,
  });
  const p = new THREE.Points(g, m);
  p.frustumCulled = false;
  return p;
}
