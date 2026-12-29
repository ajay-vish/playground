import {
  FilesetResolver,
  HandLandmarker,
  FaceLandmarker
} from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/vision_bundle.mjs";

const CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [0, 9], [9, 10], [10, 11], [11, 12],
  [0, 13], [13, 14], [14, 15], [15, 16],
  [0, 17], [17, 18], [18, 19], [19, 20],
  [5, 9], [9, 13], [13, 17]
];

function isUp(lm, tip, pip) {
  return lm[tip].y < lm[pip].y;
}

export function classifyGesture(lm) {
  const i = isUp(lm, 8, 6);
  const m = isUp(lm, 12, 10);
  const r = isUp(lm, 16, 14);
  const p = isUp(lm, 20, 18);
  if (i && m && r && p) return "OPEN_PALM";
  if (!i && !m && !r && !p) return "FIST";
  if (i && !m && !r && !p) return "POINT";
  return "OTHER";
}

export function drawSkeleton(ctx, canvas, lm) {
  const w = canvas.width;
  const h = canvas.height;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.75)";
  ctx.lineWidth = 2;
  CONNECTIONS.forEach(([a, b]) => {
    ctx.beginPath();
    ctx.moveTo(lm[a].x * w, lm[a].y * h);
    ctx.lineTo(lm[b].x * w, lm[b].y * h);
    ctx.stroke();
  });
  lm.forEach((pt, idx) => {
    ctx.beginPath();
    ctx.arc(pt.x * w, pt.y * h, idx === 8 ? 6 : 3, 0, Math.PI * 2);
    ctx.fillStyle = idx === 8 ? "#f59b23" : "#ffffff";
    ctx.fill();
  });
}

export async function createVisionEngine() {
  const vision = await FilesetResolver.forVisionTasks(
    "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm"
  );
  const handModel =
    "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";
  const faceModel =
    "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

  for (const delegate of ["GPU", "CPU"]) {
    try {
      const hand = await HandLandmarker.createFromOptions(vision, {
        baseOptions: { modelAssetPath: handModel, delegate },
        runningMode: "VIDEO",
        numHands: 1
      });
      const face = await FaceLandmarker.createFromOptions(vision, {
        baseOptions: { modelAssetPath: faceModel, delegate },
        runningMode: "VIDEO",
        numFaces: 1
      });
      return { hand, face, delegate };
    } catch (err) {
      if (delegate === "CPU") throw err;
    }
  }
}

export function stopCamera(video) {
  if (video?.srcObject) {
    video.srcObject.getTracks().forEach((track) => track.stop());
    video.srcObject = null;
  }
}

export async function startCamera(video, canvas) {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error("NotSupportedError: getUserMedia is unavailable in this browser.");
  }

  stopCamera(video);

  const attempts = [
    { video: { facingMode: { ideal: "user" }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false },
    { video: { facingMode: "user" }, audio: false },
    { video: true, audio: false }
  ];

  let stream = null;
  let lastErr = null;

  for (const constraints of attempts) {
    try {
      stream = await navigator.mediaDevices.getUserMedia(constraints);
      break;
    } catch (err) {
      lastErr = err;
      if (err?.name === "NotAllowedError" || err?.name === "PermissionDeniedError") {
        break;
      }
    }
  }

  if (!stream) {
    const code = lastErr?.name ? `${lastErr.name}: ` : "";
    throw new Error(`${code}${lastErr?.message || "Unable to open camera."}`);
  }

  video.muted = true;
  video.defaultMuted = true;
  video.playsInline = true;
  video.setAttribute("playsinline", "");
  video.setAttribute("webkit-playsinline", "");
  video.srcObject = stream;

  if (video.readyState < 1) {
    await new Promise((resolve) => {
      const done = () => {
        video.removeEventListener("loadedmetadata", done);
        clearTimeout(timer);
        resolve();
      };
      const timer = setTimeout(done, 2500);
      video.addEventListener("loadedmetadata", done, { once: true });
    });
  }

  try {
    await video.play();
  } catch (err) {
    if (err?.name !== "AbortError") {
      throw new Error(`${err?.name || "PlayError"}: ${err?.message || "Video playback failed."}`);
    }
  }

  canvas.width = video.videoWidth || 640;
  canvas.height = video.videoHeight || 480;
}