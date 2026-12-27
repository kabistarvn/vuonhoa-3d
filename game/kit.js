// The builder's toolbox every place is made with: lit scene, ground with paths, fences, wood,
// trees, flowers, grass and things in the air. What never moves is merged or instanced.
import * as THREE from "three";
import { RoundedBoxGeometry } from "https://cdn.jsdelivr.net/npm/three@0.188.0/examples/jsm/geometries/RoundedBoxGeometry.js";
import { between, rand, mergeGeometries, petal } from "./flora.js";
import { stand } from "./models.js";
import { SUN, worldUV, patch, glow, bakeContactShade, time } from "./gfx.js";
import { herd, wildHerd, tintAt } from "./plants.js";
import { bloomGeometry, skinsOnce } from "./rose.js";
import { plantTrees } from "./tree.js";
import { lawn } from "./grass.js";

export const paintColor = (g, colour) => {
  const c = new THREE.Color(colour), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(a, 3));
  return g;
};
export const grey = (k) => new THREE.Color().setRGB(k, k, k);

// Texture along a plank: u runs with the plank, v round it.
export function plankUV(geometry, along, tile) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  const p = g.attributes.position, uv = new Float32Array(p.count * 2), off = rand();
  for (let i = 0; i < p.count; i++) {
    uv[i * 2] = (along === "x" ? p.getX(i) : along === "z" ? p.getZ(i) : p.getY(i)) / tile + off;
    uv[i * 2 + 1] = ((along === "x" ? p.getZ(i) : p.getX(i)) + (along === "y" ? p.getZ(i) : p.getY(i))) / tile + off * 3;
  }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return g;
}

// Things every place shares are made once.
const cache = new Map();
export const shared = (key, make) => {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key);
};
export const matte = (o) => new THREE.MeshLambertMaterial(o);

// ---------- drawn textures ----------
export function canvasTexture(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export const butterflyWing = (colour) =>
  shared(`wing-${colour}`, () =>
    canvasTexture(128, 128, (g) => {
      const blob = (x, y, rx, ry, fill, turn = 0) => {
        g.fillStyle = fill;
        g.beginPath();
        g.ellipse(x, y, rx, ry, turn, 0, 7);
        g.fill();
      };
      blob(66, 42, 58, 36, "#2a1a22", -0.35);
      blob(50, 92, 40, 30, "#2a1a22", 0.45);
      blob(64, 43, 50, 29, colour, -0.35);
      blob(48, 90, 33, 23, colour, 0.45);
      blob(86, 34, 11, 8, "#fff6e0");
      blob(56, 96, 8, 8, "#fff6e0");
    }),
  );

const SHADE = `{
      vec2 su = (uShadeMatrix * vec4(vW, 1.0)).xy * 0.5 + 0.5;
      if (su.x > 0.0 && su.x < 1.0 && su.y > 0.0 && su.y < 1.0) diffuseColor.rgb *= 1.0 - 0.72 * texture2D(tShade, su).r;
    }`;

export function makeStage(env, { name, area, flat, sky = true }) {
  const { renderer, tex, sky: light, models } = env;
  const scene = new THREE.Scene();
  scene.background = light.background;
  scene.environment = light.environment;
  scene.environmentIntensity = 1.1;
  scene.fog = new THREE.Fog(new THREE.Color().setRGB(0.46, 0.62, 0.56), 14, 95);
  // the sun stands behind the place; warm light from sky and grass keeps the shade airy
  scene.add(new THREE.HemisphereLight(0xffe9cf, 0xa9b25a, 0.55));
  const sun = new THREE.DirectionalLight(0xffd9a0, 4.2);
  sun.target.position.set(0, 0, -2);
  sun.position.copy(SUN).multiplyScalar(30).add(sun.target.position);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, near: 5, far: 60 });
  sun.shadow.radius = 3.5;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.025;
  scene.add(sun, sun.target);

  const casters = new THREE.Group(); // everything that darkens the ground around it
  scene.add(casters);
  const overlay = new THREE.Scene(); // signs drawn after the finishing pass
  const animators = [];
  const stage = {
    name, scene, overlay, sun, casters,
    herds: [], // plants drawn at the level of detail their distance asks for
    sort: (camera, force) => { for (const h of stage.herds) h.sort(camera, force); },
    obstacles: [], // [x, z, radius]
    walls: [], // [x, z, halfWidth, halfDepth]
    spots: [], // things the player can use: { x, z, r, icon, label, run }
    inside: () => true,
    animate: () => animators.forEach((f) => f(time.value)),
    animators,
  };

  const still = (mesh, cast = true, receive = true) => {
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    return mesh;
  };
  const merged = (list, material, cast, receive) => {
    for (const g of list) if (!g.attributes.color) paintColor(g, 0xffffff);
    const m = still(new THREE.Mesh(mergeGeometries(list), material), cast, receive);
    for (const g of list) g.dispose();
    return m;
  };
  const surface = (set, more = {}) => new THREE.MeshStandardMaterial({ map: set.map, normalMap: set.normalMap, vertexColors: true, roughness: 0.85, ...more });
  stage.still = still;
  stage.surface = surface;

  const shade = { tShade: { value: null }, uShadeMatrix: { value: new THREE.Matrix4() } };
  const shadeVertex = (s) => {
    Object.assign(s.uniforms, shade);
    s.vertexShader = "varying vec3 vW;\n" + s.vertexShader.replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    s.fragmentShader = "varying vec3 vW;\nuniform sampler2D tShade;\nuniform mat4 uShadeMatrix;\n" + s.fragmentShader;
  };

  // The meadow rolls up beyond the flat ground where one walks.
  const height = (x, z) => {
    const out = Math.hypot(Math.max(flat.x0 - x, x - flat.x1, 0), Math.max(flat.z0 - z, z - flat.z1, 0));
    const k = THREE.MathUtils.smoothstep(out, 0, 16);
    return k * (1.6 + 1.1 * Math.sin(x * 0.17 + 1.3) * Math.cos(z * 0.13) + 0.7 * Math.sin(x * 0.07 - z * 0.11));
  };
  stage.height = height;

  // ---------- ground: grass, with trodden earth where the shapes are ----------
  let rects = [], circles = [];
  const earth = (x, z) => {
    let d = 9;
    for (const [cx, cz, hw, hd] of rects) {
      const dx = Math.abs(x - cx) - hw, dz = Math.abs(z - cz) - hd;
      d = Math.min(d, Math.hypot(Math.max(dx, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dz), 0));
    }
    for (const [cx, cz, r] of circles) d = Math.min(d, Math.hypot(x - cx, z - cz) - r);
    return d;
  };
  stage.earth = earth;
  stage.ground = (paths = {}) => {
    rects = paths.rects ?? [];
    circles = paths.circles ?? [];
    const g = new THREE.PlaneGeometry(110, 110, 110, 110).rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)));
    g.computeVertexNormals();
    const uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / tex.grass.tile, -p.getZ(i) / tex.grass.tile);
    const mat = matte({ map: tex.grass.map, normalMap: tex.grass.normalMap });
    patch(mat, "ground", (s) => {
      shadeVertex(s);
      s.uniforms.tDirt = { value: tex.dirt.map };
      s.uniforms.tDirtN = { value: tex.dirt.normalMap };
      s.uniforms.uRects = { value: Array.from({ length: 16 }, (_, i) => new THREE.Vector4(...(rects[i] ?? [999, 999, 0, 0]))) };
      s.uniforms.uCircles = { value: Array.from({ length: 16 }, (_, i) => new THREE.Vector3(...(circles[i] ?? [999, 999, 0]))) };
      s.fragmentShader = "uniform sampler2D tDirt, tDirtN;\nuniform vec4 uRects[16];\nuniform vec3 uCircles[16];\nfloat gDirt;\n" + s.fragmentShader
        .replace("#include <map_fragment>", `
          vec2 dUv = vW.xz / ${tex.dirt.tile.toFixed(2)};
          float d = 9.0;
          for (int i = 0; i < 16; i++) {
            vec2 q = abs(vW.xz - uRects[i].xy) - uRects[i].zw;
            d = min(d, length(max(q, 0.0)) + min(max(q.x, q.y), 0.0));
            d = min(d, length(vW.xz - uCircles[i].xy) - uCircles[i].z);
          }
          float ragged = texture2D(tDirt, dUv * 0.83 + 0.21).r + texture2D(map, vMapUv * 1.7).g - 0.35;
          gDirt = 1.0 - smoothstep(0.02, 0.16, d + ragged * 0.55);
          vec3 lawn = texture2D(map, vMapUv).rgb;
          float wide = texture2D(map, vMapUv * 0.113 + 0.37).g, wider = texture2D(tDirt, vW.xz * 0.031).r;
          lawn *= 0.62 + 1.5 * wide;
          lawn = mix(lawn, lawn * vec3(1.45, 1.18, 0.7), smoothstep(0.17, 0.36, wider));
          diffuseColor.rgb = mix(lawn, texture2D(tDirt, dUv).rgb * (0.8 + 0.8 * wide), gDirt);
          ${SHADE}`)
        .replace("#include <normal_fragment_maps>", `
          vec3 mapN = mix(texture2D(normalMap, vNormalMapUv).xyz, texture2D(tDirtN, vW.xz / ${tex.dirt.tile.toFixed(2)}).xyz, gDirt) * 2.0 - 1.0;
          normal = normalize(tbn * mapN);`);
    });
    scene.add(still(new THREE.Mesh(g, mat), false, true));
  };

  // ---------- flagstones ----------
  const flags = [];
  stage.flag = (x, z, r, squash = 0.92, y = 0.008) => {
    const shape = new THREE.Shape();
    const n = 9;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, k = r * between(0.82, 1.12);
      shape[i ? "lineTo" : "moveTo"](Math.cos(a) * k, Math.sin(a) * k * squash);
    }
    const g = new THREE.ExtrudeGeometry(shape, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.016, bevelSize: 0.022, bevelSegments: 1 });
    g.rotateX(-Math.PI / 2).rotateY(rand() * 6.3).translate(x, y, z);
    flags.push(paintColor(worldUV(g, tex.stone.tile), grey(between(0.82, 1.14))));
  };
  // Any stone-coloured solid, textured like the paving.
  stage.stone = (geometry, k = 1) => {
    flags.push(paintColor(worldUV(geometry, tex.stone.tile), grey(k)));
  };

  // ---------- wood and white paint ----------
  const woods = [], nails = [], whites = [];
  stage.plank = (w, h, d, x, y, z, along, turn = 0) => {
    const g = plankUV(new RoundedBoxGeometry(w, h, d, 2, Math.min(0.022, Math.min(w, h, d) / 3)), along, tex.wood.tile);
    if (turn) g.rotateY(turn);
    g.translate(x, y, z);
    woods.push(paintColor(g, grey(between(0.82, 1.1))));
  };
  stage.white = (w, h, d, x, y, z, along, turn = 0, colour = 0xffffff) => {
    const g = plankUV(new RoundedBoxGeometry(w, h, d, 2, Math.min(0.02, Math.min(w, h, d) / 3)), along, tex.paint.tile);
    if (turn) g.rotateY(turn);
    g.translate(x, y, z);
    whites.push(paintColor(g, colour));
  };
  // A raised wooden frame for soil.
  stage.frame = ({ x, z, w, d }) => {
    for (const s of [-1, 1])
      for (const y of [0.075, 0.215]) {
        const deep = y < 0.1 ? 0.12 : 0; // the lower board goes into the ground, or the sun shines through under it
        stage.plank(w + 0.1, 0.132 + deep, 0.1, x, y - deep / 2, z + (s * d) / 2, "x");
        stage.plank(0.1, 0.132 + deep, d - 0.08, x + (s * w) / 2, y - deep / 2, z, "z");
        for (const t of [-1, 1]) {
          nails.push(new THREE.SphereGeometry(0.014, 6, 4).translate(x + t * (w / 2 - 0.14), y, z + s * (d / 2 + 0.05)));
          nails.push(new THREE.SphereGeometry(0.014, 6, 4).translate(x + s * (w / 2 + 0.05), y, z + t * (d / 2 - 0.14)));
        }
      }
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        stage.plank(0.15, 0.36, 0.15, x + (sx * (w + 0.02)) / 2, 0.18, z + (sz * d) / 2, "y");
        stage.plank(0.18, 0.04, 0.18, x + (sx * (w + 0.02)) / 2, 0.372, z + (sz * d) / 2, "x");
      }
  };

  // ---------- picket fence along a line of points ----------
  const pickets = [];
  stage.fence = (points, tint = 0xffffff) => {
    for (let k = 0; k + 1 < points.length; k++) {
      const [ax, az] = points[k], [bx, bz] = points[k + 1];
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 0.05) continue;
      const turn = Math.atan2(-(bz - az), bx - ax);
      const n = Math.floor(len / 0.205);
      for (let i = 0; i <= n; i++) {
        const u = i / Math.max(1, n);
        pickets.push([ax + (bx - ax) * u, az + (bz - az) * u, turn, tint]);
      }
      for (const y of [0.22, 0.54]) stage.white(len, 0.075, 0.045, (ax + bx) / 2, y, (az + bz) / 2, "x", turn, tint);
      const posts = Math.max(1, Math.round(len / 2.24));
      for (let i = 0; i <= posts; i++) {
        const x = ax + ((bx - ax) * i) / posts, z = az + ((bz - az) * i) / posts;
        stage.white(0.14, 0.86, 0.14, x, 0.43, z, "y", turn, tint);
        const cap = plankUV(new THREE.SphereGeometry(0.085, 10, 8), "y", tex.paint.tile);
        cap.translate(x, 0.92, z);
        whites.push(paintColor(cap, tint));
      }
    }
  };

  // ---------- trees and bushes ----------
  const o = new THREE.Object3D(), trees = [], hedgeBlooms = [];
  stage.tree = (x, z, pink, s) => {
    const kind = Math.hypot(x, z) < 9.8 ? "full" : "light"; // near enough to walk up to
    trees.push({ kind, k: Math.floor(rand() * 2), pink, x, y: height(x, z), z, s: s * (kind === "full" ? 0.86 : 0.92), turn: between(0, 6.3) });
  };
  stage.bush = (x, z, r, flowers) => {
    const s = r / 0.66, y = height(x, z) - 0.16 * s;
    trees.push({ kind: "shrub", k: Math.floor(rand() * 2), pink: false, x, y, z, s, turn: between(0, 6.3) });
    if (flowers)
      for (let i = 0; i < 9; i++) {
        const n = new THREE.Vector3(between(-1, 1), between(-0.2, 1), between(-1, 1)).normalize();
        hedgeBlooms.push([new THREE.Vector3(x + n.x * 0.82 * s, y + (0.98 + n.y * 0.52) * s, z + n.z * 0.82 * s), n]);
      }
  };

  // ---------- wild flowers and grass ----------
  const KINDS = ["daisy", "lav", "mum", "tulip", "rose", "sun"];
  const wild = Object.fromEntries(KINDS.map((k) => [k, []]));
  stage.clump = (x, z, n, spread, size, kind) => {
    const k = kind ?? KINDS[Math.floor(rand() * 5)];
    for (let i = 0; i < n; i++) wild[k].push([x + between(-spread, spread), z + between(-spread, spread), size * between(0.75, 1.2)]);
  };
  const tufts = [];
  stage.free = () => true;
  stage.tuft = (x, z, n, spread, h) => {
    for (let i = 0; i < n; i += 4) { // four blades and more make one clump
      const px = x + between(-spread, spread), pz = z + between(-spread, spread);
      if (earth(px, pz) > 0.03 && stage.free(px, pz) && !stage.obstacles.some(([ox, oz, r]) => Math.hypot(px - ox, pz - oz) < r * 0.8)) tufts.push([px, pz, h * between(0.65, 1.3)]);
    }
  };

  // ---------- models ----------
  stage.prop = (name, opts, radius) => {
    if (!models[name]) return null;
    const mesh = stand(models[name], { y: height(opts.x ?? 0, opts.z ?? 0), ...opts });
    still(mesh, opts.shadow !== false, true);
    casters.add(mesh);
    if (radius) stage.obstacles.push([opts.x, opts.z, radius]);
    return mesh;
  };

  // ---------- falling petals ----------
  stage.petals = (from, count = 110) => {
    const shape = shared("petal-shape", () => petal({ len: 0.09, width: 0.06, angle: 0.1, curl: 0.5, cup: 0.5, base: 0xff9cc4, tip: 0xffe1ee, su: 3, sv: 2 }));
    const mat = shared("petal-mat", () => glow(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.6 }), 0.25));
    const mesh = new THREE.InstancedMesh(shape, mat, count);
    mesh.frustumCulled = false;
    scene.add(mesh);
    const list = Array.from({ length: count }, (_, i) => ({ at: from[i % from.length], phase: rand(), r: between(0.3, 2.6), a: between(0, 6.3), drift: between(0.6, 2.4), speed: between(0.055, 0.11) }));
    animators.push((t) => {
      list.forEach((p, i) => {
        const u = (p.phase + t * p.speed) % 1;
        o.position.set(p.at[0] + Math.cos(p.a) * p.r + u * p.drift * Math.sign(-p.at[0]) + Math.sin(t * 1.3 + i) * 0.18, 3.2 * (1 - u) + 0.05, p.at[1] + Math.sin(p.a) * p.r + u * p.drift);
        o.rotation.set(t * 1.4 + i, t * 0.9 + i * 2, Math.sin(t * 2 + i) * 0.8);
        o.scale.setScalar(Math.min(1, (1 - u) * 8, u * 12));
        o.updateMatrix();
        mesh.setMatrixAt(i, o.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    });
  };

  // ---------- butterflies ----------
  stage.butterflies = (homes, size = 1) => {
    const plane = shared("wing-plane", () => new THREE.PlaneGeometry(0.1, 0.1).rotateX(-Math.PI / 2).translate(0.05, 0, 0));
    const list = homes.map(([x, z, colour, kind], i) => {
      const map = butterflyWing(colour);
      const mat = new THREE.MeshStandardMaterial({ map, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.7, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.25 });
      const right = new THREE.Mesh(plane, mat), left = new THREE.Mesh(plane, mat);
      left.scale.x = -1;
      const body = new THREE.Group();
      body.add(right, left);
      body.scale.setScalar(size);
      scene.add(body);
      return { body, right, left, kind, home: [x, z], k: i * 1.7, away: 0 };
    });
    animators.push((t) => {
      for (const b of list) {
        b.body.visible = t >= b.away;
        const x = b.home[0] + Math.sin(t * 0.43 + b.k) * 0.9 + Math.sin(t * 1.3 + b.k * 2) * 0.2;
        const z = b.home[1] + Math.cos(t * 0.31 + b.k) * 0.8;
        const dx = x - b.body.position.x, dz = z - b.body.position.z;
        b.body.position.set(x, 0.85 + Math.sin(t * 2.1 + b.k) * 0.22 + Math.sin(t * 0.7 + b.k) * 0.2, z);
        if (dx * dx + dz * dz > 1e-7) b.body.rotation.y = Math.atan2(-dx, -dz);
        const flap = Math.sin(t * 17 + b.k * 3) * 1.0 + 0.25;
        b.right.rotation.z = flap;
        b.left.rotation.z = -flap;
      }
    });
    return list;
  };

  // ---------- put it all together ----------
  stage.finish = () => {
    const pickOne = (list) => list[Math.floor(rand() * list.length)];
    if (flags.length) {
      const mat = surface(tex.stone, { roughness: 0.82 });
      patch(mat, "stone", (s) => {
        shadeVertex(s);
        s.fragmentShader = s.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>\n${SHADE}`);
      });
      scene.add(merged(flags, mat, false, true));
    }
    if (woods.length) casters.add(merged(woods, surface(tex.wood, { roughness: 0.66 }), true, true));
    if (nails.length) casters.add(merged(nails, new THREE.MeshStandardMaterial({ color: 0x4a4038, roughness: 0.45, metalness: 0.7, vertexColors: true }), false, true));
    if (pickets.length) {
      const shape = new THREE.Shape();
      shape.moveTo(-0.062, 0);
      shape.lineTo(0.062, 0);
      shape.lineTo(0.062, 0.66);
      shape.absarc(0, 0.66, 0.062, 0, Math.PI, false);
      shape.lineTo(-0.062, 0);
      const picket = worldUV(new THREE.ExtrudeGeometry(shape, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.009, bevelSize: 0.009, bevelSegments: 1, curveSegments: 4 }).translate(0, 0, -0.011), tex.paint.tile);
      const fence = new THREE.InstancedMesh(picket, new THREE.MeshStandardMaterial({ map: tex.paint.map, normalMap: tex.paint.normalMap, roughness: 0.6 }), pickets.length);
      const c = new THREE.Color();
      pickets.forEach(([x, z, turn, tint], i) => {
        o.position.set(x, 0.03, z);
        o.rotation.set(between(-0.015, 0.015), turn, between(-0.025, 0.025));
        o.scale.set(between(0.95, 1.05), between(0.94, 1.05), 1);
        o.updateMatrix();
        fence.setMatrixAt(i, o.matrix);
        fence.setColorAt(i, c.set(tint).multiplyScalar(between(0.86, 1.05)));
      });
      casters.add(still(fence));
    }
    if (whites.length) casters.add(merged(whites, surface(tex.paint, { roughness: 0.6 }), true, true));
    if (trees.length) plantTrees(stage, tex, trees);
    const c = new THREE.Color();
    for (const k of KINDS) {
      const list = wild[k];
      if (!list.length) continue;
      const flowers = wildHerd(scene, k);
      flowers.set(list.map(([x, z, s]) => {
        o.position.set(x, height(x, z) - 0.03, z);
        o.rotation.set(between(-0.1, 0.1), k === "sun" ? between(-0.9, 0.9) : between(0, 6.3), between(-0.1, 0.1)); // sunflowers show their faces
        o.scale.setScalar(s * 1.12);
        o.updateMatrix();
        return [o.matrix.clone(), tintAt(k, 0.5 + 0.5 * Math.sin(x * 1.7 + z), rand(), rand())];
      }));
      stage.herds.push(flowers);
    }
    if (hedgeBlooms.length) {
      const { flesh } = skinsOnce(), head = (lod) => shared(`hedge-bloom-${lod}`, () => paintColor(bloomGeometry(0.98, lod, 4).clone(), 0xffffff));
      const roses = herd(scene, [{ far: 3, parts: [[head(1), flesh]] }, { far: 1e9, parts: [[head(0), flesh]] }], { cull: true });
      roses.set(hedgeBlooms.map(([at, n]) => {
        o.position.copy(at);
        o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n.lerp(new THREE.Vector3(0, 1, 0), 0.3).normalize());
        o.scale.setScalar(between(0.055, 0.085));
        o.updateMatrix();
        const [a, b, d] = pickOne([[0.95, 0.28, 0.4], [1, 0.62, 0.66], [1, 0.86, 0.82], [0.85, 0.08, 0.2]]);
        return [o.matrix.clone(), c.clone().setRGB(a, b, d)];
      }));
      stage.herds.push(roses);
    }

    const baked = bakeContactShade(renderer, [casters], area);
    shade.tShade.value = baked.texture;
    shade.uShadeMatrix.value.copy(baked.matrix);

    if (tufts.length) {
      // thinned on slow phones by drawing fewer, so the order must not favour one side
      for (let i = tufts.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [tufts[i], tufts[j]] = [tufts[j], tufts[i]];
      }
      stage.lawn = lawn(scene, tufts.map(([x, z, h]) => [x, z, h, height(x, z)]));
      stage.herds.push(stage.lawn);
    }
    return stage;
  };

  return stage;
}
