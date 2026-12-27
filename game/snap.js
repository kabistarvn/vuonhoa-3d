// Small pictures of flowers and garden things for buttons, taken with the game's own light: the
// thing is held far below the ground of the place on screen and photographed there.
import * as THREE from "three";
import { cut } from "./plants.js";
import { speciesById } from "./flora.js";
import { baseOf } from "./catalog.js";

const N = 176, DEEP = -90;

// The same film look three.js gives the screen (ACES), for numbers read back from the card.
const film = (v) => (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.432951) + 0.238081);
const screen = (v) => 255 * Math.min(1, Math.max(0, v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055));
function develop(r, g, b, out, i) {
  const k = 1 / 0.6;
  r *= k; g *= k; b *= k;
  const x = film(0.59719 * r + 0.35458 * g + 0.04823 * b), y = film(0.076 * r + 0.90834 * g + 0.01566 * b), z = film(0.0284 * r + 0.13383 * g + 0.83777 * b);
  const R = 1.60475 * x - 0.53108 * y - 0.07367 * z, G = -0.10208 * x + 1.10813 * y - 0.00605 * z, B = -0.00327 * x - 0.07276 * y + 1.07602 * z;
  // on a pale button a little more colour is needed than out in the sun
  const grey = 0.25 * R + 0.65 * G + 0.1 * B, more = 1.35;
  out[i] = screen((grey + (R - grey) * more) * 0.92);
  out[i + 1] = screen((grey + (G - grey) * more) * 0.92);
  out[i + 2] = screen((grey + (B - grey) * more) * 0.92);
}

// Pictures taken once and kept. `img` hands over an element at once and fills it in when its turn
// comes, so a long list opens without a wait.
export function makeAlbum(take) {
  const done = new Map(), waiting = [];
  let busy = false;
  const get = (id) => {
    if (!done.has(id)) done.set(id, take(id));
    return done.get(id);
  };
  function next() {
    busy = waiting.length > 0;
    if (busy) setTimeout(() => {
      const { id, el } = waiting.shift();
      if (el.isConnected) el.src = get(id);
      next();
    }, 12);
  }
  return {
    get,
    img(id) {
      const el = document.createElement("img");
      el.alt = "";
      if (done.has(id)) el.src = done.get(id);
      else {
        waiting.push({ id, el });
        if (!busy) next();
      }
      return el;
    },
  };
}

export function makeSnapper(renderer, sceneOf) {
  const camera = new THREE.PerspectiveCamera(24, 1, 0.05, 30);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = N;
  const pen = canvas.getContext("2d"), raw = new Uint16Array(N * N * 4), half = THREE.DataUtils.fromHalfFloat;
  let target = null;

  function take(thing) {
    const scene = sceneOf(), sky = scene.background, hidden = scene.children.filter((o) => o.visible && !o.isLight && !o.isCamera && o !== thing);
    target ??= new THREE.WebGLRenderTarget(N, N, { type: THREE.HalfFloatType, samples: 4 });
    const colour = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha(), shade = renderer.shadowMap.needsUpdate;
    scene.add(thing);
    for (const o of hidden) o.visible = false;
    scene.background = null;
    renderer.shadowMap.needsUpdate = false;
    renderer.setClearColor(0x000000, 0);
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(scene, camera);
    renderer.readRenderTargetPixels(target, 0, 0, N, N, raw);
    renderer.setRenderTarget(null);
    renderer.setClearColor(colour, alpha);
    renderer.shadowMap.needsUpdate = shade;
    scene.background = sky;
    for (const o of hidden) o.visible = true;
    thing.removeFromParent();
    const img = pen.createImageData(N, N);
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const from = ((N - 1 - y) * N + x) * 4, to = (y * N + x) * 4, a = Math.min(1, half(raw[from + 3]));
        if (a < 0.004) continue;
        develop(half(raw[from]) / a, half(raw[from + 1]) / a, half(raw[from + 2]) / a, img.data, to);
        img.data[to + 3] = a * 255;
      }
    pen.putImageData(img, 0, 0);
    return canvas.toDataURL();
  }

  return {
    flower(kind) {
      const base = baseOf(kind), y = DEEP + speciesById[base].h + (base === "lav" ? 0.1 : 0.05), d = base === "sun" ? 1.12 : base === "daisy" || base === "mum" ? 0.84 : 0.8;
      const mesh = cut(kind, undefined, 1);
      mesh.position.y = DEEP;
      mesh.traverse((o) => { o.castShadow = false; });
      camera.position.set(0, y + d * 0.75, d * 0.75);
      camera.lookAt(0, y, 0);
      camera.updateMatrixWorld(true);
      return take(mesh);
    },
    face(root, tall = false) { // someone's head and shoulders, `tall` with ears on top; people look along -z
      root.position.y = DEEP;
      const k = tall ? 1.2 : 1, up = tall ? 0.16 : 0;
      camera.position.set(0.75 * k, DEEP + 2.05 + up, -2.75 * k);
      camera.lookAt(0, DEEP + 1.12 + up, 0);
      camera.updateMatrixWorld(true);
      return take(root);
    },
    // `size` is for things whose moving parts (water) take up more room than they show: [height of the middle, radius]
    thing(group, size) {
      const box = new THREE.Box3().setFromObject(group), mid = size ? new THREE.Vector3(0, size[0], 0) : box.getCenter(new THREE.Vector3()), r = size?.[1] ?? box.getSize(new THREE.Vector3()).length() / 2;
      group.position.y += DEEP;
      const d = (r * 0.92) / Math.sin(THREE.MathUtils.degToRad(12));
      camera.position.set(mid.x + d * 0.42, DEEP + mid.y + d * 0.36, mid.z + d * 0.83);
      camera.lookAt(mid.x, DEEP + mid.y, mid.z);
      camera.far = d + 30;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld(true);
      return take(group);
    },
  };
}
