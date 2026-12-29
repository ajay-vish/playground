import {
  FilesetResolver,
  HandLandmarker,
  FaceLandmarker
} from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/vision_bundle.mjs";

const HOLD_PRESETS = [1000, 1500, 2000, 3000];
let holdIndex = 0;
let holdDurationMs = HOLD_PRESETS[holdIndex];

const ICONS = {
  profile: '<svg viewBox="0 0 24 24"><path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm0 2c-4.4 0-8 2-8 4.5V20h16v-1.5c0-2.5-3.6-4.5-8-4.5z"/></svg>',
  messages: '<svg viewBox="0 0 24 24"><path d="M4 4h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H8l-4 4V6a2 2 0 0 1 2-2z"/></svg>',
  map: '<svg viewBox="0 0 24 24"><path d="M12 2a7 7 0 0 0-7 7c0 5.25 7 13 7 13s7-7.75 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6a2.5 2.5 0 0 1 0 5.5z"/></svg>',
  library: '<svg viewBox="0 0 24 24"><path d="M6 2h12a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm2 4v2h8V6H8zm0 4v2h8v-2H8z"/></svg>',
  settings: '<svg viewBox="0 0 24 24"><path d="M19.1 12.9c.1-.3.1-.6.1-.9s0-.6-.1-.9l2.1-1.6-2-3.5-2.5 1a7.4 7.4 0 0 0-1.6-.9l-.4-2.6h-4l-.4 2.6a7.4 7.4 0 0 0-1.6.9l-2.5-1-2 3.5 2.1 1.6c-.1.3-.1.6-.1.9s0 .6.1.9l-2.1 1.6 2 3.5 2.5-1c.5.4 1 .7 1.6.9l.4 2.6h4l.4-2.6c.6-.2 1.1-.5 1.6-.9l2.5 1 2-3.5-2.1-1.6zM12 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z"/></svg>',
  back: '<svg viewBox="0 0 24 24"><path d="M18.3 5.7 12 12l6.3 6.3-1.4 1.4L10.6 13.4 4.3 19.7 2.9 18.3 9.2 12 2.9 5.7l1.4-1.4 6.3 6.3 6.3-6.3z"/></svg>',
  stats: '<svg viewBox="0 0 24 24"><path d="M3 17h4v4H3v-4zm7-6h4v10h-4V11zm7-8h4v18h-4V3z"/></svg>',
  star: '<svg viewBox="0 0 24 24"><path d="M12 2l2.9 6.3 6.9.6-5.2 4.6 1.6 6.8L12 16.8 5.8 20.3l1.6-6.8-5.2-4.6 6.9-.6z"/></svg>',
  sword: '<svg viewBox="0 0 24 24"><path d="M6.9 5L5 6.9 10.6 12.5 7 16.1l-2-2-1.4 1.4 2.1 2.1-2.1 2.1 1.4 1.4 2.1-2.1 2.1 2.1 1.4-1.4-2-2 3.6-3.6L17.1 19 19 17.1 6.9 5zM19.8 3.2c-.8-.8-2.1-.8-2.9 0l-3.8 3.8 2.9 2.9 3.8-3.8c.8-.8.8-2.1 0-2.9z"/></svg>',
  shield: '<svg viewBox="0 0 24 24"><path d="M12 2L4 5v6.1c0 5 3.4 9.7 8 10.9 4.6-1.2 8-5.9 8-10.9V5l-8-3z"/></svg>',
  users: '<svg viewBox="0 0 24 24"><path d="M16 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm-8 0a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm0 2c-2.7 0-8 1.3-8 4v2h10v-2c0-1.5.7-2.8 1.9-3.7A13 13 0 0 0 8 13zm8 0c-.3 0-.7 0-1 .1 1.2.9 2 2.2 2 3.9v2h7v-2c0-2.7-5.3-4-8-4z"/></svg>',
  coin: '<svg viewBox="0 0 24 24"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 15h-2v-1c-1.7-.2-3-1.2-3-2.8h2c0 .8.8 1.2 2 1.2s2-.4 2-1.1-.6-1-2.2-1.4C9.5 11.4 8 10.6 8 8.7c0-1.5 1.2-2.6 3-2.9V5h2v.9c1.6.3 2.7 1.3 2.7 2.8h-2c0-.7-.6-1.2-1.7-1.2s-1.8.4-1.8 1.1.6 1 2.2 1.3c2.2.5 3.6 1.3 3.6 3.2 0 1.6-1.2 2.7-3 2.9V17z"/></svg>',
  logout: '<svg viewBox="0 0 24 24"><path d="M10 17l5-5-5-5v3H3v4h7v3zm9-14h-7v2h7v14h-7v2h7a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2z"/></svg>'
};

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

  function tone({ freq = 700, endFreq = null, duration = 0.07, type = "sine", gain = 0.11, delay = 0 }) {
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
    g.gain.exponentialRampToValueAtTime(gain, t + 0.01);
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
      tone({ freq: 520, endFreq: 1040, duration: 0.11, type: "sine", gain: 0.12 });
      tone({ freq: 1040, endFreq: 1320, duration: 0.12, type: "triangle", gain: 0.07, delay: 0.06 });
    },
    close() { tone({ freq: 820, endFreq: 300, duration: 0.14, type: "sine", gain: 0.1 }); },
    hover() { tone({ freq: 1120, endFreq: 1240, duration: 0.035, type: "sine", gain: 0.06 }); },
    select() {
      tone({ freq: 720, endFreq: 1080, duration: 0.06, type: "triangle", gain: 0.12 });
      tone({ freq: 1080, endFreq: 1560, duration: 0.1, type: "sine", gain: 0.12, delay: 0.045 });
    },
    back() { tone({ freq: 600, endFreq: 360, duration: 0.09, type: "triangle", gain: 0.09 }); },
    logout() { tone({ freq: 580, endFreq: 220, duration: 0.22, type: "sine", gain: 0.11 }); }
  };
})();

window.addEventListener("pointerdown", () => SFX.unlock(), { passive: true });

const MENU_DATA = [
  {
    id: "profile",
    label: "Profile",
    icon: ICONS.profile,
    desc: "Your account at a glance.",
    subs: [
      { id: "overview", label: "Overview", icon: ICONS.profile, desc: "Lv. 42 • HP 100% • Status: Active" },
      { id: "stats", label: "Stats", icon: ICONS.stats, desc: "STR 84 • AGI 91 • VIT 76 • DEX 88" },
      { id: "equipment", label: "Equipment", icon: ICONS.shield, desc: "Blackwyrm Coat • Dual Blades" },
      { id: "skills", label: "Skills", icon: ICONS.sword, desc: "Starburst Stream • Vorpal Strike" },
      { id: "achievements", label: "Achievements", icon: ICONS.star, desc: "Floor 1 Cleared • Solo Hunter" },
      { id: "back", label: "Back", icon: ICONS.back, desc: "Return to main menu.", isBack: true }
    ]
  },
  {
    id: "messages",
    label: "Messages",
    icon: ICONS.messages,
    desc: "Party chats and alerts.",
    subs: [
      { id: "inbox", label: "Inbox", icon: ICONS.messages, desc: "2 unread messages." },
      { id: "friends", label: "Friends", icon: ICONS.profile, desc: "4 friends currently online." },
      { id: "party", label: "Party", icon: ICONS.users, desc: "Raid starts at 20:00." },
      { id: "guild", label: "Guild", icon: ICONS.shield, desc: "Knights of the Blood • Rank #1" },
      { id: "back", label: "Back", icon: ICONS.back, desc: "Return to main menu.", isBack: true }
    ]
  },
  {
    id: "map",
    label: "Map",
    icon: ICONS.map,
    desc: "Floor layout and gates.",
    subs: [
      { id: "floor", label: "Current Floor", icon: ICONS.map, desc: "Town of Beginnings (Safe Zone)" },
      { id: "quests", label: "Quests", icon: ICONS.star, desc: "Active: Clear Floor 74 Boss Room" },
      { id: "dungeons", label: "Dungeons", icon: ICONS.sword, desc: "Nearest Labyrinth: 1.2 km North" },
      { id: "teleport", label: "Teleport Gate", icon: ICONS.map, desc: "Select a discovered plaza." },
      { id: "back", label: "Back", icon: ICONS.back, desc: "Return to main menu.", isBack: true }
    ]
  },
  {
    id: "library",
    label: "Library",
    icon: ICONS.library,
    desc: "Items, gear, and currency.",
    subs: [
      { id: "weapons", label: "Weapons", icon: ICONS.sword, desc: "Elucidator • Dark Repulser" },
      { id: "armor", label: "Armor", icon: ICONS.shield, desc: "Coat of Midnight (+45 DEF)" },
      { id: "potions", label: "Potions", icon: ICONS.star, desc: "Healing Crystals x5 • Antidote x3" },
      { id: "wallet", label: "Col / Wallet", icon: ICONS.coin, desc: "Balance: 124,500 Col" },
      { id: "back", label: "Back", icon: ICONS.back, desc: "Return to main menu.", isBack: true }
    ]
  },
  {
    id: "settings",
    label: "Settings",
    icon: ICONS.settings,
    desc: "System controls and log out.",
    subs: [
      { id: "audio", label: "SFX Toggle", icon: ICONS.settings, desc: "Toggle menu sound effects." },
      { id: "controls", label: "Controls", icon: ICONS.profile, desc: "Palm: Open • Point: Select • Fist: Close" },
      { id: "graphics", label: "Display", icon: ICONS.stats, desc: "HUD Opacity: 94% • Skeleton: On" },
      { id: "logout", label: "Log Out", icon: ICONS.logout, desc: "Disconnect from the game.", isLogout: true },
      { id: "back", label: "Back", icon: ICONS.back, desc: "Return to main menu.", isBack: true }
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

const holdBtn = document.getElementById("hold-btn");
const audioBtn = document.getElementById("audio-btn");
const cropBtn = document.getElementById("crop-btn");
const toggleMenuBtn = document.getElementById("toggle-menu-btn");

holdBtn.textContent = `Hold: ${(holdDurationMs / 1000).toFixed(1).replace(".0", "")}s`;

let handLandmarker, faceLandmarker;
let menuOpen = false;
let hoveredEl = null;
let hoverStartTime = 0;
let frameCount = 0;
let hasFace = false;

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add("show");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => toastEl.classList.remove("show"), 2000);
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
  statusEl.textContent = "Menu Active";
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
  statusEl.textContent = "Ready";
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
    div.addEventListener("click", () => executeItem(div));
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
    infoCardEl.classList.remove("visible");
    showToast("Back to Main Menu");
  } else if (el.dataset.logout === "true") {
    closeMenu("Logged out safely", true);
  } else if (el.dataset.id === "audio") {
    const on = SFX.toggle();
    audioBtn.textContent = `SFX: ${on ? "On" : "Off"}`;
    showToast(on ? "SFX On" : "SFX Off");
  } else {
    SFX.select();
    showToast(`Opened: ${el.dataset.title}`);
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
  ctx.strokeStyle = "rgba(255, 255, 255, 0.72)";
  ctx.lineWidth = 2;
  HAND_CONNECTIONS.forEach(([a, b]) => {
    ctx.beginPath();
    ctx.moveTo(lm[a].x * w, lm[a].y * h);
    ctx.lineTo(lm[b].x * w, lm[b].y * h);
    ctx.stroke();
  });
  lm.forEach((pt, idx) => {
    ctx.beginPath();
    ctx.arc(pt.x * w, pt.y * h, idx === 8 ? 5.5 : 3, 0, Math.PI * 2);
    ctx.fillStyle = idx === 8 ? "#f59b23" : "#ffffff";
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
    const pct = Math.min((elapsed / holdDurationMs) * 100, 100);
    const bar = hoveredEl.querySelector(".progress-bar");
    if (bar) bar.style.width = `${pct}%`;

    if (elapsed >= holdDurationMs) {
      const target = hoveredEl;
      if (bar) bar.style.width = "0%";
      hoverStartTime = performance.now();
      executeItem(target);
    }
  }
}

holdBtn.addEventListener("click", () => {
  holdIndex = (holdIndex + 1) % HOLD_PRESETS.length;
  holdDurationMs = HOLD_PRESETS[holdIndex];
  holdBtn.textContent = `Hold: ${(holdDurationMs / 1000).toFixed(1).replace(".0", "")}s`;
  SFX.hover();
});

audioBtn.addEventListener("click", () => {
  const on = SFX.toggle();
  audioBtn.textContent = `SFX: ${on ? "On" : "Off"}`;
});

cropBtn.addEventListener("click", () => {
  const filled = stageEl.classList.toggle("crop-fill");
  cropBtn.textContent = filled ? "Fill View" : "Fit View";
});

toggleMenuBtn.addEventListener("click", () => {
  SFX.unlock();
  if (menuOpen) closeMenu("Menu closed");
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
    statusEl.textContent = "Ready";
    loop();
  });
}

let lastVideoTime = -1;
function loop() {
  if (video.currentTime !== lastVideoTime) {
    lastVideoTime = video.currentTime;
    const now = performance.now();
    frameCount++;

    if (frameCount % 4 === 0) {
      const faceRes = faceLandmarker.detectForVideo(video, now);
      hasFace = Boolean(faceRes.faceLandmarks && faceRes.faceLandmarks.length > 0);
      faceEl.textContent = hasFace ? "Detected" : "Searching";
    }

    const handRes = handLandmarker.detectForVideo(video, now);
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (handRes.landmarks && handRes.landmarks.length > 0) {
      const lm = handRes.landmarks[0];
      drawHandSkeleton(lm);
      const gesture = detectGesture(lm);
      gestureEl.textContent = gesture;

      if (gesture === "OPEN_PALM" && hasFace && !menuOpen) {
        openMenu();
      } else if (gesture === "FIST" && menuOpen) {
        closeMenu("Menu closed");
      } else if (gesture === "POINT" && menuOpen) {
        handlePointer(lm[8].x, lm[8].y);
      } else {
        cursorEl.style.display = "none";
      }
    } else {
      gestureEl.textContent = "None";
      cursorEl.style.display = "none";
    }
  }
  requestAnimationFrame(loop);
}

init().catch(err => {
  statusEl.textContent = "Error";
  showToast(err.message);
});