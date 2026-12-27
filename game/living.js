// What petals and leaves are made of: thin, veined, lit from behind by the sun, darker and
// richer where they crowd together. Shared by the roses and the trees.
import * as THREE from "three";
import { patch, time } from "./gfx.js";

let seed = 5;
export const reseed = (n) => { seed = n; };
export const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
export const span = (a, b) => a + rnd() * (b - a);
export const smooth = THREE.MathUtils.smoothstep;
export const mix = THREE.MathUtils.lerp;

// ---------- light through thin things ----------
const DIRECT = "RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );";
// `through` colours the light that comes out on the far side; `soft` is how much of it still
// arrives where another petal is in the way.
export function thin(material, { through = [1, 1, 1], amount = 1, soft = 0.25, velvet = 0, twoSided = false, pale = false }) {
  return patch(material, `thin${through}|${amount}|${soft}|${velvet}|${twoSided}|${pale}`, (s) => {
    const lights = THREE.ShaderChunk.lights_fragment_begin.replaceAll(DIRECT, `${DIRECT}
      {
        float back = clamp(dot(-geometryNormal, directLight.direction) * 0.7 + 0.3, 0.0, 1.0);
        float into = pow(clamp(dot(geometryViewDir, -directLight.direction), 0.0, 1.0), 5.0);
        reflectedLight.directDiffuse += directLight.color * thinColor * back * (0.42 + 1.1 * into);
      }`);
    s.fragmentShader = s.fragmentShader
      .replace("#include <lights_fragment_begin>", `
        vec3 through = vec3(${through.map((v) => v.toFixed(3)).join(",")});
        ${pale ? `{ float low = min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b)), top = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b));
          through = mix(through, vec3(0.62, 0.6, 0.55), smoothstep(0.5, 0.95, low / max(top, 0.001))); } // white petals stay white` : ""}
        vec3 thinColor = diffuseColor.rgb * through * ${amount.toFixed(3)} * clamp(vThin, 0.0, 1.2) * RECIPROCAL_PI;
        ${lights}
        #if NUM_DIR_LIGHTS > 0
        {
          float rim = 1.0 - clamp(dot(geometryNormal, geometryViewDir), 0.0, 1.0);
          reflectedLight.directDiffuse += directionalLights[0].color * thinColor * ${soft.toFixed(3)};
          reflectedLight.directDiffuse += directionalLights[0].color * diffuseColor.rgb * ${velvet.toFixed(3)} * rim * rim * rim * clamp(vThin, 0.0, 1.2);
        }
        #endif`);
    s.vertexShader = "attribute float aThin;\nvarying float vThin;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvThin = aThin;");
    s.fragmentShader = "varying float vThin;\n" + s.fragmentShader;
    // edge smoothing can carry colours outside their range on hair-thin tips; keep them real
    s.fragmentShader = s.fragmentShader.replace("#include <alphamap_fragment>", "diffuseColor.rgb = clamp(diffuseColor.rgb, 0.0, 1.4);\n#include <alphamap_fragment>");
    if (twoSided) s.fragmentShader = s.fragmentShader.replace("#include <normal_fragment_begin>", "#include <normal_fragment_begin>\nnormal *= faceDirection;");
  });
}

// ---------- drawn pictures ----------
export function drawing(w, h, draw, { srgb = true, repeat = false } = {}) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d", { willReadFrequently: true }), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
// Bumps worked out from how light a drawing is.
export function bumps(texture, strength) {
  const from = texture.image, w = from.width, h = from.height;
  const src = from.getContext("2d").getImageData(0, 0, w, h).data;
  const at = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4 + 1] / 255;
  return drawing(w, h, (g) => {
    const out = g.createImageData(w, h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const nx = (at(x - 1, y) - at(x + 1, y)) * strength, ny = (at(x, y + 1) - at(x, y - 1)) * strength, l = Math.hypot(nx, ny, 1), i = (y * w + x) * 4;
        out.data[i] = (nx / l) * 127 + 128;
        out.data[i + 1] = (ny / l) * 127 + 128;
        out.data[i + 2] = (1 / l) * 127 + 128;
        out.data[i + 3] = 255;
      }
    g.putImageData(out, 0, 0);
  }, { srgb: false });
}

// A leaf outline from (0,0) to (len,0). `teeth` > 0 gives a sawn edge.
export function leafPath(g, len, wide, teeth = 0) {
  const n = 40, edge = (t) => wide * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.78)), 0.85) * (1 - 0.25 * t);
  g.beginPath();
  g.moveTo(0, 0);
  for (const side of [-1, 1])
    for (let i = side < 0 ? 0 : n; side < 0 ? i <= n : i >= 0; i -= side) {
      const t = i / n, saw = teeth ? ((t * teeth) % 1) * 0.16 * Math.sin(Math.PI * t) * wide : 0;
      g.lineTo(t * len - saw * 0.8, side * (edge(t) + saw * 0.9));
    }
  g.closePath();
}

// Leans with the breeze; a finer tremble rides on top for leaves on long twigs.
export function breeze(material, amount, height, tremble = 0) {
  return patch(material, `breeze${amount}|${height}|${tremble}`, (s) => {
    s.uniforms.uTime = time;
    s.vertexShader = "uniform float uTime;\n" + s.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
      {
        vec3 at = vec3(modelMatrix[3]);
        vec3 here = position;
        #ifdef USE_INSTANCING
        at += vec3(instanceMatrix[3]);
        here = (instanceMatrix * vec4(position, 1.0)).xyz;
        #endif
        float k = clamp(position.y / ${height.toFixed(3)}, 0.0, 1.4); k *= k;
        float gust = sin(uTime * 1.3 + at.x * 0.7 + at.z * 0.5) + 0.4 * sin(uTime * 2.7 + at.x * 1.9 - at.z * 1.3);
        transformed.x += gust * k * ${amount.toFixed(4)};
        transformed.z += gust * k * ${(amount * 0.6).toFixed(4)};
        ${tremble ? `transformed += vec3(sin(uTime * 3.7 + here.x * 5.0 + here.y * 3.0), 0.7 * sin(uTime * 4.3 + here.z * 6.0 + here.x * 2.0), sin(uTime * 3.1 + here.y * 5.0 + here.z * 4.0)) * ${tremble.toFixed(4)};` : ""}
      }`);
  });
}
