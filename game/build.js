// Decorating one's own garden: look down on the yard, choose a thing, drag it, turn it, set it down.
import * as THREE from "three";
import { h, icon, $ } from "./ui.js";
import { DECOR, decorById, LANDS } from "./catalog.js";
import { fits } from "./decor.js";
import { makeAlbum } from "./snap.js";

const HIGH = 8.6, BACK = 5.6, HALF = 3.5;

export function makeBuild({ rules, ui, sound, decor, snapper, camera, fx, yard, scene, redraw, grow, leave }) {
  const s = rules.s;
  let on = false, tab = "shop";
  let hold = null; // { d, group, from } — `from` is its place in the saved list, or -1 for a new one
  const focus = { x: 0, z: 5 };
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.93, 1.06, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.9, depthWrite: false, depthTest: false, toneMapped: false, fog: false }));
  ring.renderOrder = 5;

  const things = makeAlbum((id) => snapper.thing(decor.piece(id), id === "fountain" ? [0.75, 1.35] : undefined)), picture = things.img;

  // ---------- the list below ----------
  const lists = {
    shop: () => DECOR.map((d) => {
      const open = s.level >= d.level;
      return h("button", { class: `tile ${open ? "" : "locked"}`, ...(rules.canBuy(d) ? {} : { disabled: true }), "data-thing-id": d.id, onclick: () => take(d.id) },
        picture(d.id), d.name, h("small", {}, !open ? `Cấp ${d.level}` : d.tickets ? `${d.tickets} phiếu` : `${d.price} xu`));
    }),
    mine: () => {
      const own = DECOR.filter((d) => s.items[d.id] > 0);
      return own.length ? own.map((d) => h("button", { class: "tile", "data-thing-id": d.id, onclick: () => take(d.id) }, picture(d.id), d.name, h("small", {}, `có ${s.items[d.id]}`)))
        : [h("div", { class: "note" }, "Kho trống. Làm nhiệm vụ để được tặng đồ, hoặc mua ở mục bên cạnh")];
    },
    land: () => {
      const next = rules.nextLand();
      if (!next) return [h("div", { class: "note" }, "Vườn đã rộng hết cỡ rồi!")];
      const now = LANDS[s.land], more = Math.round(next.end * next.half * 2 - now.end * now.half * 2);
      return [h("div", { class: "line" }, icon("land"), h("div", { class: "what" }, `Mở thêm khoảng ${more} m² sân vườn`, h("small", {}, `Cần cấp ${next.level} · ${next.price} xu`)),
        h("button", { class: "go", ...(s.coins >= next.price && s.level >= next.level ? {} : { disabled: true }), onclick: () => { if (rules.buyLand()) { drop(); grow(); } } }, "Mở đất"))];
    },
  };
  function draw() {
    if (!on) return;
    const at = $("things").scrollLeft, same = $("things").dataset.tab === tab;
    $("buildtabs").replaceChildren(...[["shop", "Mua đồ"], ["mine", "Kho"], ["land", "Mở đất"]].map(([id, label]) =>
      h("button", { ...(tab === id ? { class: "on" } : {}), onclick: () => { tab = id; draw(); } }, label, id === "mine" && Object.values(s.items).some((n) => n > 0) ? h("i", { class: "badge" }, String(Object.values(s.items).reduce((a, b) => a + b, 0))) : null)));
    $("things").replaceChildren(...lists[tab]());
    $("things").dataset.tab = tab;
    $("things").scrollLeft = same ? at : 0;
    const b = rules.beauty();
    $("buildtop").replaceChildren(h("b", {}, "★".repeat(b.stars) + "☆".repeat(5 - b.stars)), h("span", {}, b.next ? `Độ đẹp ${b.points}/${b.next}` : `Độ đẹp ${b.points}`), h("b", {}, icon("coin"), String(s.coins)));
    $("hold").classList.toggle("hidden", !hold);
    $("build").classList.toggle("hidden", !!hold);
    if (!hold) return;
    const d = decorById[hold.d.id], fresh = hold.from < 0, stored = s.items[d.id] > 0;
    $("holdname").textContent = d.gives ? `${d.name}: ${d.gives}` : d.name;
    $("holdput").lastChild.textContent = fresh && !stored ? (d.tickets ? `Mua ${d.tickets} phiếu` : `Mua ${d.price} xu`) : "Đặt xuống";
    $("holdback").lastChild.textContent = fresh ? "Bỏ" : "Cất kho";
  }

  // ---------- the thing in hand ----------
  const others = () => s.decor.filter((d, i) => i !== hold.from);
  const good = () => fits(hold.d, others(), s.land);
  function show() {
    yard().put(hold.group, hold.d);
    const ok = good();
    ring.material.color.set(ok ? 0x7dff6a : 0xff5a5a);
    ring.position.set(hold.d.x, 0.05, hold.d.z);
    ring.scale.setScalar(decorById[hold.d.id].room);
    $("holdput").disabled = !ok;
  }
  function pick(d, from) {
    hold = { d, from, group: yard().dress(d.id) };
    if (from >= 0) yard().things()[from].group.visible = false;
    scene().add(hold.group, ring);
    draw();
    show();
  }
  function take(id) {
    const d = { id, x: focus.x, z: focus.z, a: 0 };
    // the free spot closest to the middle of the picture
    let best = null, near = 1e9;
    const L = LANDS[s.land];
    for (let x = -L.half; x <= L.half; x += 0.3) for (let z = 3.1; z <= L.end; z += 0.3) {
      const gap = Math.hypot(x - focus.x, z - focus.z);
      if (gap < near && fits({ ...d, x, z }, s.decor, s.land)) { near = gap; best = [x, z]; }
    }
    if (best) [d.x, d.z] = best;
    else ui.toast("Vườn chật rồi! Cất bớt đồ hoặc mở thêm đất nhé", 3);
    sound.play("pop");
    pick(d, -1);
  }
  function drop() {
    if (!hold) return;
    hold.group.removeFromParent();
    ring.removeFromParent();
    if (hold.from >= 0 && yard().things()[hold.from]) yard().things()[hold.from].group.visible = true;
    hold = null;
    draw();
  }
  function put() {
    if (!hold || !good()) return;
    const { d, from } = hold, before = rules.beauty().stars;
    if (from >= 0) Object.assign(s.decor[from], { x: d.x, z: d.z, a: d.a });
    else if (!rules.putDecor(d.id, d.x, d.z, d.a)) return;
    drop();
    yard().refresh();
    fx.burst(d.x, 0.5, d.z, 22, decorById[d.id].room);
    sound.play(from >= 0 ? "good" : "coin");
    const after = rules.beauty().stars;
    if (after > before) { ui.toast(`Vườn lên ${after} sao! Khách ghé sẽ thưởng nhiều hơn`, 3.5); sound.play("rare"); }
    redraw();
    draw();
  }
  function store() {
    if (!hold) return;
    const { from } = hold;
    drop();
    if (from >= 0) { rules.storeDecor(from); yard().refresh(); redraw(); }
    draw();
  }
  const holdButton = (id, name, label, run) => { $(id).append(icon(name), h("small", {}, label)); $(id).addEventListener("click", run); };
  holdButton("holdturn", "turn", "Xoay", () => { hold.d.a += Math.PI / 4; sound.play("tick"); show(); });
  holdButton("holdput", "check", "Đặt xuống", put);
  holdButton("holdback", "box", "Cất kho", store);
  $("builddone").addEventListener("click", () => close());

  // ---------- fingers ----------
  const ray = new THREE.Raycaster(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
  let last = null, moved = 0;
  const perPixel = () => (2 * Math.hypot(HIGH, BACK) * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) / innerHeight;
  function down(x, y) { last = { x, y }; moved = 0; }
  function move(x, y) {
    if (!last) return;
    const k = perPixel(), dx = (x - last.x) * k, dz = ((y - last.y) * k) / 0.84, L = LANDS[s.land];
    moved += Math.abs(x - last.x) + Math.abs(y - last.y);
    last = { x, y };
    if (hold) {
      hold.d.x = THREE.MathUtils.clamp(hold.d.x + dx, -L.half, L.half);
      hold.d.z = THREE.MathUtils.clamp(hold.d.z + dz, 2.6, L.end);
      show();
    } else {
      focus.x = THREE.MathUtils.clamp(focus.x - dx, -L.half + 2, L.half - 2);
      focus.z = THREE.MathUtils.clamp(focus.z - dz, 1, L.end - 1.5);
    }
  }
  function up(x, y) {
    const tapped = last && moved < 10;
    last = null;
    if (!tapped || hold) return;
    ray.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1), camera);
    if (!ray.ray.intersectPlane(ground, hit)) return;
    let best = -1, near = 1e9;
    s.decor.forEach((d, i) => {
      const gap = Math.hypot(d.x - hit.x, d.z - hit.z) - decorById[d.id].room - 0.3;
      if (gap < 0 && gap < near) { near = gap; best = i; }
    });
    if (best >= 0) { sound.play("pop"); pick({ ...s.decor[best] }, best); }
  }

  function open(which) {
    on = true;
    tab = which ?? (Object.values(s.items).some((n) => n > 0) ? "mine" : "shop");
    focus.x = 0;
    focus.z = s.land ? 7.5 : 5;
    document.body.classList.add("building");
    draw();
  }
  function close() {
    if (!on) return;
    drop();
    on = false;
    document.body.classList.remove("building");
    leave();
  }
  const goal = new THREE.Vector3();
  function update(dt) {
    if (hold) { // the view drifts after the thing in hand
      const k = Math.min(1, dt * 2.5);
      if (!last) { focus.x += (hold.d.x - focus.x) * k; focus.z += (hold.d.z - focus.z) * k; }
      ring.material.opacity = 0.7 + 0.3 * Math.sin(performance.now() / 180);
    }
    const dist = Math.hypot(HIGH, BACK), fov = THREE.MathUtils.clamp(2 * THREE.MathUtils.radToDeg(Math.atan(HALF / dist / camera.aspect)), 38, 62);
    goal.set(focus.x, HIGH, focus.z + BACK + 0.9); // a little lower than the middle: the list covers the foot of the picture
    const k = Math.min(1, dt * 7);
    camera.position.lerp(goal, k);
    camera.fov += (fov - camera.fov) * k;
    camera.updateProjectionMatrix();
    O.position.copy(camera.position);
    O.lookAt(camera.position.x, 0, camera.position.z - BACK);
    camera.quaternion.slerp(O.quaternion, k);
  }
  const O = new THREE.PerspectiveCamera();
  rules.on((type) => { if (type === "change") draw(); });
  return { open, close, update, down, move, up, take, put, picture, get on() { return on; }, held: () => hold && { ...hold.d }, place: (x, z) => { hold.d.x = x; hold.d.z = z; show(); } };
}
