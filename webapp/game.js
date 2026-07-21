// Hardest Game Never Made — 6-level reaction gauntlet for Telegram Mini Apps.
// Vanilla JS port of the "Hardest Game Ever 2" stage-1 spec: RAF loop, canvas
// rendering, Web Audio synth, Telegram haptics + CloudStorage saves.

"use strict";

// ---------------------------------------------------------------------------
// Telegram bridge: haptics, sharing, cloud saves (with graceful fallbacks)
// ---------------------------------------------------------------------------
const tg = window.Telegram ? window.Telegram.WebApp : null;
if (tg) {
  tg.ready();
  tg.expand();
}

function haptic(kind) {
  try {
    if (tg && tg.HapticFeedback) {
      if (kind === "success" || kind === "error" || kind === "warning") {
        tg.HapticFeedback.notificationOccurred(kind);
      } else {
        tg.HapticFeedback.impactOccurred(kind); // light | medium | heavy
      }
    } else if (navigator.vibrate) {
      navigator.vibrate(kind === "error" ? [60, 40, 60] : 15);
    }
  } catch {
    /* haptics are best-effort */
  }
}

const SAVE_KEY = "hgnm-progress-v1";

function cloudSave(json) {
  try {
    localStorage.setItem(SAVE_KEY, json);
  } catch {}
  try {
    if (tg && tg.CloudStorage) tg.CloudStorage.setItem(SAVE_KEY, json, () => {});
  } catch {}
}

function cloudLoad(cb) {
  let local = null;
  try {
    local = localStorage.getItem(SAVE_KEY);
  } catch {}
  try {
    if (tg && tg.CloudStorage) {
      tg.CloudStorage.getItem(SAVE_KEY, (err, value) => cb(!err && value ? value : local));
      return;
    }
  } catch {}
  cb(local);
}

// ---------------------------------------------------------------------------
// Web Audio synth: zero-latency tones instead of audio files
// ---------------------------------------------------------------------------
const audio = {
  ctx: null,
  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === "suspended") this.ctx.resume();
    return this.ctx;
  },
  tone(freq, dur, type = "sine", gain = 0.15, ramp = "exp") {
    const ctx = this.ensure();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    g.gain.setValueAtTime(gain, ctx.currentTime);
    if (ramp === "exp") g.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + dur);
    else g.gain.linearRampToValueAtTime(0.01, ctx.currentTime + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  },
  tap(freq = 600) {
    this.tone(freq, 0.05);
  },
  success() {
    // arpeggio C4 -> E4 -> G4 -> C5
    [261.6, 329.6, 392.0, 523.3].forEach((f, i) =>
      setTimeout(() => this.tone(f, 0.12, "sine", 0.18), i * 90)
    );
  },
  fail() {
    this.tone(110, 0.4, "sawtooth", 0.2, "lin");
  },
};

// ---------------------------------------------------------------------------
// Progression: stars, grades, unlocks, persistence
// ---------------------------------------------------------------------------
const STARS_FOR_STAGE2 = 18;
const GRADE_LETTERS = { 5: "S", 4: "A", 3: "B", 2: "C", 1: "D" };

const progress = {
  scores: {}, // levelId -> { stars, grade, metricText }
  totalStars() {
    return Object.values(this.scores).reduce((s, r) => s + r.stars, 0);
  },
  isUnlocked(id) {
    if (id <= 3) return true;
    const prev = this.scores[id - 1];
    return !!prev && prev.stars >= 1;
  },
  commit(id, stars, metricText) {
    const prev = this.scores[id];
    const better = !prev || stars > prev.stars;
    if (better) {
      this.scores[id] = { stars, grade: GRADE_LETTERS[stars], metricText };
      cloudSave(JSON.stringify(this.scores));
    }
    return better;
  },
  load(done) {
    cloudLoad((json) => {
      if (json) {
        try {
          this.scores = JSON.parse(json) || {};
        } catch {
          this.scores = {};
        }
      }
      done();
    });
  },
};

// stars from a metric via ordered thresholds; lowerIsBetter by default
function gradeFrom(metric, thresholds, lowerIsBetter = true) {
  for (const [bound, stars] of thresholds) {
    if (lowerIsBetter ? metric <= bound : metric >= bound) return stars;
  }
  return 0;
}

// ---------------------------------------------------------------------------
// Canvas + engine plumbing
// ---------------------------------------------------------------------------
const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");
let W = 400;
let H = 600;

function fitCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  W = rect.width;
  H = rect.height;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener("resize", () => {
  if (!screens.play.classList.contains("hidden")) fitCanvas();
});

function drawEmoji(char, x, y, size) {
  ctx.font = `${size}px "Segoe UI Emoji", "Noto Color Emoji", serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(char, x, y);
}

function drawHud(text) {
  ctx.font = '22px "Anton", "Arial Black", sans-serif';
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillStyle = "#111";
  ctx.fillText(text, 14, 12);
}

function drawHudRight(text) {
  ctx.font = '22px "Anton", "Arial Black", sans-serif';
  ctx.textAlign = "right";
  ctx.textBaseline = "top";
  ctx.fillStyle = "#111";
  ctx.fillText(text, W - 14, 12);
}

const rnd = (lo, hi) => lo + Math.random() * (hi - lo);
const rndInt = (lo, hi) => Math.floor(rnd(lo, hi + 1));
const now = () => performance.now();

// ---------------------------------------------------------------------------
// Level definitions
// Each level: { id, name, icon, buttons, instr, goal, start(), tick(dt),
//               draw(), press(i) } — engine supplies win(metric)/lose(reason).
// ---------------------------------------------------------------------------
const LANE_X = () => [W * 0.22, W * 0.5, W * 0.78];

const level1 = {
  id: 1,
  name: "Tickle the Sole",
  icon: "🦶",
  buttons: ["◀ TOES", "HEEL", "ARCH ▶"],
  instr: "Feathers drop toward the foot. Tap the matching button the INSTANT a feather touches!",
  goal: "5 feathers. Early taps fail. React within 0.5s.",
  thresholds: [[150, 5], [220, 4], [300, 3], [400, 2], [500, 1]],
  start() {
    this.results = [];
    this.total = 5;
    this.nextFeather();
  },
  nextFeather() {
    this.lane = rndInt(0, 2);
    this.speed = rnd(200, 400);
    this.y = -30;
    this.contactY = H * 0.66;
    this.phase = "falling"; // falling | window | gap
    this.contactAt = 0;
  },
  tick(dt) {
    if (this.phase === "falling") {
      this.y += this.speed * dt;
      if (this.y >= this.contactY) {
        this.y = this.contactY;
        this.phase = "window";
        this.contactAt = now();
        haptic("light");
      }
    } else if (this.phase === "window") {
      if (now() - this.contactAt > 500) engine.lose("Too slow! The window is half a second.");
    } else if (this.phase === "gap" && now() >= this.gapUntil) {
      if (this.results.length >= this.total) {
        const avg = this.results.reduce((a, b) => a + b, 0) / this.results.length;
        engine.win(avg, `avg reaction ${Math.round(avg)} ms`, this.thresholds);
      } else {
        this.nextFeather();
      }
    }
  },
  press(i) {
    if (this.phase === "window" && i === this.lane) {
      const latency = now() - this.contactAt;
      this.results.push(latency);
      audio.tap(700 + this.results.length * 60);
      haptic("medium");
      this.phase = "gap";
      this.gapUntil = now() + 450;
    } else if (this.phase !== "gap") {
      engine.lose(i === this.lane ? "Too early! Wait for contact." : "Wrong spot on the foot!");
    }
  },
  draw() {
    drawEmoji("🦶", W * 0.5, H * 0.82, Math.min(W, H) * 0.42);
    const zones = ["TOES", "HEEL", "ARCH"];
    LANE_X().forEach((x, i) => {
      ctx.strokeStyle = i === this.lane && this.phase !== "gap" ? "#e8641b" : "rgba(0,0,0,0.25)";
      ctx.lineWidth = 3;
      ctx.strokeRect(x - 34, this.contactY - 10, 68, 40);
      ctx.font = '14px "Anton", sans-serif';
      ctx.fillStyle = "rgba(0,0,0,0.5)";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText(zones[i], x, this.contactY + 34);
    });
    if (this.phase !== "gap") drawEmoji("🪶", LANE_X()[this.lane], this.y, 44);
    drawHud(`FEATHER ${Math.min(this.results.length + 1, this.total)}/${this.total}`);
  },
};

const RPS = ["✊", "✋", "✌️"];
const level2 = {
  id: 2,
  name: "Fast R-P-S",
  icon: "✊",
  buttons: ["✊ ROCK", "✋ PAPER", "✌️ SCISSORS"],
  instr: "10 lightning rounds. Read the order — WIN, LOSE or DRAW against the shown hand.",
  goal: "600 ms per round. One mistake ends it.",
  thresholds: [[3500, 5], [4500, 4], [5500, 3], [6500, 2], [8000, 1]],
  start() {
    this.round = 0;
    this.sum = 0;
    this.phase = "gap";
    this.gapUntil = now() + 500;
  },
  newRound() {
    this.opp = rndInt(0, 2);
    this.rule = ["WIN", "LOSE", "DRAW"][rndInt(0, 2)];
    this.needed =
      this.rule === "WIN" ? (this.opp + 1) % 3 : this.rule === "LOSE" ? (this.opp + 2) % 3 : this.opp;
    this.roundStart = now();
    this.phase = "live";
  },
  tick() {
    if (this.phase === "gap" && now() >= this.gapUntil) {
      if (this.round >= 10) {
        engine.win(this.sum, `total ${(this.sum / 1000).toFixed(2)} s`, this.thresholds);
      } else {
        this.newRound();
      }
    } else if (this.phase === "live" && now() - this.roundStart > 600) {
      engine.lose("Too slow! 600 ms per round.");
    }
  },
  press(i) {
    if (this.phase !== "live") return;
    if (i === this.needed) {
      this.sum += now() - this.roundStart;
      this.round++;
      audio.tap(500 + this.round * 40);
      haptic("light");
      this.phase = "gap";
      this.gapUntil = now() + 320;
    } else {
      engine.lose(`Wrong! You had to ${this.rule} against ${RPS[this.opp]}.`);
    }
  },
  draw() {
    if (this.phase === "live") {
      drawEmoji(RPS[this.opp], W * 0.5, H * 0.3, Math.min(W, H) * 0.3);
      ctx.font = '42px "Luckiest Guy", cursive';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = this.rule === "WIN" ? "#2c7a1e" : this.rule === "LOSE" ? "#cf2f1d" : "#1c5f9e";
      ctx.fillText(this.rule + "!", W * 0.5, H * 0.62);
      const frac = Math.max(0, 1 - (now() - this.roundStart) / 600);
      ctx.fillStyle = frac < 0.3 ? "#cf2f1d" : "#111";
      ctx.fillRect(W * 0.15, H * 0.74, W * 0.7 * frac, 10);
    } else {
      drawEmoji("🫱", W * 0.5, H * 0.42, Math.min(W, H) * 0.25);
    }
    drawHud(`ROUND ${Math.min(this.round + 1, 10)}/10`);
    drawHudRight(`${(this.sum / 1000).toFixed(2)}s`);
  },
};

const level3 = {
  id: 3,
  name: "Egg Catch",
  icon: "🥚",
  buttons: ["◀ LEFT", "MIDDLE", "RIGHT ▶"],
  instr: "Eggs slide down three chutes. Tap a lane while its egg is inside the basket zone.",
  goal: "Catch 15. A dropped egg — or an empty tap — ends it.",
  thresholds: [[8, 5], [15, 4], [25, 3], [35, 2], [50, 1]],
  window: 50, // px around the catch line
  start() {
    this.eggs = [];
    this.offsets = [];
    this.spawned = 0;
    this.totalEggs = 15;
    this.catchY = H * 0.74;
    this.nextSpawn = now() + 600;
  },
  tick(dt) {
    if (this.spawned < this.totalEggs && now() >= this.nextSpawn) {
      this.eggs.push({ lane: rndInt(0, 2), y: -20, speed: rnd(240, 420) });
      this.spawned++;
      this.nextSpawn = now() + rnd(500, 900);
    }
    for (const egg of this.eggs) {
      egg.y += egg.speed * dt;
      if (egg.y > this.catchY + this.window) {
        engine.lose("An egg smashed on the floor!");
        return;
      }
    }
  },
  press(i) {
    let best = null;
    for (const egg of this.eggs) {
      if (egg.lane !== i) continue;
      const off = Math.abs(egg.y - this.catchY);
      if (off <= this.window && (!best || off < Math.abs(best.y - this.catchY))) best = egg;
    }
    if (!best) {
      engine.lose("You grabbed at an empty chute!");
      return;
    }
    this.offsets.push(Math.abs(best.y - this.catchY));
    this.eggs.splice(this.eggs.indexOf(best), 1);
    audio.tap(650);
    haptic("light");
    if (this.offsets.length >= this.totalEggs) {
      const avg = this.offsets.reduce((a, b) => a + b, 0) / this.offsets.length;
      engine.win(avg, `avg offset ${avg.toFixed(1)} px`, this.thresholds);
    }
  },
  draw() {
    LANE_X().forEach((x) => {
      ctx.strokeStyle = "rgba(0,0,0,0.2)";
      ctx.lineWidth = 2;
      ctx.strokeRect(x - 30, 0, 60, H * 0.86);
    });
    ctx.strokeStyle = "#2c7a1e";
    ctx.lineWidth = 3;
    LANE_X().forEach((x) => {
      ctx.strokeRect(x - 34, this.catchY - this.window, 68, this.window * 2);
      drawEmoji("🧺", x, this.catchY + this.window + 24, 36);
    });
    for (const egg of this.eggs) drawEmoji("🥚", LANE_X()[egg.lane], egg.y, 36);
    drawHud(`EGG ${this.offsets.length}/${this.totalEggs}`);
  },
};

const level4 = {
  id: 4,
  name: "Toilet Rush",
  icon: "🚽",
  buttons: ["◀ LEFT LEG", "", "RIGHT LEG ▶"],
  instr: "Sprint up the stairs by alternating LEFT and RIGHT legs. Stop EXACTLY on the toilet step!",
  goal: "Same leg twice = trip. Tapping past the top = overshoot.",
  thresholds: [[2200, 5], [2800, 4], [3500, 3], [4500, 2], [6000, 1]],
  start() {
    this.steps = rndInt(17, 35);
    this.count = 0;
    this.lastSide = -1;
    this.startAt = 0;
    this.phase = "climb"; // climb | grace
  },
  tick() {
    if (this.phase === "grace" && now() >= this.graceUntil) {
      engine.win(this.time, `climbed in ${(this.time / 1000).toFixed(2)} s`, this.thresholds);
    }
  },
  press(i) {
    if (i === 1) return;
    if (this.phase === "grace") {
      engine.lose("Overshot! He stomped right past the toilet.");
      return;
    }
    if (i === this.lastSide) {
      engine.lose("Tripped! Same leg twice.");
      return;
    }
    this.lastSide = i;
    this.count++;
    if (this.count === 1) this.startAt = now();
    audio.tap(300 + (this.count / this.steps) * 500);
    haptic("light");
    if (this.count >= this.steps) {
      this.time = now() - this.startAt;
      this.phase = "grace";
      this.graceUntil = now() + 600;
    }
  },
  draw() {
    const frac = this.count / this.steps;
    const baseY = H * 0.8;
    const topY = H * 0.18;
    for (let s = 0; s <= 6; s++) {
      const y = baseY - ((baseY - topY) * s) / 6;
      ctx.fillStyle = "rgba(0,0,0,0.18)";
      ctx.fillRect(W * 0.2 + s * (W * 0.07), y, W * 0.5 - s * (W * 0.04), 8);
    }
    drawEmoji("🚽", W * 0.72, topY - 24, 52);
    const runnerY = baseY - (baseY - topY) * frac - 26;
    const runnerX = W * 0.3 + W * 0.35 * frac;
    drawEmoji(this.phase === "grace" ? "🧍" : "🏃", runnerX, runnerY, 48);
    drawHud(`STEP ${this.count}/${this.steps}`);
    if (this.count > 0 && this.phase === "climb")
      drawHudRight(`${((now() - this.startAt) / 1000).toFixed(2)}s`);
    if (this.phase === "grace") {
      ctx.font = '30px "Luckiest Guy", cursive';
      ctx.textAlign = "center";
      ctx.fillStyle = "#2c7a1e";
      ctx.fillText("HOLD IT...", W * 0.5, H * 0.5);
    }
  },
};

const level5 = {
  id: 5,
  name: "Slap a Lot",
  icon: "🫲",
  buttons: ["🫲 SLAP", "", "SLAP 🫱"],
  instr: "Wake him up with EXACTLY 37 slaps — alternate left and right hands, fast!",
  goal: "5 seconds on the clock. A 38th slap ruins everything.",
  thresholds: [[2500, 5], [3200, 4], [4000, 3], [4700, 2], [5000, 1]],
  TARGET: 37,
  LIMIT: 5000,
  start() {
    this.count = 0;
    this.lastSide = -1;
    this.startAt = 0;
    this.phase = "slap"; // slap | grace
    this.wobble = 0;
  },
  tick() {
    if (this.phase === "slap" && this.count > 0 && now() - this.startAt > this.LIMIT) {
      engine.lose(`Time! Only ${this.count} of ${this.TARGET} slaps landed.`);
    } else if (this.phase === "grace" && now() >= this.graceUntil) {
      engine.win(this.time, `${this.TARGET} slaps in ${(this.time / 1000).toFixed(2)} s`, this.thresholds);
    }
    this.wobble *= 0.9;
  },
  press(i) {
    if (i === 1) return;
    if (this.phase === "grace") {
      engine.lose("Slap #38! He woke up furious.");
      return;
    }
    if (i === this.lastSide) return; // same hand twice: swing hits air, no count
    this.lastSide = i;
    this.count++;
    if (this.count === 1) this.startAt = now();
    this.wobble = i === 0 ? -1 : 1;
    audio.tap(420 + (this.count % 2) * 90);
    haptic("light");
    if (this.count >= this.TARGET) {
      this.time = now() - this.startAt;
      this.phase = "grace";
      this.graceUntil = now() + 600;
    }
  },
  draw() {
    drawEmoji("😴", W * 0.5 + this.wobble * 14, H * 0.36, Math.min(W, H) * 0.36);
    ctx.font = `${Math.min(W, H) * 0.16}px "Anton", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = this.phase === "grace" ? "#2c7a1e" : "#111";
    ctx.fillText(String(this.count), W * 0.5, H * 0.68);
    ctx.font = '20px "Anton", sans-serif';
    ctx.fillText(`/ ${this.TARGET}`, W * 0.5, H * 0.76);
    if (this.count > 0 && this.phase === "slap") {
      const left = Math.max(0, this.LIMIT - (now() - this.startAt));
      drawHudRight(`${(left / 1000).toFixed(1)}s`);
    }
    if (this.phase === "grace") {
      ctx.font = '28px "Luckiest Guy", cursive';
      ctx.fillStyle = "#2c7a1e";
      ctx.fillText("STOP! DON'T TOUCH!", W * 0.5, H * 0.14);
    }
    drawHud("SLAPS");
  },
};

const level6 = {
  id: 6,
  name: "Snot Bubble",
  icon: "🫧",
  buttons: ["", "POP!", ""],
  instr: "His snot bubble is inflating. Pop it at MAXIMUM size — a moment late and it bursts on its own.",
  goal: "Under 70% is a premature pop. 98%+ is an S.",
  thresholds: [[98, 5], [95, 4], [90, 3], [80, 2], [70, 1]],
  start() {
    this.k = rnd(0.35, 0.65);
    this.t0 = now();
    this.popped = false;
  },
  volume() {
    const t = (now() - this.t0) / 1000;
    return 1 - Math.exp(-this.k * t);
  },
  tick() {
    if (this.volume() >= 0.998) engine.lose("It burst on its own and woke him up!");
  },
  press(i) {
    if (i !== 1 || this.popped) return;
    this.popped = true;
    const acc = this.volume() * 100;
    if (acc < 70) {
      engine.lose(`Popped too early — only ${acc.toFixed(1)}% inflated.`);
    } else {
      audio.tap(880);
      haptic("medium");
      engine.win(acc, `${acc.toFixed(1)}% of max size`, this.thresholds, false);
    }
  },
  draw() {
    drawEmoji("😴", W * 0.38, H * 0.42, Math.min(W, H) * 0.34);
    const v = this.volume();
    const r = 8 + Math.sqrt(v) * Math.min(W, H) * 0.22;
    const bx = W * 0.62;
    const by = H * 0.5;
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(160,220,247,0.65)";
    ctx.fill();
    ctx.strokeStyle = "#5b9fc4";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(bx - r * 0.3, by - r * 0.3, r * 0.15, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,0.8)";
    ctx.fill();
    const frac = v * 100;
    ctx.fillStyle = frac > 90 ? "#cf2f1d" : "#111";
    ctx.fillRect(W * 0.15, H * 0.88, W * 0.7 * v, 10);
    ctx.strokeStyle = "#111";
    ctx.strokeRect(W * 0.15, H * 0.88, W * 0.7, 10);
    drawHud("WAIT FOR MAX...");
  },
};

const LEVELS = [level1, level2, level3, level4, level5, level6];

// ---------------------------------------------------------------------------
// Engine: screens, loop, overlays, dashboard
// ---------------------------------------------------------------------------
const screens = {
  dash: document.getElementById("screen-dash"),
  instr: document.getElementById("screen-instr"),
  play: document.getElementById("screen-play"),
};
const overlays = {
  result: document.getElementById("overlay-result"),
  fail: document.getElementById("overlay-fail"),
  dev: document.getElementById("overlay-dev"),
};

function show(name) {
  for (const [key, el] of Object.entries(screens)) el.classList.toggle("hidden", key !== name);
}
function showOverlay(name) {
  for (const [key, el] of Object.entries(overlays)) el.classList.toggle("hidden", key !== name);
}
function hideOverlays() {
  for (const el of Object.values(overlays)) el.classList.add("hidden");
}

const engine = {
  level: null,
  running: false,
  rafId: 0,
  lastTs: 0,

  openInstructions(level) {
    this.level = level;
    document.getElementById("instr-level").textContent = level.id;
    document.getElementById("instr-name").textContent = level.name;
    document.getElementById("instr-text").textContent = level.instr;
    document.getElementById("instr-goal").textContent = level.goal;
    hideOverlays();
    show("instr");
  },

  begin() {
    const level = this.level;
    for (let i = 0; i < 3; i++) {
      const btn = document.getElementById(`btn-${i}`);
      const label = level.buttons[i];
      btn.classList.toggle("hidden", !label);
      document.getElementById(`lbl-${i}`).textContent = label;
    }
    hideOverlays();
    show("play");
    fitCanvas();
    level.start();
    this.running = true;
    this.lastTs = 0;
    cancelAnimationFrame(this.rafId);
    this.rafId = requestAnimationFrame((ts) => this.frame(ts));
  },

  frame(ts) {
    if (!this.running) return;
    if (!this.lastTs) this.lastTs = ts;
    const dt = Math.min((ts - this.lastTs) / 1000, 0.05);
    this.lastTs = ts;
    this.level.tick(dt);
    if (!this.running) return; // tick may have ended the level
    ctx.clearRect(0, 0, W, H);
    this.level.draw();
    this.rafId = requestAnimationFrame((ts2) => this.frame(ts2));
  },

  press(i) {
    if (this.running) this.level.press(i);
  },

  win(metric, metricText, thresholds, lowerIsBetter = true) {
    this.running = false;
    cancelAnimationFrame(this.rafId);
    const stars = gradeFrom(metric, thresholds, lowerIsBetter);
    if (stars < 1) {
      this.lose(`Cleared, but too sloppy to grade (${metricText}).`);
      return;
    }
    audio.success();
    haptic("success");
    progress.commit(this.level.id, stars, metricText);
    document.getElementById("result-grade").textContent = GRADE_LETTERS[stars];
    document.getElementById("result-grade").dataset.grade = GRADE_LETTERS[stars];
    document.getElementById("result-stars").textContent =
      "★".repeat(stars) + "☆".repeat(5 - stars);
    document.getElementById("result-metric").textContent = metricText;
    const next = LEVELS[this.level.id]; // undefined after level 6
    const nextBtn = document.getElementById("btn-next-level");
    nextBtn.classList.toggle("hidden", !next || !progress.isUnlocked(next.id));
    showOverlay("result");
    renderDashboard();
  },

  lose(reason) {
    this.running = false;
    cancelAnimationFrame(this.rafId);
    audio.fail();
    haptic("error");
    document.getElementById("fail-reason").textContent = reason;
    showOverlay("fail");
  },
};

// ---------------------------------------------------------------------------
// Dashboard rendering
// ---------------------------------------------------------------------------
function renderDashboard() {
  document.getElementById("total-stars").textContent = progress.totalStars();
  document.getElementById("stars-needed").textContent = STARS_FOR_STAGE2;
  const grid = document.getElementById("level-grid");
  grid.innerHTML = "";
  for (const level of LEVELS) {
    const unlocked = progress.isUnlocked(level.id);
    const score = progress.scores[level.id];
    const card = document.createElement("button");
    card.className = "level-card" + (unlocked ? "" : " locked");
    card.innerHTML = `
      <span class="card-icon">${unlocked ? level.icon : "🔒"}</span>
      <span class="card-name">${level.id}. ${level.name}</span>
      <span class="card-stars">${
        score ? "★".repeat(score.stars) + "☆".repeat(5 - score.stars) : "☆☆☆☆☆"
      }</span>
      ${score ? `<span class="card-grade" data-grade="${score.grade}">${score.grade}</span>` : ""}
    `;
    if (unlocked) {
      card.addEventListener("click", () => {
        audio.ensure();
        engine.openInstructions(level);
      });
    }
    grid.appendChild(card);
  }
  const stage2 = document.getElementById("stage2-card");
  stage2.classList.toggle("stage2-ready", progress.totalStars() >= STARS_FOR_STAGE2);
}

// ---------------------------------------------------------------------------
// Input bindings — pointerdown for minimal latency (no click delay)
// ---------------------------------------------------------------------------
for (let i = 0; i < 3; i++) {
  document.getElementById(`btn-${i}`).addEventListener(
    "pointerdown",
    (e) => {
      e.preventDefault();
      engine.press(i);
    },
    { passive: false }
  );
}

document.getElementById("instr-card").addEventListener("pointerdown", () => {
  audio.ensure();
  engine.begin();
});
document.getElementById("btn-retry").addEventListener("click", () => engine.begin());
document.getElementById("btn-replay").addEventListener("click", () => engine.begin());
document.getElementById("btn-next-level").addEventListener("click", () => {
  const next = LEVELS[engine.level.id];
  if (next && progress.isUnlocked(next.id)) engine.openInstructions(next);
});
for (const id of ["btn-menu", "btn-fail-menu"]) {
  document.getElementById(id).addEventListener("click", () => {
    hideOverlays();
    renderDashboard();
    show("dash");
  });
}
document.getElementById("btn-brag").addEventListener("click", () => {
  const score = progress.scores[engine.level.id];
  const text = `I earned an ${score ? score.grade : "?"}-grade on Level ${engine.level.id} (${
    engine.level.name
  }) in the Hardest Game Never Made! Can you beat me?`;
  const url = "https://t.me/share/url?url=" +
    encodeURIComponent(location.href.split("?")[0]) +
    "&text=" + encodeURIComponent(text);
  if (tg) tg.openTelegramLink(url);
  else window.open(url, "_blank");
});
document.getElementById("stage2-card").addEventListener("click", () => {
  document.getElementById("dev-sub").textContent =
    progress.totalStars() >= STARS_FOR_STAGE2
      ? "You earned it... and yet. Stage 2 is still being cooked."
      : `Collect ${STARS_FOR_STAGE2} stars first. Also: it's still being cooked.`;
  showOverlay("dev");
});
document.getElementById("btn-dev-back").addEventListener("click", () => hideOverlays());

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------
progress.load(() => {
  renderDashboard();
  show("dash");
});
