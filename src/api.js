import { MODELS, STAGE_DEFS, STYLES } from "./config.js";

const API_URL = "https://gen.pollinations.ai/v1/chat/completions";
const VALID_TOOLS = new Set(["wash", "curve", "oval", "dab"]);

function estimateCost(model, usage) {
  const pricing = MODELS[model] || MODELS["openai/gpt-6-luna"];
  const promptTokens = Number(usage?.prompt_tokens || 0);
  const completionTokens = Number(usage?.completion_tokens || 0);
  return (
    (promptTokens / 1_000_000) * pricing.inputPerMillion +
    (completionTokens / 1_000_000) * pricing.outputPerMillion
  );
}

function extractJsonObject(raw) {
  if (typeof raw !== "string") {
    throw new Error("The painter returned an empty response. Please retry this stage.");
  }
  let cleaned = raw.trim();
  if (cleaned.startsWith("```")) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  }
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start >= 0 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }
    throw new Error("Could not parse the painter's brushwork JSON. Please retry this stage.");
  }
}

function validUnit(n, min = -0.05, max = 1.05) {
  const num = Number(n);
  return Number.isFinite(num) ? Math.max(min, Math.min(max, num)) : null;
}

function normalizeColor(raw) {
  if (typeof raw !== "string") return null;
  const s = raw.trim();
  if (/^#[0-9a-f]{6}$/i.test(s)) return s.toLowerCase();
  if (/^#[0-9a-f]{3}$/i.test(s)) return s.toLowerCase();
  return null;
}

/**
 * Strictly validate each model-authored brushstroke. Invalid strokes are rejected;
 * if fewer than 4 valid strokes survive, throw so the UI offers a real Retry button
 * (never fabricates a canned painting).
 */
export function validateStrokes(rawList, stageNumber) {
  if (!Array.isArray(rawList) || rawList.length === 0) {
    throw new Error(`Stage ${stageNumber} returned no brushstrokes. Click Retry Stage.`);
  }
  const clean = [];
  for (const s of rawList) {
    if (!s || typeof s !== "object") continue;
    const rawTool = String(s.tool || s.shape || "").toLowerCase();
    if (!VALID_TOOLS.has(rawTool)) continue;
    const tool = rawTool;
    const color = normalizeColor(s.color);
    const size = Number(s.size);
    const alpha = s.alpha === undefined ? 0.85 : Number(s.alpha);
    if (!color || !Number.isFinite(size) || size <= 0 || !Number.isFinite(alpha)) continue;

    if (tool === "wash" || tool === "oval") {
      const cx = validUnit(s.cx);
      const cy = validUnit(s.cy);
      const rx = validUnit(s.rx, 0.01, 0.9);
      const ry = validUnit(s.ry, 0.01, 0.9);
      if (cx === null || cy === null || rx === null || ry === null) continue;
      clean.push({
        stage: stageNumber,
        tool,
        color,
        size: Math.max(0.01, Math.min(0.32, size)),
        alpha: Math.max(0.1, Math.min(1, alpha)),
        cx,
        cy,
        rx,
        ry,
        angle: Number.isFinite(Number(s.angle)) ? Number(s.angle) : 0,
      });
    } else {
      if (!Array.isArray(s.points) || s.points.length < (tool === "curve" ? 2 : 1)) continue;
      const pts = [];
      for (const pair of s.points.slice(0, 12)) {
        if (!Array.isArray(pair) || pair.length < 2) continue;
        const x = validUnit(pair[0]);
        const y = validUnit(pair[1]);
        if (x !== null && y !== null) pts.push([x, y]);
      }
      if (pts.length < (tool === "curve" ? 2 : 1)) continue;
      clean.push({
        stage: stageNumber,
        tool,
        color,
        size: Math.max(0.006, Math.min(0.24, size)),
        alpha: Math.max(0.12, Math.min(1, alpha)),
        points: pts,
      });
    }
  }
  if (clean.length < 4) {
    throw new Error(`Stage ${stageNumber} returned too few valid strokes (${clean.length}). Click Retry Stage.`);
  }
  return clean;
}

export async function generatePaintingStage({
  apiKey,
  model,
  subject,
  styleId,
  stageNumber,
  priorSummary = "",
  hideSubjectName = false,
  onUsage,
}) {
  if (!apiKey) {
    const err = new Error("Connect your Pollinations account first.");
    err.code = "NOT_CONNECTED";
    throw err;
  }

  const stageDef = STAGE_DEFS[stageNumber - 1];
  const styleDef = STYLES[styleId] || STYLES.oil;

  const systemPrompt = `You are a master painter working on a normalized canvas (x from 0.0 left to 1.0 right, y from 0.0 top to 1.0 bottom).
Medium: ${styleDef.label} (${styleDef.hint}).
You output ONLY valid JSON containing real vector brushstrokes that build a recognizable, gallery-worthy painting.

Allowed stroke shapes:
1. {"tool":"wash","color":"#RRGGBB","cx":0.5,"cy":0.3,"rx":0.6,"ry":0.35,"angle":0,"size":0.12,"alpha":0.75}
2. {"tool":"oval","color":"#RRGGBB","cx":0.5,"cy":0.5,"rx":0.12,"ry":0.16,"angle":0,"size":0.04,"alpha":0.95}
3. {"tool":"curve","color":"#RRGGBB","points":[[0.2,0.8],[0.5,0.4],[0.8,0.75]],"size":0.045,"alpha":0.92}
4. {"tool":"dab","color":"#RRGGBB","points":[[0.3,0.4],[0.34,0.38],[0.38,0.42]],"size":0.025,"alpha":0.9}

Rules:
- Use harmonious, rich painter palettes (hex #RRGGBB only). Never leave the canvas blank.
- Coordinates MUST be between 0.0 and 1.0.
- When prior layers are listed with coordinates, paint forms and highlights directly ON TOP of those exact (x,y) anchors — never draw a second copy of the subject beside the first one.
- Keep foreground water/grass/cloud curves wide, sweeping, and painterly rather than random squiggles.
- ${hideSubjectName ? "Keep your \"note\" completely spoiler-free — never say the subject name!" : "Write a vivid 1-sentence artist studio note describing this layer."}`;

  const userPrompt = `Subject to paint: "${subject}"
Medium: ${styleDef.label}
Current stage: ${stageNumber}/3 — ${stageDef.name}
Goal: ${stageDef.goal}
${priorSummary ? `Already painted: ${priorSummary}` : "The canvas is currently bare linen."}

Return STRICT JSON matching:
{
  ${stageNumber === 3 && !hideSubjectName ? '"title": "short poetic artwork title (2-5 words)",' : ""}
  "note": "1 vivid sentence describing what you are painting in this layer",
  "strokes": [ ... ]
}`;

  const response = await fetch(API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      response_format: { type: "json_object" },
      max_completion_tokens: 3600,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
    }),
  });

  if (!response.ok) {
    let message = `Painting API error (${response.status})`;
    if (response.status === 401 || response.status === 403) {
      message = "Session expired or lacks text access. Reconnect Pollinations.";
    } else if (response.status === 402) {
      message = "Quest credit or budget exhausted on this key. Adjust budget or reconnect.";
    } else {
      try {
        const body = await response.json();
        const detail = body?.error?.message || body?.message;
        if (typeof detail === "string" && detail.trim()) message = detail.trim();
      } catch {
        // Keep status message.
      }
    }
    const err = new Error(message);
    err.status = response.status;
    throw err;
  }

  const payload = await response.json();
  const cost = estimateCost(model, payload?.usage);
  if (typeof onUsage === "function") {
    onUsage({ calls: 1, cost });
  }
  const content = payload?.choices?.[0]?.message?.content;
  const rawText = Array.isArray(content)
    ? content.map((part) => part?.text || "").join("")
    : content;
  const parsed = extractJsonObject(rawText);
  const strokes = validateStrokes(parsed?.strokes, stageNumber);

  return {
    stage: stageNumber,
    stageName: stageDef.name,
    title: typeof parsed?.title === "string" ? parsed.title.trim().slice(0, 64) : "",
    note:
      typeof parsed?.note === "string" && parsed.note.trim()
        ? parsed.note.trim().slice(0, 200)
        : `Layer ${stageNumber}: ${stageDef.name}`,
    strokes,
    cost,
  };
}
