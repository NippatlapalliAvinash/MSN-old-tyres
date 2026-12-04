(() => {
  "use strict";

  const TOTAL_FRAMES = 110;
  const FRAME_DIR = "tharweb";
  const pad3 = (n) => String(n).padStart(3, "0");
  const frameSrc = (index) => `${FRAME_DIR}/ezgif-frame-${pad3(index)}.jpg`;

  // DOM references
  const preloader = document.getElementById("preloader");
  const preloaderBar = document.getElementById("preloader-bar");
  const preloaderStatus = document.getElementById("preloader-status");
  const preloaderPercent = document.getElementById("preloader-percent");

  const sequenceStage = document.getElementById("sequence-stage");
  const canvas = document.getElementById("thar-canvas");
  const ctx = canvas.getContext("2d", { alpha: false });

  const chapters = Array.from(document.querySelectorAll(".scroll-chapter"));
  const chapterDots = Array.from(document.querySelectorAll(".chapter-dot"));
  const frameCounter = document.getElementById("frame-counter");
  const progressFill = document.getElementById("sequence-progress-fill");
  const scrollPrompt = document.getElementById("scroll-prompt");
  const autoplayBtn = document.getElementById("autoplay-btn");
  const autoplayLabel = document.getElementById("autoplay-label");
  const navLinks = Array.from(document.querySelectorAll(".nav-link"));

  // Frame cache
  const frames = new Array(TOTAL_FRAMES);
  let loadedCount = 0;

  // Scroll & playback state
  let targetProgress = 0;
  let currentProgress = 0;
  let lastRenderedIndex = -1;
  let isAutoPlaying = false;
  let autoPlayRaf = null;
  let lastAutoTime = 0;

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.floor(rect.width * dpr));
    const h = Math.max(1, Math.floor(rect.height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      lastRenderedIndex = -1;
    }
  }

  function drawFrame(frameIdx) {
    const img = frames[frameIdx];
    if (!img || !img.complete || img.naturalWidth === 0) return;

    const cw = canvas.width;
    const ch = canvas.height;
    const iw = img.naturalWidth;
    const ih = img.naturalHeight;

    const scale = Math.max(cw / iw, ch / ih);
    const drawW = iw * scale;
    const drawH = ih * scale;
    const offsetX = (cw - drawW) * 0.5;
    const offsetY = (ch - drawH) * 0.5;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.fillStyle = "#070709";
    ctx.fillRect(0, 0, cw, ch);
    ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
  }

  function updateUIForProgress(p) {
    const clamped = Math.max(0, Math.min(1, p));
    const frameIndex = Math.min(
      TOTAL_FRAMES - 1,
      Math.max(0, Math.round(clamped * (TOTAL_FRAMES - 1)))
    );

    if (frameIndex !== lastRenderedIndex) {
      drawFrame(frameIndex);
      lastRenderedIndex = frameIndex;
      frameCounter.textContent = `${pad3(frameIndex + 1)} / ${TOTAL_FRAMES}`;
    }

    progressFill.style.width = `${(clamped * 100).toFixed(2)}%`;

    if (clamped > 0.04) {
      scrollPrompt.classList.add("is-hidden");
    } else {
      scrollPrompt.classList.remove("is-hidden");
    }
  }

  function computeScrollProgress() {
    const rect = sequenceStage.getBoundingClientRect();
    const scrollable = sequenceStage.offsetHeight - window.innerHeight;
    if (scrollable <= 0) return 0;
    const scrolled = -rect.top;
    return Math.max(0, Math.min(1, scrolled / scrollable));
  }

  function updateActiveChapterHighlight() {
    const viewportMid = window.innerHeight * 0.5;
    let activeIdx = 0;
    let bestDist = Infinity;

    chapters.forEach((ch, idx) => {
      const r = ch.getBoundingClientRect();
      const chMid = r.top + r.height * 0.5;
      const dist = Math.abs(chMid - viewportMid);
      const inView = r.top < window.innerHeight * 0.72 && r.bottom > window.innerHeight * 0.28;
      ch.classList.toggle("is-in-view", inView);
      if (dist < bestDist) {
        bestDist = dist;
        activeIdx = idx;
      }
    });

    chapterDots.forEach((dot, idx) => {
      dot.classList.toggle("active", idx === activeIdx);
    });
  }

  function tick() {
    if (!isAutoPlaying) {
      targetProgress = computeScrollProgress();
    }

    const diff = targetProgress - currentProgress;
    if (Math.abs(diff) > 0.0002) {
      currentProgress += diff * 0.16;
    } else {
      currentProgress = targetProgress;
    }

    updateUIForProgress(currentProgress);
    requestAnimationFrame(tick);
  }

  function stopAutoPlay() {
    if (!isAutoPlaying) return;
    isAutoPlaying = false;
    autoplayBtn.classList.remove("is-playing");
    autoplayLabel.textContent = "Auto-Scroll Sequence";
    if (autoPlayRaf) cancelAnimationFrame(autoPlayRaf);
  }

  function startAutoPlay() {
    isAutoPlaying = true;
    autoplayBtn.classList.add("is-playing");
    autoplayLabel.textContent = "Pause Auto-Scroll";
    lastAutoTime = performance.now();

    const stepAuto = (now) => {
      if (!isAutoPlaying) return;
      const dt = (now - lastAutoTime) / 1000;
      lastAutoTime = now;

      targetProgress += dt * 0.11;
      if (targetProgress >= 1) {
        targetProgress = 0;
      }

      const scrollable = sequenceStage.offsetHeight - window.innerHeight;
      window.scrollTo({
        top: sequenceStage.offsetTop + targetProgress * scrollable,
        behavior: "instant"
      });

      autoPlayRaf = requestAnimationFrame(stepAuto);
    };

    autoPlayRaf = requestAnimationFrame(stepAuto);
  }

  if (autoplayBtn) {
    autoplayBtn.addEventListener("click", () => {
      if (isAutoPlaying) {
        stopAutoPlay();
      } else {
        startAutoPlay();
      }
    });
  }

  window.addEventListener("wheel", stopAutoPlay, { passive: true });
  window.addEventListener("touchstart", stopAutoPlay, { passive: true });

  // Active nav + chapter highlight on scroll
  function updateActiveNav() {
    const scrollY = window.scrollY;
    const servicesTop = document.getElementById("services").offsetTop - 180;
    const contactTop = document.getElementById("contact").offsetTop - window.innerHeight * 0.72;

    let current = "home";
    if (scrollY >= contactTop) {
      current = "contact";
    } else if (scrollY >= servicesTop) {
      current = "services";
    } else if (scrollY > window.innerHeight * 0.6) {
      current = "work";
    }

    navLinks.forEach((link) => {
      link.classList.toggle("active", link.dataset.nav === current);
    });

    updateActiveChapterHighlight();
  }

  window.addEventListener("scroll", updateActiveNav, { passive: true });
  window.addEventListener("resize", () => {
    resizeCanvas();
    updateUIForProgress(currentProgress);
    updateActiveChapterHighlight();
  });

  // Preload all 110 frames cleanly
  function preloadAllFrames() {
    resizeCanvas();

    const finishPreloader = () => {
      preloaderStatus.textContent = "Ready";
      preloaderPercent.textContent = "100%";
      preloaderBar.style.width = "100%";
      setTimeout(() => preloader.classList.add("is-done"), 200);
      lastRenderedIndex = -1;
      updateUIForProgress(currentProgress);
      updateActiveChapterHighlight();
    };

    for (let i = 1; i <= TOTAL_FRAMES; i++) {
      const img = new Image();
      img.decoding = "async";
      img.src = frameSrc(i);

      const onSettle = () => {
        loadedCount++;
        const pct = Math.round((loadedCount / TOTAL_FRAMES) * 100);
        preloaderBar.style.width = `${pct}%`;
        preloaderPercent.textContent = `${pct}%`;

        if (i === 1 && lastRenderedIndex === -1) {
          drawFrame(0);
          lastRenderedIndex = 0;
        }

        if (loadedCount >= TOTAL_FRAMES) {
          finishPreloader();
        }
      };

      img.onload = onSettle;
      img.onerror = onSettle;
      frames[i - 1] = img;
    }

    setTimeout(() => {
      if (!preloader.classList.contains("is-done")) {
        finishPreloader();
      }
    }, 8000);
  }

  // =========================================================================
  // Procedural 3D-shaded Interactive Tyre Canvas (Drag-to-Rotate + Service Art)
  // =========================================================================
  const TYRE_PROFILES = {
    car: {
      label: "195/55 R16 • High-Tread Car Tyre",
      widthFactor: 0.92,
      treadBlocks: 16,
      rimSpokes: 7,
      sidewallRing: "#e11d2e"
    },
    bike: {
      label: "140/70 R17 • Two-Wheeler Sport Radial",
      widthFactor: 0.64,
      treadBlocks: 20,
      rimSpokes: 5,
      sidewallRing: "#ff3b4d"
    },
    suv: {
      label: "255/65 R18 • 4x4 All-Terrain SUV",
      widthFactor: 1.15,
      treadBlocks: 14,
      rimSpokes: 6,
      sidewallRing: "#e11d2e"
    }
  };

  function renderTyre(targetCanvas, yawRad, profileKey, staticAngle = 0.42) {
    if (!targetCanvas) return;
    const tCtx = targetCanvas.getContext("2d");
    const w = targetCanvas.width;
    const h = targetCanvas.height;
    const cx = w / 2;
    const cy = h / 2 - 4;

    tCtx.clearRect(0, 0, w, h);

    const profile = TYRE_PROFILES[profileKey] || TYRE_PROFILES.car;
    const radiusY = Math.min(w, h) * 0.36;
    const radiusX = radiusY * 0.56;
    const tireDepth = 42 * profile.widthFactor;

    const dir = Math.cos(yawRad) >= 0 ? 1 : -1;
    const frontShift = Math.sin(yawRad) * tireDepth * 0.55;
    const backShift = -frontShift;

    tCtx.save();
    const treadGrad = tCtx.createLinearGradient(cx - radiusX, cy - radiusY, cx + radiusX, cy + radiusY);
    treadGrad.addColorStop(0, "#262830");
    treadGrad.addColorStop(0.5, "#14151a");
    treadGrad.addColorStop(1, "#0b0b0e");

    tCtx.beginPath();
    tCtx.ellipse(cx + backShift, cy, radiusX, radiusY, 0, 0, Math.PI * 2);
    tCtx.fillStyle = treadGrad;
    tCtx.fill();

    tCtx.beginPath();
    tCtx.moveTo(cx + backShift, cy - radiusY);
    tCtx.lineTo(cx + frontShift, cy - radiusY);
    tCtx.ellipse(cx + frontShift, cy, radiusX, radiusY, 0, -Math.PI / 2, Math.PI / 2, false);
    tCtx.lineTo(cx + backShift, cy + radiusY);
    tCtx.ellipse(cx + backShift, cy, radiusX, radiusY, 0, Math.PI / 2, -Math.PI / 2, true);
    tCtx.closePath();
    tCtx.fillStyle = "#191b22";
    tCtx.fill();

    const lugCount = profile.treadBlocks;
    const spin = yawRad * 2.2 + staticAngle;
    for (let i = 0; i < lugCount; i++) {
      const theta = (i / lugCount) * Math.PI * 2 + spin;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      if (cosT < -0.25) continue;

      const py = cy + sinT * radiusY * 0.94;
      const pxStart = cx + backShift + cosT * radiusX * 0.88;
      const pxEnd = cx + frontShift + cosT * radiusX * 0.88;

      tCtx.strokeStyle = `rgba(8, 8, 10, ${0.45 + 0.45 * Math.max(0, cosT)})`;
      tCtx.lineWidth = profileKey === "suv" ? 6 : 4;
      tCtx.beginPath();
      tCtx.moveTo(pxStart, py - 3);
      tCtx.lineTo((pxStart + pxEnd) * 0.5, py + 2);
      tCtx.lineTo(pxEnd, py - 2);
      tCtx.stroke();

      tCtx.strokeStyle = `rgba(255, 255, 255, ${0.08 * Math.max(0, cosT)})`;
      tCtx.lineWidth = 1.2;
      tCtx.beginPath();
      tCtx.moveTo(pxStart, py - 4);
      tCtx.lineTo(pxEnd, py - 3);
      tCtx.stroke();
    }

    const faceX = cx + frontShift;
    const faceGrad = tCtx.createRadialGradient(
      faceX - radiusX * 0.25,
      cy - radiusY * 0.35,
      radiusX * 0.15,
      faceX,
      cy,
      radiusY
    );
    faceGrad.addColorStop(0, "#31333d");
    faceGrad.addColorStop(0.65, "#191a20");
    faceGrad.addColorStop(1, "#0d0d11");

    tCtx.beginPath();
    tCtx.ellipse(faceX, cy, radiusX, radiusY, 0, 0, Math.PI * 2);
    tCtx.fillStyle = faceGrad;
    tCtx.fill();

    tCtx.beginPath();
    tCtx.ellipse(faceX, cy, radiusX * 0.82, radiusY * 0.82, 0, 0, Math.PI * 2);
    tCtx.strokeStyle = profile.sidewallRing;
    tCtx.globalAlpha = 0.36;
    tCtx.lineWidth = 2;
    tCtx.stroke();
    tCtx.globalAlpha = 1;

    const rimRX = radiusX * 0.62;
    const rimRY = radiusY * 0.62;

    tCtx.beginPath();
    tCtx.ellipse(faceX, cy, rimRX, rimRY, 0, 0, Math.PI * 2);
    tCtx.fillStyle = "#0e0f14";
    tCtx.fill();
    tCtx.lineWidth = 2.5;
    tCtx.strokeStyle = "#8d92a3";
    tCtx.stroke();

    const spokes = profile.rimSpokes;
    for (let s = 0; s < spokes; s++) {
      const a = (s / spokes) * Math.PI * 2 + spin * 0.7;
      const sx = faceX + Math.cos(a) * rimRX * 0.92;
      const sy = cy + Math.sin(a) * rimRY * 0.92;

      const spokeGrad = tCtx.createLinearGradient(faceX, cy, sx, sy);
      spokeGrad.addColorStop(0, "#b8bcc9");
      spokeGrad.addColorStop(0.6, "#5d6272");
      spokeGrad.addColorStop(1, "#2a2d36");

      tCtx.beginPath();
      tCtx.moveTo(faceX, cy);
      tCtx.lineTo(sx, sy);
      tCtx.strokeStyle = spokeGrad;
      tCtx.lineWidth = 6.5;
      tCtx.lineCap = "round";
      tCtx.stroke();
    }

    tCtx.beginPath();
    tCtx.ellipse(faceX, cy, rimRX * 0.28, rimRY * 0.28, 0, 0, Math.PI * 2);
    tCtx.fillStyle = "#181a22";
    tCtx.fill();
    tCtx.strokeStyle = dir > 0 ? "#e11d2e" : "#888c99";
    tCtx.lineWidth = 1.6;
    tCtx.stroke();

    tCtx.restore();
  }

  const demoCanvas = document.getElementById("interactive-tyre-canvas");
  const dragZone = document.getElementById("tyre-drag-zone");
  const tyreSpecPill = document.getElementById("tyre-spec-pill");
  const tyreTypeBtns = Array.from(document.querySelectorAll(".tyre-type-btn"));
  const serviceTyreCanvas = document.getElementById("service-tyre-canvas");

  let activeTyreType = "car";
  let tyreYaw = 0.65;
  let tyreTargetYaw = 0.65;
  let isDraggingTyre = false;
  let dragStartX = 0;
  let dragStartYaw = 0;

  if (serviceTyreCanvas) {
    renderTyre(serviceTyreCanvas, -0.58, "suv", 0.3);
  }

  function animateInteractiveTyre() {
    if (!isDraggingTyre) {
      tyreTargetYaw += 0.0028;
    }
    tyreYaw += (tyreTargetYaw - tyreYaw) * 0.16;
    renderTyre(demoCanvas, tyreYaw, activeTyreType);
    requestAnimationFrame(animateInteractiveTyre);
  }

  if (dragZone && demoCanvas) {
    dragZone.addEventListener("pointerdown", (e) => {
      isDraggingTyre = true;
      dragStartX = e.clientX;
      dragStartYaw = tyreTargetYaw;
      dragZone.setPointerCapture(e.pointerId);
    });

    dragZone.addEventListener("pointermove", (e) => {
      if (!isDraggingTyre) return;
      const dx = e.clientX - dragStartX;
      tyreTargetYaw = dragStartYaw + dx * 0.015;
    });

    const releaseDrag = (e) => {
      if (!isDraggingTyre) return;
      isDraggingTyre = false;
      if (dragZone.hasPointerCapture(e.pointerId)) {
        dragZone.releasePointerCapture(e.pointerId);
      }
    };

    dragZone.addEventListener("pointerup", releaseDrag);
    dragZone.addEventListener("pointercancel", releaseDrag);

    dragZone.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft") tyreTargetYaw -= 0.35;
      if (e.key === "ArrowRight") tyreTargetYaw += 0.35;
    });

    tyreTypeBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        activeTyreType = btn.dataset.tyre || "car";
        tyreTypeBtns.forEach((b) => {
          const selected = b === btn;
          b.classList.toggle("active", selected);
          b.setAttribute("aria-selected", String(selected));
        });
        if (tyreSpecPill) {
          tyreSpecPill.textContent = TYRE_PROFILES[activeTyreType].label;
        }
        tyreTargetYaw += 0.75;
      });
    });

    animateInteractiveTyre();
  }

  // Boot sequence
  preloadAllFrames();
  requestAnimationFrame(tick);
})();
