import { MENU_TREE, SFX } from "./soa_audio.js?v=6";

const HOLD_PRESETS = [1000, 1500, 2000, 3000];
const TILE_COOLDOWN_MS = 1400;

const SWIPE_MIN_MS = 160;
const SWIPE_MAX_MS = 700;
const SWIPE_DOWN_DELTA = 0.16;
const SWIPE_LEFT_DELTA = 0.18;
const SWIPE_COOLDOWN_MS = 1100;
const GESTURE_DEBOUNCE_FRAMES = 2;

let holdIdx = 0;
let holdMs = HOLD_PRESETS[holdIdx];
let menuOpen = false;
let path = [];
let hoveredEl = null;
let hoverStart = 0;
let lockedKey = "";
let lockedUntil = 0;
let frame = 0;
let hasFace = false;
let visionEngine = null;
let lastVideoTime = -1;
let smoothX = null;
let smoothY = null;
let lastSwipeAt = 0;
let candidateGesture = "NONE";
let candidateCount = 0;
let stableGesture = "NONE";
const motionHistory = [];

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

function syncCanvasSize() {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (!vw || !vh) return;
  if (canvas.width !== vw || canvas.height !== vh) {
    canvas.width = vw;
    canvas.height = vh;
  }
}

video.addEventListener("loadedmetadata", syncCanvasSize);
window.addEventListener("resize", syncCanvasSize);
window.addEventListener("orientationchange", () => setTimeout(syncCanvasSize, 200));

function toast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add("show");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => toastEl.classList.remove("show"), 2400);
}

function setInfo(title, desc) {
  infoTitle.textContent = title;
  infoDesc.textContent = desc;
  infoCard.classList.add("visible");
}

function anchorMenuAt(screenX, screenY) {
  const sr = stage.getBoundingClientRect();
  renderColumns();

  requestAnimationFrame(() => {
    const rect = menuEl.getBoundingClientRect();
    const menuW = rect.width || 220;
    const menuH = rect.height || 280;
    const pad = 12;

    const desiredLeft = screenX - menuW * 0.72;
    const desiredTop = screenY - menuH * 0.25;

    const clampedLeft = Math.max(pad, Math.min(sr.width - menuW - pad, desiredLeft));
    const clampedTop = Math.max(pad + 68, Math.min(sr.height - menuH - pad, desiredTop));

    menuEl.style.left = `${clampedLeft}px`;
    menuEl.style.top = `${clampedTop}px`;
  });
}

function openMenu(anchorX = window.innerWidth * 0.65, anchorY = window.innerHeight * 0.36) {
  menuOpen = true;
  path = [];
  hoveredEl = null;
  lockedKey = "";
  hoverStart = 0;
  menuEl.classList.add("open");
  anchorMenuAt(anchorX, anchorY);
  SFX.open();
}

function closeMenu(msg, logout = false) {
  const wasOpen = menuOpen;
  menuOpen = false;
  path = [];
  hoveredEl = null;
  lockedKey = "";
  hoverStart = 0;
  smoothX = null;
  smoothY = null;
  motionHistory.length = 0;
  menuEl.classList.remove("open");
  columnsEl.innerHTML = "";
  infoCard.classList.remove("visible");
  cursorEl.style.display = "none";
  if (logout) {
    sessionEl.textContent = "Guest (Logged Out)";
    SFX.logout();
  } else if (wasOpen) {
    SFX.close();
  }
  if (msg) toast(msg);
}

function debounceGesture(raw) {
  if (raw === candidateGesture) {
    candidateCount++;
  } else {
    candidateGesture = raw;
    candidateCount = 1;
  }
  if (candidateCount >= GESTURE_DEBOUNCE_FRAMES) {
    stableGesture = raw;
  }
  return stableGesture;
}

function detectSwipe(lm, gesture, now) {
  // Anchor on palm center (wrist 0 + middle MCP 9)
  const x = (lm[0].x + lm[9].x) * 0.5;
  const y = (lm[0].y + lm[9].y) * 0.5;

  // Reject jumps that look like tracking loss/re-entry
  const prev = motionHistory[motionHistory.length - 1];
  if (prev && (Math.abs(x - prev.x) > 0.35 || Math.abs(y - prev.y) > 0.35)) {
    motionHistory.length = 0;
  }

  motionHistory.push({ x, y, t: now });
  while (motionHistory.length && now - motionHistory[0].t > SWIPE_MAX_MS) {
    motionHistory.shift();
  }

  if (motionHistory.length < 3 || now - lastSwipeAt < SWIPE_COOLDOWN_MS) return null;

  const first = motionHistory[0];
  const dt = now - first.t;
  if (dt < SWIPE_MIN_MS) return null;

  const dy = y - first.y;
  // In mirrored camera, moving hand right in screen space decreases normalized x
  const dxScreen = first.x - x;

  if (gesture === "OPEN_PALM" && dy >= SWIPE_DOWN_DELTA && Math.abs(dy) > Math.abs(dxScreen) * 1.25) {
    lastSwipeAt = now;
    motionHistory.length = 0;
    return "SWIPE_DOWN";
  }

  if (menuOpen && path.length > 0 && dxScreen <= -SWIPE_LEFT_DELTA && Math.abs(dxScreen) > Math.abs(dy) * 1.35) {
    lastSwipeAt = now;
    motionHistory.length = 0;
    return "SWIPE_BACK";
  }

  return null;
}

function getLevels() {
  const levels = [MENU_TREE];
  let current = MENU_TREE;
  for (const id of path) {
    const found = current.find((n) => n.id === id);
    if (!found || !found.children?.length) break;
    levels.push(found.children);
    current = found.children;
  }
  return levels;
}

function renderColumns() {
  const levels = getLevels();
  columnsEl.innerHTML = "";

  levels.forEach((items, depth) => {
    const col = document.createElement("div");
    col.className = "menu-column";

    items.forEach((node) => {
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
  syncCanvasSize();
  const sr = stage.getBoundingClientRect();
  const vw = video.videoWidth || canvas.width || 640;
  const vh = video.videoHeight || canvas.height || 480;
  const cover = stage.classList.contains("crop-fill");
  const scale = cover ? Math.max(sr.width / vw, sr.height / vh) : Math.min(sr.width / vw, sr.height / vh);
  const rw = vw * scale;
  const rh = vh * scale;
  return { rx: sr.left + (sr.width - rw) / 2, ry: sr.top + (sr.height - rh) / 2, rw, rh };
}

function normalizedToScreen(nx, ny) {
  const { rx, ry, rw, rh } = videoRect();
  return { x: rx + (1 - nx) * rw, y: ry + ny * rh };
}

function handlePointer(nx, ny) {
  const pt = normalizedToScreen(nx, ny);

  smoothX = smoothX === null ? pt.x : smoothX + (pt.x - smoothX) * 0.35;
  smoothY = smoothY === null ? pt.y : smoothY + (pt.y - smoothY) * 0.35;

  const x = smoothX;
  const y = smoothY;

  cursorEl.style.display = "block";
  cursorEl.style.left = `${x}px`;
  cursorEl.style.top = `${y}px`;

  let target = null;
  document.querySelectorAll(".menu-item").forEach((el) => {
    const r = el.getBoundingClientRect();
    if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) target = el;
  });

  if (target !== hoveredEl) {
    if (hoveredEl) {
      hoveredEl.classList.remove("hovered");
      const b = hoveredEl.querySelector(".progress-bar");
      if (b) b.style.width = "0%";
    }
    hoveredEl = target;
    hoverStart = hoveredEl ? performance.now() : 0;
    if (hoveredEl) {
      hoveredEl.classList.add("hovered");
      setInfo(hoveredEl.dataset.title, hoveredEl.dataset.desc);
      SFX.hover();
    }
  }

  if (!hoveredEl) return;
  const key = hoveredEl.dataset.key;
  const now = performance.now();
  if (key === lockedKey && now < lockedUntil) return;

  const pct = Math.min(((now - hoverStart) / holdMs) * 100, 100);
  const bar = hoveredEl.querySelector(".progress-bar");
  if (bar) bar.style.width = `${pct}%`;

  if (now - hoverStart >= holdMs) {
    if (bar) bar.style.width = "100%";
    const depth = Number(hoveredEl.dataset.depth);
    const id = key.split(":")[1];
    const node = getLevels()[depth]?.find((n) => n.id === id);
    if (node) activateNode(node, depth, key);
  }
}

holdBtn.addEventListener("click", () => {
  holdIdx = (holdIdx + 1) % HOLD_PRESETS.length;
  holdMs = HOLD_PRESETS[holdIdx];
  holdBtn.textContent = `Hold: ${holdMs / 1000}s`;
  SFX.hover();
});
audioBtn.addEventListener("click", () => {
  audioBtn.textContent = `SFX: ${SFX.toggle() ? "On" : "Off"}`;
});
cropBtn.addEventListener("click", () => {
  cropBtn.textContent = stage.classList.toggle("crop-fill") ? "Fill View" : "Fit View";
});
camBtn.addEventListener("click", () => {
  window.__saoBootCam?.();
});
toggleBtn.addEventListener("click", () => {
  SFX.unlock();
  menuOpen ? closeMenu("HUD stowed") : openMenu();
});

function loop() {
  if (visionEngine && video.readyState >= 2 && video.currentTime !== lastVideoTime) {
    lastVideoTime = video.currentTime;
    syncCanvasSize();
    const now = performance.now();
    frame++;

    if (frame % 4 === 0) {
      const fr = visionEngine.face.detectForVideo(video, now);
      hasFace = Boolean(fr.faceLandmarks?.length);
      faceEl.textContent = hasFace ? "Locked" : "Searching";
    }

    const hr = visionEngine.hand.detectForVideo(video, now);
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (hr.landmarks?.length) {
      const lm = hr.landmarks[0];
      visionEngine.drawSkeleton(ctx, canvas, lm);
      const rawGesture = visionEngine.classifyGesture(lm);
      const gesture = debounceGesture(rawGesture);
      const swipe = detectSwipe(lm, gesture, now);

      gestureEl.textContent = swipe || gesture;

      if (swipe === "SWIPE_DOWN" && !menuOpen) {
        const anchor = normalizedToScreen(lm[8].x, lm[8].y);
        openMenu(anchor.x, anchor.y);
      } else if (swipe === "SWIPE_BACK" && menuOpen) {
        path = path.slice(0, -1);
        hoveredEl = null;
        hoverStart = 0;
        renderColumns();
        SFX.close();
        toast("Sub-menu closed");
      } else if (gesture === "FIST" && menuOpen) {
        closeMenu("HUD stowed");
      } else if (gesture === "POINT" && menuOpen) {
        handlePointer(lm[8].x, lm[8].y);
      } else {
        smoothX = null;
        smoothY = null;
        cursorEl.style.display = "none";
      }
    } else {
      motionHistory.length = 0;
      candidateGesture = "NONE";
      candidateCount = 0;
      stableGesture = "NONE";
      gestureEl.textContent = "None";
      smoothX = null;
      smoothY = null;
      cursorEl.style.display = "none";
    }
  }
  requestAnimationFrame(loop);
}

renderColumns();
loop();

import("./soa_vision.js?v=6")
  .then((mod) => mod.createVisionEngine().then((engine) => ({ ...engine, ...mod })))
  .then((engine) => {
    visionEngine = engine;
    statusEl.textContent = `Ready (${engine.delegate})`;
  })
  .catch((err) => {
    statusEl.textContent = "Cam Only";
    toast(`Vision off: ${err.message}`);
  });