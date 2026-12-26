import { generatePaintingStage } from "./api.js";
import { CANVAS_H, CANVAS_W, createPaperTexture, renderCanvasState } from "./brush.js";
import {
  APP_KEY,
  DEFAULT_DUEL_MODEL,
  DEFAULT_MODEL,
  GUESS_PROMPTS,
  MODELS,
  STAGE_DEFS,
  STUDIO_PROMPTS,
  STYLES,
} from "./config.js";

const state = {
  apiKey: null,
  mode: "studio", // studio | guess | duel
  styleId: "oil",
  modelA: DEFAULT_MODEL,
  modelB: DEFAULT_DUEL_MODEL,
  speed: 1,
  playing: false,
  rafId: null,
  lastFrameMs: 0,
  calls: 0,
  cost: 0,

  // Primary easel (Studio & Guess)
  subject: "",
  title: "",
  strokesA: [],
  cursorA: 0,
  paperA: null,
  journal: [],
  failedStageA: null,

  // Duel easel B
  strokesB: [],
  cursorB: 0,
  paperB: null,
  costA: 0,
  costB: 0,
  failedStageB: null,

  // Guess mode
  guessTarget: null,
  guessSolved: false,
  guessRevealed: false,
  guessAttempts: 0,
};

const $ = (id) => document.getElementById(id);

const els = {
  connect: $("polli-connect"),
  styleStrip: $("style-strip"),
  modelASelect: $("model-a-select"),
  modelBSelect: $("model-b-select"),
  duelPickerWrap: $("duel-picker-wrap"),
  costText: $("cost-text"),
  alertBar: $("alert-bar"),
  alertText: $("alert-text"),
  alertClose: $("alert-close"),

  promptRow: $("prompt-row"),
  promptInput: $("prompt-input"),
  promptChips: $("prompt-chips"),
  paintBtn: $("paint-btn"),
  authBanner: $("auth-banner"),

  easelGrid: $("easel-grid"),
  canvasA: $("canvas-a"),
  canvasB: $("canvas-b"),
  easelBWrap: $("easel-b-wrap"),
  easelALabel: $("easel-a-label"),
  easelBLabel: $("easel-b-label"),
  easelAStats: $("easel-a-stats"),
  easelBStats: $("easel-b-stats"),
  paintingTitle: $("painting-title"),
  retryBarA: $("retry-bar-a"),
  retryBtnA: $("retry-btn-a"),
  retryBarB: $("retry-bar-b"),
  retryBtnB: $("retry-btn-b"),

  playPauseBtn: $("play-pause-btn"),
  scrubber: $("scrubber"),
  strokeCounter: $("stroke-counter"),
  pngBtn: $("png-btn"),
  webmBtn: $("webm-btn"),

  journalPanel: $("journal-panel"),
  journalList: $("journal-list"),
  stagePills: $("stage-pills"),

  guessPanel: $("guess-panel"),
  guessClue: $("guess-clue"),
  guessForm: $("guess-form"),
  guessInput: $("guess-input"),
  guessFeedback: $("guess-feedback"),
  giveUpBtn: $("give-up-btn"),
};

function showAlert(msg) {
  els.alertText.textContent = msg;
  els.alertBar.hidden = false;
}

function hideAlert() {
  els.alertBar.hidden = true;
}

function recordUsage({ calls = 0, cost = 0 }) {
  state.calls += calls;
  state.cost += cost;
  els.costText.textContent = `${state.calls} ${state.calls === 1 ? "call" : "calls"} · $${state.cost.toFixed(4)}`;
}

function promptConnect() {
  els.connect?.scrollIntoView({ behavior: "smooth", block: "center" });
  const btn = els.connect?.querySelector("button");
  if (btn) btn.click();
  else showAlert("Connect your Pollinations account in the top right to start painting.");
}

function initCanvases() {
  for (const c of [els.canvasA, els.canvasB]) {
    c.width = CANVAS_W;
    c.height = CANVAS_H;
  }
  state.paperA = createPaperTexture(state.styleId);
  state.paperB = createPaperTexture(state.styleId);
  renderFrame();
}

function renderFrame() {
  const showBrushA = state.playing && state.cursorA < state.strokesA.length;
  renderCanvasState(els.canvasA, state.paperA, state.strokesA, state.styleId, state.cursorA, showBrushA);

  if (state.mode === "duel") {
    const showBrushB = state.playing && state.cursorB < state.strokesB.length;
    renderCanvasState(els.canvasB, state.paperB, state.strokesB, state.styleId, state.cursorB, showBrushB);
    els.easelAStats.textContent = `${Math.floor(state.cursorA)} / ${state.strokesA.length} strokes · $${state.costA.toFixed(4)}`;
    els.easelBStats.textContent = `${Math.floor(state.cursorB)} / ${state.strokesB.length} strokes · $${state.costB.toFixed(4)}`;
  } else {
    els.easelAStats.textContent = `${Math.floor(state.cursorA)} / ${state.strokesA.length} strokes`;
  }

  const maxTotal =
    state.mode === "duel"
      ? Math.max(state.strokesA.length, state.strokesB.length)
      : state.strokesA.length;
  els.scrubber.max = String(Math.max(1, maxTotal));
  const cur =
    state.mode === "duel" ? Math.max(state.cursorA, state.cursorB) : state.cursorA;
  els.scrubber.value = String(Math.min(maxTotal, Math.floor(cur)));
  els.strokeCounter.textContent = `${Math.floor(cur)} / ${maxTotal}`;
  els.playPauseBtn.textContent = state.playing ? "Pause" : "Play";
}

function tick(now) {
  if (!state.playing) return;
  if (!state.lastFrameMs) state.lastFrameMs = now;
  const dt = Math.min(0.08, (now - state.lastFrameMs) / 1000);
  state.lastFrameMs = now;

  // ~3.6 strokes per second at 1× speed (smooth enough to enjoy every bristle pass)
  const step = dt * 3.6 * state.speed;
  let advancing = false;

  if (state.cursorA < state.strokesA.length) {
    state.cursorA = Math.min(state.strokesA.length, state.cursorA + step);
    advancing = true;
  }
  if (state.mode === "duel" && state.cursorB < state.strokesB.length) {
    state.cursorB = Math.min(state.strokesB.length, state.cursorB + step);
    advancing = true;
  }

  renderFrame();
  if (advancing) {
    state.rafId = requestAnimationFrame(tick);
  } else {
    state.playing = false;
    state.rafId = null;
    state.lastFrameMs = 0;
    renderFrame();
  }
}

function ensurePlaying() {
  if (state.playing) return;
  state.playing = true;
  state.lastFrameMs = 0;
  state.rafId = requestAnimationFrame(tick);
}

function stopPlayback() {
  state.playing = false;
  if (state.rafId !== null) {
    cancelAnimationFrame(state.rafId);
    state.rafId = null;
  }
  state.lastFrameMs = 0;
  renderFrame();
}

function addJournalEntry(stageNum, stageName, text, isError = false) {
  state.journal.push({ stageNum, stageName, text, isError });
  els.journalList.innerHTML = "";
  for (const item of state.journal) {
    const li = document.createElement("li");
    li.className = item.isError ? "journal-item is-error" : "journal-item";
    const tag = document.createElement("span");
    tag.className = "journal-tag";
    tag.textContent = `L${item.stageNum} · ${item.stageName}`;
    const p = document.createElement("p");
    p.textContent = item.text;
    li.appendChild(tag);
    li.appendChild(p);
    els.journalList.appendChild(li);
  }
}

function setStagePill(stageNum, status) {
  const pill = els.stagePills.querySelector(`[data-stage="${stageNum}"]`);
  if (!pill) return;
  pill.className = `stage-pill is-${status}`;
}

function summarizeStrokeAnchors(strokes) {
  const f = (n) => Number(n).toFixed(2);
  return strokes
    .slice(-26)
    .map((s) => {
      if (s.tool === "wash" || s.tool === "oval") {
        return `${s.tool}${s.color}@(${f(s.cx)},${f(s.cy)} r=${f(s.rx)}x${f(s.ry)})`;
      }
      const first = s.points[0];
      const last = s.points[s.points.length - 1];
      return `${s.tool}${s.color}@[${f(first[0])},${f(first[1])}->${f(last[0])},${f(last[1])}]`;
    })
    .join("; ");
}

async function runSinglePainter(easel, subject, modelId, startStage = 1) {
  const isB = easel === "B";
  const hideName = state.mode === "guess" && !state.guessSolved && !state.guessRevealed;
  const strokes = isB ? state.strokesB : state.strokesA;
  let priorSummary =
    strokes.length > 0
      ? `${strokes.length} strokes already painted at: ${summarizeStrokeAnchors(strokes)}`
      : "";

  if (isB) {
    state.failedStageB = null;
    els.retryBarB.hidden = true;
  } else {
    state.failedStageA = null;
    els.retryBarA.hidden = true;
  }

  for (let s = startStage; s <= 3; s++) {
    if (!isB) setStagePill(s, "painting");
    try {
      const res = await generatePaintingStage({
        apiKey: state.apiKey,
        model: modelId,
        subject,
        styleId: state.styleId,
        stageNumber: s,
        priorSummary,
        hideSubjectName: hideName,
        onUsage: recordUsage,
      });
      if (isB) {
        state.costB += res.cost;
        state.strokesB.push(...res.strokes);
      } else {
        state.costA += res.cost;
        state.strokesA.push(...res.strokes);
        if (res.title && !hideName) {
          state.title = res.title;
          els.paintingTitle.textContent = `“${res.title}”`;
        }
        addJournalEntry(s, res.stageName, res.note);
        setStagePill(s, "done");
      }
      const currentStrokes = isB ? state.strokesB : state.strokesA;
      priorSummary = `${currentStrokes.length} strokes completed. Last layer: ${res.note}\nExact placed anchors: ${summarizeStrokeAnchors(currentStrokes)}`;
      ensurePlaying();
      renderFrame();
    } catch (err) {
      if (isB) {
        state.failedStageB = s;
        els.retryBarB.hidden = false;
        els.retryBtnB.textContent = `Retry ${MODELS[modelId]?.label || modelId} Stage ${s}`;
      } else {
        state.failedStageA = s;
        setStagePill(s, "error");
        addJournalEntry(s, STAGE_DEFS[s - 1].name, err.message, true);
        els.retryBarA.hidden = false;
        els.retryBtnA.textContent = `Retry Stage ${s}`;
      }
      showAlert(err.message || `Stage ${s} failed.`);
      return;
    }
  }
}

async function startNewPainting() {
  hideAlert();
  if (!state.apiKey) {
    promptConnect();
    return;
  }

  let subject = "";
  if (state.mode === "guess") {
    const pick = GUESS_PROMPTS[Math.floor(Math.random() * GUESS_PROMPTS.length)];
    state.guessTarget = pick;
    state.guessSolved = false;
    state.guessRevealed = false;
    state.guessAttempts = 0;
    subject = pick.word;
    els.guessClue.textContent = `Clue: ${pick.clue}`;
    els.guessFeedback.textContent = "Watch the brush strokes and guess early for a higher score!";
    els.guessFeedback.className = "guess-feedback";
    els.guessInput.value = "";
    els.guessInput.disabled = false;
    els.giveUpBtn.disabled = false;
    els.paintingTitle.textContent = "Mystery Canvas";
  } else {
    subject = els.promptInput.value.trim();
    if (subject.length < 3) {
      showAlert("Describe a scene or object for the painter first.");
      els.promptInput.focus();
      return;
    }
    els.paintingTitle.textContent = subject;
  }

  stopPlayback();
  state.subject = subject;
  state.title = "";
  state.strokesA = [];
  state.strokesB = [];
  state.cursorA = 0;
  state.cursorB = 0;
  state.costA = 0;
  state.costB = 0;
  state.journal = [];
  state.paperA = createPaperTexture(state.styleId);
  state.paperB = createPaperTexture(state.styleId);
  els.journalList.textContent = "";
  [1, 2, 3].forEach((n) => setStagePill(n, "idle"));
  els.easelALabel.textContent = MODELS[state.modelA]?.label || state.modelA;
  els.easelBLabel.textContent = MODELS[state.modelB]?.label || state.modelB;
  renderFrame();

  els.paintBtn.disabled = true;
  try {
    if (state.mode === "duel") {
      await Promise.all([
        runSinglePainter("A", subject, state.modelA, 1),
        runSinglePainter("B", subject, state.modelB, 1),
      ]);
    } else {
      await runSinglePainter("A", subject, state.modelA, 1);
    }
  } finally {
    els.paintBtn.disabled = false;
  }
}

function handleGuessSubmit(event) {
  event.preventDefault();
  if (!state.guessTarget || state.guessSolved || state.guessRevealed) return;
  const raw = els.guessInput.value.trim().toLowerCase();
  if (!raw) return;
  state.guessAttempts += 1;
  const accepted = [state.guessTarget.word, ...(state.guessTarget.aliases || [])].map((s) =>
    s.toLowerCase(),
  );
  const hit = accepted.some((ans) => raw === ans || raw.includes(ans) || ans.includes(raw) && raw.length >= 4);
  if (hit) {
    state.guessSolved = true;
    const seen = Math.max(1, Math.floor(state.cursorA));
    const total = Math.max(seen, state.strokesA.length);
    const score = Math.max(10, Math.round((1 - seen / (total + 12)) * 100));
    els.paintingTitle.textContent = `Solved: ${state.guessTarget.word}`;
    els.guessFeedback.textContent = `Nailed it! "${state.guessTarget.word}" in ${seen} strokes — Score ${score}/100!`;
    els.guessFeedback.className = "guess-feedback is-win";
    els.guessInput.disabled = true;
    els.giveUpBtn.disabled = true;
  } else {
    els.guessFeedback.textContent = `Not "${raw}" (attempt ${state.guessAttempts}). Keep watching!`;
    els.guessFeedback.className = "guess-feedback is-miss";
    els.guessInput.value = "";
  }
}

async function exportTimelapseWebM() {
  if (state.strokesA.length === 0) {
    showAlert("Paint a canvas first before exporting a timelapse.");
    return;
  }
  if (typeof MediaRecorder === "undefined" || !els.canvasA.captureStream) {
    showAlert("Your browser does not support WebM timelapse export. Use Save PNG instead.");
    return;
  }
  stopPlayback();
  els.webmBtn.disabled = true;
  els.webmBtn.textContent = "Recording…";
  try {
    const stream = els.canvasA.captureStream(30);
    const mime = MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
      ? "video/webm;codecs=vp9"
      : "video/webm";
    const recorder = new MediaRecorder(stream, { mimeType: mime });
    const chunks = [];
    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };
    const stopped = new Promise((resolve) => {
      recorder.onstop = resolve;
    });
    recorder.start();

    const total = state.strokesA.length;
    const frames = Math.min(180, Math.max(45, total * 3));
    for (let f = 0; f <= frames; f++) {
      const progress = (f / frames) * total;
      renderCanvasState(els.canvasA, state.paperA, state.strokesA, state.styleId, progress, f < frames);
      await new Promise((r) => setTimeout(r, 24));
    }
    renderCanvasState(els.canvasA, state.paperA, state.strokesA, state.styleId, total, false);
    recorder.stop();
    await stopped;

    const blob = new Blob(chunks, { type: "video/webm" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `wet-easel-${Date.now()}.webm`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  } catch (err) {
    showAlert(err.message || "Could not record timelapse WebM.");
  } finally {
    els.webmBtn.disabled = false;
    els.webmBtn.textContent = "Export WebM";
    renderFrame();
  }
}

function setMode(mode) {
  state.mode = mode;
  stopPlayback();
  document.querySelectorAll(".mode-tab").forEach((b) => {
    b.classList.toggle("active", b.dataset.mode === mode);
  });
  els.easelBWrap.hidden = mode !== "duel";
  els.easelGrid.classList.toggle("is-duel", mode === "duel");
  els.duelPickerWrap.hidden = mode !== "duel";
  els.promptRow.hidden = false;
  els.promptInput.hidden = mode === "guess";
  els.promptChips.hidden = mode === "guess";
  els.guessPanel.hidden = mode !== "guess";
  els.journalPanel.hidden = mode === "duel";
  els.paintBtn.textContent =
    mode === "guess" ? "START MYSTERY CANVAS →" : mode === "duel" ? "START MODEL DUEL →" : "PAINT LIVE →";
  renderFrame();
}

function syncConnect() {
  state.apiKey = els.connect?.apiKey || null;
  els.authBanner.hidden = Boolean(state.apiKey);
}

function init() {
  if (APP_KEY && els.connect) {
    els.connect.setAttribute("app-key", APP_KEY);
  }
  initCanvases();

  // Prompt chips
  els.promptInput.value = STUDIO_PROMPTS[0];
  for (const text of STUDIO_PROMPTS) {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "prompt-chip";
    chip.textContent = text;
    chip.addEventListener("click", () => {
      els.promptInput.value = text;
    });
    els.promptChips.appendChild(chip);
  }

  // Style selector
  for (const style of Object.values(STYLES)) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `style-chip${style.id === state.styleId ? " active" : ""}`;
    btn.dataset.style = style.id;
    btn.textContent = style.label;
    btn.addEventListener("click", () => {
      state.styleId = style.id;
      document.querySelectorAll(".style-chip").forEach((b) => b.classList.toggle("active", b === btn));
      state.paperA = createPaperTexture(style.id);
      state.paperB = createPaperTexture(style.id);
      renderFrame();
    });
    els.styleStrip.appendChild(btn);
  }

  document.querySelectorAll(".mode-tab").forEach((btn) => {
    btn.addEventListener("click", () => setMode(btn.dataset.mode));
  });

  document.querySelectorAll(".speed-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.speed = Number(btn.dataset.speed);
      document.querySelectorAll(".speed-btn").forEach((b) => b.classList.toggle("active", b === btn));
    });
  });

  els.modelASelect.addEventListener("change", () => {
    state.modelA = els.modelASelect.value;
    els.easelALabel.textContent = MODELS[state.modelA]?.label || state.modelA;
  });
  els.modelBSelect.addEventListener("change", () => {
    state.modelB = els.modelBSelect.value;
    els.easelBLabel.textContent = MODELS[state.modelB]?.label || state.modelB;
  });

  els.paintBtn.addEventListener("click", startNewPainting);
  els.alertClose.addEventListener("click", hideAlert);

  els.playPauseBtn.addEventListener("click", () => {
    if (state.playing) {
      stopPlayback();
      return;
    }
    const maxTotal =
      state.mode === "duel"
        ? Math.max(state.strokesA.length, state.strokesB.length)
        : state.strokesA.length;
    if (maxTotal === 0) return;
    if (state.cursorA >= state.strokesA.length && (state.mode !== "duel" || state.cursorB >= state.strokesB.length)) {
      state.cursorA = 0;
      state.cursorB = 0;
    }
    ensurePlaying();
  });

  els.scrubber.addEventListener("input", () => {
    stopPlayback();
    const val = Number(els.scrubber.value);
    state.cursorA = Math.min(state.strokesA.length, val);
    state.cursorB = Math.min(state.strokesB.length, val);
    renderFrame();
  });

  els.pngBtn.addEventListener("click", () => {
    if (state.strokesA.length === 0) return;
    renderCanvasState(els.canvasA, state.paperA, state.strokesA, state.styleId, state.strokesA.length, false);
    const url = els.canvasA.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = `wet-easel-${Date.now()}.png`;
    a.click();
    renderFrame();
  });

  els.webmBtn.addEventListener("click", exportTimelapseWebM);

  els.retryBtnA.addEventListener("click", () => {
    if (state.failedStageA) runSinglePainter("A", state.subject, state.modelA, state.failedStageA);
  });
  els.retryBtnB.addEventListener("click", () => {
    if (state.failedStageB) runSinglePainter("B", state.subject, state.modelB, state.failedStageB);
  });

  els.guessForm.addEventListener("submit", handleGuessSubmit);
  els.giveUpBtn.addEventListener("click", () => {
    if (!state.guessTarget) return;
    state.guessRevealed = true;
    els.paintingTitle.textContent = `Revealed: ${state.guessTarget.word}`;
    els.guessFeedback.textContent = `The secret subject was "${state.guessTarget.word}". Watch it finish!`;
    els.guessInput.disabled = true;
    els.giveUpBtn.disabled = true;
  });

  if (els.connect) {
    els.connect.addEventListener("change", syncConnect);
    customElements.whenDefined("polli-connect").then(syncConnect);
    setTimeout(syncConnect, 250);
  }
}

init();
