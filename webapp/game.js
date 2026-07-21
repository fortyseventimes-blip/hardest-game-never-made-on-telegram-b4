// Silly Sleepy Boy — balance the boy's head, don't let him face-plant into the soup.
const tg = window.Telegram ? window.Telegram.WebApp : null;
if (tg) {
  tg.ready();
  tg.expand();
}

// ---- Stage difficulty ----
// gravity: how strongly the head falls once off-center (inverted pendulum)
// noise:   random sleepy wobbles pushing the head around
// impulse: how much one tap counter-tilts
// time:    seconds to survive
const STAGES = [
  { time: 10, gravity: 2.4, noise: 0.9, impulse: 1.5 },
  { time: 13, gravity: 3.0, noise: 1.3, impulse: 1.4 },
  { time: 16, gravity: 3.8, noise: 1.8, impulse: 1.3 },
];

const FAIL_ANGLE = 1.05; // rad (~60 deg) — past this the head is gone
const MAX_OMEGA = 4.5;

const screens = {
  title: document.getElementById("screen-title"),
  stage: document.getElementById("screen-stage"),
  instruction: document.getElementById("screen-instruction"),
  play: document.getElementById("screen-play"),
};
const overlays = {
  fail: document.getElementById("overlay-fail"),
  clear: document.getElementById("overlay-clear"),
  deal: document.getElementById("overlay-deal"),
  dev: document.getElementById("overlay-dev"),
  dealer: document.getElementById("overlay-dealer"),
};

const headEl = document.getElementById("head");
const sceneEl = document.getElementById("scene");
const timerEl = document.getElementById("timer");

const state = {
  stage: 1,
  phase: "title", // title | intro | instruction | playing | failing | done
  theta: 0, // head angle, rad; positive = tilting right
  omega: 0, // angular velocity
  timeLeft: 0,
  lastTs: 0,
  rafId: 0,
  levelsPlayed: 0, // levels reached this game (the "hand" you were dealt)
};

// ---- Best score (levels played in one game) ----
const BEST_KEY = "ssb-best-levels";

function getBest() {
  try {
    return Number(localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}

function recordLevel(n) {
  state.levelsPlayed = Math.max(state.levelsPlayed, n);
  try {
    if (state.levelsPlayed > getBest()) {
      localStorage.setItem(BEST_KEY, String(state.levelsPlayed));
    }
  } catch {
    // storage unavailable (private mode etc.) — best just isn't persisted
  }
}

function show(name) {
  for (const [key, el] of Object.entries(screens)) {
    el.classList.toggle("hidden", key !== name);
  }
}

function showOverlay(name) {
  for (const [key, el] of Object.entries(overlays)) {
    el.classList.toggle("hidden", key !== name);
  }
}

function hideOverlays() {
  for (const el of Object.values(overlays)) el.classList.add("hidden");
}

function setStageNumbers(n) {
  for (const id of ["stage-number", "stage-number-instr", "stage-number-corner"]) {
    document.getElementById(id).textContent = n;
  }
  document.getElementById("instr-seconds").textContent = STAGES[n - 1].time;
}

function renderHead() {
  const deg = (state.theta * 180) / Math.PI;
  headEl.setAttribute("transform", `rotate(${deg.toFixed(2)} 200 310)`);
}

// ---- Flow ----
function gotoStageIntro(stage) {
  state.stage = stage;
  recordLevel(stage);
  state.phase = "intro";
  setStageNumbers(stage);
  hideOverlays();
  show("stage");
  setTimeout(() => {
    state.phase = "instruction";
    show("instruction");
  }, 1200);
}

function beginStage() {
  const cfg = STAGES[state.stage - 1];
  state.phase = "playing";
  state.theta = (Math.random() < 0.5 ? -1 : 1) * 0.06;
  state.omega = 0;
  state.timeLeft = cfg.time;
  timerEl.classList.remove("low");
  hideOverlays();
  renderHead();
  updateTimer();
  show("play");
  state.lastTs = 0;
  cancelAnimationFrame(state.rafId);
  state.rafId = requestAnimationFrame(tick);
}

function updateTimer() {
  timerEl.textContent = Math.max(0, state.timeLeft).toFixed(1);
  timerEl.classList.toggle("low", state.timeLeft <= 3 && state.timeLeft > 0);
}

function tick(ts) {
  if (state.phase !== "playing" && state.phase !== "failing") return;
  if (!state.lastTs) state.lastTs = ts;
  const dt = Math.min((ts - state.lastTs) / 1000, 0.05);
  state.lastTs = ts;

  const cfg = STAGES[state.stage - 1];

  if (state.phase === "playing") {
    // inverted pendulum: the further off-center, the harder it falls
    state.omega += cfg.gravity * Math.sin(state.theta) * dt;
    // sleepy wobble: occasional random shoves
    if (Math.random() < dt * 2.2) {
      state.omega += (Math.random() - 0.5) * cfg.noise;
    }
    // mild damping so it stays controllable
    state.omega *= 1 - 0.12 * dt;
    state.omega = Math.max(-MAX_OMEGA, Math.min(MAX_OMEGA, state.omega));
    state.theta += state.omega * dt;

    state.timeLeft -= dt;
    updateTimer();

    if (state.timeLeft <= 0) {
      stageClear();
      return;
    }
    if (Math.abs(state.theta) > FAIL_ANGLE) {
      startFail();
    }
  } else {
    // failing: head keeps crashing down toward the soup
    const dir = state.theta >= 0 ? 1 : -1;
    state.omega += 7 * dir * dt;
    state.theta += state.omega * dt;
    if (Math.abs(state.theta) >= 1.55) {
      state.theta = 1.55 * dir;
      renderHead();
      failLanded();
      return;
    }
  }

  renderHead();
  state.rafId = requestAnimationFrame(tick);
}

function startFail() {
  state.phase = "failing";
  sceneEl.classList.add("shake");
  if (tg && tg.HapticFeedback) tg.HapticFeedback.notificationOccurred("error");
}

function failLanded() {
  state.phase = "done";
  setTimeout(() => {
    sceneEl.classList.remove("shake");
    showOverlay("fail");
  }, 500);
}

function stageClear() {
  state.phase = "done";
  cancelAnimationFrame(state.rafId);
  if (tg && tg.HapticFeedback) tg.HapticFeedback.notificationOccurred("success");
  if (state.stage >= STAGES.length) {
    showOverlay("deal");
  } else {
    showOverlay("clear");
  }
}

// ---- Input ----
function tap(dir) {
  if (state.phase !== "playing") return;
  const cfg = STAGES[state.stage - 1];
  state.omega += dir * cfg.impulse;
  if (tg && tg.HapticFeedback) tg.HapticFeedback.impactOccurred("light");
}

function bindTap(el, handler) {
  el.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    handler();
  });
}

bindTap(document.getElementById("btn-left"), () => tap(-1));
bindTap(document.getElementById("btn-right"), () => tap(1));

document.getElementById("btn-start").addEventListener("click", () => {
  state.levelsPlayed = 0;
  gotoStageIntro(1);
});
document.querySelector(".instr-card").addEventListener("click", () => {
  if (state.phase === "instruction") beginStage();
});
document.getElementById("btn-retry").addEventListener("click", () => {
  gotoStageIntro(state.stage);
});
document.getElementById("btn-next").addEventListener("click", () => {
  gotoStageIntro(state.stage + 1);
});
document.getElementById("btn-hit").addEventListener("click", () => {
  // "Deal" level 4 — it doesn't exist yet, but it counts as played
  recordLevel(STAGES.length + 1);
  showOverlay("dev");
});
document.getElementById("btn-dev-back").addEventListener("click", () => {
  showOverlay("deal");
});
document.getElementById("btn-stop").addEventListener("click", () => {
  document.getElementById("score-current").textContent = state.levelsPlayed;
  document.getElementById("score-best").textContent = getBest();
  showOverlay("dealer");
});
document.getElementById("btn-again").addEventListener("click", () => {
  hideOverlays();
  show("title");
  state.phase = "title";
});

show("title");
