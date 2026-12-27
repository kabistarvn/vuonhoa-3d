// The screen furniture: top bar, side buttons, action button, sheets, messages and name tags.
// Every string goes in as text, never as markup.
import * as THREE from "three";
import { ICONS } from "./icons.js";

export const $ = (id) => document.getElementById(id);

// h("button", { class: "go", onclick }, "Nhận") — strings become text nodes.
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "icon") el.insertAdjacentHTML("afterbegin", ICONS[v]);
    else if (k === "disabled") el.disabled = !!v;
    else el.setAttribute(k, v);
  }
  el.append(...children.filter((c) => c !== null && c !== undefined && c !== false));
  return el;
}
export const icon = (name) => {
  const t = document.createElement("template");
  t.innerHTML = ICONS[name];
  return t.content.firstChild;
};

export function makeUI({ onView, onOpen, onClose }) {
  for (const el of document.querySelectorAll("[data-ic]")) el.insertAdjacentHTML("afterbegin", ICONS[el.dataset.ic]);
  $("close").append(icon("close"));

  // ---------- camera menu and hiding everything ----------
  const menu = $("cammenu");
  $("cam").addEventListener("click", () => menu.classList.toggle("hidden"));
  for (const b of menu.querySelectorAll("[data-view]"))
    b.addEventListener("click", () => {
      menu.classList.add("hidden");
      onView(b.dataset.view);
    });
  const clean = (on) => document.body.classList.toggle("clean", on);
  $("hide").addEventListener("click", () => { menu.classList.add("hidden"); clean(true); });
  $("show").addEventListener("click", () => clean(false));
  const fold = document.querySelector("#menu .fold");
  fold.addEventListener("click", () => {
    fold.textContent = $("menu").classList.toggle("folded") ? "▼" : "▲";
  });
  for (const b of document.querySelectorAll("#menu [data-open]")) b.addEventListener("click", () => onOpen(b.dataset.open));

  // ---------- sheet ----------
  let current = null, frozen = false; // { render }
  function sheet(title, name, render) {
    frozen = false;
    current = { render };
    $("title").textContent = title;
    $("sheeticon").replaceChildren(icon(name));
    $("sheet").classList.remove("hidden");
    menu.classList.add("hidden");
    $("body").scrollTop = 0;
    refresh();
  }
  function refresh() {
    if (!current || frozen) return;
    const at = $("body").scrollTop;
    $("body").replaceChildren(...current.render().filter(Boolean));
    $("body").scrollTop = at;
  }
  function close() {
    if (!current) return;
    current = null;
    $("sheet").classList.add("hidden");
    onClose?.();
  }
  $("close").addEventListener("click", close);

  // ---------- messages ----------
  let toastTimer = 0;
  function toast(text, seconds = 2) {
    $("toast").textContent = text;
    $("toast").classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $("toast").classList.remove("show"), seconds * 1000);
  }
  function news(text) {
    const line = h("div", {}, text);
    $("feed").append(line);
    while ($("feed").children.length > 3) $("feed").firstChild.remove();
    setTimeout(() => line.remove(), 6200);
  }

  // ---------- action button ----------
  let shown = "";
  function action(a) {
    const key = a ? `${a.icon}:${a.label}:${a.off ? 1 : 0}` : "";
    if (key === shown) return;
    shown = key;
    $("act").classList.toggle("hidden", !a);
    if (!a) return;
    $("act").replaceChildren(icon(a.icon), h("small", {}, a.label));
    $("act").disabled = !!a.off;
  }

  function badge(open, n) {
    const b = document.querySelector(`#menu [data-open="${open}"]`);
    let mark = b.querySelector(".badge");
    if (!n) return mark?.remove();
    if (!mark) b.append((mark = h("i", { class: "badge" })));
    mark.textContent = n;
  }

  // ---------- name tags and speech bubbles over heads ----------
  const tags = new Map();
  const v = new THREE.Vector3();
  function labels(list, camera) {
    const seen = new Set();
    for (const item of list) {
      v.copy(item.at).project(camera);
      const far = camera.position.distanceTo(item.at);
      if (v.z > 1 || Math.abs(v.x) > 1.15 || Math.abs(v.y) > 1.1 || far > (item.range ?? 16)) continue;
      seen.add(item.key);
      let tag = tags.get(item.key);
      if (!tag) {
        const el = h("div", { class: "tag" }), bubble = h("em"), name = h("span");
        name.addEventListener("click", () => tag.tap?.());
        bubble.addEventListener("click", () => tag.tap?.());
        el.append(bubble, name);
        $("labels").append(el);
        tags.set(item.key, (tag = { el, bubble, name, text: "", said: "" }));
      }
      tag.tap = item.tap;
      const text = item.name ? `${item.name}|${item.hearts ?? ""}|${item.real ? 1 : 0}|${item.look ?? ""}` : "";
      if (text !== tag.text) {
        tag.text = text;
        tag.name.className = `${item.name ? "" : "hidden"} ${item.real ? "real" : ""} ${item.look ?? ""}`;
        tag.name.replaceChildren(item.name ?? "", item.hearts !== undefined ? h("i", {}, `♥${item.hearts}`) : "");
      }
      const said = item.bubble ?? "";
      if (said !== tag.said) tag.bubble.textContent = tag.said = said;
      tag.el.style.transform = `translate(${((v.x + 1) / 2) * innerWidth}px, ${((1 - v.y) / 2) * innerHeight}px) translate(-50%, -100%)`;
    }
    for (const [key, tag] of tags)
      if (!seen.has(key)) {
        tag.el.remove();
        tags.delete(key);
      }
  }

  // keeps a sheet as it is while something on it moves
  const freeze = (on) => { frozen = on; refresh(); };

  return { icon, freeze, sheet, refresh, close, toast, news, action, badge, labels, get open() { return current !== null; } };
}
