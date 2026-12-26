import { STYLES } from "./config.js";

export const CANVAS_W = 720;
export const CANVAS_H = 540;

function seededRand(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

function hexToRgb(hex) {
  const clean = String(hex || "#333333").replace("#", "").trim();
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
  const intVal = Number.parseInt(full, 16);
  if (!Number.isFinite(intVal)) return [52, 42, 34];
  return [(intVal >> 16) & 255, (intVal >> 8) & 255, intVal & 255];
}

function rgba([r, g, b], a) {
  return `rgba(${r},${g},${b},${clamp(a, 0.02, 1).toFixed(3)})`;
}

function brighten(rgb, delta) {
  return [
    clamp(rgb[0] + delta, 0, 255),
    clamp(rgb[1] + delta, 0, 255),
    clamp(rgb[2] + delta, 0, 255),
  ];
}

/** Generate a reusable woven linen / cold-press paper canvas background. */
export function createPaperTexture(styleId = "oil") {
  const off = document.createElement("canvas");
  off.width = CANVAS_W;
  off.height = CANVAS_H;
  const ctx = off.getContext("2d");
  const baseHex = STYLES[styleId]?.paperBg || "#efe5d2";
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  const rand = seededRand(styleId.charCodeAt(0) * 997 + 41);
  // Subtle woven linen grain
  ctx.lineWidth = 1;
  for (let y = 0; y < CANVAS_H; y += 3) {
    const shade = rand() > 0.5 ? "rgba(90,72,50,0.028)" : "rgba(255,252,245,0.045)";
    ctx.strokeStyle = shade;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(CANVAS_W, y);
    ctx.stroke();
  }
  for (let x = 0; x < CANVAS_W; x += 4) {
    const shade = rand() > 0.5 ? "rgba(90,72,50,0.02)" : "rgba(255,252,245,0.032)";
    ctx.strokeStyle = shade;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, CANVAS_H);
    ctx.stroke();
  }
  // Soft paper speckles
  for (let i = 0; i < 650; i++) {
    ctx.fillStyle = rand() > 0.5 ? "rgba(70,56,40,0.035)" : "rgba(255,255,255,0.05)";
    ctx.fillRect(rand() * CANVAS_W, rand() * CANVAS_H, 1.5, 1.5);
  }
  // Soft studio vignette along inner frame
  const vig = ctx.createRadialGradient(
    CANVAS_W / 2,
    CANVAS_H / 2,
    CANVAS_H * 0.36,
    CANVAS_W / 2,
    CANVAS_H / 2,
    CANVAS_W * 0.65,
  );
  vig.addColorStop(0, "rgba(0,0,0,0)");
  vig.addColorStop(1, "rgba(56,40,24,0.09)");
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  return off;
}

/** Expand stroke points into smooth interpolated canvas-space samples. */
function sampleCurve(points, density = 18) {
  const scaled = points.map(([x, y]) => [x * CANVAS_W, y * CANVAS_H]);
  if (scaled.length === 1) return scaled;
  const out = [];
  for (let i = 0; i < scaled.length - 1; i++) {
    const p0 = scaled[Math.max(0, i - 1)];
    const p1 = scaled[i];
    const p2 = scaled[i + 1];
    const p3 = scaled[Math.min(scaled.length - 1, i + 2)];
    const dist = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const steps = Math.max(4, Math.min(48, Math.ceil(dist / (220 / density))));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const t2 = t * t;
      const t3 = t2 * t;
      // Catmull-Rom spline for fluid hand-drawn gestures
      const x =
        0.5 *
        (2 * p1[0] +
          (-p0[0] + p2[0]) * t +
          (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
          (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
      const y =
        0.5 *
        (2 * p1[1] +
          (-p0[1] + p2[1]) * t +
          (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
          (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
      out.push([x, y]);
    }
  }
  out.push(scaled[scaled.length - 1]);
  return out;
}

/**
 * Draw a single stroke (or partial prefix up to `progress` in 0..1)
 * and return the current brush tip coordinate `[x, y]`.
 */
export function drawStroke(ctx, stroke, styleId, progress = 1, strokeIndex = 0) {
  const p = clamp(progress, 0, 1);
  if (p <= 0) return null;

  const rgb = hexToRgb(stroke.color);
  const rand = seededRand(strokeIndex * 2654435761 + 17);
  const baseSize = clamp(stroke.size, 0.006, 0.34) * CANVAS_H;
  const alpha = clamp(stroke.alpha, 0.08, 1);

  if (stroke.tool === "wash") {
    const cx = stroke.cx * CANVAS_W;
    const cy = stroke.cy * CANVAS_H;
    const rx = Math.max(8, stroke.rx * CANVAS_W * (0.35 + 0.65 * p));
    const ry = Math.max(8, stroke.ry * CANVAS_H * (0.35 + 0.65 * p));
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(stroke.angle || 0);
    const layers = styleId === "watercolor" ? 3 : 2;
    for (let l = 0; l < layers; l++) {
      const grad = ctx.createRadialGradient(
        (rand() - 0.5) * rx * 0.25,
        (rand() - 0.5) * ry * 0.25,
        Math.min(rx, ry) * 0.08,
        0,
        0,
        Math.max(rx, ry) * (0.95 + l * 0.09),
      );
      const layerAlpha = styleId === "watercolor" ? alpha * 0.36 : alpha * 0.58;
      grad.addColorStop(0, rgba(rgb, layerAlpha));
      grad.addColorStop(0.76, rgba(rgb, layerAlpha * 0.72));
      grad.addColorStop(1, rgba(rgb, 0));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx * (1 + l * 0.05), ry * (1 + l * 0.05), 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return [cx + (p - 0.5) * rx * 0.7, cy];
  }

  if (stroke.tool === "oval") {
    const cx = stroke.cx * CANVAS_W;
    const cy = stroke.cy * CANVAS_H;
    const rx = Math.max(3, stroke.rx * CANVAS_W);
    const ry = Math.max(3, stroke.ry * CANVAS_H);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(stroke.angle || 0);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p);
    if (p >= 0.99) {
      ctx.fillStyle = rgba(rgb, styleId === "watercolor" ? alpha * 0.55 : alpha);
      ctx.fill();
      if (styleId === "oil") {
        ctx.strokeStyle = rgba(brighten(rgb, 26), alpha * 0.35);
        ctx.lineWidth = Math.max(1.5, Math.min(rx, ry) * 0.14);
        ctx.beginPath();
        ctx.ellipse(-rx * 0.06, -ry * 0.08, rx * 0.78, ry * 0.72, 0, Math.PI * 1.1, Math.PI * 1.85);
        ctx.stroke();
      } else if (styleId === "watercolor") {
        ctx.strokeStyle = rgba(brighten(rgb, -24), alpha * 0.25);
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = rgba(rgb, alpha * 0.65);
      ctx.lineTo(0, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    const ang = -Math.PI / 2 + Math.PI * 2 * p;
    return [cx + Math.cos(ang) * rx, cy + Math.sin(ang) * ry];
  }

  if (stroke.tool === "dab") {
    const count = Math.max(1, stroke.points.length);
    const drawCount = Math.max(1, Math.ceil(count * p));
    let tip = [stroke.points[0][0] * CANVAS_W, stroke.points[0][1] * CANVAS_H];
    for (let i = 0; i < drawCount; i++) {
      const [px, py] = stroke.points[i];
      const cx = px * CANVAS_W;
      const cy = py * CANVAS_H;
      tip = [cx, cy];
      const r = baseSize * (0.45 + rand() * 0.5);
      const tilt = rand() * Math.PI;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(tilt);
      if (styleId === "charcoal") {
        for (let k = 0; k < 8; k++) {
          ctx.fillStyle = rgba(rgb, alpha * (0.3 + rand() * 0.5));
          ctx.beginPath();
          ctx.arc((rand() - 0.5) * r, (rand() - 0.5) * r, Math.max(1, r * 0.22), 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (styleId === "watercolor") {
        ctx.fillStyle = rgba(rgb, alpha * 0.45);
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 1.15, r * 0.78, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Oil / Ink textured dab with tiny highlight crest
        ctx.fillStyle = rgba(rgb, alpha * 0.9);
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 1.25, r * 0.62, 0, 0, Math.PI * 2);
        ctx.fill();
        if (styleId === "oil") {
          ctx.fillStyle = rgba(brighten(rgb, 34), alpha * 0.35);
          ctx.beginPath();
          ctx.ellipse(-r * 0.2, -r * 0.14, r * 0.7, r * 0.2, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
    return tip;
  }

  // Default: "curve" — smooth organic multi-bristle gesture
  const samples = sampleCurve(stroke.points);
  const stopIdx = Math.max(1, Math.min(samples.length, Math.ceil(samples.length * p)));
  const slice = samples.slice(0, stopIdx);
  if (slice.length < 2) return slice[0];

  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  if (styleId === "oil") {
    // Rich multi-bristle impasto fibers
    const fibers = Math.max(3, Math.min(9, Math.round(baseSize / 4.5)));
    for (let f = 0; f < fibers; f++) {
      const frac = fibers === 1 ? 0 : f / (fibers - 1) - 0.5;
      const offset = frac * baseSize * 0.78;
      const shade = f % 2 === 0 ? brighten(rgb, 14) : brighten(rgb, -12);
      ctx.strokeStyle = rgba(shade, alpha * (0.62 + rand() * 0.28));
      ctx.lineWidth = Math.max(1.5, (baseSize / fibers) * 1.65);
      ctx.beginPath();
      for (let i = 0; i < slice.length; i++) {
        const curr = slice[i];
        const prev = slice[Math.max(0, i - 1)];
        const nx = -(curr[1] - prev[1]);
        const ny = curr[0] - prev[0];
        const nl = Math.hypot(nx, ny) || 1;
        const j = (rand() - 0.5) * 1.4;
        const x = curr[0] + (nx / nl) * (offset + j);
        const y = curr[1] + (ny / nl) * (offset + j);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    // Delicate specular pigment ridge
    ctx.strokeStyle = rgba(brighten(rgb, 42), alpha * 0.28);
    ctx.lineWidth = Math.max(1, baseSize * 0.16);
    ctx.beginPath();
    slice.forEach(([x, y], i) => {
      if (i === 0) ctx.moveTo(x - 1, y - 1.5);
      else ctx.lineTo(x - 1, y - 1.5);
    });
    ctx.stroke();
  } else if (styleId === "watercolor") {
    // Soft wet outer bleed + translucent inner pass
    ctx.strokeStyle = rgba(rgb, alpha * 0.22);
    ctx.lineWidth = baseSize * 1.42;
    ctx.beginPath();
    slice.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.stroke();

    ctx.strokeStyle = rgba(rgb, alpha * 0.42);
    ctx.lineWidth = baseSize * 0.92;
    ctx.beginPath();
    slice.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.stroke();
  } else if (styleId === "charcoal") {
    // Dry dusty tooth strokes
    const grain = Math.max(4, Math.min(18, Math.round(baseSize * 0.9)));
    for (let i = 0; i < slice.length; i++) {
      const [x, y] = slice[i];
      for (let g = 0; g < grain; g++) {
        const ang = rand() * Math.PI * 2;
        const rad = rand() * baseSize * 0.52;
        ctx.fillStyle = rgba(rgb, alpha * (0.14 + rand() * 0.36));
        ctx.fillRect(x + Math.cos(ang) * rad, y + Math.sin(ang) * rad, 1.8, 1.8);
      }
    }
  } else {
    // Brush Ink: tapered calligraphic line
    for (let i = 1; i < slice.length; i++) {
      const t = i / Math.max(1, samples.length - 1);
      const taper = Math.sin(Math.min(1, t * 1.05) * Math.PI * 0.9 + 0.15);
      ctx.strokeStyle = rgba(rgb, alpha);
      ctx.lineWidth = Math.max(1.2, baseSize * (0.35 + 0.8 * taper));
      ctx.beginPath();
      ctx.moveTo(slice[i - 1][0], slice[i - 1][1]);
      ctx.lineTo(slice[i][0], slice[i][1]);
      ctx.stroke();
    }
  }

  ctx.restore();
  return slice[slice.length - 1];
}

/** Draw the animated wooden paintbrush cursor hovering over the live stroke tip. */
export function drawBrushCursor(ctx, tip, colorHex) {
  if (!tip) return;
  const [x, y] = tip;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.68);

  // Soft shadow
  ctx.fillStyle = "rgba(28, 18, 10, 0.22)";
  ctx.beginPath();
  ctx.ellipse(26, 8, 30, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Dipped bristle tip
  ctx.fillStyle = colorHex || "#c85230";
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(9, -6, 17, -4);
  ctx.lineTo(17, 4);
  ctx.quadraticCurveTo(9, 6, 0, 0);
  ctx.closePath();
  ctx.fill();

  // Brushed brass ferrule
  ctx.fillStyle = "#c8a962";
  ctx.fillRect(16, -4.5, 13, 9);
  ctx.fillStyle = "#efe0b4";
  ctx.fillRect(16, -3, 13, 2);

  // Turned walnut handle
  const wood = ctx.createLinearGradient(29, -5, 29, 5);
  wood.addColorStop(0, "#754c2e");
  wood.addColorStop(0.45, "#a67048");
  wood.addColorStop(1, "#4c2f1b");
  ctx.fillStyle = wood;
  ctx.beginPath();
  ctx.moveTo(29, -4.5);
  ctx.lineTo(86, -2.5);
  ctx.quadraticCurveTo(92, 0, 86, 2.5);
  ctx.lineTo(29, 4.5);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

/** Render strokes [0..upToCount) cleanly onto a canvas using cached paper background. */
export function renderCanvasState(canvas, paperCanvas, strokes, styleId, upToFloat, showBrush = false) {
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.drawImage(paperCanvas, 0, 0);

  const whole = Math.floor(upToFloat);
  const partial = upToFloat - whole;
  let lastTip = null;
  let lastColor = "#c85230";

  for (let i = 0; i < Math.min(whole, strokes.length); i++) {
    lastTip = drawStroke(ctx, strokes[i], styleId, 1, i);
    lastColor = strokes[i].color;
  }
  if (partial > 0.005 && whole < strokes.length) {
    lastTip = drawStroke(ctx, strokes[whole], styleId, partial, whole);
    lastColor = strokes[whole].color;
  }
  if (showBrush && lastTip) {
    drawBrushCursor(ctx, lastTip, lastColor);
  }
}
