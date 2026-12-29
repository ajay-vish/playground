import { MENU_TREE, SFX } from "./soa_audio.js";
import { classifyGesture, createVisionEngine, drawSkeleton, startCamera } from "./soa_vision.js";

const HOLD_PRESETS = [1000, 1500, 2000, 3000];
const TILE_COOLDOWN_MS = 1400;

let holdIdx = 0;
let holdMs = HOLD_PRESETS[holdIdx];
let menuOpen = false;
let path = []; // Array of selected node IDs for multi-column submenus
let hoveredEl = null;
let hoverStart = 0;
let lockedKey = "";
let lockedUntil = 0;
let frame = 0;
let hasFace = false;
let visionEngine = null;
let lastVideoTime = -1;

const stage = document.getElementById("stage");
const video = document.getElementById("webcam");
const canvas = document.getElementById("overlay");
const ctx = canvas.getContext("2d");

const sessionEl = document.getElementById("session-status");
const statusEl = document.getElementById("status");
const faceEl = document.getElementById("face-status");
const gestureEl = document.getElementById("gesture-status");
const menuEl = document.getElementById("sao-menu");
const columnsEl = document.getElementById("menu-columns");
const infoCard = document.getElementById("info-card");
const infoTitle = document.getElementById("info-title");
const infoDesc = document.getElementById("info-desc");
const cursorEl = document.getElementById("cursor");
const toastEl = document.getElementById("toast");

const holdBtn = document.getElementById("hold-btn");
const audioBtn = document.getElementById("audio-btn");
const cropBtn = document.getElementById("crop-btn");
const camBtn = document.getElementById("cam-btn");
const toggleBtn = document.getElementById("toggle-menu-btn");

window.addEventListener("pointerdown", () => SFX.unlock(), { passive: true });

function toast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add("show");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => toastEl.classList.remove("show"), 2000);
}

function setInfo(title, desc) {
  infoTitle.textContent = title;
  infoDesc.textContent = desc;
  infoCard.classList.add("visible");
}

function openMenu() {
  if (menuOpen) return;
  menuOpen = true;
  menuEl.classList.add("open");
  statusEl.textContent = "Active";
  renderColumns();
  SFX.open();
}

function closeMenu(msg, logout = false) {
  const wasOpen = menuOpen;
  menuOpen = false;
  path = [];
  hoveredEl = null;
  lockedKey = "";
  menuEl.classList.remove("open");
  columnsEl.innerHTML = "";
  infoCard.classList.remove("visible");
  cursorEl.style.display = "none";
  statusEl.textContent = "Standby";
  if (logout) {
    sessionEl.textContent = "Guest (Logged Out)";
    SFX.logout();
  } else if (wasOpen) {
    SFX.close();
  }
  if (msg) toast(msg);
}

function getLevels() {
  const levels = [MENU_TREE];
  let currentList = MENU_TREE;
  for (const id of path) {
    const found = currentList.find(n => n.id === id);
    if (!found || !found.children?.length) break;
    levels.push(found.children);
    currentList = found.children;
  }
  return levels;
}

function renderColumns() {
  const levels = getLevels();
  columnsEl.innerHTML = "";

  levels.forEach((items, depth) => {
    const col = document.createElement("div");
    col.className = "menu-column";

    items.forEach(node => {
      const key = `${depth}:${node.id}`;
      const div = document.createElement("div");
      div.className = "menu-item";
      if (path[depth] === node.id || (lockedKey === key && performance.now() < lockedUntil)) {
        div.classList.add("active", "locked");
      }
      div.dataset.key = key;
      div.dataset.depth = String(depth);
      div.dataset.title = node.label;
      div.dataset.desc = node.desc;
      div.innerHTML = `<div class="menu-icon">${node.icon}</div><span>${node.label}</span><div class="progress-bar"></div>`;
      div.addEventListener("click", () => activateNode(node, depth, key));
      col.appendChild(div);
    });

    columnsEl.appendChild(col);
  });
}

function activateNode(node, depth, key) {
  lockedKey = key;
  lockedUntil = performance.now() + TILE_COOLDOWN_MS;
  hoverStart = 0;

  if (node.children?.length) {
    path = [...path.slice(0, depth), node.id];
    SFX.select();
    setInfo(node.label, node.desc);
    renderColumns();
    return;
  }

  if (node.action === "login") {
    sessionEl.textContent = node.payload;
    SFX.select();
    toast(`Logged in as ${node.payload}`);
  } else if (node.action === "logout") {
    closeMenu("Logged out safely", true);
    return;
  } else if (node.action === "sfx") {
    const on = SFX.toggle();
    audioBtn.textContent = `SFX: ${on ? "On" : "Off"}`;
    toast(on ? "SFX On" : "SFX Off");
  } else if (node.action === "close") {
    closeMenu("HUD stowed");
    return;
  } else {
    SFX.select();
    toast(node.payload || node.label);
  }
  setInfo(node.label, node.desc);
  renderColumns();
}

function videoRect() {
  const sr = stage.getBoundingClientRect();
  const vw = video.videoWidth || 1280, vh = video.videoHeight || 720;
  const cover = stage.classList.contains("crop-fill");
  const scale = cover ? Math.max(sr.width / vw, sr.height / vh) : Math.min(sr.width / vw, sr.height / vh);
  const rw = vw * scale, rh = vh * scale;
  return { rx: sr.left + (sr.width - rw) / 2, ry: sr.top + (sr.height - rh) / 2, rw, rh };
}

function handlePointer(nx, ny) {
  const { rx, ry, rw, rh } = videoRect();
  const x = rx + (1 - nx) * rw;
  const y = ry + ny * rh;
  cursorEl.style.display = "block";
  cursorEl.style.left = `${x}px`;
  cursorEl.style.top = `${y}px`;

  let target = null;
  document.querySelectorAll(".menu-item").forEach(el => {
    const r = el.getBoundingClientRect();
    if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) target = el;
  });

  if (target !== hoveredEl) {
    if (hoveredEl) {
      hoveredEl.classList.remove("hovered