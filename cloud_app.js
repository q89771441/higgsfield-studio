// HIGGSFIELD // Cloud DoP Studio (100% Serverless Cloud Edition + WebCrypto Auto-Cluster + Real-Time 24fps Cinema Previz)

const state = {
  presets: { camera_presets: [], lens_presets: [], vfx_presets: [] },
  selectedCamera: "crash_zoom_in",
  selectedLens: "anamorphic_cooke",
  selectedVfx: "none",
  cameraCategory: "all",
  demoSceneIndex: 0,
  startImageEl: null,
  startImageDataUrl: "",
  endImageEl: null,
  endImageDataUrl: "",
  jobs: [],
  activeJobId: null,
  identity: null,
  remoteNodes: {},
  isRenderingLocal: false,
};

function showToast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.classList.remove("hidden");
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => el.classList.add("hidden"), 3800);
}

// --- 1. Zero-Secret Client-Side Cryptographic Identity (Stored ONLY in Browser localStorage / URL #hash) ---
function bytesToB64Url(bytes) {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_");
}

function b64UrlToBytes(b64url) {
  const b64 = b64url.replace(/-/g, "+").replace(/_/g, "/");
  const pad = b64.length % 4 ? "=".repeat(4 - (b64.length % 4)) : "";
  const bin = atob(b64 + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function b64StdToBytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function initClusterIdentity() {
  // Check if URL hash carries a pairing bundle (#pair=base64json) — never sent to GitHub servers!
  if (location.hash.startsWith("#pair=")) {
    try {
      const raw = atob(decodeURIComponent(location.hash.slice(6)));
      const parsed = JSON.parse(raw);
      if (parsed.channel_id && parsed.fernet_key && parsed.api_token) {
        localStorage.setItem("hf_cluster_identity", JSON.stringify(parsed));
        history.replaceState(null, "", location.pathname + location.search);
      }
    } catch (e) {
      console.warn("Hash pairing parse skipped:", e);
    }
  }

  const saved = localStorage.getItem("hf_cluster_identity");
  if (saved) {
    try {
      state.identity = JSON.parse(saved);
      return;
    } catch (_) {}
  }

  // Generate fresh 256-bit Fernet/AES-GCM compatible key purely in user's browser
  const keyBytes = new Uint8Array(32);
  crypto.getRandomValues(keyBytes);
  const chanBytes = new Uint8Array(14);
  crypto.getRandomValues(chanBytes);
  const tokBytes = new Uint8Array(24);
  crypto.getRandomValues(tokBytes);

  const hexChan = Array.from(chanBytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

  state.identity = {
    cluster_name: "Private-Higgsfield-Cloud-Cluster",
    channel_id: "hf-dop-" + hexChan,
    fernet_key: bytesToB64Url(keyBytes),
    api_token: bytesToB64Url(tokBytes).replace(/=/g, ""),
    relay_base_url: "https://ntfy.sh",
    lan_discovery_port: 51899,
    studio_port: 8765,
  };
  localStorage.setItem("hf_cluster_identity", JSON.stringify(state.identity));
}

async function decryptGcmHeartbeat(gcmToken) {
  try {
    if (!gcmToken || !gcmToken.startsWith("gcm1:")) return null;
    const raw = b64StdToBytes(gcmToken.slice(5));
    const iv = raw.slice(0, 12);
    const ct = raw.slice(12);
    const keyBytes = b64UrlToBytes(state.identity.fernet_key);
    const cryptoKey = await crypto.subtle.importKey("raw", keyBytes, { name: "AES-GCM" }, false, ["decrypt"]);
    const plainBuf = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, cryptoKey, ct);
    return JSON.parse(new TextDecoder().decode(plainBuf));
  } catch (_) {
    return null;
  }
}

// --- 2. Built-in Procedural Cinema Scenes (Zero broken images, instant 1-click testing!) ---
const DEMO_SCENES = [
  {
    name: "末日暴雨霓虹廢墟 (Apocalyptic Neon Rain)",
    skyTop: "#080d18",
    skyMid: "#17344e",
    skyBot: "#090c12",
    flareColor: "rgba(56, 189, 248, 0.42)",
    rimColor: "#f59e0b",
    bokehColor: "rgba(245, 158, 11, 0.55)",
    caption: "SCENE 01 // RAIN RUINS // 40MM ANAMORPHIC T2.0",
  },
  {
    name: "荒漠落日追擊 (Golden Hour Dune Horizon)",
    skyTop: "#1c0f0a",
    skyMid: "#7c2d12",
    skyBot: "#140c08",
    flareColor: "rgba(251, 191, 36, 0.45)",
    rimColor: "#fde68a",
    bokehColor: "rgba(253, 224, 71, 0.5)",
    caption: "SCENE 02 // DUNE CHASE // KODAK VISION3 500T",
  },
  {
    name: "深海生化實驗室 (Bioluminescent Lab Awakening)",
    skyTop: "#041214",
    skyMid: "#0d4a4d",
    skyBot: "#040b0e",
    flareColor: "rgba(16, 185, 129, 0.4)",
    rimColor: "#34d399",
    bokehColor: "rgba(52, 211, 153, 0.5)",
    caption: "SCENE 03 // CONTAINMENT LAB // ARRI MASTER PRIME T1.3",
  },
];

function generateProceduralKeyframeDataUrl(sceneIdx, isWideEndFrame = false) {
  const sc = DEMO_SCENES[sceneIdx % DEMO_SCENES.length];
  const c = document.createElement("canvas");
  c.width = 1280;
  c.height = 720;
  const ctx = c.getContext("2d");

  const grad = ctx.createLinearGradient(0, 0, 0, 720);
  grad.addColorStop(0, sc.skyTop);
  grad.addColorStop(0.52, sc.skyMid);
  grad.addColorStop(1, sc.skyBot);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1280, 720);

  // Volumetric god-rays
  ctx.save();
  for (let i = 0; i < 5; i++) {
    const gx = 260 + i * 190;
    const rg = ctx.createLinearGradient(gx, 0, gx + 120, 720);
    rg.addColorStop(0, "rgba(255,255,255,0.07)");
    rg.addColorStop(1, "rgba(255,255,255,0.0)");
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.moveTo(gx - 40, 0);
    ctx.lineTo(gx + 55, 0);
    ctx.lineTo(gx + 220, 720);
    ctx.lineTo(gx - 120, 720);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Background architectural monoliths / ruined city depth layers
  const buildings = isWideEndFrame
    ? [
        [40, 250, 95, 470],
        [165, 190, 110, 530],
        [310, 310, 85, 410],
        [890, 280, 95, 440],
        [1020, 170, 115, 550],
        [1165, 240, 85, 480],
      ]
    : [
        [70, 140, 145, 580],
        [255, 240, 110, 480],
        [920, 220, 115, 500],
        [1075, 120, 150, 600],
      ];

  for (const [bx, by, bw, bh] of buildings) {
    ctx.fillStyle = "rgba(7, 10, 16, 0.88)";
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = "rgba(148, 163, 184, 0.18)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bx, by, bw, bh);
    // Lit windows
    ctx.fillStyle = sc.bokehColor;
    for (let wy = by + 24; wy < by + bh - 30; wy += 34) {
      for (let wx = bx + 14; wx < bx + bw - 18; wx += 24) {
        if ((wx * 13 + wy * 7) % 5 === 0) ctx.fillRect(wx, wy, 8, 12);
      }
    }
  }

  // Anamorphic horizontal optical lens flare
  const flareGrad = ctx.createLinearGradient(80, 360, 1200, 360);
  flareGrad.addColorStop(0, "rgba(0,0,0,0)");
  flareGrad.addColorStop(0.5, sc.flareColor);
  flareGrad.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = flareGrad;
  ctx.fillRect(80, isWideEndFrame ? 335 : 348, 1120, 24);

  // Oval Anamorphic Bokeh highlights (2x vertical squeeze characteristic of 2x Anamorphic lenses!)
  const bokehList = [
    [340, 210, 22],
    [430, 460, 16],
    [850, 195, 28],
    [785, 490, 19],
    [520, 155, 14],
    [740, 145, 15],
  ];
  for (const [x, y, r] of bokehList) {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(x, y, r * 0.68, r * 1.45, 0, 0, Math.PI * 2);
    ctx.fillStyle = sc.bokehColor;
    ctx.fill();
    ctx.restore();
  }

  // Protagonist hero figure in foreground with Contre-jour dramatic rim lighting
  const scale = isWideEndFrame ? 0.56 : 1.0;
  const cx = 640;
  const baseY = 720;
  ctx.save();
  ctx.translate(cx, baseY);
  ctx.scale(scale, scale);

  // Trench coat shoulders & silhouette
  ctx.beginPath();
  ctx.moveTo(-145, 0);
  ctx.lineTo(-104, -275);
  ctx.quadraticCurveTo(-55, -315, 0, -315);
  ctx.quadraticCurveTo(55, -315, 104, -275);
  ctx.lineTo(145, 0);
  ctx.closePath();
  ctx.fillStyle = "#0d111a";
  ctx.fill();
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = sc.rimColor;
  ctx.stroke();

  // Head & dramatic rim highlight
  ctx.beginPath();
  ctx.ellipse(0, -385, 54, 68, 0, 0, Math.PI * 2);
  ctx.fillStyle = "#121722";
  ctx.fill();
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = sc.rimColor;
  ctx.stroke();

  ctx.restore();

  // Wet ground reflection
  const floorGrad = ctx.createLinearGradient(0, 610, 0, 720);
  floorGrad.addColorStop(0, "rgba(0,0,0,0)");
  floorGrad.addColorStop(1, "rgba(8,12,20,0.75)");
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, 610, 1280, 110);

  ctx.fillStyle = "rgba(226, 232, 240, 0.55)";
  ctx.font = "600 14px Consolas, monospace";
  ctx.fillText(sc.caption + (isWideEndFrame ? " [END FRAME WIDE]" : " [START KEYFRAME]"), 36, 38);

  return c.toDataURL("image/jpeg", 0.94);
}

function loadImageElement(dataUrl) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = dataUrl;
  });
}

async function setStartDataUrl(dataUrl) {
  state.startImageDataUrl = dataUrl;
  state.startImageEl = await loadImageElement(dataUrl);
  const preview = document.getElementById("previewStart");
  preview.src = dataUrl;
  preview.classList.remove("hidden");
  document.getElementById("placeholderStart").classList.add("hidden");
}

async function setEndDataUrl(dataUrl) {
  state.endImageDataUrl = dataUrl;
  const preview = document.getElementById("previewEnd");
  const btnClear = document.getElementById("btnClearEnd");
  if (dataUrl) {
    state.endImageEl = await loadImageElement(dataUrl);
    preview.src = dataUrl;
    preview.classList.remove("hidden");
    document.getElementById("placeholderEnd").classList.add("hidden");
    btnClear.classList.remove("hidden");
  } else {
    state.endImageEl = null;
    preview.classList.add("hidden");
    document.getElementById("placeholderEnd").classList.remove("hidden");
    btnClear.classList.add("hidden");
  }
}

// --- 3. Physical Camera Trajectory Math + Browser 24fps Cinema LUT & 35mm Film Grain Engine ---
function easeCameraCurve(t, curveType) {
  t = Math.max(0, Math.min(1, t));
  if (curveType === "crash") {
    if (t < 0.25) return 0.06 * Math.pow(t / 0.25, 2);
    if (t < 0.78) {
      const u = (t - 0.25) / 0.53;
      return 0.06 + 0.97 * Math.pow(u * u * (3 - 2 * u), 1.7);
    }
    const u = (t - 0.78) / 0.22;
    return 1.03 - 0.03 * Math.cos(u * Math.PI);
  }
  if (curveType === "whip") return 1 - Math.pow(1 - t, 3.6);
  if (curveType === "ease_in") return Math.pow(t, 2.2);
  if (curveType === "vertigo") return 0.5 - 0.5 * Math.cos(t * Math.PI);
  if (curveType === "snorricam") return 0.5 + 0.5 * Math.sin(t * Math.PI * 2);
  if (curveType === "orbit" || curveType === "handheld") return t;
  return t * t * (3 - 2 * t);
}

// Pre-generate 4 tileable organic 35mm silver-halide grain overlays for blazing-fast 60fps/24fps blending
const GRAIN_TILES = [];
function initGrainTiles() {
  for (let k = 0; k < 4; k++) {
    const gc = document.createElement("canvas");
    gc.width = 320;
    gc.height = 180;
    const gctx = gc.getContext("2d");
    const imgData = gctx.createImageData(320, 180);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      const v = 128 + (Math.random() - 0.5) * 170;
      d[i] = v;
      d[i + 1] = v;
      d[i + 2] = v;
      d[i + 3] = 255;
    }
    gctx.putImageData(imgData, 0, 0);
    GRAIN_TILES.push(gc);
  }
}

function getLutFilterCss(lutStyle, contrast, saturation) {
  if (lutStyle === "bleach_bypass") {
    return `contrast(${(contrast * 1.12).toFixed(2)}) saturate(${(saturation * 0.72).toFixed(2)}) brightness(0.97)`;
  }
  if (lutStyle === "vintage_kodak_500t") {
    return `contrast(${contrast.toFixed(2)}) saturate(${saturation.toFixed(2)}) sepia(0.16)`;
  }
  if (lutStyle === "neon_noir") {
    return `contrast(${(contrast * 1.08).toFixed(2)}) saturate(${(saturation * 1.12).toFixed(2)}) hue-rotate(-6deg)`;
  }
  return `contrast(${contrast.toFixed(2)}) saturate(${saturation.toFixed(2)})`;
}

async function runBrowserOpticalCinemaPreviz(job) {
  state.isRenderingLocal = true;
  const canvas = document.getElementById("liveRenderCanvas");
  const vid = document.getElementById("mainMonitorVideo");
  const empty = document.getElementById("monitorEmpty");

  const [wStr, hStr] = job.resolution.split("x");
  const W = parseInt(wStr, 10) || 1280;
  const H = parseInt(hStr, 10) || 720;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");

  vid.classList.add("hidden");
  empty.classList.add("hidden");
  canvas.classList.remove("hidden");

  const cam = state.presets.camera_presets.find((c) => c.id === job.camera_id) || state.presets.camera_presets[0];
  const lens = state.presets.lens_presets.find((l) => l.id === job.lens_id) || state.presets.lens_presets[0];
  const vfx = state.presets.vfx_presets.find((v) => v.id === job.vfx_id) || state.presets.vfx_presets[0];
  const pv = cam.previz || {};
  const mst = lens.mastering || {};

  // Setup MediaRecorder at 24fps
  let recorder = null;
  const chunks = [];
  try {
    const stream = canvas.captureStream(24);
    const mime = MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
      ? "video/webm;codecs=vp9"
      : MediaRecorder.isTypeSupported("video/webm")
      ? "video/webm"
      : "";
    recorder = mime ? new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 6_500_000 }) : new MediaRecorder(stream);
    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };
    recorder.start();
  } catch (e) {
    console.warn("MediaRecorder fallback:", e);
  }

  const totalFrames = job.num_frames || 73;
  let prevEased = 0;

  for (let i = 0; i < totalFrames; i++) {
    const t = i / Math.max(1, totalFrames - 1);
    const eased = easeCameraCurve(t, pv.curve || "smooth");
    const velocity = Math.abs(eased - prevEased) * totalFrames;
    prevEased = eased;

    const zoom = (pv.zoom_start || 1.0) + ((pv.zoom_end || 1.3) - (pv.zoom_start || 1.0)) * eased;
    let px = (pv.pan_x || 0) * eased;
    let py = (pv.pan_y || 0) * eased;
    let rollDeg = (pv.roll_deg || 0) * eased;
    if (pv.curve === "snorricam") rollDeg = (pv.roll_deg || 4) * Math.sin(t * Math.PI * 5);
    if (pv.curve === "handheld") rollDeg = (pv.roll_deg || 1.2) * (0.6 * Math.sin(t * 9) + 0.4 * Math.cos(t * 15));

    const shake = pv.shake || 0.005;
    px += shake * (0.6 * Math.sin(i * 0.43) + 0.4 * Math.cos(i * 1.17));
    py += shake * (0.6 * Math.cos(i * 0.37) + 0.4 * Math.sin(i * 1.31));

    // Draw frame with multi-sample 180-degree shutter motion blur!
    ctx.save();
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, W, H);
    ctx.filter = getLutFilterCss(mst.lut_style, mst.contrast || 1.08, mst.saturation || 1.02);

    const blurSamples = velocity * (pv.motion_blur || 0.4) > 0.7 ? 4 : 1;
    for (let s = 0; s < blurSamples; s++) {
      const subOffset = (s / blurSamples) * 0.024 * velocity * (pv.motion_blur || 0.4);
      const subZoom = Math.max(1.0, zoom - subOffset);
      ctx.save();
      ctx.globalAlpha = s === 0 ? 1.0 : 1.0 / (s + 1.4);
      ctx.translate(W / 2 + px * W * 0.42, H / 2 + py * H * 0.42);
      ctx.rotate((rollDeg * Math.PI) / 180);
      ctx.scale(subZoom * 1.08, subZoom * 1.08);

      // Draw Start Keyframe
      drawCoverImage(ctx, state.startImageEl, W, H);

      // Smooth cross-blend End Keyframe if FLF2V End Keyframe is loaded
      if (state.endImageEl) {
        ctx.globalAlpha *= easeCameraCurve(t, "smooth");
        drawCoverImage(ctx, state.endImageEl, W, H);
      }
      ctx.restore();
    }
    ctx.restore();

    // Cinema Teal & Orange / LUT Color Split-Toning Overlay
    ctx.save();
    if (mst.lut_style === "kodak_2383_teal_orange") {
      ctx.globalCompositeOperation = "soft-light";
      const tg = ctx.createLinearGradient(0, 0, W, H);
      tg.addColorStop(0, "rgba(14, 116, 144, 0.24)");
      tg.addColorStop(0.55, "rgba(245, 158, 11, 0.16)");
      tg.addColorStop(1, "rgba(12, 74, 110, 0.26)");
      ctx.fillStyle = tg;
      ctx.fillRect(0, 0, W, H);
    }

    // VFX Physics Particle / Light Overlay Preview (Fire / Rain / Explosion / Ash)
    if (vfx.id !== "none") {
      drawVfxPreviewLayer(ctx, W, H, vfx.id, i, t);
    }

    // Anamorphic Horizontal Ice-Blue Flare
    if ((mst.anamorphic_flare || 0) > 0.05) {
      ctx.globalCompositeOperation = "screen";
      const fg = ctx.createLinearGradient(0, H * 0.48, W, H * 0.48);
      fg.addColorStop(0, "rgba(0,0,0,0)");
      fg.addColorStop(0.5, `rgba(56, 189, 248, ${(mst.anamorphic_flare * 0.42).toFixed(2)})`);
      fg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = fg;
      ctx.fillRect(0, H * 0.47, W, H * 0.04);
    }

    // 35mm Temporal Organic Silver-Halide Film Grain
    if ((mst.grain_strength || 0) > 0.5 && GRAIN_TILES.length > 0) {
      ctx.globalCompositeOperation = "overlay";
      ctx.globalAlpha = Math.min(0.24, (mst.grain_strength / 100) * 1.45);
      const tile = GRAIN_TILES[i % GRAIN_TILES.length];
      ctx.drawImage(tile, 0, 0, W, H);
    }

    // Optical Lens Vignette
    ctx.globalCompositeOperation = "multiply";
    ctx.globalAlpha = 1.0;
    const vg = ctx.createRadialGradient(W / 2, H / 2, W * 0.28, W / 2, H / 2, W * 0.68);
    vg.addColorStop(0, "rgba(255,255,255,1)");
    vg.addColorStop(1, `rgba(0,0,0,${Math.min(0.75, (mst.vignette || 0.22) * 2.1).toFixed(2)})`);
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);

    // 2.39:1 Anamorphic Widescreen CinemaScope Matte Bars
    if (mst.letterbox_239) {
      ctx.globalCompositeOperation = "source-over";
      const activeH = Math.round(W / 2.39);
      const barH = Math.max(0, Math.floor((H - activeH) / 2));
      ctx.fillStyle = "#000000";
      ctx.fillRect(0, 0, W, barH);
      ctx.fillRect(0, H - barH, W, barH + 2);
    }
    ctx.restore();

    job.progress = Math.round(((i + 1) / totalFrames) * 96);
    job.stage_text = `⚡ 雲端光學引擎即時拍攝中 (${i + 1}/${totalFrames} 幀 · 24fps + 35mm 底片調光)...`;
    renderJobsList();

    await new Promise((r) => setTimeout(r, 1000 / 24));
  }

  let videoBlobUrl = "";
  if (recorder && recorder.state !== "inactive") {
    await new Promise((resolve) => {
      recorder.onstop = resolve;
      recorder.stop();
    });
    if (chunks.length > 0) {
      const blob = new Blob(chunks, { type: chunks[0].type || "video/webm" });
      videoBlobUrl = URL.createObjectURL(blob);
    }
  }

  canvas.classList.add("hidden");
  job.progress = 100;
  job.status = "completed";
  job.completed_at = Date.now();
  job.output_video_url = videoBlobUrl;
  job.stage_text = "✅ 電影母帶預演完成（24fps · 已套用光學動態模糊、LUT 調色與 35mm 底片顆粒）";
  state.isRenderingLocal = false;

  if (videoBlobUrl) {
    loadJobIntoMonitor(job, "webm");
  }
  renderJobsList();
}

function drawCoverImage(ctx, img, W, H) {
  if (!img) return;
  const scale = Math.max(W / img.width, H / img.height);
  const nw = img.width * scale;
  const nh = img.height * scale;
  ctx.drawImage(img, -nw / 2, -nh / 2, nw, nh);
}

function drawVfxPreviewLayer(ctx, W, H, vfxId, frameIdx, t) {
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  if (vfxId === "fire_ignite" || vfxId === "debris_explosion") {
    const flicker = 0.22 + 0.12 * Math.sin(frameIdx * 0.9);
    const fg = ctx.createRadialGradient(W * 0.5, H * 0.85, 20, W * 0.5, H * 0.7, W * 0.55);
    fg.addColorStop(0, `rgba(251, 146, 60, ${flicker})`);
    fg.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = fg;
    ctx.fillRect(0, 0, W, H);
    // Rising embers
    ctx.fillStyle = "rgba(253, 186, 116, 0.85)";
    for (let p = 0; p < 28; p++) {
      const ex = ((p * 173 + frameIdx * (3 + (p % 4))) % W);
      const ey = H - ((p * 97 + frameIdx * (7 + (p % 5))) % H);
      ctx.beginPath();
      ctx.arc(ex, ey, 1.5 + (p % 3), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (vfxId === "heavy_rain_storm") {
    ctx.strokeStyle = "rgba(186, 230, 253, 0.36)";
    ctx.lineWidth = 1.3;
    for (let r = 0; r < 55; r++) {
      const rx = (r * 97 + frameIdx * 19) % W;
      const ry = (r * 131 + frameIdx * 43) % H;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 9, ry + 28);
      ctx.stroke();
    }
  } else if (vfxId === "particle_disintegrate") {
    ctx.fillStyle = "rgba(248, 250, 252, 0.7)";
    for (let p = 0; p < 40; p++) {
      const px = W * 0.35 + ((p * 61 + frameIdx * 6) % (W * 0.45));
      const py = H * 0.2 + ((p * 83 - frameIdx * 4 + H) % (H * 0.65));
      ctx.fillRect(px, py, 2.5, 2.5);
    }
  }
  ctx.restore();
}

// --- 4. DoP Prompt Separation Compiler & Optional Browser Gemini Direct Call ---
function compileBlueprint() {
  const cam = state.presets.camera_presets.find((c) => c.id === state.selectedCamera) || {};
  const lens = state.presets.lens_presets.find((l) => l.id === state.selectedLens) || {};
  const vfx = state.presets.vfx_presets.find((v) => v.id === state.selectedVfx) || {};
  const action =
    document.getElementById("actionPrompt").value.trim() ||
    "dramatic cinematic protagonist looking intensely into distance, subtle wind moving hair and trench coat";

  const keyframePrompt = `${action}, ${lens.keyframe_prompt || ""}, ultra-detailed live-action movie still, 8k film scan`;
  const motionParts = [cam.motion_prompt, action, vfx.prompt_addition, "realistic physical inertia, consistent 3D spatial geometry"].filter(Boolean);
  const videoMotionPrompt = motionParts.join(", ");

  document.getElementById("compiledMotionPrompt").value = videoMotionPrompt;
  document.getElementById("compiledKeyframePrompt").textContent = keyframePrompt;
  return { cam, lens, vfx, keyframePrompt, videoMotionPrompt };
}

async function runAiStoryboard() {
  const idea = document.getElementById("actionPrompt").value.trim();
  if (!idea) {
    showToast("請先輸入一段劇情或角色動作描述！");
    return;
  }
  const apiKey = (localStorage.getItem("hf_gemini_key") || "").trim();
  const model = localStorage.getItem("hf_gemini_model") || "gemini-2.5-flash";
  const btn = document.getElementById("btnAiStoryboard");
  btn.textContent = "✨ 攝影指導拆解分鏡中...";

  try {
    if (!apiKey) {
      // Smart built-in heuristic recommender even without API Key!
      if (/爆|炸|衝|驚|回頭|急/.test(idea)) state.selectedCamera = "crash_zoom_in";
      else if (/跑|逃|喘|追/.test(idea)) state.selectedCamera = "snorricam_rig";
      else if (/飛|俯衝|穿/.test(idea)) state.selectedCamera = "fpv_drone_dive";
      else if (/慢動作|凝結|環繞/.test(idea)) state.selectedCamera = "bullet_time_orbit";

      if (/末日|廢墟|戰|冷/.test(idea)) state.selectedLens = "bleach_bypass_gritty";
      else if (/霓虹|夜|賽博/.test(idea)) state.selectedLens = "neon_noir_cyber";

      if (/火|焰|燒/.test(idea)) state.selectedVfx = "fire_ignite";
      else if (/爆|炸/.test(idea)) state.selectedVfx = "debris_explosion";
      else if (/雨|暴/.test(idea)) state.selectedVfx = "heavy_rain_storm";

      renderAllGrids();
      compileBlueprint();
      const notes = document.getElementById("directorNotes");
      notes.textContent =
        "🎬 DoP 指導筆記：已根據你的劇情關鍵字自動匹配最佳物理運鏡、電影鏡頭與特效模組！（若於右上角填入 Gemini API Key，還可啟動深度中翻英分鏡擴寫）";
      notes.classList.remove("hidden");
      showToast("✅ 已自動匹配最佳運鏡與鏡頭組合！");
      return;
    }

    const camIds = state.presets.camera_presets.map((c) => c.id);
    const lensIds = state.presets.lens_presets.map((l) => l.id);
    const vfxIds = state.presets.vfx_presets.map((v) => v.id);

    const sysPrompt = `You are a Hollywood Director of Photography. Output JSON ONLY with keys: start_frame_prompt, video_motion_prompt, recommended_camera (one of ${JSON.stringify(camIds)}), recommended_lens (one of ${JSON.stringify(lensIds)}), recommended_vfx (one of ${JSON.stringify(vfxIds)}), director_notes (2 concise sentences in Traditional Chinese).`;
    const resp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: sysPrompt }] },
          contents: [{ parts: [{ text: idea }] }],
          generationConfig: { responseMimeType: "application/json", temperature: 0.5 },
        }),
      }
    );
    const data = await resp.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) throw new Error(data.error?.message || "Gemini 回應空白");
    const parsed = JSON.parse(text);
    if (parsed.recommended_camera) state.selectedCamera = parsed.recommended_camera;
    if (parsed.recommended_lens) state.selectedLens = parsed.recommended_lens;
    if (parsed.recommended_vfx) state.selectedVfx = parsed.recommended_vfx;
    renderAllGrids();
    document.getElementById("compiledMotionPrompt").value = parsed.video_motion_prompt || "";
    document.getElementById("compiledKeyframePrompt").textContent = parsed.start_frame_prompt || "";
    const notes = document.getElementById("directorNotes");
    notes.textContent = "🎬 Gemini DoP 指導筆記：" + (parsed.director_notes || "");
    notes.classList.remove("hidden");
    showToast("✅ Gemini AI 分鏡拆解完成！");
  } catch (e) {
    showToast("❌ " + e.message);
  } finally {
    btn.textContent = "✨ AI 攝影指導自動拆解分鏡 & 推薦運鏡";
  }
}

// --- 5. Zero-Config Cloud Auto-Discovery of Colab A100 & Local Dual 5090 ---
async function pollCloudCluster() {
  if (!state.identity) return;
  try {
    const url = `${state.identity.relay_base_url}/${state.identity.channel_id}/json?poll=1&since=30m`;
    const resp = await fetch(url);
    if (!resp.ok) return;
    const text = await resp.text();
    const lines = text.split("\n").filter((l) => l.trim());
    const latestByNode = {};
    for (const line of lines) {
      try {
        const env = JSON.parse(line);
        if (env.event !== "message" || !env.message) continue;
        const inner = JSON.parse(env.message);
        if (inner.gcm) {
          const dec = await decryptGcmHeartbeat(inner.gcm);
          if (dec && dec.node_id && dec.tunnel_url) {
            latestByNode[dec.node_id] = dec;
          }
        }
      } catch (_) {}
    }

    for (const payload of Object.values(latestByNode)) {
      await probeRemoteWorker(payload.tunnel_url, payload);
    }
    updateClusterUI();
  } catch (e) {
    console.debug("Cluster poll skipped:", e);
  }
}

async function probeRemoteWorker(endpointUrl, fallbackMeta = {}) {
  const cleanUrl = endpointUrl.replace(/\/+$/, "");
  const t0 = performance.now();
  try {
    const res = await fetch(`${cleanUrl}/api/health`, {
      headers: { "X-Cluster-Token": state.identity.api_token },
    });
    if (!res.ok) return false;
    const data = await res.json();
    if (!data.ok) return false;
    const latency = Math.max(1, Math.round(performance.now() - t0));
    state.remoteNodes[data.node_id || cleanUrl] = {
      node_id: data.node_id || cleanUrl,
      name: data.name || fallbackMeta.name || "遠端 GPU 算力節點",
      gpu_name: data.gpu_name || fallbackMeta.gpu_name || "Cloud GPU",
      vram_gb: data.vram_gb || fallbackMeta.vram_gb || 40,
      endpoint_url: cleanUrl,
      latency_ms: latency,
      status: "online",
    };
    updateClusterUI();
    return true;
  } catch (_) {
    return false;
  }
}

function updateClusterUI() {
  const pill = document.getElementById("btnClusterModal");
  const txt = document.getElementById("clusterText");
  const sub = document.getElementById("btnShootAiSub");
  const remoteList = Object.values(state.remoteNodes).filter((n) => n.status === "online");

  if (remoteList.length > 0) {
    pill.classList.add("connected");
    pill.classList.remove("waiting");
    const names = remoteList.map((n) => n.gpu_name).join(" + ");
    const totalVram = remoteList.reduce((acc, n) => acc + (n.vram_gb || 0), 0);
    txt.textContent = `🟢 已自動連上 ${remoteList.length} 顆遠端 GPU (${names} · ${totalVram}GB)`;
    sub.textContent = `已直連 ${names} · 直接執行 Wan 14B 實拍渲染 + 電影母帶後製`;
  } else {
    pill.classList.remove("connected");
    pill.classList.add("waiting");
    txt.textContent = "⚡ 雲端光學預演已就緒 · 點此一鍵連接 Colab A100 / 雙 5090";
    sub.textContent = "尚未連上 Colab/5090（點擊將先以雲端光學引擎即時拍攝，連上 Colab 即自動升級 Wan 14B）";
  }

  const nodesEl = document.getElementById("nodesList");
  nodesEl.innerHTML = `
    <div class="node-item">
      <div>
        <strong>⚡ 瀏覽器雲端光學預演 &amp; 底片母帶引擎 (Web Canvas 24fps)</strong>
        <div style="color:#94a3b8;font-size:11px;">免安裝 · 即時 180° 快門動態模糊 + Kodak 2383 LUT + 35mm 底片顆粒</div>
      </div>
      <div style="color:#10b981;font-size:11px;font-weight:700;">ONLINE · 0ms</div>
    </div>
  `;
  for (const n of remoteList) {
    const row = document.createElement("div");
    row.className = "node-item";
    row.innerHTML = `
      <div>
        <strong>🟢 ${n.name}</strong>
        <div style="color:#94a3b8;font-size:11px;">${n.gpu_name} (${n.vram_gb} GB VRAM) · 加密直連通道</div>
      </div>
      <div style="color:#38bdf8;font-size:11px;font-weight:700;">ONLINE · ${n.latency_ms}ms</div>
    `;
    nodesEl.appendChild(row);
  }
}

async function downloadPersonalizedColabNotebook() {
  try {
    const resp = await fetch("./colab_template.json");
    const templateText = await resp.text();
    const idJsonStr = JSON.stringify(state.identity, null, 2);
    const idB64 = btoa(unescape(encodeURIComponent(idJsonStr)));
    const personalized = templateText.replace("__CLUSTER_IDENTITY_B64__", idB64);
    // Validate valid JSON before downloading
    JSON.parse(personalized);
    const blob = new Blob([personalized], { type: "application/x-ipynb+json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "Higgsfield_Colab_A100_Worker.ipynb";
    a.click();
    showToast("📥 已下載綁定你瀏覽器專屬金鑰的 Colab A100 算力筆記本！");
  } catch (e) {
    showToast("❌ 下載筆記本失敗: " + e.message);
  }
}

async function dispatchToRemoteGpu(job, node) {
  const bp = compileBlueprint();
  const [wStr, hStr] = job.resolution.split("x");
  const startB64 = state.startImageDataUrl.split(",")[1];
  const endB64 = state.endImageDataUrl ? state.endImageDataUrl.split(",")[1] : "";

  job.stage_text = `🚀 正在加密傳送首幀至 ${node.name} (${node.gpu_name})...`;
  job.progress = 10;
  renderJobsList();

  const headers = {
    "Content-Type": "application/json",
    "X-Cluster-Token": state.identity.api_token,
  };
  const subRes = await fetch(`${node.endpoint_url}/api/jobs/submit`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      job_id: job.job_id,
      prompt: document.getElementById("compiledMotionPrompt").value || bp.videoMotionPrompt,
      negative_prompt: "morphing face, distorted anatomy, plastic skin, static frame, watermark",
      seed: Math.floor(Math.random() * 999999),
      width: parseInt(wStr, 10) || 1280,
      height: parseInt(hStr, 10) || 720,
      num_frames: job.num_frames,
      camera_preset: bp.cam,
      lens_preset: bp.lens,
      vfx_preset: bp.vfx,
      start_image_b64: startB64,
      end_image_b64: endB64,
      apply_mastering_on_worker: true,
    }),
  });
  if (!subRes.ok) throw new Error(`遠端節點錯誤 (${subRes.status})`);
  const { worker_job_id } = await subRes.json();

  while (true) {
    await new Promise((r) => setTimeout(r, 2000));
    const sr = await fetch(`${node.endpoint_url}/api/jobs/${worker_job_id}/status`, { headers });
    if (!sr.ok) continue;
    const st = await sr.json();
    job.progress = Math.max(job.progress, st.progress || 20);
    job.stage_text = st.stage_text || `🎬 ${node.gpu_name} 算圖中...`;
    renderJobsList();
    if (st.status === "failed") throw new Error(st.error || "GPU 算圖失敗");
    if (st.status === "completed") break;
  }

  const dl = await fetch(`${node.endpoint_url}/api/jobs/${worker_job_id}/download`, { headers });
  const mp4Blob = await dl.blob();
  job.output_video_url = URL.createObjectURL(mp4Blob);
  job.progress = 100;
  job.status = "completed";
  job.stage_text = `✅ ${node.gpu_name} Wan 14B 電影母帶渲染完成！`;
  loadJobIntoMonitor(job, "mp4");
  renderJobsList();
}

// --- 6. UI Rendering & Interactions ---
function renderAllGrids() {
  // If the selected camera is hidden by the active category filter (e.g. after AI recommend / end-frame auto-switch), reset to "全部"
  const selCam = state.presets.camera_presets.find((c) => c.id === state.selectedCamera);
  if (selCam && state.cameraCategory !== "all" && selCam.category !== state.cameraCategory) {
    state.cameraCategory = "all";
    document.querySelectorAll("#cameraTabs .tab").forEach((b) => b.classList.toggle("active", b.dataset.cat === "all"));
  }
  const camGrid = document.getElementById("cameraGrid");
  camGrid.innerHTML = "";
  for (const c of state.presets.camera_presets) {
    if (c.id === "motion_clone_3d") continue;
    if (state.cameraCategory !== "all" && c.category !== state.cameraCategory) continue;
    const div = document.createElement("div");
    div.className = "preset-card" + (c.id === state.selectedCamera ? " selected" : "");
    div.innerHTML = `
      <div class="card-top">
        <span class="card-zh">${c.zh_name}</span>
        <span class="card-badge">${c.badge || c.category}</span>
      </div>
      <div class="card-en">${c.name}</div>
      <div class="card-desc">${c.description}</div>
    `;
    div.onclick = () => {
      state.selectedCamera = c.id;
      renderAllGrids();
      compileBlueprint();
    };
    camGrid.appendChild(div);
  }

  const lensGrid = document.getElementById("lensGrid");
  lensGrid.innerHTML = "";
  for (const l of state.presets.lens_presets) {
    const div = document.createElement("div");
    div.className = "preset-card" + (l.id === state.selectedLens ? " selected" : "");
    div.innerHTML = `
      <div class="card-top">
        <span class="card-zh">${l.zh_name}</span>
        <span class="card-badge">${l.aperture}</span>
      </div>
      <div class="card-en">${l.focal_length}</div>
    `;
    div.onclick = () => {
      state.selectedLens = l.id;
      document.getElementById("monitorMeta").textContent = `${l.name.toUpperCase()} // ${l.aperture}`;
      renderAllGrids();
      compileBlueprint();
    };
    lensGrid.appendChild(div);
  }

  const vfxGrid = document.getElementById("vfxGrid");
  vfxGrid.innerHTML = "";
  for (const v of state.presets.vfx_presets) {
    const div = document.createElement("div");
    div.className = "preset-card" + (v.id === state.selectedVfx ? " selected" : "");
    div.innerHTML = `
      <div class="card-zh">${v.zh_name}</div>
      <div class="card-en">${v.name}</div>
    `;
    div.onclick = () => {
      state.selectedVfx = v.id;
      renderAllGrids();
      compileBlueprint();
    };
    vfxGrid.appendChild(div);
  }
}

function loadJobIntoMonitor(job, ext = "webm") {
  state.activeJobId = job.job_id;
  const vid = document.getElementById("mainMonitorVideo");
  const empty = document.getElementById("monitorEmpty");
  const dl = document.getElementById("btnDownloadMp4");
  const title = document.getElementById("currentTakeTitle");

  vid.src = job.output_video_url;
  vid.classList.remove("hidden");
  empty.classList.add("hidden");
  vid.play().catch(() => {});

  title.textContent = `${job.title} (${job.resolution} · 24fps)`;
  dl.href = job.output_video_url;
  dl.download = `${job.job_id}.${ext}`;
  dl.classList.remove("hidden");
}

function renderJobsList() {
  document.getElementById("queueCount").textContent = state.jobs.length;
  const list = document.getElementById("jobsList");
  list.innerHTML = "";
  for (const j of state.jobs) {
    const card = document.createElement("div");
    card.className =
      "job-card" +
      (j.status === "completed" ? " done" : "") +
      (j.job_id === state.activeJobId ? " active" : "");
    card.innerHTML = `
      <div class="job-title-row">
        <span>${j.title}</span>
        <span style="color:#94a3b8;font-size:11px;">${j.progress}%</span>
      </div>
      <div class="job-stage">${j.stage_text}</div>
      <div class="progress-track">
        <div class="progress-fill" style="width:${j.progress}%"></div>
      </div>
    `;
    card.onclick = () => {
      if (j.output_video_url) loadJobIntoMonitor(j, j.ext || "webm");
      renderJobsList();
    };
    list.appendChild(card);
  }
}

async function handleShoot(preferRemoteGpu) {
  if (state.isRenderingLocal && !preferRemoteGpu) {
    showToast("⏳ 正在拍攝上一鏡預演，請稍候 2 秒！");
    return;
  }
  const cam = state.presets.camera_presets.find((c) => c.id === state.selectedCamera) || {};
  const remoteList = Object.values(state.remoteNodes).filter((n) => n.status === "online");
  const dualTake = document.getElementById("chkDualTake").checked;
  const takes = dualTake ? ["Take A", "Take B"] : ["Master Take"];

  for (let idx = 0; idx < takes.length; idx++) {
    const job = {
      job_id: `shot_${Date.now()}_${idx}`,
      title: `${cam.zh_name || state.selectedCamera} · ${takes[idx]}`,
      camera_id: state.selectedCamera,
      lens_id: state.selectedLens,
      vfx_id: state.selectedVfx,
      resolution: document.getElementById("selectResolution").value,
      num_frames: parseInt(document.getElementById("selectFrames").value, 10),
      progress: 5,
      status: "rendering",
      stage_text: "準備開拍...",
      output_video_url: "",
      ext: preferRemoteGpu && remoteList.length > 0 ? "mp4" : "webm",
    };
    state.jobs.unshift(job);
    state.activeJobId = job.job_id;
    renderJobsList();

    if (preferRemoteGpu && remoteList.length > 0) {
      const targetNode = remoteList[idx % remoteList.length];
      dispatchToRemoteGpu(job, targetNode).catch((err) => {
        job.status = "failed";
        job.stage_text = "❌ " + err.message;
        renderJobsList();
      });
    } else {
      if (preferRemoteGpu && remoteList.length === 0) {
        showToast("💡 尚未偵測到 Colab GPU，已自動啟動雲端 24fps 光學運鏡預演讓你搶先看效果！");
      }
      await runBrowserOpticalCinemaPreviz(job);
    }
  }
}

function bindLocalFileDrop(dropId, inputId, onDataUrl) {
  const dz = document.getElementById(dropId);
  const inp = document.getElementById(inputId);
  const readFile = (file) => {
    const reader = new FileReader();
    reader.onload = () => onDataUrl(reader.result);
    reader.readAsDataURL(file);
  };
  dz.onclick = () => inp.click();
  inp.onchange = () => inp.files[0] && readFile(inp.files[0]);
  dz.ondragover = (e) => {
    e.preventDefault();
    dz.classList.add("dragover");
  };
  dz.ondragleave = () => dz.classList.remove("dragover");
  dz.ondrop = (e) => {
    e.preventDefault();
    dz.classList.remove("dragover");
    if (e.dataTransfer.files[0]) readFile(e.dataTransfer.files[0]);
  };
}

document.addEventListener("DOMContentLoaded", async () => {
  initClusterIdentity();
  initGrainTiles();

  const res = await fetch("./presets.json");
  state.presets = await res.json();

  try {
    await setStartDataUrl("./hero_keyframe.jpg");
  } catch (_) {
    await setStartDataUrl(generateProceduralKeyframeDataUrl(0, false));
  }
  renderAllGrids();
  compileBlueprint();
  updateClusterUI();

  // Tabs
  document.querySelectorAll("#cameraTabs .tab").forEach((btn) => {
    btn.onclick = () => {
      document.querySelectorAll("#cameraTabs .tab").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.cameraCategory = btn.dataset.cat;
      renderAllGrids();
    };
  });

  bindLocalFileDrop("dropStart", "fileStart", async (url) => {
    await setStartDataUrl(url);
    showToast("✅ 首幀圖片已載入！");
  });
  bindLocalFileDrop("dropEnd", "fileEnd", async (url) => {
    await setEndDataUrl(url);
    showToast("✅ 轉場尾幀已載入！");
  });

  document.getElementById("btnCycleDemo").onclick = async () => {
    state.demoSceneIndex = (state.demoSceneIndex + 1) % DEMO_SCENES.length;
    await setStartDataUrl(generateProceduralKeyframeDataUrl(state.demoSceneIndex, false));
    showToast(`🎬 已切換場景：${DEMO_SCENES[state.demoSceneIndex].name}`);
  };

  document.getElementById("btnDemoEnd").onclick = async () => {
    await setEndDataUrl(generateProceduralKeyframeDataUrl(state.demoSceneIndex, true));
    state.selectedCamera = "crane_god_rise";
    renderAllGrids();
    compileBlueprint();
    showToast("🏁 已載入全景尾幀並切換為「史詩搖臂拉升」，按預演體驗首尾幀轉場！");
  };

  document.getElementById("btnClearEnd").onclick = (e) => {
    e.stopPropagation();
    setEndDataUrl("");
  };

  document.getElementById("actionPrompt").addEventListener("input", compileBlueprint);
  document.getElementById("btnAiStoryboard").onclick = runAiStoryboard;

  document.getElementById("btnAiGenStart").onclick = async () => {
    const key = (localStorage.getItem("hf_gemini_key") || "").trim();
    if (!key) {
      showToast("💡 填入 Gemini API Key 即可用 AI 生圖，或直接拖曳你手上的圖片進來！");
      document.getElementById("settingsModal").classList.remove("hidden");
      return;
    }
    showToast("🎨 正在呼叫 Gemini Image 生成電影光學首幀...");
    try {
      const prompt = document.getElementById("compiledKeyframePrompt").textContent;
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-preview-image-generation:generateContent?key=${encodeURIComponent(key)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: `Generate a 16:9 photorealistic cinema movie frame: ${prompt}` }] }],
            generationConfig: { responseModalities: ["TEXT", "IMAGE"] },
          }),
        }
      );
      const data = await resp.json();
      const parts = data.candidates?.[0]?.content?.parts || [];
      const imgPart = parts.find((p) => p.inlineData && p.inlineData.data);
      if (!imgPart) throw new Error(data.error?.message || "目前 Key 未開通圖片模型，請直接拖曳上傳圖片");
      await setStartDataUrl(`data:${imgPart.inlineData.mimeType || "image/jpeg"};base64,${imgPart.inlineData.data}`);
      showToast("✅ AI 電影首幀生成完成！");
    } catch (e) {
      showToast("❌ " + e.message);
    }
  };

  document.getElementById("btnShootPreviz").onclick = () => handleShoot(false);
  document.getElementById("btnShootAi").onclick = () => handleShoot(true);

  // Modals & Colab Download
  document.getElementById("btnClusterModal").onclick = () => {
    document.getElementById("clusterModal").classList.remove("hidden");
    pollCloudCluster();
  };
  document.getElementById("btnColabDownloadTop").onclick = downloadPersonalizedColabNotebook;
  document.getElementById("btnModalDownloadColab").onclick = downloadPersonalizedColabNotebook;
  document.getElementById("btnSettingsModal").onclick = () => {
    document.getElementById("inputGeminiKey").value = localStorage.getItem("hf_gemini_key") || "";
    document.getElementById("settingsModal").classList.remove("hidden");
  };
  document.querySelectorAll(".modal-close").forEach((b) => {
    b.onclick = () => document.getElementById(b.dataset.close).classList.add("hidden");
  });

  document.getElementById("btnRefreshCluster").onclick = async () => {
    showToast("🔄 正在掃描加密雲端報到頻道...");
    await pollCloudCluster();
    showToast("✅ 掃描完成！");
  };

  document.getElementById("btnManualPair").onclick = async () => {
    const val = document.getElementById("inputManualPair").value.trim();
    if (!val) return;
    const ok = await probeRemoteWorker(val.startsWith("http") ? val : "https://" + val);
    showToast(ok ? "🟢 遠端 GPU 節點連線成功！" : "❌ 無法連上該網址，請確認 Colab 步驟 3 正在執行中");
  };

  document.getElementById("btnSaveSettings").onclick = () => {
    localStorage.setItem("hf_gemini_key", document.getElementById("inputGeminiKey").value.trim());
    localStorage.setItem("hf_gemini_model", document.getElementById("selectGeminiModel").value);
    document.getElementById("settingsModal").classList.add("hidden");
    showToast("✅ 設定已保存於瀏覽器本機！");
  };

  pollCloudCluster();
  setInterval(pollCloudCluster, 12000);
});
