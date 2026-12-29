import {
  FilesetResolver,
  HandLandmarker,
  FaceLandmarker
} from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/vision_bundle.mjs";

const HOLD_DURATION_MS = 5000;

const SFX = (() => {
  let ctx = null;
  let enabled = true;

  function unlock() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) ctx = new AudioCtx();
    }
    if (ctx && ctx.state === "suspended") ctx.resume().catch(() => {});
  }

  function tone({ freq = 660, endFreq = null, duration = 0.08, type = "triangle", gain = 0.12, delay = 0 }) {
    if (!enabled) return;
    unlock();
    if (!ctx) return;

    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + duration);

    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);

    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  return {
    unlock,
    toggle() {
      enabled = !enabled;
      if (enabled) this.select();
      return enabled;
    },
    open() {
      tone({ freq: 420, endFreq: 880, duration: 0.14, type: "sine", gain: 0.14 });
      tone({ freq: 880, endFreq: 1180, duration: 0.16, type: "triangle", gain: 0.08, delay: 0.08 });
    },
    close() {
      tone({ freq: 760, endFreq: 260, duration: 0.18, type: "sine", gain: 0.12 });
    },
    hover() {
      tone({ freq: 980, endFreq: 1120, duration: 0.045, type: "sine", gain: 0.07 });
    },
    select() {
      tone({ freq: 640, endFreq: 960, duration: 0.07, type: "triangle", gain: 0.14 });
      tone({ freq: 960, endFreq: 1440, duration: 0.12, type: "sine", gain: 0.14, delay: 0.055 });
    },
    back() {
      tone({ freq: 540, endFreq: 320, duration: 0.11, type: "triangle", gain: 0.11 });
    },
    logout() {
      tone({ freq: 520, endFreq: 440, duration: 0.12, type: "sawtooth", gain: 0.07 });
      tone({ freq: 440, endFreq: 190, duration: 0.28, type: "sine", gain: 0.13, delay: 0.11 });
    }
  };
})();

window.addEventListener("pointerdown", () => SFX.unlock(), { passive: true });

const MENU_DATA = [
  {
    id: "profile",
    label: "Profile",
    icon: "◈",
    desc: "Alexander 'Sova' Novikov • Initiator • Recon Rating 98%.",
    subs: [
      { id: "overview", label: "Overview", icon: "◉", desc: "Rank: Ascendant III • HP 100 • Shield 50" },
      { id: "stats", label: "Loadout", icon: "🏹", desc: "Recon Bolt • Shock Bolt • Owl Drone • Hunter's Fury" },
      { id: "achievements", label: "Contracts", icon: "✦", desc: "Tundra Tier 10 Complete • Lineup Mastery" },
      { id: "back", label: "Back", icon: "↩", desc: "Return to primary HUD.", isBack: true }
    ]
  },
  {
    id: "messages",
    label: "Comms",
    icon: "✉",
    desc: "Squad callouts, ping history, and tactical alerts.",
    subs: [
      { id: "inbox", label: "Squad Log", icon: "◎", desc: "Dart scanned 2 enemies on A Site." },
      { id: "party", label: "Voice Link", icon: "🎙", desc: "Team channel connected • Low latency." },
      { id: "back", label: "Back", icon: "↩", desc: "Return to primary HUD.", isBack: true }
    ]
  },
  {
    id: "map",
    label: "Recon Map",
    icon: "⌖",
    desc: "Lineup anchors, bounce angles, and spike site intel.",
    subs: [
      { id: "lineups", label: "Lineups", icon: "↗", desc: "2-bounce recon angles saved for Site A & B." },
      { id: "drone", label: "Owl Drone", icon: "🦅", desc: "Ready to deploy • Tag cooldown 0s." },
      { id: "back", label: "Back", icon: "↩", desc: "Return to primary HUD.", isBack: true }
    ]
  },
  {
    id: "library",
    label: "Armory",
    icon: "❖",
    desc: "Weapons, credits, and utility charges.",
    subs: [
      { id: "weapons", label: "Primary", icon: "🔫", desc: "Vandal • Phantom • Marshal" },
      { id: "credits", label: "Credits", icon: "¤", desc: "4,300 creds available for next round." },
      { id: "back", label: "Back", icon: "↩", desc: "Return to primary HUD.", isBack: true }
    ]
  },
  {
    id: "settings",
    label: "System",
    icon: "⚙",
    desc: "Sensitivity, audio cues, camera framing, and exit.",
    subs: [
      { id: "audio", label: "Audio", icon: "♪", desc: "Toggle tactical chime & click SFX." },
      { id: "logout", label: "Log Out", icon: "⏻", desc: "Disconnect from HUD and stow menu.", isLogout: true },
      { id: "back", label: "Back", icon: "↩", desc: "Return to primary HUD.", isBack: true }
    ]
  }
];

const HAND_CONNECTIONS = [
  [0,1],[1,2],[2,3],[3,4],
  [0,5],[5,6],[6,7],[7,8],
  [0,9],[9,10],[10,11],[11,12],
  [0,13],[13,14],[14,15],[15,16],
  [0,17],[17,18],[18,19],[19,20],
  [5,9],[9,13],[13,17]
];

const stageEl = document.getElementById("stage");
const video = document.getElementById("webcam");
const canvas = document.getElementById("overlay");
const ctx = canvas.getContext("2d");
const statusEl = document.getElementById("status");
const faceEl = document.getElementById("face-status");
const gestureEl = document.getElementById("gesture-status");
const menuEl = document.getElementById("sao-menu");
const mainMenuEl = document.getElementById("main-menu");
const subMenuEl = document.getElementById("sub-menu");
const infoCardEl = document.getElementById("info-card");
const infoTitleEl = document.getElementById("info-title");
const infoDescEl = document.getElementById("info-desc");
const cursorEl = document.getElementById("cursor");
const toastEl = document.getElementById("toast");

const audioBtn = document.getElementById("audio-btn");
const cropBtn = document.getElementById("crop-btn");
const toggleMenuBtn = document.getElementById("toggle-menu-btn");

let handLandmarker, faceLandmarker;
let menuOpen = false;
let hoveredEl = null;
let hoverStartTime = 0;

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add("show");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => toastEl.classList.remove("show"), 2400);
}

function updateInfoCard(title, desc) {
  infoTitleEl.textContent = title;
  infoDescEl.textContent = desc;
  infoCardEl.classList.add("visible");
}

function openMenu() {
  if (menuOpen) return;
  menuOpen = true;
  menuEl.classList.add("open");
  statusEl.textContent = "HUD ACTIVE";
  SFX.open();
}

function closeMenu(msg, isLogout = false) {
  const wasOpen = menuOpen;
  menuOpen = false;
  menuEl.classList.remove("open");
  subMenuEl.innerHTML = "";
  infoCardEl.classList.remove("visible");
  cursorEl.style.display = "none";
  document.querySelectorAll(".menu-item").forEach(el => el.classList.remove("active", "hovered"));
  hoveredEl = null;
  statusEl.textContent = "STANDBY";
  if (isLogout) SFX.logout();
  else if (wasOpen) SFX.close();
  if (msg) showToast(msg);
}

function renderMainMenu() {
  mainMenuEl.innerHTML = "";
  MENU_DATA.forEach(item => {
    const div = document.createElement("div");
    div.className = "menu-item";
    div.dataset.type = "main";
    div.dataset.id = item.id;
    div.dataset.title = item.label;
    div.dataset.desc = item.desc;
    div.innerHTML = `<div class="menu-icon">${item.icon}</div><span>${item.label}</span><div class="progress-bar"></div>`;
    div.addEventListener("click", () => {
      SFX.select();
      document.querySelectorAll("#main-menu .menu-item").forEach(el => el.classList.remove("active"));
      div.classList.add("active");
      renderSubMenu(item.id);
    });
    mainMenuEl.appendChild(div);
  });
}

function renderSubMenu(mainId) {
  const parent = MENU_DATA.find(m => m.id === mainId);
  subMenuEl.innerHTML = "";
  if (!parent) return;
  parent.subs.forEach(sub => {
    const div = document.createElement("div");
    div.className = "menu-item";
    div.dataset.type = "sub";
    div.dataset.id = sub.id;
    div.dataset.title = sub.label;
    div.dataset.desc = sub.desc;
    if (sub.isBack) div.dataset.back = "true";
    if (sub.isLogout) div.dataset.logout = "true";
    div.innerHTML = `<div class="menu-icon">${sub.icon}</div><span>${sub.label}</span><div class="progress-bar"></div>`;
    div.addEventListener("click", () => executeItem(div));
    subMenuEl.appendChild(div);
  });
  updateInfoCard(parent.label, parent.desc);
}

function executeItem(el) {
  if (el.dataset.type === "main") {
    SFX.select();
    document.querySelectorAll("#main-menu .menu-item").forEach(n => n.classList.remove("active"));
    el.classList.add("active");
    renderSubMenu(el.dataset.id);
  } else if (el.dataset.back === "true") {
    SFX.back();
    subMenuEl.innerHTML = "";
    document.querySelectorAll("#main-menu .menu-item").forEach(n => n.classList.remove("active"));
    showToast("Returned to Primary HUD");
  } else if (el.dataset.logout === "true") {
    closeMenu("Session terminated. Recon HUD stowed.", true);
  } else if (el.dataset.id === "audio") {
    const on = SFX.toggle();
    audioBtn.textContent = `Audio: ${on ? "Armed" : "Muted"}`;
    showToast(on ? "Tactical SFX enabled" : "Tactical SFX muted");
  } else {
    SFX.select();
    showToast(`Deployed: ${el.dataset.title}`);
  }
}

function getRenderedVideoRect() {
  const stageRect = stageEl.getBoundingClientRect();
  const vw = video.videoWidth || 1280;
  const vh = video.videoHeight || 720;
  const isCover = stageEl.classList.contains("crop-fill");
  const scale = isCover
    ? Math.max(stageRect.width / vw, stageRect.height / vh)
    : Math.min(stageRect.width / vw, stageRect.height / vh);
  const rw = vw * scale;
  const rh = vh * scale;
  const rx = stageRect.left + (stageRect.width - rw) / 2;
  const ry = stageRect.top + (stageRect.height - rh) / 2;
  return { rx, ry, rw, rh };
}

function drawHandSkeleton(lm) {
  const w = canvas.width;
  const h = canvas.height;
  ctx.strokeStyle = "rgba(186, 230, 253, 0.75)";
  ctx.lineWidth = 2;
  HAND_CONNECTIONS.forEach(([a, b]) => {
    ctx.beginPath();
    ctx.moveTo(lm[a].x * w, lm[a].y * h);
    ctx.lineTo(lm[b].x * w, lm[b].y * h);
    ctx.stroke();
  });
  lm.forEach((pt, idx) => {
    ctx.beginPath();
    ctx.arc(pt.x * w, pt.y * h, idx === 8 ? 6.5 : 3.5, 0, Math.PI * 2);
    ctx.fillStyle = idx === 8 ? "#ff9f1c" : "#38bdf8";
    ctx.fill();
  });
}

function isExtended(lm, tip, pip) {
  return lm[tip].y < lm[pip].y;
}

function detectGesture(lm) {
  const index = isExtended(lm, 8, 6);
  const middle = isExtended(lm, 12, 10);
  const ring = isExtended(lm, 16, 14);
  const pinky = isExtended(lm, 20, 18);
  if (index && middle && ring && pinky) return "OPEN_PALM";
  if (!index && !middle && !ring && !pinky) return "FIST";
  if (index && !middle && !ring && !pinky) return "POINT";
  return "OTHER";
}

function handlePointer(normX, normY) {
  const { rx, ry, rw, rh } = getRenderedVideoRect();
  const screenX = rx + (1 - normX) * rw;
  const screenY = ry + normY * rh;

  cursorEl.style.display = "block";
  cursorEl.style.left = `${screenX}px`;
  cursorEl.style.top = `${screenY}px`;

  let currentTarget = null;
  document.querySelectorAll(".menu-item").forEach(item => {
    const rect = item.getBoundingClientRect();
    if (screenX >= rect.left && screenX <= rect.right && screenY >= rect.top && screenY <= rect.bottom) {
      currentTarget = item;
    }
  });

  if (currentTarget !== hoveredEl) {
    if (hoveredEl) {
      hoveredEl.classList.remove("hovered");
      const prevBar = hoveredEl.querySelector(".progress-bar");
      if (prevBar) prevBar.style.width = "0%";
    }
    hoveredEl = currentTarget;
    hoverStartTime = hoveredEl ? performance.now() : 0;
    if (hoveredEl) {
      hoveredEl.classList.add("hovered");
      updateInfoCard(hoveredEl.dataset.title, hoveredEl.dataset.desc);
      SFX.hover();
    }
  }

  if (hoveredEl) {
    const elapsed = performance.now() - hoverStartTime;
    const pct = Math.min((elapsed / HOLD_DURATION_MS) * 100, 100);
    const bar = hoveredEl.querySelector(".progress-bar");
    if (bar) bar.style.width = `${pct}%`;

    if (elapsed >= HOLD_DURATION_MS) {
      const target = hoveredEl;
      if (bar) bar.style.width = "0%";
      hoverStartTime = performance.now();
      executeItem(target);
    }
  }
}

audioBtn.addEventListener("click", () => {
  const on = SFX.toggle();
  audioBtn.textContent = `Audio: ${on ? "Armed" : "Muted"}`;
});

cropBtn.addEventListener("click", () => {
  const filled = stageEl.classList.toggle("crop-fill");
  cropBtn.textContent = filled ? "View: Fill Crop" : "View: Full Face";
});

toggleMenuBtn.addEventListener("click", () => {
  SFX.unlock();
  if (menuOpen) closeMenu("HUD stowed");
  else openMenu();
});

async function init() {
  renderMainMenu();
  const vision = await FilesetResolver.forVisionTasks(
    "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm"
  );

  handLandmarker = await HandLandmarker.createFromOptions(vision, {
    baseOptions: {
      modelAssetPath: "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",
      delegate: "GPU"
    },
    runningMode: "VIDEO",
    numHands: 1
  });

  faceLandmarker = await FaceLandmarker.createFromOptions(vision, {
    baseOptions: {
      modelAssetPath: "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task",
      delegate: "GPU"
    },
    runningMode: "VIDEO",
    numFaces: 1
  });

  const stream = await navigator.mediaDevices.getUserMedia({
    video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" }
  });
  video.srcObject = stream;
  video.addEventListener("loadeddata", () => {
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    statusEl.textContent = "STANDBY";
    loop();
  });
}

let lastVideoTime = -1;
function loop() {
  if (video.currentTime !== lastVideoTime) {
    lastVideoTime = video.currentTime;
    const now = performance.now();
    const faceRes = faceLandmarker.detectForVideo(video, now);
    const handRes = handLandmarker.detectForVideo(video, now);

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const hasFace = Boolean(faceRes.faceLandmarks && faceRes.faceLandmarks.length > 0);
    faceEl.textContent = hasFace ? "LOCKED" : "SEARCHING";

    if (handRes.landmarks && handRes.landmarks.length > 0) {
      const lm = handRes.landmarks[0];
      drawHandSkeleton(lm);
      const gesture = detectGesture(lm);
      gestureEl.textContent = gesture;

      if (gesture === "OPEN_PALM" && hasFace && !menuOpen) {
        openMenu();
      } else if (gesture === "FIST" && menuOpen) {
        closeMenu("HUD stowed");
      } else if (gesture === "POINT" && menuOpen) {
        handlePointer(lm[8].x, lm[8].y);
      } else {
        cursorEl.style.display = "none";
      }
    } else {
      gestureEl.textContent = "NONE";
      cursorEl.style.display = "none";
    }
  }
  requestAnimationFrame(loop);
}

init().catch(err => {
  statusEl.textContent = "ERROR";
  showToast(err.message);
});