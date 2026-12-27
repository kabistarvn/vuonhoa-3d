// Things a player buys and sets down in the garden: how each is made, and the yard that holds them.
import * as THREE from "three";
import { mergeGeometries, lotus } from "./flora.js";
import { stand } from "./models.js";
import { worldUV, glow } from "./gfx.js";
import { shared, paintColor, plankUV, canvasTexture } from "./kit.js";
import { plant, cut, tintAt } from "./plants.js";
import { skinsOnce } from "./rose.js";
import { oneTree } from "./tree.js";
import { fountain } from "./fountain.js";
import { decorById, LANDS } from "./catalog.js";

const TAU = Math.PI * 2;
const O = new THREE.Object3D();

// ---------- solids in one colour, ready to be merged ----------
const solid = (g, colour, x = 0, y = 0, z = 0) => paintColor(worldUV((g.index ? g.toNonIndexed() : g).translate(x, y, z), 1), colour);
const box = (w, h, d, x, y, z, colour) => solid(new THREE.BoxGeometry(w, h, d), colour, x, y, z);
const tube = (r0, r1, h, x, y, z, colour, n = 14) => solid(new THREE.CylinderGeometry(r1, r0, h, n), colour, x, y, z);
const ball = (r, x, y, z, colour, sy = 1, n = 14) => solid(new THREE.SphereGeometry(r, n, Math.round(n * 0.7)).scale(1, sy, 1), colour, x, y, z);
const plank = (w, h, d, x, y, z, along, k = 1) => {
  const g = plankUV(new THREE.BoxGeometry(w, h, d), along, 1.4).translate(x, y, z);
  return paintColor(g, new THREE.Color().setRGB(k, k, k));
};
const turned = (g, turn, x = 0, z = 0) => g.rotateY(turn).translate(x, 0, z);

// Everything of one material in a group becomes one mesh.
function fuse(group) {
  group.updateMatrixWorld(true);
  const by = new Map();
  group.traverse((o) => {
    if (!o.isMesh) return;
    if (!by.has(o.material)) by.set(o.material, []);
    let g = o.geometry.clone().applyMatrix4(o.matrixWorld);
    if (g.index) g = g.toNonIndexed();
    by.get(o.material).push(g);
  });
  const out = new THREE.Group();
  for (const [material, list] of by) out.add(new THREE.Mesh(mergeGeometries(list), material));
  return out;
}

export function makeDecor(env) {
  const { tex, models } = env;
  const paint = shared("decor-paint", () => new THREE.MeshStandardMaterial({ map: tex.paint.map, normalMap: tex.paint.normalMap, vertexColors: true, roughness: 0.55 }));
  const wood = shared("decor-wood", () => new THREE.MeshStandardMaterial({ map: tex.wood.map, normalMap: tex.wood.normalMap, vertexColors: true, roughness: 0.7 }));
  const stone = shared("decor-stone", () => new THREE.MeshStandardMaterial({ map: tex.stone.map, normalMap: tex.stone.normalMap, vertexColors: true, roughness: 0.82 }));
  const cloth = shared("decor-cloth", () => glow(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8 }), 0.18));
  const light = shared("decor-light", () => new THREE.MeshStandardMaterial({ color: 0xfff1c9, emissive: 0xffbe55, emissiveIntensity: 1.6, roughness: 0.3 }));
  const group = (...pairs) => {
    const g = new THREE.Group();
    for (const [parts, material, name] of pairs) {
      const m = new THREE.Mesh(mergeGeometries(parts), material);
      if (name) m.name = name;
      g.add(m);
    }
    return g;
  };
  const model = (name, opts) => {
    const g = new THREE.Group();
    if (models[name]) g.add(stand(models[name], opts));
    return g;
  };

  // A few plants of one kind growing close together.
  function patchOf(kind, spots) {
    const { flesh, green } = skinsOnce(), petals = [], leaves = [];
    spots.forEach(([x, z, s, turn], i) => {
      const p = plant(kind, "bloom", 1), c = tintAt(kind, i / spots.length, i % 2, (i * 0.37) % 1);
      O.position.set(x, 0, z);
      O.rotation.set(0, turn ?? i * 2.4, 0);
      O.scale.setScalar(s);
      O.updateMatrix();
      const f = p.flesh.clone().applyMatrix4(O.matrix), a = f.attributes.color;
      for (let k = 0; k < a.count; k++) a.setXYZ(k, a.getX(k) * c.r, a.getY(k) * c.g, a.getZ(k) * c.b);
      petals.push(f);
      leaves.push(p.green.clone().applyMatrix4(O.matrix));
    });
    return group([petals, flesh], [leaves, green]);
  }
  const ringOf = (r = 0.2, s = 0.9) => [[0, 0, s * 1.1], [r, 0.02, s], [-r * 0.7, r * 0.75, s], [-r * 0.6, -r * 0.8, s]];

  const MAKE = {
    stones: () => {
      const parts = [[-0.24, 0.1, 0.23], [0.2, 0.2, 0.2], [0.08, -0.24, 0.24]].map(([x, z, r], k) => {
        const shape = new THREE.Shape();
        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * TAU, q = r * (0.9 + 0.12 * Math.sin(i * 2.3 + k * 2));
          shape[i ? "lineTo" : "moveTo"](Math.cos(a) * q, Math.sin(a) * q);
        }
        const g = new THREE.ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.022, bevelSegments: 1 }).rotateX(-Math.PI / 2);
        return solid(g, new THREE.Color().setScalar(0.95 + k * 0.08), x, 0.02, z);
      });
      return group([parts, stone]);
    },
    daisies: () => patchOf("daisy", ringOf(0.2, 0.95)),
    tulips: () => patchOf("tulip", ringOf(0.18, 0.95)),
    roses: () => patchOf("rose", [[0, 0, 0.95], [0.24, 0.05, 0.8], [-0.22, 0.1, 0.8]]),
    lavender: () => patchOf("lav", ringOf(0.2, 1)),
    mushrooms: () => {
      const caps = [], stems = [], dots = [];
      for (const [x, z, h, r] of [[-0.08, 0, 0.34, 0.2], [0.2, 0.08, 0.22, 0.13], [0.04, 0.22, 0.15, 0.09], [-0.27, 0.16, 0.13, 0.08]]) {
        stems.push(tube(r * 0.34, r * 0.24, h, x, h / 2, z, 0xfff3df, 12));
        const cap = new THREE.SphereGeometry(r, 20, 9, 0, TAU, 0, Math.PI * 0.52).scale(1, 0.78, 1);
        caps.push(solid(cap, 0xe02a33, x, h - r * 0.12, z), solid(new THREE.CylinderGeometry(r * 0.98, r * 0.3, r * 0.14, 20), 0xffe6cc, x, h - r * 0.16, z));
        for (let i = 0; i < 8; i++) {
          const a = i * 2.4, t = 0.25 + 0.95 * ((i * 0.37) % 1);
          const n = new THREE.Vector3(Math.sin(t) * Math.cos(a), Math.cos(t) * 0.78, Math.sin(t) * Math.sin(a));
          dots.push(ball(r * (0.1 + 0.05 * (i % 3)), x + n.x * r, h - r * 0.12 + n.y * r, z + n.z * r, 0xffffff, 0.6, 8));
        }
      }
      return group([[...caps, ...stems, ...dots], paint]);
    },
    lamp: () => group([[
      tube(0.17, 0.14, 0.16, 0, 0.08, 0, 0x2f5d4e, 10), tube(0.06, 0.042, 1.5, 0, 0.85, 0, 0x2f5d4e, 10), tube(0.07, 0.11, 0.05, 0, 1.6, 0, 0x2f5d4e, 8),
      solid(new THREE.ConeGeometry(0.2, 0.17, 8), 0x2f5d4e, 0, 1.95, 0), ball(0.04, 0, 2.06, 0, 0x2f5d4e, 1, 8),
    ], paint], [[solid(new THREE.CylinderGeometry(0.13, 0.095, 0.26, 8), 0xffffff, 0, 1.74, 0)], light]),
    vase: () => {
      const g = model("vase", { height: 0.72 });
      for (const [x, z, s, kind] of [[0, 0, 1, "rose"], [0.1, 0.05, 0.9, "daisy"], [-0.1, 0.05, 0.9, "tulip"], [0, -0.1, 0.95, "mum"], [0.02, 0.12, 0.8, "daisy"]]) {
        const c = cut(kind, undefined, 1);
        c.position.set(x * 0.6, 0.5, z * 0.6);
        c.rotation.set(z * 2.4, 0, -x * 2.4);
        c.scale.setScalar(s);
        g.add(c);
      }
      return g;
    },
    signpost: () => model("signpost", { height: 1.5 }),
    bench: () => model("bench", { width: 1.6 }),
    barrow: () => model("barrow", { height: 0.92 }),
    arch: () => model("arch", { height: 2.7 }),
    stall: () => model("stall", { height: 2.9 }),
    bunting: () => {
      const colours = [0xff5a7d, 0xffc52e, 0x55c8ff, 0x7ed957, 0xb48cff, 0xff8a3d], flags = [], poles = [];
      const at = (u) => new THREE.Vector3(-1 + 2 * u, 1.95 - Math.sin(u * Math.PI) * 0.32, 0);
      for (const x of [-1, 1]) poles.push(plank(0.07, 2.05, 0.07, x, 1.02, 0, "y"), paintColor(plankUV(new THREE.SphereGeometry(0.07, 10, 8), "y", 1).translate(x, 2.08, 0), 0xffd23f));
      for (let i = 0; i < 9; i++) {
        const p = at((i + 0.12) / 9), q = at((i + 0.88) / 9), tip = p.clone().add(q).multiplyScalar(0.5);
        tip.y -= 0.27;
        const f = new THREE.BufferGeometry().setFromPoints([p, tip, q]);
        f.computeVertexNormals();
        flags.push(paintColor(f, colours[i % 6]));
      }
      const cord = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => at(i / 8))), 20, 0.009, 4).toNonIndexed();
      cord.deleteAttribute("uv");
      flags.push(paintColor(cord, 0x6a4a30));
      return group([poles, wood], [flags, cloth]);
    },
    house: () => {
      const roof = [], walls = [], bits = [];
      for (let i = 0; i < 5; i++) for (const z of [-0.46, 0.46]) walls.push(plank(0.92, 0.12, 0.06, 0, 0.1 + i * 0.12, z, "x", 0.95 + (i % 2) * 0.1));
      for (let i = 0; i < 5; i++) for (const x of [-0.44, 0.44]) walls.push(plank(0.06, 0.12, 0.9, x, 0.1 + i * 0.12, 0, "z", 0.95 + (i % 2) * 0.1));
      for (const z of [-0.46, 0.46]) { // gable ends
        const s = new THREE.Shape();
        s.moveTo(-0.47, 0); s.lineTo(0.47, 0); s.lineTo(0, 0.42); s.lineTo(-0.47, 0);
        walls.push(paintColor(plankUV(new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false }).translate(0, 0.63, z - 0.025), "x", 1.4), 0xffffff));
      }
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
        const g = new THREE.BoxGeometry(0.2, 0.05, 1.18).rotateZ(-s * 0.73).translate(s * (0.07 + i * 0.145), 1.08 - i * 0.13, 0);
        roof.push(solid(g, i % 2 ? 0xee5a82 : 0xff86a6));
      }
      bits.push(solid(new THREE.CylinderGeometry(0.24, 0.24, 0.04, 22).rotateX(Math.PI / 2), 0x3a2418, 0, 0.3, 0.485));
      bits.push(solid(new THREE.TorusGeometry(0.245, 0.035, 8, 24), 0xffe7b4, 0, 0.3, 0.5));
      bits.push(solid(new THREE.CylinderGeometry(0.09, 0.09, 0.03, 16).rotateX(Math.PI / 2), 0xffd76a, 0, 0.76, 0.49));
      const g = group([walls, wood], [[...roof, ...bits], paint]);
      if (models.hedgehog) g.add(stand(models.hedgehog, { height: 0.34, x: 0.42, z: 0.72, turn: 0.4 }));
      return g;
    },
    tea: () => {
      const bits = [tube(0.05, 0.05, 0.6, 0, 0.3, 0, 0xffffff), tube(0.26, 0.2, 0.05, 0, 0.03, 0, 0xffffff), tube(0.47, 0.47, 0.045, 0, 0.62, 0, 0xffffff, 26), solid(new THREE.TorusGeometry(0.47, 0.02, 6, 28).rotateX(Math.PI / 2), 0xff9db5, 0, 0.625, 0)];
      for (const a of [0.5, 2.6, 4.7]) {
        const x = Math.cos(a) * 0.78, z = Math.sin(a) * 0.78;
        bits.push(tube(0.17, 0.2, 0.06, x, 0.37, z, 0xffb8cf, 20), tube(0.16, 0.05, 0.35, x, 0.18, z, 0xffffff, 12));
        bits.push(tube(0.035, 0.055, 0.07, Math.cos(a) * 0.3, 0.68, Math.sin(a) * 0.3, 0xbfe4ff, 12), tube(0.08, 0.08, 0.012, Math.cos(a) * 0.3, 0.648, Math.sin(a) * 0.3, 0xffffff, 16));
      }
      bits.push(ball(0.12, 0, 0.75, 0, 0xff7fa0, 0.9, 16), ball(0.035, 0, 0.88, 0, 0xffd23f, 1, 8), solid(new THREE.CylinderGeometry(0.016, 0.028, 0.16, 8).rotateZ(-1), 0xff7fa0, 0.16, 0.78, 0), solid(new THREE.TorusGeometry(0.065, 0.014, 6, 14), 0xff7fa0, -0.15, 0.76, 0));
      return group([bits, paint]);
    },
    hive: () => {
      const straw = [], legs = [];
      for (let i = 0; i < 7; i++) {
        const r = 0.29 * Math.sqrt(1 - ((i + 0.4) / 7.6) ** 2) + 0.02;
        straw.push(solid(new THREE.TorusGeometry(r, 0.052, 8, 26).rotateX(Math.PI / 2), i % 2 ? 0xe8b04a : 0xf5c662, 0, 0.55 + i * 0.082, 0));
      }
      straw.push(ball(0.09, 0, 1.13, 0, 0xf5c662, 0.7), solid(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 14).rotateX(Math.PI / 2), 0x3a2418, 0, 0.6, 0.325));
      legs.push(plank(0.8, 0.06, 0.7, 0, 0.47, 0, "x"));
      for (const x of [-0.32, 0.32]) for (const z of [-0.27, 0.27]) legs.push(plank(0.07, 0.46, 0.07, x, 0.23, z, "y"));
      const g = group([straw, paint], [legs, wood]);
      const swarm = new THREE.Group();
      swarm.name = "swarm";
      for (let i = 0; i < 5; i++) swarm.add(new THREE.Mesh(beeShape(), paint));
      g.add(swarm);
      return g;
    },
    cherry: () => {
      const g = oneTree(tex, true, 0);
      g.scale.setScalar(0.66);
      const out = new THREE.Group();
      out.add(g);
      return out;
    },
    pond: () => {
      const rocks = [];
      for (let i = 0; i < 20; i++) {
        const a = (i / 20) * TAU, s = 0.2 + 0.05 * Math.sin(i * 2.7);
        rocks.push(solid(new THREE.DodecahedronGeometry(s, 0).scale(1.15, 0.72, 0.9).rotateY(i * 1.9), new THREE.Color().setScalar(0.85 + 0.18 * Math.sin(i * 1.7)), Math.cos(a) * 1.16, 0.07, Math.sin(a) * 1.16));
      }
      const pads = [];
      for (const [x, z, s, k] of [[0.5, 0.3, 0.2, 0], [-0.45, 0.42, 0.23, 1], [-0.2, -0.5, 0.21, 0], [0.42, -0.42, 0.16, 1], [0.02, 0.08, 0.17, 0]])
        pads.push(paintColor(new THREE.CircleGeometry(s, 18, 0.35, TAU - 0.5).rotateX(-Math.PI / 2).rotateY(x * 9).translate(x, 0.146, z).toNonIndexed(), k ? 0x3f8f34 : 0x57a83c));
      const blooms = [[-0.45, 0.42], [0.42, -0.42], [0.5, 0.3]].map(([x, z]) => lotus().clone().scale(0.75, 0.75, 0.75).translate(x, 0.15, z));
      const lily = shared("decor-lily", () => glow(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.55 }), 0.15));
      const water = new THREE.Mesh(new THREE.CircleGeometry(1.14, 40).rotateX(-Math.PI / 2).translate(0, 0.13, 0), shared("decor-water", () => new THREE.MeshStandardMaterial({ color: 0x2f8f9a, roughness: 0.12, metalness: 0.35, envMapIntensity: 1.2 })));
      const g = group([rocks, stone], [pads, lily], [blooms, lily]);
      g.add(water);
      return g;
    },
    swing: () => {
      const frame = [];
      for (const x of [-0.95, 0.95]) for (const s of [-1, 1])
        frame.push(paintColor(plankUV(new THREE.BoxGeometry(0.1, 2.35, 0.1), "y", 1.4).rotateX(s * 0.26).translate(x, 1.12, s * 0.3), 0xffffff));
      frame.push(plank(2.2, 0.12, 0.12, 0, 2.24, 0, "x"));
      const seat = [plank(0.86, 0.06, 0.34, 0, -1.72, 0, "x", 1.05)];
      for (const x of [-0.38, 0.38]) seat.push(paintColor(plankUV(new THREE.CylinderGeometry(0.014, 0.014, 1.7, 6), "y", 1).translate(x, -0.86, 0), 0xf3e2b8));
      const g = group([frame, wood]);
      const rock = new THREE.Group();
      rock.name = "rock";
      rock.position.y = 2.2;
      rock.add(new THREE.Mesh(mergeGeometries(seat), wood));
      for (const x of [-0.95, 0.95]) for (let i = 0; i < 4; i++) { // roses climbing the frame
        const c = cut("rose", undefined, 1);
        c.scale.setScalar(0.62);
        c.position.set(x * 1.02, 0.45 + i * 0.42, 0.42 - i * 0.12);
        c.rotation.set(0.3, i * 2, x * 0.4);
        g.add(c);
      }
      const still = fuse(g);
      still.add(rock);
      return still;
    },
    windmill: () => {
      const tower = [tube(0.52, 0.34, 1.7, 0, 0.85, 0, 0xfff4e2, 10), solid(new THREE.ConeGeometry(0.48, 0.5, 10), 0xe8606e, 0, 1.95, 0), tube(0.58, 0.58, 0.1, 0, 0.05, 0, 0xc9b79c, 10), box(0.3, 0.52, 0.06, 0, 0.3, 0.485, 0x8a5630), solid(new THREE.CylinderGeometry(0.1, 0.1, 0.06, 14).rotateX(Math.PI / 2), 0x8fd0ff, 0, 1.15, 0.4)];
      for (let i = 0; i < 10; i++) tower.push(ball(0.05, Math.cos((i / 10) * TAU) * 0.49, 1.71, Math.sin((i / 10) * TAU) * 0.49, 0xffffff, 1, 6));
      const g = group([tower, paint]);
      const arms = [];
      for (let i = 0; i < 4; i++) {
        const turn = (q) => q.rotateZ((i * TAU) / 4);
        arms.push(paintColor(turn(plankUV(new THREE.BoxGeometry(0.05, 1.0, 0.04), "y", 1.4).translate(0, 0.52, 0)), 0xffffff));
      }
      const sails = Array.from({ length: 4 }, (_, i) => {
        const s = new THREE.PlaneGeometry(0.27, 0.78).toNonIndexed().translate(0.15, 0.6, 0.01).rotateZ((i * TAU) / 4);
        s.deleteAttribute("uv");
        return paintColor(s, [0xff8fab, 0xffe08a, 0x8fd0ff, 0xa8e08a][i]);
      });
      const spin = new THREE.Group();
      spin.name = "spin";
      spin.position.set(0, 1.72, 0.5);
      spin.add(new THREE.Mesh(mergeGeometries(arms), wood), new THREE.Mesh(mergeGeometries(sails), cloth), new THREE.Mesh(ball(0.08, 0, 0, 0.02, 0xffd23f, 1, 12), paint));
      g.add(spin);
      return g;
    },
    fountain: () => {
      const g = new THREE.Group();
      fountain({ height: () => 0, still: (m) => m, surface: (set, more) => new THREE.MeshStandardMaterial({ map: set.map, normalMap: set.normalMap, vertexColors: true, roughness: 0.85, ...more }), casters: g, scene: g, animators: [], sounds: [] }, tex, { x: 0, z: 0, width: 1.75 });
      return g;
    },
    gnomes: () => {
      const g = new THREE.Group(), hats = [];
      [[-0.3, 0.05, 0.46, 0xe8455f], [0.28, 0.08, 0.4, 0x4a90e0], [0, -0.26, 0.52, 0xf0b020]].forEach(([x, z, h, colour], i) => {
        if (models.hedgehog) {
          const m = stand(models.hedgehog, { height: h, x, z, turn: (i - 1) * -0.3 });
          m.material = shared(`gnome-${i}`, () => { const c = models.hedgehog.material.clone(); c.color.setHex([0xffd9d9, 0xd9e8ff, 0xfff0c8][i]); c.roughness = 0.35; return c; });
          g.add(m);
        }
        hats.push(solid(new THREE.ConeGeometry(h * 0.3, h * 0.75, 18), colour, x, h * 1.22, z), ball(h * 0.1, x, h * 1.62, z, 0xffffff, 1, 8), solid(new THREE.TorusGeometry(h * 0.29, h * 0.055, 7, 18).rotateX(Math.PI / 2), 0xffffff, x, h * 0.87, z));
      });
      g.add(new THREE.Mesh(mergeGeometries(hats), paint));
      return g;
    },
    balloon: () => {
      const skin = [], colours = [0xff6f91, 0xfff2d8, 0xffc53d, 0xfff2d8, 0x5cc0f0, 0xfff2d8, 0x8fd46a, 0xfff2d8];
      const outline = [[0.16, 0], [0.42, 0.3], [0.72, 0.72], [0.86, 1.15], [0.8, 1.58], [0.55, 1.95], [0.22, 2.14], [0.001, 2.18]].map(([r, y]) => new THREE.Vector2(r, y));
      const smooth = new THREE.SplineCurve(outline).getPoints(18);
      for (let i = 0; i < 16; i++) skin.push(paintColor(new THREE.LatheGeometry(smooth, 3, (i * TAU) / 16, TAU / 16).toNonIndexed(), colours[i % 8]));
      for (const g of skin) g.deleteAttribute("uv");
      const basket = [plank(0.46, 0.34, 0.46, 0, -0.62, 0, "x", 0.95), plank(0.52, 0.06, 0.52, 0, -0.44, 0, "x", 1.1)];
      for (const x of [-0.2, 0.2]) for (const z of [-0.2, 0.2]) basket.push(paintColor(plankUV(new THREE.CylinderGeometry(0.01, 0.01, 0.52, 5), "y", 1).translate(x * 0.85, -0.2, z * 0.85), 0xe8d2a0));
      const bob = new THREE.Group();
      bob.name = "bob";
      bob.position.y = 1.35;
      bob.add(new THREE.Mesh(mergeGeometries(skin), cloth), new THREE.Mesh(mergeGeometries(basket), wood));
      const g = group([[plank(0.1, 0.3, 0.1, 0.5, 0.15, 0.2, "y")], wood]);
      g.add(bob);
      for (const [x, z, kind] of [[-0.16, 0.2, "rose"], [0.16, 0.2, "daisy"], [0, 0.24, "tulip"]]) {
        const c = cut(kind, undefined, 1);
        c.scale.setScalar(0.6);
        c.position.set(x, -0.62, z);
        bob.add(c);
      }
      return g;
    },
  };

  const made = new Map();
  // One copy of a thing, standing on y = 0 at the origin of its group.
  function piece(id) {
    if (!made.has(id)) {
      const g = MAKE[id]();
      g.traverse((o) => {
        if (!o.isMesh) return;
        const moving = ["rock", "spin", "bob", "swarm"].some((n) => { for (let p = o; p; p = p.parent) if (p.name === n) return true; return false; });
        o.castShadow = !moving;
        o.receiveShadow = !moving;
      });
      made.set(id, g);
    }
    return made.get(id).clone(true);
  }
  return { piece };
}

// A bee, for hives and for beds that could be crossed.
export const beeShape = () =>
  shared("bee", () => {
    const parts = [ball(0.034, 0, 0, 0, 0xffc52e, 0.85, 10).scale(0.85, 1, 1.25), solid(new THREE.CylinderGeometry(0.031, 0.031, 0.013, 10).rotateX(Math.PI / 2), 0x3a2418, 0, 0, 0.012), solid(new THREE.CylinderGeometry(0.031, 0.031, 0.013, 10).rotateX(Math.PI / 2), 0x3a2418, 0, 0, -0.014), ball(0.022, 0, 0.004, -0.045, 0x3a2418, 1, 8)];
    for (const s of [-1, 1]) parts.push(solid(new THREE.SphereGeometry(0.03, 8, 5).scale(1, 0.12, 0.6), 0xf4fbff, s * 0.034, 0.032, 0));
    return mergeGeometries(parts);
  });

const shadeSkin = () =>
  shared("decor-shade", () => new THREE.MeshBasicMaterial({
    map: canvasTexture(64, 64, (g) => {
      const r = g.createRadialGradient(32, 32, 6, 32, 32, 31);
      r.addColorStop(0, "rgba(14,30,6,.6)");
      r.addColorStop(1, "rgba(14,30,6,0)");
      g.fillStyle = r;
      g.fillRect(0, 0, 64, 64);
    }), transparent: true, depthWrite: false, fog: false,
  }));

// The things standing in one garden. `list` is the saved one: { id, x, z, a }.
export function makeYard(env, stage, decor, list) {
  const root = new THREE.Group(), fixed = [...stage.obstacles];
  stage.scene.add(root);
  let things = [];
  const animate = (t) => {
    for (const { group, k } of things) {
      const { rock, spin, bob, swarm } = group.userData;
      if (rock) rock.rotation.x = Math.sin(t * 1.5 + k) * 0.3;
      if (spin) spin.rotation.z = -t * 0.9;
      if (bob) { bob.position.y = 1.35 + Math.sin(t * 0.8 + k) * 0.09; bob.rotation.y = Math.sin(t * 0.3 + k) * 0.25; }
      swarm?.children.forEach((b, i) => {
        const a = t * (1.1 + i * 0.13) + i * 1.3;
        b.position.set(Math.cos(a) * (0.5 + 0.12 * i), 0.85 + Math.sin(t * 2.3 + i * 2) * 0.22, Math.sin(a * 1.1) * (0.5 + 0.1 * i));
        b.rotation.y = -a;
      });
    }
  };
  stage.animators.push(animate);
  const dress = (id) => {
    const g = decor.piece(id);
    for (const name of ["rock", "spin", "bob", "swarm"]) {
      const o = g.getObjectByName(name);
      if (o) g.userData[name] = o;
    }
    if (id !== "stones") {
      const s = new THREE.Mesh(shared("decor-shade-plane", () => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), shadeSkin());
      s.scale.setScalar(decorById[id].room * 2.5);
      s.position.y = 0.018;
      s.renderOrder = 1;
      g.add(s);
    }
    return g;
  };
  const obstaclesOf = ({ id, x, z, a }) => {
    const pair = (d, r) => [-1, 1].map((s) => [x + Math.cos(a) * d * s, z - Math.sin(a) * d * s, r]);
    if (id === "stones") return [];
    if (id === "arch") return pair(0.84, 0.16);
    if (id === "bunting") return pair(1, 0.08);
    if (id === "swing") return [...pair(0.95, 0.3), [x, z, 0.3]];
    return [[x, z, decorById[id].room * (["fountain", "pond"].includes(id) ? 0.92 : 0.7)]];
  };
  const put = (g, d) => { g.position.set(d.x, 0, d.z); g.rotation.y = d.a; };
  function refresh() {
    root.clear();
    things = list.map((d, i) => {
      const group = dress(d.id);
      put(group, d);
      root.add(group);
      return { group, k: i * 1.7, d };
    });
    stage.obstacles.length = 0;
    stage.obstacles.push(...fixed, ...list.flatMap(obstaclesOf));
    stage.sounds = list.filter((d) => d.id === "fountain").map((d) => ({ x: d.x, z: d.z, size: 1.75 }));
    env.renderer.shadowMap.needsUpdate = true;
  }
  refresh();
  return { root, refresh, dress, put, things: () => things };
}

// Where a thing may stand: in the yard before the beds, off the path, clear of the others.
export function fits(d, list, land) {
  const { room, flat } = decorById[d.id], edge = room * 0.75, L = LANDS[land];
  const inA = Math.abs(d.x) <= 4.05 - edge && d.z >= 3.05 + edge && d.z <= (land ? 7.7 : 7.1 - edge * 0.5);
  const inB = land > 0 && Math.abs(d.x) <= L.half - 0.25 - edge && d.z >= 7.55 + edge && d.z <= L.end - 0.25 - edge;
  if (!inA && !inB) return false;
  if (!flat && Math.abs(d.x) < 0.42 + room * 0.8) return false; // the path stays open
  if (Math.hypot(d.x + 1.3, d.z - 4.3) < room * 0.8 + 0.3 && !flat) return false; // the mailbox
  return list.every((o) => {
    const q = decorById[o.id];
    if ((flat || q.flat) && o.id !== d.id) return true;
    return Math.hypot(o.x - d.x, o.z - d.z) > (room + q.room) * 0.86;
  });
}
