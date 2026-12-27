// Loads the generated models and gives them one footing: standing on y = 0, centred, front toward +z.
import * as THREE from "three";
import { GLTFLoader } from "https://cdn.jsdelivr.net/npm/three@0.188.0/examples/jsm/loaders/GLTFLoader.js";

// name: roughness, metalness and how much the sky shows in it.
export const MODELS = {
  gardener: [0.82, 0, 0.9], hedgehog: [0.9, 0, 0.55], stall: [0.75, 0, 0.9], arch: [0.72, 0, 1], can: [0.32, 0.55, 1.3], bench: [0.65, 0, 1], barrow: [0.62, 0.1, 1],
  vase: [0.28, 0.05, 1.2], signpost: [0.7, 0, 1], rose: [0.6, 0, 1],
};

const TINT = { hedgehog: 0xf3dfc8, bench: 0xe9e2d6 };

const loader = new GLTFLoader();
// Textures through <img>: a hosted page may refuse fetch() on the blob: links the default loader uses.
loader.register((parser) => {
  parser.textureLoader = new THREE.TextureLoader(parser.options.manager);
  return { name: "plain-image-textures" };
});

async function load(name, [roughness, metalness, sky]) {
  const gltf = await loader.loadAsync(`./${name}.glb`);
  gltf.scene.updateMatrixWorld(true);
  let found = null;
  gltf.scene.traverse((o) => { if (o.isMesh && !found) found = o; });
  const geometry = found.geometry.clone().applyMatrix4(found.matrixWorld);
  geometry.computeBoundingBox();
  const box = geometry.boundingBox, c = box.getCenter(new THREE.Vector3());
  geometry.translate(-c.x, -box.min.y, -c.z);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  const m = found.material;
  if (m.map) m.map.anisotropy = 8;
  const material = new THREE.MeshStandardMaterial({ map: m.map, normalMap: m.normalMap, vertexColors: !!geometry.attributes.color, roughness, metalness, envMapIntensity: sky });
  if (m.normalScale) material.normalScale.copy(m.normalScale);
  if (TINT[name]) material.color.setHex(TINT[name]);
  return { geometry, material, size: geometry.boundingBox.getSize(new THREE.Vector3()) };
}

// Every model is optional: whatever fails to load is left out of the garden.
export async function loadModels(progress) {
  const names = Object.keys(MODELS), got = {};
  let done = 0;
  await Promise.all(names.map(async (name) => {
    try {
      got[name] = await load(name, MODELS[name]);
    } catch (e) {
      console.warn(`model ${name} did not load: ${e.message}`);
    }
    progress?.(++done, names.length);
  }));
  return got;
}

// One copy in the world, sized by its height or by its width.
export function stand(model, { x = 0, y = 0, z = 0, turn = 0, height, width, shadow = true }) {
  const mesh = new THREE.Mesh(model.geometry, model.material);
  mesh.scale.setScalar(height ? height / model.size.y : width / model.size.x);
  mesh.position.set(x, y, z);
  mesh.rotation.y = turn;
  mesh.castShadow = shadow;
  mesh.receiveShadow = shadow;
  return mesh;
}
