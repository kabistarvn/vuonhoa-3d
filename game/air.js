// What hangs in the air of a place: slanting sunbeams and drifting pollen.
import * as THREE from "three";
import { mergeGeometries } from "./flora.js";
import { SUN, time } from "./gfx.js";
import { reseed, span, rnd } from "./living.js";
import { glints } from "./rose.js";

// `feet`: where the beams meet the ground, [x, z]
export function beams(stage, feet) {
  reseed(64);
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uTime: time },
    vertexShader: `varying vec2 vUv; varying float vK, vD; uniform float uTime; attribute float aK;
      void main(){ vUv = uv; vK = 0.65 + 0.35 * sin(uTime * 0.35 + aK * 9.0); vec4 mv = modelViewMatrix * vec4(position, 1.0); vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec2 vUv; varying float vK, vD;
      void main(){
        float a = pow(sin(clamp(vUv.x, 0.0, 1.0) * 3.14159), 2.0) * smoothstep(0.0, 0.3, vUv.y) * (1.0 - smoothstep(0.6, 1.0, vUv.y)) * vK * smoothstep(1.5, 5.0, vD);
        gl_FragColor = vec4(vec3(1.0, 0.86, 0.58) * a * 0.15, 1.0);
      }`,
  });
  const side = new THREE.Vector3(1, 0, 0.25).cross(SUN).cross(SUN).normalize();
  const parts = feet.map(([x, z], i) => {
    const g = new THREE.PlaneGeometry(1, 1), p = g.attributes.position, w = span(0.2, 0.55), at = new THREE.Vector3();
    for (let j = 0; j < p.count; j++) {
      at.set(x, 0, z).addScaledVector(SUN, (p.getY(j) + 0.5) * 6).addScaledVector(side, p.getX(j) * w * (1.6 - p.getY(j)));
      p.setXYZ(j, at.x, at.y, at.z);
    }
    g.setAttribute("aK", new THREE.Float32BufferAttribute([i, i, i, i], 1));
    return g;
  });
  const mesh = new THREE.Mesh(mergeGeometries(parts), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  stage.scene.add(mesh);
}

export function pollen(stage, { x0, x1, z0, z1 }, count = 110) {
  reseed(9);
  const dust = glints(Array.from({ length: count }, () => [mix(x0, x1), 0.3 + rnd() * 2.3, mix(z0, z1)]), 0.035, 0.35);
  function mix(a, b) { return a + rnd() * (b - a); }
  stage.scene.add(dust);
  stage.animators.push((t) => dust.position.set(Math.sin(t * 0.13) * 0.4, Math.sin(t * 0.21) * 0.15, Math.cos(t * 0.11) * 0.3));
}
