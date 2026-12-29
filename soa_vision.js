export async function startCamera(video, canvas) {
  if (video.srcObject) {
    video.srcObject.getTracks().forEach((track) => track.stop());
    video.srcObject = null;
  }

  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error("Camera API unavailable in this browser/context.");
  }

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
    throw new Error(`${code}${lastErr?.message || "Unable to access camera"}`);
  }

  video.muted = true;
  video.playsInline = true;
  video.srcObject = stream;

  await new Promise((resolve, reject) => {
    const onReady = () => {
      cleanup();
      resolve();
    };
    const onError = () => {
      cleanup();
      reject(new Error("Video element failed to load camera stream."));
    };
    const cleanup = () => {
      video.removeEventListener("loadedmetadata", onReady);
      video.removeEventListener("error", onError);
    };
    video.addEventListener("loadedmetadata", onReady, { once: true });
    video.addEventListener("error", onError, { once: true });
  });

  try {
    await video.play();
  } catch (err) {
    if (err?.name !== "AbortError") throw err;
  }

  canvas.width = video.videoWidth || 640;
  canvas.height = video.videoHeight || 480;
}