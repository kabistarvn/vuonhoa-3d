// How the garden gets its look: painted surfaces, the sky and its light, soft contact shade,
// wind, cheap character shadows and the finishing pass. Everything is drawn in code while loading.
import * as THREE from "three";
import { EffectComposer } from "https://cdn.jsdelivr.net/npm/three@0.188.0/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "https://cdn.jsdelivr.net/npm/three@0.188.0/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "https://cdn.jsdelivr.net/npm/three@0.188.0/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "https://cdn.jsdelivr.net/npm/three@0.188.0/examples/jsm/postprocessing/OutputPass.js";
import { ShaderPass } from "https://cdn.jsdelivr.net/npm/three@0.188.0/examples/jsm/postprocessing/ShaderPass.js";

// Morning sun from the front left, low enough for long soft shadows.
// low behind the garden, a little to the right: petals and leaves are lit from behind
export const SUN = new THREE.Vector3(0.62, 0.72, -0.5).normalize();
export const time = { value: 0 };

// ---------------------------------------------------------------- painted surfaces
const NOISE = /* glsl */ `
float h1(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 h2(vec2 p){ return vec2(h1(p), h1(p + 71.7)); }
float vn(vec2 p, float per){
  vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  vec2 a = mod(i, per), b = mod(i + 1.0, per);
  return mix(mix(h1(a), h1(vec2(b.x, a.y)), f.x), mix(h1(vec2(a.x, b.y)), h1(b), f.x), f.y);
}
float fbm(vec2 uv, float per){
  float s = 0.0, w = 0.5;
  for (int i = 0; i < 5; i++) { s += w * vn(uv * per + float(i) * 3.0, per); per *= 2.0; w *= 0.5; }
  return s / 0.97;
}
// x: distance to the nearest cell border, y: a value per cell, z: distance to the cell's centre.
vec3 voro(vec2 p, float per){
  vec2 n = floor(p), f = fract(p); float d1 = 8.0, d2 = 8.0, id = 0.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 g = vec2(float(i), float(j)); vec2 c = mod(n + g, per);
    vec2 r = g + h2(c) - f; float d = dot(r, r);
    if (d < d1) { d2 = d1; d1 = d; id = h1(c + 5.0); } else if (d < d2) d2 = d;
  }
  return vec3(sqrt(d2) - sqrt(d1), id, sqrt(d1));
}
// Short strokes scattered over the tile: grass blades and clover.
vec2 strokes(vec2 uv, float n, float len, float wide, float seed){
  vec2 p = uv * n; vec2 c = floor(p); float best = 0.0, id = 0.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 cell = c + vec2(float(i), float(j)), w = mod(cell, n) + seed;
    vec2 a = cell + h2(w); float an = h1(w + 9.0) * 6.2831;
    vec2 d = vec2(cos(an), sin(an)) * len, q = p - a;
    float t = clamp(dot(q, d) / dot(d, d), 0.0, 1.0);
    float s = 1.0 - smoothstep(wide * (1.0 - t) * 0.6, wide * (1.0 - t) + 0.02, length(q - d * t));
    if (s > best) { best = s; id = h1(w + 3.0); }
  }
  return vec2(best, id);
}
`;

const RECIPES = {
  grass: { tile: 2.6, depth: 0.03, glsl: /* glsl */ `
    float big = fbm(uv, 3.0), mid = fbm(uv + 0.37, 9.0);
    col = mix(vec3(0.052, 0.14, 0.014), vec3(0.13, 0.27, 0.028), big * 0.6 + mid * 0.4);
    h = 0.15 * mid;
    for (int k = 0; k < 3; k++) {
      vec2 s = strokes(uv, 34.0 + float(k) * 9.0, 1.35, 0.17, float(k) * 17.0);
      vec3 blade = mix(vec3(0.075, 0.2, 0.014), vec3(0.34, 0.52, 0.07), s.y);
      col = mix(col, blade, s.x * 0.85); h = max(h, s.x * (0.45 + 0.2 * float(k)));
    }
    vec3 f = voro(uv * 26.0, 26.0);
    float dot_ = (1.0 - smoothstep(0.08, 0.13, f.z)) * step(0.93, f.y);
    col = mix(col, f.y > 0.97 ? vec3(0.85, 0.7, 0.08) : vec3(0.82, 0.84, 0.74), dot_);
    rough = 0.92; ao = mix(0.72, 1.0, clamp(h * 1.4, 0.0, 1.0));` },
  soil: { tile: 1.1, depth: 0.035, glsl: /* glsl */ `
    float mid = fbm(uv, 7.0), fine = vn(uv * 190.0, 190.0);
    vec3 v = voro(uv * 17.0, 17.0), v2 = voro(uv * 46.0, 46.0);
    col = mix(vec3(0.055, 0.026, 0.011), vec3(0.19, 0.095, 0.037), v.y * 0.6 + mid * 0.5) * (0.8 + 0.45 * fine);
    float crumb = smoothstep(0.0, 0.32, v.x), small_ = smoothstep(0.0, 0.3, v2.x);
    col *= (0.55 + 0.45 * crumb) * (0.75 + 0.25 * small_);
    h = 0.6 * crumb + 0.3 * small_ + 0.1 * fine;
    vec3 pb = voro(uv * 9.0 + 3.0, 9.0);
    float pebble = (1.0 - smoothstep(0.1, 0.17, pb.z)) * step(0.82, pb.y);
    col = mix(col, vec3(0.3, 0.24, 0.17), pebble); h += pebble * 0.5;
    vec2 st = strokes(uv, 8.0, 0.6, 0.05, 40.0);
    col = mix(col, vec3(0.42, 0.28, 0.09), st.x * step(0.6, st.y) * 0.8);
    rough = 0.95; ao = mix(0.6, 1.0, h);` },
  dirt: { tile: 2.0, depth: 0.016, glsl: /* glsl */ `
    float big = fbm(uv, 4.0), fine = vn(uv * 300.0, 300.0);
    col = mix(vec3(0.21, 0.125, 0.055), vec3(0.42, 0.29, 0.14), big) * (0.82 + 0.36 * fine);
    vec3 pb = voro(uv * 34.0, 34.0);
    float pebble = (1.0 - smoothstep(0.16, 0.27, pb.z)) * step(0.72, pb.y);
    col = mix(col, mix(vec3(0.3, 0.26, 0.2), vec3(0.55, 0.5, 0.4), h1(vec2(pb.y))), pebble);
    h = 0.3 * big + pebble * 0.8 + fine * 0.15; rough = 0.93; ao = mix(0.75, 1.0, clamp(h, 0.0, 1.0));` },
  stone: { tile: 1.3, depth: 0.02, glsl: /* glsl */ `
    float big = fbm(uv, 3.0), mid = fbm(uv + 0.4, 11.0), fine = vn(uv * 340.0, 340.0);
    col = mix(vec3(0.36, 0.31, 0.24), vec3(0.62, 0.56, 0.45), big * 0.65 + mid * 0.45);
    col *= 0.86 + 0.28 * fine;
    float speck = step(0.86, vn(uv * 120.0, 120.0)); col *= 1.0 - 0.25 * speck;
    vec3 cr = voro(uv * 4.0 + 0.5 * vec2(fbm(uv, 7.0), fbm(uv + 0.5, 7.0)), 4.0);
    float crack = (1.0 - smoothstep(0.0, 0.02, cr.x)) * smoothstep(0.5, 0.66, fbm(uv + 0.2, 4.0));
    col *= 1.0 - 0.45 * crack;
    float moss = smoothstep(0.6, 0.78, fbm(uv + 0.71, 6.0));
    col = mix(col, vec3(0.12, 0.2, 0.035), moss * 0.55);
    h = 0.5 * mid + 0.15 * fine - 0.5 * crack + 0.2 * moss; rough = 0.82 + 0.1 * mid;` },
  wood: { tile: 1.4, depth: 0.012, glsl: /* glsl */ `
    float n = 5.0; float id = floor(uv.y * n);
    float off = h1(vec2(id, 3.0));
    float warp = fbm(vec2(uv.x + off, uv.y), 4.0);
    float grain = fbm(vec2(uv.x * 0.25 + off, uv.y * 6.0), 24.0);
    float rings = 0.5 + 0.5 * sin(6.2831 * (uv.y * 30.0 + 4.0 * warp));
    col = mix(vec3(0.2, 0.082, 0.022), vec3(0.56, 0.3, 0.095), 0.55 * grain + 0.3 * rings + 0.2 * off);
    float knot = 1.0 - smoothstep(0.02, 0.09, length((fract(vec2(uv.x * 2.0 + off, uv.y * n)) - 0.5) * vec2(0.5, 0.2)));
    col *= 1.0 - 0.6 * knot * step(0.6, off);
    rough = 0.62 + 0.2 * grain; h = 0.5 * grain + 0.25 * rings;` },
  bark: { tile: 1.0, depth: 0.03, glsl: /* glsl */ `
    float mid = fbm(uv, 6.0);
    float rib = fbm(vec2(uv.x * 0.5, uv.y * 6.0) + 0.3 * vec2(mid, 0.0), 24.0);
    vec3 v = voro(vec2(uv.x * 4.0, uv.y * 18.0) + vec2(mid * 1.5, mid), 36.0);
    float crack = 1.0 - smoothstep(0.0, 0.18, v.x);
    col = mix(vec3(0.085, 0.045, 0.022), vec3(0.27, 0.165, 0.085), rib) * (1.0 - 0.55 * crack);
    float moss = smoothstep(0.62, 0.8, fbm(uv + 0.55, 5.0));
    col = mix(col, vec3(0.07, 0.14, 0.025), moss * 0.6);
    rough = 0.95; h = rib * 0.6 - crack * 0.7; ao = mix(1.0, 0.7, crack);` },
  paint: { tile: 1.0, depth: 0.006, glsl: /* glsl */ `
    float mid = fbm(uv, 8.0), grain = fbm(vec2(uv.x * 8.0, uv.y * 0.5), 32.0);
    col = vec3(0.86, 0.82, 0.73) * (0.9 + 0.16 * mid) * (0.95 + 0.1 * grain);
    float chip = smoothstep(0.74, 0.8, fbm(uv + 0.4, 14.0));
    col = mix(col, vec3(0.36, 0.22, 0.1), chip * 0.7);
    rough = 0.55 + 0.25 * mid; h = 0.4 * grain - 0.6 * chip;` },
};

const VERTEX = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
// Colour in rgb, height in alpha; the bumps are read back from that height afterwards,
// so each pattern is only worked out once (loading is four times quicker that way).
const fragment = (r) => `
precision highp float;
varying vec2 vUv;
${NOISE}
void main(){
  vec2 uv = vUv;
  vec3 col = vec3(0.5); float rough = 0.8, h = 0.0, ao = 1.0;
  ${r.glsl}
  gl_FragColor = vec4(clamp(col * ao, 0.0, 1.0), clamp(h * 0.45 + 0.4, 0.0, 1.0));
}`;
const BUMPS = `
precision highp float;
varying vec2 vUv;
uniform sampler2D src;
uniform float k;
void main(){
  float t = 1.0 / 1024.0;
  float h = texture2D(src, vUv).a;
  float hx = texture2D(src, vUv + vec2(t, 0.0)).a, hy = texture2D(src, vUv + vec2(0.0, t)).a;
  gl_FragColor = vec4(normalize(vec3((h - hx) * k, (h - hy) * k, 1.0)) * 0.5 + 0.5, 1.0);
}`;

export function paintSurfaces(renderer, size = 1024) {
  const scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  scene.add(quad);
  const flat = { depthTest: false, depthWrite: false, toneMapped: false, vertexShader: VERTEX };
  const bumps = new THREE.ShaderMaterial({ ...flat, fragmentShader: BUMPS, uniforms: { src: { value: null }, k: { value: 1 } } });
  const out = {};
  for (const [name, recipe] of Object.entries(RECIPES)) {
    const target = (colorSpace) => new THREE.WebGLRenderTarget(size, size, {
      depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter,
      wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 8, colorSpace,
    });
    const map = target(THREE.SRGBColorSpace), normal = target(THREE.NoColorSpace);
    const paint = new THREE.ShaderMaterial({ ...flat, fragmentShader: fragment(recipe), blending: THREE.NoBlending });
    quad.material = paint;
    renderer.setRenderTarget(map);
    renderer.render(scene, camera);
    paint.dispose();
    bumps.uniforms.src.value = map.texture;
    bumps.uniforms.k.value = recipe.depth / (0.45 * (1 / 1024) * recipe.tile);
    quad.material = bumps;
    renderer.setRenderTarget(normal);
    renderer.render(scene, camera);
    out[name] = { map: map.texture, normalMap: normal.texture, tile: recipe.tile };
  }
  bumps.dispose();
  renderer.setRenderTarget(null);
  return out;
}

// Texture coordinates in world metres, taken from the face's own direction.
export function worldUV(geometry, tile, turn = false) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  if (!g.attributes.normal) g.computeVertexNormals();
  const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i += 3) {
    const ax = Math.abs(n.getX(i) + n.getX(i + 1) + n.getX(i + 2)), ay = Math.abs(n.getY(i) + n.getY(i + 1) + n.getY(i + 2)), az = Math.abs(n.getZ(i) + n.getZ(i + 1) + n.getZ(i + 2));
    for (let k = i; k < i + 3; k++) {
      let u = ay >= ax && ay >= az ? p.getX(k) : ax >= az ? p.getZ(k) : p.getX(k);
      let v = ay >= ax && ay >= az ? p.getZ(k) : p.getY(k);
      if (turn) [u, v] = [v, u];
      uv[k * 2] = u / tile;
      uv[k * 2 + 1] = v / tile;
    }
  }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return g;
}

// ---------------------------------------------------------------- sky and its light
const SKY_FRAGMENT = `
precision highp float;
varying vec3 vDir;
uniform bool uSun;
uniform vec3 sun;
${NOISE}
float cl(vec2 p){ float s = 0.0, w = 0.5; for (int i = 0; i < 6; i++) { s += w * vn(p, 4096.0); p = mat2(1.6, 1.2, -1.2, 1.6) * p; w *= 0.5; } return s; }
void main(){
  vec3 d = normalize(vDir);
  float up = max(d.y, 0.0), s = max(dot(d, sun), 0.0), h = pow(1.0 - up, 3.0);
  vec3 zenith = vec3(0.07, 0.24, 0.72), horizon = vec3(0.62, 0.8, 1.02);
  vec3 col = mix(zenith, horizon, h) + vec3(1.0, 0.72, 0.38) * (0.35 * s * s * s * h + 0.25 * pow(s, 24.0));
  vec2 p = d.xz / (up + 0.18) * 1.25 + 7.0;
  float base = cl(p), lit = cl(p + sun.xz * 0.22);
  float cover = smoothstep(0.5, 0.72, base) * smoothstep(0.02, 0.16, up);
  float shade = clamp((base - lit) * 3.2 + 0.55, 0.0, 1.0);
  col = mix(col, mix(vec3(0.5, 0.6, 0.82), vec3(1.35, 1.24, 1.1), shade), cover * 0.94);
  if (uSun) col += vec3(1.0, 0.85, 0.55) * (smoothstep(0.9993, 0.9997, s) * 14.0 + pow(s, 500.0) * 1.5);
  // Far hills and a tree line, paler with distance.
  float a = atan(d.z, d.x), el = d.y / max(length(d.xz), 1e-4) * 57.29578;
  vec2 ring = vec2(cos(a), sin(a));
  float far = 3.0 + 7.5 * cl(ring * 2.4 + 3.0);
  if (el < far) col = mix(vec3(0.2, 0.37, 0.5), horizon, clamp(el / far, 0.0, 1.0) * 0.45);
  float near = 0.6 + 4.2 * cl(ring * 3.6 + 21.0) + 0.9 * vn(ring * 55.0, 4096.0) + 0.5 * vn(ring * 150.0, 4096.0);
  if (el < near) col = mix(vec3(0.045, 0.14, 0.06), vec3(0.14, 0.3, 0.13), cl(vec2(a * 30.0, el * 0.8))) * 0.85 + horizon * 0.16;
  if (d.y < 0.0) col = mix(vec3(0.09, 0.19, 0.03), col, smoothstep(-0.03, 0.0, d.y));
  gl_FragColor = vec4(col, 1.0);
}`;

export function makeSky(renderer) {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, toneMapped: false,
    uniforms: { uSun: { value: true }, sun: { value: SUN } },
    vertexShader: `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: SKY_FRAGMENT,
  });
  const scene = new THREE.Scene();
  scene.add(new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10), material));
  const cube = new THREE.WebGLCubeRenderTarget(1024, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  new THREE.CubeCamera(0.1, 50, cube).update(renderer, scene);
  material.uniforms.uSun.value = false; // the sun light makes its own highlight
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(scene, 0, 0.1, 50).texture;
  pmrem.dispose();
  material.dispose();
  return { background: cube.texture, environment };
}

// ---------------------------------------------------------------- soft shade under everything
// Looks up from under the lawn once: whatever is low over a spot darkens it, then the picture
// is blurred. Cheap in play (one texture read) and it glues objects to the ground.
export function bakeContactShade(renderer, casters, area = { x0: -12, x1: 12, z0: -18, z1: 12 }) {
  const W = 512, H = 640, halfW = (area.x1 - area.x0) / 2, midX = (area.x0 + area.x1) / 2, midZ = (area.z0 + area.z1) / 2;
  const camera = new THREE.OrthographicCamera(-halfW, halfW, (area.z1 - area.z0) / 2, -(area.z1 - area.z0) / 2, 0.005, 4);
  camera.position.set(midX, 0, midZ);
  camera.up.set(0, 0, -1);
  camera.lookAt(midX, 10, midZ);
  camera.updateMatrixWorld(true);
  const height = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    vertexShader: `varying float vY; void main(){
      vec4 p = vec4(position, 1.0);
      #ifdef USE_INSTANCING
      p = instanceMatrix * p;
      #endif
      vec4 w = modelMatrix * p; vY = w.y; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying float vY; void main(){ gl_FragColor = vec4(vec3(1.0 - smoothstep(0.05, 1.5, vY)), 1.0); }`,
  });
  const target = () => new THREE.WebGLRenderTarget(W, H, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const a = target(), b = target();
  const scene = new THREE.Scene(), parents = casters.map((c) => [c, c.parent]);
  for (const c of casters) scene.add(c);
  scene.overrideMaterial = height;
  renderer.setRenderTarget(a);
  renderer.setClearColor(0x000000, 1);
  renderer.clear();
  renderer.render(scene, camera);
  for (const [c, parent] of parents) parent.add(c);

  const blur = new THREE.ShaderMaterial({
    uniforms: { map: { value: null }, step: { value: new THREE.Vector2() } },
    vertexShader: VERTEX,
    fragmentShader: `uniform sampler2D map; uniform vec2 step; varying vec2 vUv; void main(){
      float s = 0.0, t = 0.0;
      for (int i = -8; i <= 8; i++) { float w = exp(-float(i*i) / 28.0); s += texture2D(map, vUv + step * float(i)).r * w; t += w; }
      gl_FragColor = vec4(vec3(s / t), 1.0); }`,
    depthTest: false, depthWrite: false,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), blur), flat = new THREE.Scene();
  quad.frustumCulled = false;
  flat.add(quad);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  for (const r of [1.3, 0.6])
    for (const [from, to, x, y] of [[a, b, r / W, 0], [b, a, 0, r / H]]) {
      blur.uniforms.map.value = from.texture;
      blur.uniforms.step.value.set(x, y);
      renderer.setRenderTarget(to);
      renderer.render(flat, cam);
    }
  renderer.setRenderTarget(null);
  b.dispose();
  return { texture: a.texture, matrix: new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse) };
}

// ---------------------------------------------------------------- small shader additions
// Each call chains onto whatever the material already does to its shader.
export function patch(material, key, change) {
  const before = material.onBeforeCompile.bind(material);
  const keyBefore = Object.prototype.hasOwnProperty.call(material, "customProgramCacheKey") ? material.customProgramCacheKey() : "";
  material.onBeforeCompile = (shader, renderer) => {
    before(shader, renderer);
    change(shader);
  };
  material.customProgramCacheKey = () => `${keyBefore}|${key}`;
  return material;
}

// Thin petals and leaves let some light through, so their shaded side does not turn black.
export function glow(material, amount) {
  return patch(material, `glow${amount}`, (s) => {
    s.fragmentShader = s.fragmentShader.replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
      totalEmissiveRadiance += diffuseColor.rgb * ${amount.toFixed(3)};`);
  });
}

// A character's shadow: the same mesh pressed flat onto the ground along the sun.
export function flatShadow(mesh, deform) {
  const material = new THREE.MeshBasicMaterial({ color: 0x0d2006, transparent: true, opacity: 0.34, depthWrite: true, depthFunc: THREE.LessDepth, fog: false });
  if (deform) deform(material);
  patch(material, "flat", (s) => {
    s.uniforms.uSunDir = { value: SUN };
    s.vertexShader = "uniform vec3 uSunDir;\n" + s.vertexShader.replace("#include <project_vertex>", `
      vec4 w = modelMatrix * vec4(transformed, 1.0);
      w.xyz -= uSunDir * ((w.y - 0.062) / uSunDir.y);
      w.y = 0.062;
      vec4 mvPosition = viewMatrix * w;
      gl_Position = projectionMatrix * mvPosition;`);
  });
  const shadow = new THREE.Mesh(mesh.geometry, material);
  shadow.frustumCulled = false;
  shadow.renderOrder = 1;
  mesh.add(shadow);
  return shadow;
}

// ---------------------------------------------------------------- finishing pass
const GRADE = {
  uniforms: { tDiffuse: { value: null }, uPx: { value: new THREE.Vector2(1, 1) }, uTilt: { value: 0 }, uFocus: { value: 0.52 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 uPx; uniform float uTilt, uFocus; varying vec2 vUv;
    void main(){
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      // From above, the near and far edges go soft, like a model garden on a table.
      float soft = uTilt * smoothstep(0.29, 0.52, abs(vUv.y - uFocus));
      if (soft > 0.01) {
        vec3 s = c; float a = 0.0;
        for (int i = 0; i < 16; i++) {
          a += 2.39996;
          float r = sqrt((float(i) + 0.5) / 16.0);
          s += texture2D(tDiffuse, vUv + vec2(cos(a), sin(a)) * r * soft * uPx * 7.0).rgb;
        }
        c = s / 17.0;
      }
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, 1.13);
      c = mix(c, c * c * (3.0 - 2.0 * c), 0.16);
      c *= mix(vec3(0.97, 0.99, 1.04), vec3(1.035, 1.005, 0.95), smoothstep(0.2, 0.8, l));
      vec2 q = vUv - 0.5;
      c *= 1.0 - 0.34 * smoothstep(0.28, 0.78, length(q * vec2(1.0, 0.9)));
      gl_FragColor = vec4(c, 1.0);
    }`,
};

export function makePost(renderer, scene, camera) {
  let composer = null, bloom = null, grade = null, draw = null, quality = 1;
  const shown = { scene, camera };
  const size = new THREE.Vector2(1, 1);
  const LEVELS = [
    { ratio: 1.0, samples: 2, bloom: false },
    { ratio: 1.3, samples: 2, bloom: true },
    { ratio: 1.7, samples: 4, bloom: true },
  ];
  function build() {
    composer?.dispose();
    const L = LEVELS[quality];
    const ratio = Math.min(devicePixelRatio, L.ratio);
    renderer.setPixelRatio(ratio);
    renderer.setSize(size.x, size.y, false);
    composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(size.x * ratio, size.y * ratio, { type: THREE.HalfFloatType, samples: L.samples }));
    composer.setPixelRatio(ratio);
    composer.setSize(size.x, size.y);
    composer.addPass((draw = new RenderPass(shown.scene, shown.camera)));
    bloom = L.bloom ? new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), 0.2, 0.55, 0.92) : null;
    if (bloom) composer.addPass(bloom);
    composer.addPass(new OutputPass());
    const tilt = grade?.uniforms.uTilt.value ?? 0;
    grade = new ShaderPass(GRADE);
    grade.uniforms.uTilt.value = tilt;
    grade.uniforms.uPx.value.set(1 / size.x, 1 / size.y);
    composer.addPass(grade);
  }
  return {
    setSize(w, h) { size.set(w, h); build(); },
    show(nextScene, nextCamera = camera) {
      shown.scene = nextScene;
      shown.camera = nextCamera;
      if (draw) { draw.scene = nextScene; draw.camera = nextCamera; }
    },
    setQuality(q) { if (q !== quality && LEVELS[q]) { quality = q; build(); } },
    get quality() { return quality; },
    tilt(v) { if (grade) grade.uniforms.uTilt.value = v; },
    render() { composer.render(); },
  };
}
