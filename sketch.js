// ============================================================================
// TURBO STRIKE  –  v4
// 1v1 Arena Soccer  |  works with p5.js 1.x AND 2.x
//
// WHAT'S NEW IN v4
//  * SHOOT (SPACE) FIXED FOR GOOD
//      Root cause: p5.js 2.x removed numeric key codes from keyIsDown() (so
//      keyIsDown(32) for Space and keyIsDown(87) for W silently return false) and
//      changed mouseButton into an object. v4 reads the keyboard and mouse
//      directly from the browser (KeyboardEvent.code / PointerEvent), so input
//      works identically on every p5 version.
//      Extra shoot polish: a tap now gives a decent shot, the kick can be
//      triggered even while dashing/stunned, a green ring shows when the ball is
//      in kick range, and on-screen hints explain why a kick didn't happen.
//  * BRAND-NEW INTERACTIVE TUTORIAL (8 steps, learn-by-doing, one skill at a time)
//      Move -> Take the ball -> Shoot -> Score -> Dash -> Chip -> Tackle -> Super
//      Glowing world markers, step checklist, instant feedback, skip step/skip
//      all, passive training opponent, no rewards farming, free practice after.
//  * Countdown runs on the real clock, shaders pre-warmed, stadium cached
//  * Real instant replays, quality setting, FPS counter (F3), procedural music
//  * Lifetime stats, achievements that match their descriptions
// ============================================================================

const W = 960, H = 560;
const PITCH_W = 1120, PITCH_D = 680;
const GOAL_W = 190, GOAL_H = 78, GOAL_DEPTH = 56;
const GRAVITY = 0.42;
const KICKOFF_DISTANCE = 260;
const KICKOFF_SPEED = 5.2;
const GAME_NAME = "TURBO STRIKE";
const SAVE_KEY = "turboStrike_v2";

let gameState = "TITLE";
let gameMode = "CLASSIC";
let difficulty = "ROOKIE";
let stadiumTheme = 0;
let careerOpponent = 0;
let isCareer = false;
let isTutorial = false;

const MODES = [
  { id: "CLASSIC", label: "CLASSIC 75s", desc: "Most goals in 75 seconds" },
  { id: "FIRST5",  label: "FIRST TO 5",  desc: "Race to 5 goals" },
  { id: "GOLDEN",  label: "GOLDEN GOAL", desc: "First goal wins (2 min cap)" },
  { id: "CAREER",  label: "CAREER MODE", desc: "Beat 4 unique opponents" }
];

const DIFFS = {
  ROOKIE: { spd: 3.4, dash: 0.04, tackle: 0.03, acc: 0.32, range: 310 },
  PRO:    { spd: 4.4, dash: 0.010, tackle: 0.07, acc: 0.17, range: 390 },
  LEGEND: { spd: 5.3, dash: 0.020, tackle: 0.12, acc: 0.07, range: 460 }
};

const THEMES = [
  { name: "Neon Night",  sky: [14, 20, 34],  grass1: [38, 148, 72], grass2: [32, 132, 64], ambient: [145, 155, 180], rain: false },
  { name: "Sunny Arena", sky: [85, 175, 245], grass1: [52, 178, 82], grass2: [44, 162, 72], ambient: [195, 205, 215], rain: false },
  { name: "Sunset Cup",  sky: [65, 32, 68],  grass1: [45, 145, 75], grass2: [38, 128, 65], ambient: [185, 145, 155], rain: false },
  { name: "Rain Storm",  sky: [30, 40, 55],  grass1: [35, 110, 60], grass2: [28, 95, 52], ambient: [120, 140, 160], rain: true }
];

const ARENA_PALETTES = [
  { primary: [30, 225, 255], secondary: [255, 65, 190], dark: [12, 23, 42] },
  { primary: [255, 218, 80], secondary: [55, 205, 255], dark: [24, 48, 54] },
  { primary: [255, 120, 65], secondary: [255, 70, 165], dark: [38, 22, 48] },
  { primary: [95, 185, 255], secondary: [175, 105, 255], dark: [16, 29, 48] }
];

const JERSEYS = [
  { name: "Royal Blue",   main: [30, 115, 255], trim: [255, 255, 255] },
  { name: "Cyber Cyan",   main: [0, 210, 230],  trim: [15, 25, 45] },
  { name: "Emerald",      main: [25, 195, 95],  trim: [255, 240, 80] },
  { name: "Ultra Violet", main: [145, 55, 245], trim: [255, 215, 0] },
  { name: "Solar Gold",   main: [240, 175, 20], trim: [20, 25, 35] }
];

const HAT_NAMES  = ["None", "Sport Cap", "Royal Crown", "Pro Headset", "Viking Helm", "Ninja Band"];
const HAT_PRICES = [0, 0, 150, 200, 300, 250];

const BALL_SKINS = [
  { name: "Classic",  col: [250, 250, 250] },
  { name: "Neon",     col: [0, 255, 200] },
  { name: "Fire",     col: [255, 120, 30] },
  { name: "Gold",     col: [255, 210, 50] }
];

const CAREER_OPPONENTS = [
  { name: "BLAZE",   style: "speedster", jersey: [255, 90, 40],  hat: 1, spd: 5.8, dash: 0.025, tackle: 0.08, acc: 0.22, range: 380, desc: "Lightning fast, loves to dash" },
  { name: "TITAN",   style: "tank",      jersey: [80, 80, 100],  hat: 4, spd: 3.8, dash: 0.006, tackle: 0.18, acc: 0.15, range: 420, desc: "Heavy hitter, aggressive tackles" },
  { name: "SNIPER",  style: "sniper",    jersey: [40, 180, 90],  hat: 3, spd: 4.2, dash: 0.01,  tackle: 0.05, acc: 0.04, range: 520, desc: "Deadly accurate long shots" },
  { name: "MIRAGE",  style: "trickster", jersey: [180, 50, 220], hat: 5, spd: 4.6, dash: 0.015, tackle: 0.10, acc: 0.12, range: 400, desc: "Chip specialist & decoys" }
];

// Keys are stored as KeyboardEvent.code strings (layout independent, p5-version independent)
const DEFAULT_KEYS = {
  up: "KeyW", down: "KeyS", left: "KeyA", right: "KeyD",
  shoot: "Space", dash: "KeyF", tackle: "KeyC", chip: "KeyE", super: "KeyR"
};

// ---------- SAVE DATA ----------
let coins = 500, xp = 0, playerLevel = 1;
let stats = { speed: 1, power: 1, control: 1 };
let unlockedHats = [true, true, false, false, false, false];
let selectedHat = 1;
let jerseyIdx = 0;
let ballSkinIdx = 0;
let unlockedBalls = [true, false, false, false];
let achievements = {};
let dailyChallenge = { id: "", progress: 0, target: 0, completed: false, text: "", date: "" };
let careerProgress = 0;
let counters = { chipGoals: 0, steals: 0 };
let record = { matches: 0, wins: 0, streak: 0, best: 0, goals: 0 };
let settings = {
  sfxVol: 0.7,
  musicVol: 0.35,
  musicOn: true,
  shake: true,
  quality: "HIGH",
  showFps: false,
  keys: Object.assign({}, DEFAULT_KEYS)
};

// runtime
let me, cpu, players = [], ball;
let particles = [], pickups = [], crowdList = [], rainDrops = [], trails = [];
let matchTime = 75, goalTimer = 0, pickupTimer = 500;
let lastScorer = "", comboCount = 0;
let matchStats = { goals: 0, tackles: 0, skills: 0, chips: 0, coinsEarned: 0, conceded: 0 };
let scoreBlue = 0, scoreRed = 0;
let camX = 0, camY = -280, camZ = 420, lookX = 0, lookY = 0, lookZ = 0;
let cameraMode = "ACTION", screenShake = 0, slowMo = 0;
let toastMessage = "", toastTimer = 0;
let hintText = "", hintTimer = 0;
let fadeAlpha = 255, fadeTarget = 0, fadeSpeed = 16, nextState = null;
let ui, ballTexture, uiButtons = [], mouseCaptured = false;
let audioCtx = null, musicGain = null, musicTimer = null, musicStep = 0, crowdBuffer = null;
let bumperWalls = [];
let megaGoalTimer = 0;
let magnetTimer = 0;
let cloneDecoy = null;
let titleCamAngle = 0;
let replayData = [];
let recordingReplay = false;
let countdownStart = -1;
let countdownMs = 3000;
let kickoffActive = false;
let lastTickN = -1;
let goFlashUntil = 0;
let hiddenAt = 0;
let replayIdx = 0, replayQueued = false;
let prewarmed = false;
let geoGround = null, geoBleach = null, geoArena = null, geoCrowd = [], geoKey = "";
let stadiumDisplay = null;
let fpsSmooth = 60;

// ---- v4: native input state (does not depend on p5's key/mouse system) ----
let canvasEl = null;
const held = {};            // KeyboardEvent.code -> true while held
let mx = -1, my = -1;       // pointer position in canvas (0..W, 0..H) coordinates
let mouseLeft = false;      // left button / touch held

// ============================================================================
// NATIVE INPUT LAYER
// ============================================================================
function isDown(code) { return !!held[code]; }

function keyLabel(code) {
  if (!code) return "?";
  if (code === "Space") return "SPACE";
  if (code.indexOf("Key") === 0) return code.slice(3);
  if (code.indexOf("Arrow") === 0) return code.slice(5).toUpperCase();
  return code.toUpperCase();
}
function kl(name) { return keyLabel(settings.keys[name]); }

function normalizeCode(e) {
  if (e.code) return e.code;
  if (e.key === " ") return "Space";
  if (e.key && e.key.length === 1) return "Key" + e.key.toUpperCase();
  return e.key || "";
}

function setPointer(e) {
  if (!canvasEl) return;
  let r = canvasEl.getBoundingClientRect();
  if (r.width <= 0 || r.height <= 0) return;
  mx = (e.clientX - r.left) * (W / r.width);
  my = (e.clientY - r.top) * (H / r.height);
}

function installInput() {
  window.addEventListener("keydown", e => {
    let code = normalizeCode(e);
    if (code === "Space" || code.indexOf("Arrow") === 0 || code === "F3") e.preventDefault();
    held[code] = true;
    if (e.repeat) return;
    handleKeyPress(code);
  });
  window.addEventListener("keyup", e => {
    held[normalizeCode(e)] = false;
  });
  const releaseAll = () => {
    for (let k in held) held[k] = false;
    mouseLeft = false;
    mouseCaptured = false;
  };
  window.addEventListener("blur", () => {
    releaseAll();
    if (gameState === "PLAYING") gameState = "PAUSED";
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      hiddenAt = millis();
      releaseAll();
    } else if (hiddenAt > 0) {
      if (countdownStart > 0) countdownStart += millis() - hiddenAt;
      hiddenAt = 0;
    }
  });

  canvasEl.addEventListener("pointermove", setPointer);
  canvasEl.addEventListener("pointerdown", e => {
    setPointer(e);
    canvasEl.focus();
    handlePointerDown(e.button);
  });
  window.addEventListener("pointerup", e => {
    if (e.button === 0) mouseLeft = false;
    mouseCaptured = false;
  });
  window.addEventListener("pointercancel", () => { mouseLeft = false; mouseCaptured = false; });
}

function handlePointerDown(button) {
  if (button === 0) mouseLeft = true;

  if (gameState === "TITLE") {
    mouseCaptured = true;
    try { ensureAudio(); } catch (e) {}
    transitionTo("MENU");
    playSFX("click");
    return;
  }
  if (gameState === "REPLAY") {
    mouseCaptured = true;
    afterGoal();
    return;
  }

  mouseCaptured = false;
  for (let b of uiButtons) {
    if (mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) {
      mouseCaptured = true;
      playSFX("click");
      b.onClick();
      return;
    }
  }
  if (gameState === "PLAYING" && button === 2) me.startTackle();
}

function handleKeyPress(code) {
  if (gameState === "TITLE") {
    try { ensureAudio(); } catch (e) {}
    transitionTo("MENU");
    playSFX("click");
    return;
  }
  if (code === "F3") {
    settings.showFps = !settings.showFps;
    saveGame();
    return;
  }
  if (gameState === "REPLAY") {
    if (code === "Space" || code === "Enter" || code === "Escape") afterGoal();
    return;
  }
  if (gameState === "PLAYING") {
    let k = settings.keys;
    if (code === k.dash) me.startDash();
    if (code === k.tackle || code === "KeyX") me.startTackle();
    if (code === k.chip) me.kickBall("chip", true);
    if ((code === k.super || code === "KeyQ")) {
      if (me.hype >= 100) me.kickBall("super", true);
      else showHint("HYPE METER NOT FULL YET – KEEP DRIBBLING, SHOOTING & STEALING");
    }
    if (code === "KeyV") cameraMode = cameraMode === "ACTION" ? "BROADCAST" : "ACTION";
    if (code === "KeyP" || code === "Escape") gameState = "PAUSED";
  } else if (gameState === "PAUSED") {
    if (code === "KeyP" || code === "Escape") gameState = "PLAYING";
  }
}

// ============================================================================
// SETUP
// ============================================================================
function setup() {
  pixelDensity(1);
  frameRate(60);
  let cnv = createCanvas(W, H, WEBGL);
  canvasEl = cnv.elt;
  canvasEl.setAttribute("tabindex", "0");
  canvasEl.addEventListener("contextmenu", e => e.preventDefault());
  canvasEl.style.touchAction = "none";
  canvasEl.focus();

  ui = createGraphics(W, H);
  ui.pixelDensity(1);

  stadiumDisplay = createGraphics(512, 192);
  stadiumDisplay.pixelDensity(1);

  ballTexture = createGraphics(128, 64);
  ballTexture.pixelDensity(1);
  makeBallTexture();

  loadGame();
  generateCrowd();
  resetKickoff();
  initDailyChallenge();
  initRain();
  paintStadiumDisplay();
  gameState = "TITLE";
  fadeAlpha = 0;

  installInput();
}

function makeBallTexture() {
  ballTexture.background(250);
  ballTexture.noStroke();
  ballTexture.fill(30);
  for (let x = 16; x < 128; x += 32) {
    for (let y = 16; y < 64; y += 32) {
      ballTexture.ellipse(x, y, 17, 17);
      ballTexture.ellipse(x + 16, y + 16, 14, 14);
    }
  }
}

function prewarmShaders() {
  push();
  translate(0, 4000, 0);
  noStroke();
  fill(255, 255, 255, 200); box(1);
  emissiveMaterial(255, 80, 20); box(1);
  push(); texture(ballTexture); sphere(1, 6, 4); pop();
  stroke(255); strokeWeight(2); line(0, 0, 0, 1, 1, 1);
  pop();
}

// ============================================================================
// SAVE / LOAD
// ============================================================================
function saveGame() {
  const data = {
    coins, xp, playerLevel, stats, unlockedHats, selectedHat, jerseyIdx,
    ballSkinIdx, unlockedBalls, achievements, dailyChallenge, careerProgress,
    settings, counters, record
  };
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(data)); } catch (e) {}
}

function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return;
    const d = JSON.parse(raw);
    coins = d.coins ?? 500;
    xp = d.xp ?? 0;
    playerLevel = d.playerLevel ?? 1;
    stats = d.stats || stats;
    unlockedHats = d.unlockedHats || unlockedHats;
    selectedHat = d.selectedHat ?? 1;
    jerseyIdx = d.jerseyIdx ?? 0;
    ballSkinIdx = d.ballSkinIdx ?? 0;
    unlockedBalls = d.unlockedBalls || unlockedBalls;
    achievements = d.achievements || {};
    dailyChallenge = d.dailyChallenge || dailyChallenge;
    careerProgress = d.careerProgress ?? 0;
    counters = Object.assign(counters, d.counters || {});
    record = Object.assign(record, d.record || {});
    settings = Object.assign(settings, d.settings || {});
    // Older saves stored numeric key codes that no longer work everywhere – always reset keys.
    settings.keys = Object.assign({}, DEFAULT_KEYS);
  } catch (e) {}
}

// ============================================================================
// AUDIO
// ============================================================================
function ensureAudio() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    musicGain = audioCtx.createGain();
    musicGain.gain.value = settings.musicOn ? settings.musicVol : 0;
    musicGain.connect(audioCtx.destination);
    let size = Math.floor(audioCtx.sampleRate * 1.2);
    crowdBuffer = audioCtx.createBuffer(1, size, audioCtx.sampleRate);
    let data = crowdBuffer.getChannelData(0);
    for (let i = 0; i < size; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (size * 0.4));
    }
  }
  if (audioCtx.state === "suspended") audioCtx.resume();
}

function playSFX(type) {
  if (settings.sfxVol <= 0) return;
  try {
    ensureAudio();
    let t = audioCtx.currentTime;
    let o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.connect(g); g.connect(audioCtx.destination);
    g.gain.value = settings.sfxVol;
    const env = (v, d) => {
      g.gain.setValueAtTime(v * settings.sfxVol, t);
      g.gain.exponentialRampToValueAtTime(0.01, t + d);
      o.start(t); o.stop(t + d);
    };
    if (type === "kick") {
      o.type = "triangle";
      o.frequency.setValueAtTime(170, t);
      o.frequency.exponentialRampToValueAtTime(45, t + 0.14);
      env(0.35, 0.14);
    } else if (type === "super") {
      o.type = "sawtooth";
      o.frequency.setValueAtTime(340, t);
      o.frequency.exponentialRampToValueAtTime(55, t + 0.4);
      env(0.4, 0.4);
    } else if (type === "goal") {
      o.type = "square";
      [440, 554, 659, 880, 1100].forEach((f, i) => o.frequency.setValueAtTime(f, t + i * 0.09));
      env(0.28, 0.7);
      setTimeout(() => playCrowdRoar(0.6), 100);
    } else if (type === "whistle") {
      o.type = "sine";
      o.frequency.setValueAtTime(2800, t);
      o.frequency.linearRampToValueAtTime(3100, t + 0.1);
      o.frequency.linearRampToValueAtTime(2750, t + 0.25);
      env(0.15, 0.28);
    } else if (type === "click") {
      o.type = "sine";
      o.frequency.setValueAtTime(600, t);
      o.frequency.exponentialRampToValueAtTime(900, t + 0.06);
      env(0.15, 0.06);
    } else if (type === "dash") {
      o.type = "sawtooth";
      o.frequency.setValueAtTime(200, t);
      o.frequency.exponentialRampToValueAtTime(700, t + 0.12);
      env(0.12, 0.14);
    } else if (type === "pickup") {
      o.type = "sine";
      o.frequency.setValueAtTime(500, t);
      o.frequency.exponentialRampToValueAtTime(1300, t + 0.18);
      env(0.2, 0.2);
    } else if (type === "tick") {
      o.type = "square";
      o.frequency.setValueAtTime(520, t);
      env(0.1, 0.08);
    } else if (type === "go") {
      o.type = "square";
      o.frequency.setValueAtTime(780, t);
      o.frequency.linearRampToValueAtTime(1040, t + 0.18);
      env(0.14, 0.25);
    } else if (type === "achievement") {
      o.type = "sine";
      [523, 659, 784, 1046].forEach((f, i) => o.frequency.setValueAtTime(f, t + i * 0.12));
      env(0.25, 0.6);
    } else if (type === "nope") {
      o.type = "square";
      o.frequency.setValueAtTime(180, t);
      o.frequency.exponentialRampToValueAtTime(110, t + 0.1);
      env(0.08, 0.1);
    }
  } catch (e) {}
}

function playCrowdRoar(intensity = 0.4) {
  if (settings.sfxVol <= 0) return;
  try {
    ensureAudio();
    if (!crowdBuffer) return;
    let t = audioCtx.currentTime;
    let src = audioCtx.createBufferSource();
    src.buffer = crowdBuffer;
    let g = audioCtx.createGain();
    g.gain.setValueAtTime(intensity * settings.sfxVol, t);
    g.gain.exponentialRampToValueAtTime(0.01, t + 1.1);
    src.connect(g); g.connect(audioCtx.destination);
    src.start(t);
  } catch (e) {}
}

const MUSIC_BASS = [55, 55, 82.4, 55, 65.4, 65.4, 98, 73.4];
const MUSIC_ARP  = [220, 261.6, 329.6, 261.6, 196, 246.9, 293.7, 246.9];

function musicTick() {
  if (!audioCtx || !settings.musicOn || !musicGain) return;
  try {
    let t = audioCtx.currentTime;
    let f = MUSIC_BASS[musicStep % MUSIC_BASS.length];
    let o = audioCtx.createOscillator(), g = audioCtx.createGain();
    let lp = audioCtx.createBiquadFilter();
    lp.type = "lowpass"; lp.frequency.value = 420;
    o.type = "sawtooth"; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.5, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    o.connect(lp); lp.connect(g); g.connect(musicGain);
    o.start(t); o.stop(t + 0.24);
    if (musicStep % 2 === 1) {
      let o2 = audioCtx.createOscillator(), g2 = audioCtx.createGain();
      o2.type = "square"; o2.frequency.value = MUSIC_ARP[(musicStep >> 1) % MUSIC_ARP.length];
      g2.gain.setValueAtTime(0.0001, t);
      g2.gain.exponentialRampToValueAtTime(0.12, t + 0.01);
      g2.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      o2.connect(g2); g2.connect(musicGain);
      o2.start(t); o2.stop(t + 0.2);
    }
    musicStep++;
  } catch (e) {}
}

function startMusic() {
  if (!settings.musicOn || musicTimer) return;
  try {
    ensureAudio();
    musicStep = 0;
    musicTimer = setInterval(musicTick, 240);
  } catch (e) {}
}

function stopMusic() {
  if (musicTimer) {
    clearInterval(musicTimer);
    musicTimer = null;
  }
}

function setMusicVolume(v) {
  if (musicGain) musicGain.gain.value = settings.musicOn ? v : 0;
}

// ============================================================================
// HELPERS
// ============================================================================
function lerpAngle(a, b, t) {
  let d = ((b - a + PI) % TWO_PI + TWO_PI) % TWO_PI - PI;
  return a + d * t;
}

function generateCrowd() {
  crowdList = [];
  let pal = ARENA_PALETTES[stadiumTheme];
  let cols = [[50, 140, 255], [240, 60, 60], [255, 210, 50], [80, 220, 120], [200, 90, 255], [255, 255, 255], pal.primary, pal.secondary];
  for (let side of [-1, 1]) {
    for (let tier = 0; tier < 4; tier++) {
      for (let x = -PITCH_W / 2 - 40; x <= PITCH_W / 2 + 40; x += 36) {
        if (random() > 0.18) {
          crowdList.push({
            x: x + random(-6, 6),
            y: -28 - tier * 24,
            z: side * (PITCH_D / 2 + 55 + tier * 32),
            tier,
            col: random(cols),
            phase: random(TWO_PI)
          });
        }
      }
    }
  }
  for (let end of [-1, 1]) {
    for (let tier = 0; tier < 4; tier++) {
      for (let z = -PITCH_D / 2 - 30; z <= PITCH_D / 2 + 30; z += 34) {
        if (random() > 0.14) {
          crowdList.push({
            x: end * (PITCH_W / 2 + 55 + tier * 30 + random(-5, 5)),
            y: -28 - tier * 24,
            z: z + random(-5, 5),
            tier,
            col: random(cols),
            phase: random(TWO_PI)
          });
        }
      }
    }
  }
}

function initRain() {
  rainDrops = [];
  if (!THEMES[stadiumTheme].rain) return;
  let n = settings.quality === "LOW" ? 45 : 110;
  for (let i = 0; i < n; i++) {
    rainDrops.push({ x: random(-PITCH_W / 2, PITCH_W / 2), y: random(-400, 0), z: random(-PITCH_D / 2, PITCH_D / 2), spd: random(8, 14) });
  }
}

function showToast(msg) {
  toastMessage = msg;
  toastTimer = 130;
}

function showHint(msg) {
  hintText = msg;
  hintTimer = 110;
}

function addXP(n) {
  xp += n;
  let req = playerLevel * 100;
  if (xp >= req) {
    xp -= req;
    playerLevel++;
    coins += 120;
    showToast(`RANK UP! LEVEL ${playerLevel} (+120 COINS)`);
    if (playerLevel >= 5) unlockAchievement("level5");
  }
  saveGame();
}

function burst(x, y, z, col, n, spd, size, life, grav) {
  let cap = settings.quality === "LOW" ? 220 : 400;
  for (let i = 0; i < n; i++) {
    if (particles.length > cap) particles.shift();
    particles.push(new Particle(x, y, z, col, spd, size, life, grav));
  }
}

function startNewMatch(tutorial = false) {
  isTutorial = tutorial;
  if (tutorial) { isCareer = false; }
  scoreBlue = 0;
  scoreRed = 0;
  comboCount = 0;
  matchTime = gameMode === "GOLDEN" ? 120 : 75;
  matchStats = { goals: 0, tackles: 0, skills: 0, chips: 0, coinsEarned: 0, conceded: 0 };
  particles = [];
  pickups = [];
  trails = [];
  replayData = [];
  recordingReplay = false;
  replayQueued = false;
  pickupTimer = 400;
  megaGoalTimer = 0;
  magnetTimer = 0;
  cloneDecoy = null;
  bumperWalls = [];
  hintTimer = 0;
  initRain();
  if (random() < 0.35 && !tutorial) {
    let wallX = random(-420, 420), wallZ = random(-260, 260);
    if (abs(wallZ) < 100) wallZ = wallZ < 0 ? -110 : 110;
    bumperWalls.push({ x: wallX, z: wallZ, w: 80, d: 18, ang: random(TWO_PI) });
  }
  resetKickoff();
  if (isCareer) applyCareerOpponent();
  if (tutorial) tutReset();
  camX = 0; camY = -640; camZ = 980; lookX = 0; lookY = 0; lookZ = 0;
  ensureStadiumGeo();
  countdownMs = tutorial ? 1500 : 3000;
  countdownStart = -1;
  lastTickN = -1;
  transitionTo("COUNTDOWN");
  playSFX("whistle");
  if (settings.musicOn && !tutorial) startMusic();
  if (tutorial) stopMusic();
}

function applyCareerOpponent() {
  let opp = CAREER_OPPONENTS[careerOpponent];
  cpu.name = opp.name;
  cpu.jerseyCol = opp.jersey;
  cpu.hat = opp.hat;
  cpu.style = opp.style;
  cpu.customDiff = {
    spd: opp.spd, dash: opp.dash, tackle: opp.tackle, acc: opp.acc, range: opp.range
  };
}

function goMenu() {
  stopMusic();
  resetKickoff();
  transitionTo("MENU");
  isCareer = false;
  isTutorial = false;
}

function resetKickoff() {
  me = new Striker(-KICKOFF_DISTANCE, 0, "BLUE", true);
  cpu = new Striker(KICKOFF_DISTANCE, 0, "RED", false);
  players = [me, cpu];
  ball = new Ball3D(0, -12, 0);
  kickoffActive = true;
  if (isCareer) applyCareerOpponent();
}

function transitionTo(state) {
  nextState = state;
  fadeTarget = 255;
}

function finishFade() {
  if (nextState) {
    gameState = nextState;
    nextState = null;
    fadeTarget = 0;
  }
}

// ============================================================================
// ACHIEVEMENTS & DAILY
// ============================================================================
const ACHIEVEMENT_LIST = [
  { id: "graduate",    name: "Graduate",        desc: "Finish the tutorial" },
  { id: "firstGoal",   name: "First Blood",     desc: "Score your first goal" },
  { id: "tenSteals",   name: "Thief",           desc: "Get 10 steals in total" },
  { id: "cleanSheet",  name: "Clean Sheet",     desc: "Win without conceding" },
  { id: "chipMaster",  name: "Chip Master",     desc: "Score 5 goals with chips" },
  { id: "level5",      name: "Rising Star",     desc: "Reach level 5" },
  { id: "career1",     name: "First Victory",   desc: "Beat the first career opponent" },
  { id: "careerAll",   name: "Champion",        desc: "Complete Career Mode" },
  { id: "superKick",   name: "Superstar",       desc: "Score with a Super Kick" }
];

function unlockAchievement(id) {
  if (achievements[id]) return;
  achievements[id] = true;
  playSFX("achievement");
  let a = ACHIEVEMENT_LIST.find(x => x.id === id);
  if (a) showToast(`ACHIEVEMENT: ${a.name}`);
  saveGame();
}

function initDailyChallenge() {
  const day = new Date().toDateString();
  if (dailyChallenge.date === day) return;
  const challenges = [
    { id: "chip3", text: "Score 3 goals using chip shots", target: 3 },
    { id: "steal5", text: "Get 5 steals in one match", target: 5 },
    { id: "winClassic", text: "Win a Classic match", target: 1 },
    { id: "noConcede", text: "Win without conceding a goal", target: 1 }
  ];
  let c = random(challenges);
  dailyChallenge = { id: c.id, progress: 0, target: c.target, completed: false, text: c.text, date: day };
  saveGame();
}

function setDailyProgress(type, value) {
  if (dailyChallenge.completed || dailyChallenge.id !== type) return;
  dailyChallenge.progress = min(dailyChallenge.target, max(dailyChallenge.progress, value));
  if (dailyChallenge.progress >= dailyChallenge.target) completeDaily();
}

function updateDailyProgress(type, amount = 1) {
  if (dailyChallenge.completed || dailyChallenge.id !== type) return;
  dailyChallenge.progress = min(dailyChallenge.target, dailyChallenge.progress + amount);
  if (dailyChallenge.progress >= dailyChallenge.target) completeDaily();
}

function completeDaily() {
  dailyChallenge.completed = true;
  coins += 200;
  showToast("DAILY CHALLENGE COMPLETE! +200 COINS");
  saveGame();
}

// ============================================================================
// TUTORIAL  (8 steps, learn-by-doing, one skill at a time)
// ============================================================================
const TUT_WAYPOINTS = [{ x: -60, z: -170 }, { x: 130, z: 150 }, { x: -120, z: 70 }];

const TUT_STEPS = [
  { id: "move", name: "Move", ok: "NICE MOVES!",
    text: () => `Run with [${kl("up")}${kl("left")}${kl("down")}${kl("right")}] or the ARROW KEYS`,
    hint: () => `Run through the glowing rings  (${tut.wp}/${TUT_WAYPOINTS.length})` },
  { id: "ball", name: "Take the ball", ok: "GOT IT!",
    text: () => "Run into the ball to take control of it",
    hint: () => "The ball sticks to your feet while you dribble. Keep moving!" },
  { id: "shoot", name: "Shoot", ok: "GREAT SHOT!",
    text: () => `HOLD [${kl("shoot")}] to charge power, RELEASE to shoot`,
    hint: () => "Watch the SHOT POWER bar – fill at least a third. (Left-click works too)" },
  { id: "score", name: "Score a goal", ok: "GOOOAL!",
    text: () => "Now put the ball in the glowing goal on the right",
    hint: () => "Face the goal and shoot. A fuller power bar = a faster shot." },
  { id: "dash", name: "Dash", ok: "SPEEDY!",
    text: () => `Hold a direction and press [${kl("dash")}] to DASH`,
    hint: () => "Dash has a short cooldown – see the DASH bar at the bottom-left." },
  { id: "chip", name: "Chip shot", ok: "SMOOTH CHIP!",
    text: () => `Stand next to the ball and press [${kl("chip")}] to CHIP it`,
    hint: () => "Chips lob the ball into the air – perfect over defenders." },
  { id: "tackle", name: "Tackle", ok: "BALL WON!",
    text: () => `Run up to the opponent and press [${kl("tackle")}] to TACKLE`,
    hint: () => "Face them first – you tackle in the direction you're facing. Right-click works too." },
  { id: "super", name: "Super kick", ok: "FIREBALL!",
    text: () => `Your hype meter is full! Get near the ball and press [${kl("super")}]`,
    hint: () => "Hype fills as you dribble, shoot and steal. Super kicks burn through defenders." }
];

let tut = { step: 0, doneAt: 0, wp: 0, shots: 0, dashes: 0, chips: 0, supers: 0, steals: 0,
            holdT: 0, lostT: 0, goalsStart: 0, done: false };

function tutReset() {
  tut = { step: 0, doneAt: 0, wp: 0, shots: 0, dashes: 0, chips: 0, supers: 0, steals: 0,
          holdT: 0, lostT: 0, goalsStart: 0, done: false };
  tutParkOpponent();
  tutEnter();
}

// The CPU is a harmless training dummy: parked in a corner and unable to grab the ball
function tutParkOpponent() {
  cpu.x = 430; cpu.z = -250; cpu.vx = 0; cpu.vz = 0;
  cpu.facing = PI; cpu.stun = 0; cpu.noClaim = 1e6;
  if (ball.owner === cpu) ball.owner = null;
}

function tutRespawnBall(ahead = 80) {
  ball.owner = null;
  let a = me.facing;
  ball.x = constrain(me.x + cos(a) * ahead, -PITCH_W / 2 + 40, PITCH_W / 2 - 40);
  ball.z = constrain(me.z + sin(a) * ahead, -PITCH_D / 2 + 40, PITCH_D / 2 - 40);
  ball.y = -ball.r;
  ball.vx = ball.vy = ball.vz = 0;
  ball.freeze = 0;
  ball.isFire = false;
  ball.idle = 0;
}

function tutEnter() {
  let id = TUT_STEPS[tut.step].id;
  tut.holdT = 0; tut.lostT = 0;
  if (id === "move") {
    tut.wp = 0;
  } else if (id === "ball") {
    tutParkOpponent();
    tutRespawnBall(90);
  } else if (id === "shoot") {
    tut.shots = 0;
    tutRespawnBall(70);
  } else if (id === "score") {
    tut.goalsStart = matchStats.goals;
    tutRespawnBall(70);
  } else if (id === "dash") {
    tut.dashes = 0;
    me.dashCd = 0;
  } else if (id === "chip") {
    tut.chips = 0;
    tutRespawnBall(60);
  } else if (id === "tackle") {
    tut.steals = 0;
    me.x = -120; me.z = 0; me.vx = 0; me.vz = 0; me.facing = 0;
    cpu.x = 170; cpu.z = 0; cpu.vx = 0; cpu.vz = 0; cpu.facing = PI;
    cpu.noClaim = 0; cpu.stun = 0;
    ball.owner = cpu;
    ball.x = cpu.x - 19; ball.z = cpu.z; ball.y = -ball.r;
    ball.vx = ball.vy = ball.vz = 0;
    me.tackleCd = 0;
  } else if (id === "super") {
    tut.supers = 0;
    tutParkOpponent();
    me.hype = 100;
    tutRespawnBall(60);
  }
}

function tutComplete() {
  if (tut.doneAt > 0 || tut.done) return;
  tut.doneAt = millis();
  playSFX("pickup");
  burst(me.x, -24, me.z, color(120, 255, 160), 26, 5, 6, 40, 0.1);
}

function tutNext() {
  tut.step++;
  if (tut.step >= TUT_STEPS.length) {
    tutFinish();
    return;
  }
  tutEnter();
}

function tutFinish() {
  tut.done = true;
  tutParkOpponent();
  tutRespawnBall(70);
  me.hype = 100;
  if (!achievements.graduate) {
    coins += 150;
    unlockAchievement("graduate");
    showToast("TUTORIAL COMPLETE!  +150 COINS");
  } else {
    playSFX("achievement");
    showToast("TUTORIAL COMPLETE!");
  }
  saveGame();
}

function tutorialAfterGoal() {
  gameState = "PLAYING";
  replayData = [];
  recordingReplay = false;
  me.celebrate = 0;
  cpu.celebrate = 0;
  tutParkOpponent();
  tutRespawnBall(80);
  if (!tut.done && TUT_STEPS[tut.step].id === "score" && lastScorer === "BLUE") tutComplete();
}

function updateTutorial() {
  if (tut.done) return;
  let step = TUT_STEPS[tut.step];

  // short pause after each success so the player can enjoy the feedback
  if (tut.doneAt > 0) {
    if (millis() - tut.doneAt > 1300) {
      tut.doneAt = 0;
      tutNext();
    }
    return;
  }

  // safety net: if the ball gets lost, bring it back
  if (["ball", "shoot", "score", "chip", "super"].includes(step.id)) {
    let sp = Math.hypot(ball.vx, ball.vz);
    if (ball.owner !== me && sp < 0.6 && dist(me.x, me.z, ball.x, ball.z) > 280) {
      if (++tut.lostT > 80) {
        tutRespawnBall(90);
        showHint("THE BALL WAS RETURNED TO YOU");
        tut.lostT = 0;
      }
    } else tut.lostT = 0;
  }

  if (step.id === "move") {
    let w = TUT_WAYPOINTS[tut.wp];
    if (dist(me.x, me.z, w.x, w.z) < 38) {
      tut.wp++;
      playSFX("pickup");
      burst(w.x, -10, w.z, color(120, 255, 160), 12, 3, 5, 30, 0.05);
      if (tut.wp >= TUT_WAYPOINTS.length) tutComplete();
    }
  } else if (step.id === "ball") {
    if (ball.owner === me) { if (++tut.holdT > 45) tutComplete(); }
  } else if (step.id === "shoot") {
    if (tut.shots >= 1) tutComplete();
  } else if (step.id === "dash") {
    if (tut.dashes >= 1) tutComplete();
  } else if (step.id === "chip") {
    if (tut.chips >= 1) tutComplete();
  } else if (step.id === "tackle") {
    if (tut.steals >= 1) tutComplete();
  } else if (step.id === "super") {
    if (tut.supers >= 1) tutComplete();
  }
  // "score" is completed from tutorialAfterGoal()
}

function tutSkipStep() {
  if (tut.done) return;
  tut.doneAt = 0;
  tutNext();
}

function drawTutorialWorld() {
  if (tut.done) return;
  let id = TUT_STEPS[tut.step].id;
  let pulse = sin(frameCount * 0.12);
  noStroke();
  if (id === "move") {
    let w = TUT_WAYPOINTS[min(tut.wp, TUT_WAYPOINTS.length - 1)];
    push();
    translate(w.x, -1.5, w.z);
    rotateX(HALF_PI);
    noFill();
    stroke(110, 255, 150, 230);
    strokeWeight(4);
    ellipse(0, 0, 70 + pulse * 6, 70 + pulse * 6);
    ellipse(0, 0, 40, 40);
    pop();
    push();
    translate(w.x, -48 + pulse * 4, w.z);
    rotateY(frameCount * 0.05);
    rotateZ(QUARTER_PI);
    rotateX(QUARTER_PI);
    noStroke();
    emissiveMaterial(110, 255, 150);
    box(9);
    pop();
  } else if (id === "score") {
    push();
    translate(PITCH_W / 2 - 6, -GOAL_H - 38 + pulse * 6, 0);
    rotateY(frameCount * 0.06);
    rotateZ(QUARTER_PI);
    rotateX(QUARTER_PI);
    noStroke();
    emissiveMaterial(255, 225, 60);
    box(12);
    pop();
  } else if (id === "tackle") {
    push();
    translate(cpu.x, -88 + pulse * 5, cpu.z);
    rotateY(frameCount * 0.06);
    rotateZ(QUARTER_PI);
    rotateX(QUARTER_PI);
    noStroke();
    emissiveMaterial(255, 90, 90);
    box(9);
    pop();
  }
}

function drawTutorialUI() {
  let cx = W / 2;
  let total = TUT_STEPS.length;

  // ---- left checklist ----
  box2(16, 62, 214, 36 + total * 22 + 8, 10, [12, 17, 28, 220]);
  T("TRAINING", 28, 78, 14, [255, 215, 50]);
  for (let i = 0; i < total; i++) {
    let y = 102 + i * 22;
    let done = tut.done || i < tut.step;
    let cur = !tut.done && i === tut.step;
    if (cur) box2(22, y - 10, 202, 20, 5, [40, 90, 160, 200]);
    T(done ? "✓" : (cur ? "▶" : "○"), 32, y, 13, done ? [90, 255, 140] : (cur ? [255, 230, 80] : [120, 130, 150]));
    T(TUT_STEPS[i].name, 54, y, 12, done ? [160, 230, 180] : (cur ? [255, 255, 255] : [150, 160, 180]), LEFT, cur);
  }

  // ---- finished panel ----
  if (tut.done) {
    box2(cx - 250, 130, 500, 250, 14, [14, 22, 38, 238], [90, 255, 140]);
    T("TUTORIAL COMPLETE!", cx, 168, 30, [90, 255, 140], CENTER);
    T("You know all the basics. Quick recap:", cx, 202, 14, [220, 230, 245], CENTER, false);
    T(`Move [${kl("up")}${kl("left")}${kl("down")}${kl("right")}]   Shoot [${kl("shoot")}]   Dash [${kl("dash")}]`, cx, 228, 14, [255, 225, 100], CENTER);
    T(`Chip [${kl("chip")}]   Tackle [${kl("tackle")}]   Super [${kl("super")}]   Camera [V]   Pause [P]`, cx, 250, 14, [255, 225, 100], CENTER);
    T("Free practice is on – the ball is yours. Ready for a real match?", cx, 282, 13, [200, 215, 235], CENTER, false);
    registerButton("tutPlay", cx - 235, 310, 150, 44, "PLAY MATCH", [35, 195, 95], () => { isCareer = gameMode === "CAREER"; if (isCareer) careerOpponent = min(careerProgress, 3); startNewMatch(false); });
    registerButton("tutAgain", cx - 75, 310, 150, 44, "REPLAY TUTORIAL", [60, 140, 220], () => startNewMatch(true));
    registerButton("tutMenu", cx + 85, 310, 150, 44, "MAIN MENU", [70, 80, 100], () => goMenu());
    return;
  }

  let step = TUT_STEPS[tut.step];

  // ---- instruction banner ----
  box2(cx - 300, 128, 600, 78, 12, [12, 17, 28, 225], [255, 215, 50]);
  T(`STEP ${tut.step + 1} / ${total}  –  ${step.name.toUpperCase()}`, cx, 146, 13, [255, 215, 50], CENTER);
  T(step.text(), cx, 170, 17, [255, 255, 255], CENTER);
  T(step.hint(), cx, 193, 12, [170, 195, 225], CENTER, false);
  // progress bar
  box2(cx - 300, 208, 600, 5, 3, [40, 50, 70]);
  box2(cx - 300, 208, 600 * (tut.step / total), 5, 3, [90, 255, 140]);

  // ---- success flash ----
  if (tut.doneAt > 0) {
    let k = constrain((millis() - tut.doneAt) / 1300, 0, 1);
    T("✓ " + step.ok, cx, H / 2 + 20, 44 + (1 - k) * 14, [90, 255, 140, 255 * (1 - k * k)], CENTER);
  }

  // ---- skip buttons ----
  registerButton("skipStep", W - 172, H - 134, 152, 30, "SKIP STEP ▶", [60, 75, 105], () => tutSkipStep());
  registerButton("skipAll", W - 172, H - 98, 152, 30, "EXIT TUTORIAL", [120, 50, 55], () => goMenu());
}

// ============================================================================
// MAIN LOOP
// ============================================================================
function draw() {
  if (fadeAlpha < fadeTarget) fadeAlpha = min(fadeTarget, fadeAlpha + fadeSpeed);
  else if (fadeAlpha > fadeTarget) fadeAlpha = max(fadeTarget, fadeAlpha - fadeSpeed);
  if (fadeAlpha >= 254 && nextState) finishFade();

  fpsSmooth = lerp(fpsSmooth, frameRate(), 0.05);

  let th = THEMES[stadiumTheme];
  background(th.sky[0], th.sky[1], th.sky[2]);
  uiButtons = [];
  perspective(PI / 3, W / H, 10, 6000);

  let ts = slowMo > 0 ? 0.35 : 1;
  if (slowMo > 0) slowMo--;
  if (toastTimer > 0) toastTimer--;
  if (hintTimer > 0) hintTimer--;

  if (gameState === "TITLE") {
    titleCamAngle += 0.004;
    let r = 520;
    camera(sin(titleCamAngle) * r, -180, cos(titleCamAngle) * r, 0, -20, 0, 0, 1, 0);
  } else if (gameState === "MENU") {
    me.x = -110; me.z = 40; me.facing = 0.4; me.hat = selectedHat;
    camera(-260, -135, 240, 40, -35, 0, 0, 1, 0);
  } else if (gameState === "LOCKER" || gameState === "SETTINGS" || gameState === "TROPHY") {
    me.x = -140; me.z = 0; me.facing = HALF_PI + sin(frameCount * 0.02) * 0.35; me.hat = selectedHat;
    camera(-140, -70, 150, -140, -28, 0, 0, 1, 0);
  } else if (gameState === "REPLAY") {
    updateReplayCamera();
  } else {
    updateCamera();
  }

  ambientLight(th.ambient[0], th.ambient[1], th.ambient[2]);
  directionalLight(255, 250, 235, 0.35, 0.9, -0.45);
  let arenaLight = ARENA_PALETTES[stadiumTheme];
  pointLight(arenaLight.primary[0], arenaLight.primary[1], arenaLight.primary[2], -PITCH_W / 2, -300, -PITCH_D / 2);
  pointLight(arenaLight.secondary[0], arenaLight.secondary[1], arenaLight.secondary[2], PITCH_W / 2, -300, PITCH_D / 2);
  pointLight(190, 215, 255, -PITCH_W / 2, -380, -PITCH_D / 2);
  pointLight(190, 215, 255, PITCH_W / 2, -380, PITCH_D / 2);

  if (!prewarmed) { prewarmShaders(); prewarmed = true; }

  drawStadium();
  ui.clear();

  if (gameState === "TITLE") {
    renderWorld(true);
    drawTitleUI();
  } else if (gameState === "MENU") {
    renderWorld(true);
    drawMainMenuUI();
  } else if (gameState === "LOCKER") {
    me.show();
    drawLockerUI();
  } else if (gameState === "SETTINGS") {
    me.show();
    drawSettingsUI();
  } else if (gameState === "TROPHY") {
    me.show();
    drawTrophyUI();
  } else if (gameState === "COUNTDOWN") {
    if (countdownStart < 0) { countdownStart = millis(); lastTickN = -1; }
    renderWorld();
    let remain = countdownMs - (millis() - countdownStart);
    let n = ceil(remain / 1000);
    if (n !== lastTickN) {
      if (n > 0 && lastTickN !== -1) playSFX("tick");
      lastTickN = n;
    }
    drawGameHUD();
    if (remain <= 0) {
      gameState = "PLAYING";
      countdownStart = -1;
      goFlashUntil = millis() + 700;
      playSFX("go");
    } else {
      drawCountdown(remain);
    }
  } else if (gameState === "PLAYING") {
    handleInput();
    updateClock();
    updateWorld(ts);
    updatePickups();
    updateHazards();
    renderWorld();
    drawGameHUD();
    if (millis() < goFlashUntil) {
      let k = (goFlashUntil - millis()) / 700;
      T("GO!", W / 2, H / 2 - 40, 90 + (1 - k) * 40, [255, 215, 50, 255 * k], CENTER);
    }
    if (isTutorial) { updateTutorial(); drawTutorialUI(); }
  } else if (gameState === "PAUSED") {
    renderWorld();
    drawGameHUD();
    drawPauseUI();
  } else if (gameState === "GOAL") {
    updateWorld(0.4);
    renderWorld();
    drawGameHUD();
    drawGoalOverlay();
    if (--goalTimer <= 0) {
      if (isTutorial) {
        tutorialAfterGoal();
      } else if (replayData.length > 10) {
        if (!replayQueued) {
          replayQueued = true;
          replayIdx = 0;
          transitionTo("REPLAY");
        }
      } else {
        afterGoal();
      }
    }
  } else if (gameState === "REPLAY") {
    playReplayFrame();
    renderWorld();
    drawGameHUD();
    T("INSTANT REPLAY", W / 2, 90, 22, [255, 220, 60], CENTER);
    T("Press SPACE or click to skip", W / 2, H - 100, 13, [220, 225, 235], CENTER, false);
    if (replayIdx >= replayData.length) afterGoal();
  } else if (gameState === "GAMEOVER") {
    renderWorld();
    drawGameOverUI();
  }

  if (THEMES[stadiumTheme].rain) {
    stroke(180, 200, 255, 120);
    strokeWeight(1.5);
    for (let d of rainDrops) {
      d.y += d.spd;
      if (d.y > 5) { d.y = -400; d.x = random(-PITCH_W / 2, PITCH_W / 2); }
      line(d.x, d.y, d.z, d.x, d.y + 12, d.z);
    }
    noStroke();
  }

  if (settings.showFps) {
    T(`FPS ${round(fpsSmooth)}`, 10, H - 100, 12, fpsSmooth < 45 ? [255, 90, 90] : [120, 255, 150]);
  }

  drawOverlay();
  if (fadeAlpha > 2) {
    push();
    ortho(-W / 2, W / 2, -H / 2, H / 2, -1000, 1000);
    camera(0, 0, 500, 0, 0, 0, 0, 1, 0);
    noLights();
    noStroke();
    fill(0, 0, 0, fadeAlpha);
    plane(W + 20, H + 20);
    pop();
  }
}

function drawOverlay() {
  push();
  ortho(-W / 2, W / 2, -H / 2, H / 2, -1000, 1000);
  camera(0, 0, 500, 0, 0, 0, 0, 1, 0);
  noLights();
  let gl = drawingContext;
  gl.disable(gl.DEPTH_TEST);
  noStroke();
  texture(ui);
  plane(W, H);
  gl.enable(gl.DEPTH_TEST);
  pop();
}

function afterGoal() {
  let over = (gameMode === "FIRST5" && (scoreBlue >= 5 || scoreRed >= 5)) ||
             gameMode === "GOLDEN" ||
             (gameMode === "CLASSIC" && matchTime <= 0);
  if (over) {
    finishMatch();
    return;
  }
  resetKickoff();
  countdownMs = 2000;
  countdownStart = millis();
  lastTickN = -1;
  gameState = "COUNTDOWN";
  replayData = [];
  replayQueued = false;
  recordingReplay = false;
  megaGoalTimer = 0;
  magnetTimer = 0;
  cloneDecoy = null;
}

function updateClock() {
  if (gameMode === "FIRST5" || isTutorial) return;
  matchTime -= min(deltaTime, 50) / 1000;
  if (matchTime <= 0) {
    matchTime = 0;
    finishMatch();
  }
}

function finishMatch() {
  if (gameState === "GAMEOVER") return;
  playSFX("whistle");
  gameState = "GAMEOVER";
  stopMusic();
  let won = scoreBlue > scoreRed;
  let bonus = won ? 120 : (scoreBlue === scoreRed ? 50 : 20);
  coins += bonus;
  matchStats.coinsEarned += bonus;

  record.matches++;
  record.goals += matchStats.goals;
  if (won) {
    record.wins++;
    record.streak++;
    record.best = max(record.best, record.streak);
  } else if (scoreBlue < scoreRed) {
    record.streak = 0;
  }
  addXP(won ? 150 : 60);

  if (won && matchStats.conceded === 0) unlockAchievement("cleanSheet");
  if (isCareer && won) {
    if (careerOpponent === 0) unlockAchievement("career1");
    careerProgress = max(careerProgress, careerOpponent + 1);
    if (careerProgress >= 4) unlockAchievement("careerAll");
    saveGame();
  }
  if (won && gameMode === "CLASSIC") updateDailyProgress("winClassic");
  if (won && matchStats.conceded === 0) updateDailyProgress("noConcede");
  saveGame();
}

function updateWorld(ts) {
  for (let p of players) p.update(ts);
  if (cloneDecoy) {
    cloneDecoy.update(ts);
    cloneDecoy.life -= ts;
    if (cloneDecoy.life <= 0) {
      burst(cloneDecoy.x, -20, cloneDecoy.z, color(100, 255, 180), 14, 3, 5, 30, 0.05);
      cloneDecoy = null;
    }
  }

  let a = players[0], b = players[1];
  let d = dist(a.x, a.z, b.x, b.z);
  if (d < 30 && d > 0) {
    let ang = atan2(b.z - a.z, b.x - a.x), pu = (30 - d) * 0.5;
    a.x -= cos(ang) * pu; a.z -= sin(ang) * pu;
    b.x += cos(ang) * pu; b.z += sin(ang) * pu;
  }

  if (kickoffActive && gameState === "PLAYING" &&
      (ball.owner || Math.hypot(ball.vx, ball.vz) > 1 ||
       dist(me.x, me.z, ball.x, ball.z) < 48 ||
       dist(cpu.x, cpu.z, ball.x, ball.z) < 48)) kickoffActive = false;

  ball.update(ts);
  for (let i = particles.length - 1; i >= 0; i--) {
    particles[i].update();
    if (particles[i].life <= 0) particles.splice(i, 1);
  }
  for (let i = trails.length - 1; i >= 0; i--) {
    trails[i].life--;
    if (trails[i].life <= 0) trails.splice(i, 1);
  }
  if (recordingReplay && frameCount % 2 === 0) {
    replayData.push({
      bx: ball.x, by: ball.y, bz: ball.z,
      mx: me.x, mz: me.z, mf: me.facing,
      cx: cpu.x, cz: cpu.z, cf: cpu.facing
    });
    if (replayData.length > 60) replayData.shift();
  }
}

function playReplayFrame() {
  if (replayData.length === 0) return;
  let f = replayData[min(floor(replayIdx), replayData.length - 1)];
  ball.x = f.bx; ball.y = f.by; ball.z = f.bz;
  me.x = f.mx; me.z = f.mz; me.facing = f.mf;
  cpu.x = f.cx; cpu.z = f.cz; cpu.facing = f.cf;
  ball.owner = null;
  replayIdx += 0.5;
}

// Green pulse ring under the ball when you're close enough to kick it
function drawKickRing() {
  if (!me || me.freeze > 0 || ball.owner === cpu) return;
  let d = dist(me.x, me.z, ball.x, ball.z);
  if (d > 72 || ball.y < -50) return;
  let p = sin(frameCount * 0.3);
  push();
  translate(ball.x, -1.2, ball.z);
  rotateX(HALF_PI);
  noFill();
  stroke(110, 255, 160, 170 + 70 * p);
  strokeWeight(2.5);
  ellipse(0, 0, 36 + p * 3, 36 + p * 3);
  pop();
}

function renderWorld(skipBall) {
  for (let p of players) p.show();
  if (cloneDecoy) cloneDecoy.show();
  if (!skipBall) {
    ball.show();
    if (gameState === "PLAYING") drawKickRing();
  }
  for (let pk of pickups) pk.show();
  for (let pt of particles) pt.show();
  for (let t of trails) {
    push();
    translate(t.x, t.y, t.z);
    noStroke();
    fill(t.col[0], t.col[1], t.col[2], t.life * 4);
    sphere(4, 6, 5);
    pop();
  }
  for (let w of bumperWalls) {
    push();
    translate(w.x, -8, w.z);
    rotateY(w.ang);
    fill(220, 80, 40);
    noStroke();
    box(w.w, 16, w.d);
    pop();
  }
  if (isTutorial && gameState === "PLAYING") drawTutorialWorld();
}

function updatePickups() {
  if (isTutorial) return;
  if (--pickupTimer <= 0 && pickups.length < 2) {
    let types = ["BOLT", "FIRE", "ICE", "MAGNET", "MEGA", "CLONE"];
    pickups.push(new Pickup(random(types)));
    pickupTimer = random(550, 900);
  }
  for (let i = pickups.length - 1; i >= 0; i--) {
    pickups[i].update();
    if (pickups[i].life <= 0) pickups.splice(i, 1);
  }
  if (megaGoalTimer > 0) megaGoalTimer--;
  if (magnetTimer > 0) magnetTimer--;
}

function updateHazards() {
  for (let w of bumperWalls) {
    let dx = ball.x - w.x, dz = ball.z - w.z;
    let localX = dx * cos(-w.ang) - dz * sin(-w.ang);
    let localZ = dx * sin(-w.ang) + dz * cos(-w.ang);
    if (abs(localX) < w.w / 2 + 12 && abs(localZ) < w.d / 2 + 12) {
      let nx = cos(w.ang), nz = sin(w.ang);
      let dot = ball.vx * nx + ball.vz * nz;
      ball.vx -= 2 * dot * nx;
      ball.vz -= 2 * dot * nz;
      ball.vx *= 1.15;
      ball.vz *= 1.15;
      playSFX("kick");
      burst(ball.x, -10, ball.z, color(255, 150, 50), 8, 3, 5, 25, 0.1);
    }
  }
}

function updateCamera() {
  let fx, fz, dx, dy, dz, lx, ly, lz;
  let spread = dist(me.x, me.z, cpu.x, cpu.z);
  if (isTutorial) spread = min(spread, 160);   // keep the camera calm in training
  if (cameraMode === "ACTION") {
    fx = me.x * 0.4 + ball.x * 0.45 + cpu.x * (isTutorial ? 0.05 : 0.15);
    fz = me.z * 0.4 + ball.z * 0.45 + cpu.z * (isTutorial ? 0.05 : 0.15);
    dx = fx * 0.8;
    dy = -255 - min(spread * 0.12, 60);
    dz = fz + 350 + min(spread * 0.22, 110);
    lx = fx; ly = -15; lz = fz;
  } else {
    dx = ball.x * 0.45; dy = -470; dz = 560;
    lx = ball.x * 0.55; ly = 0; lz = ball.z * 0.4;
  }
  let k = gameState === "COUNTDOWN" ? 0.05 : 0.08;
  camX = lerp(camX, dx, k);
  camY = lerp(camY, dy, k);
  camZ = lerp(camZ, dz, k);
  lookX = lerp(lookX, lx, 0.12);
  lookY = lerp(lookY, ly, 0.12);
  lookZ = lerp(lookZ, lz, 0.12);
  let sx = 0, sy = 0;
  if (screenShake > 0 && settings.shake) {
    sx = random(-screenShake, screenShake);
    sy = random(-screenShake, screenShake);
    screenShake *= 0.85;
    if (screenShake < 0.4) screenShake = 0;
  }
  camera(camX + sx, camY + sy, camZ, lookX, lookY, lookZ, 0, 1, 0);
}

function updateReplayCamera() {
  let a = frameCount * 0.01;
  camera(ball.x + cos(a) * 280, -120, ball.z + 180 + sin(a) * 40, ball.x, -20, ball.z, 0, 1, 0);
}

// ============================================================================
// GAMEPAD + UI HELPERS
// ============================================================================
function handleInput() {
  let pads = navigator.getGamepads ? navigator.getGamepads() : [];
  let gp = null;
  for (let i = 0; i < pads.length; i++) {
    if (pads[i] && pads[i].connected) { gp = pads[i]; break; }
  }
  if (gp) {
    let ax = gp.axes[0] || 0, ay = gp.axes[1] || 0;
    if (abs(ax) > 0.18 || abs(ay) > 0.18) {
      me.inputDX = ax;
      me.inputDZ = ay;
    }
    if (gp.buttons[0] && gp.buttons[0].pressed) me.wantShoot = true;
    if (gp.buttons[1] && gp.buttons[1].pressed) me.startTackle();
    if (gp.buttons[2] && gp.buttons[2].pressed) me.kickBall("chip", true);
    if (gp.buttons[3] && gp.buttons[3].pressed && me.hype >= 100) me.kickBall("super", true);
    if (gp.buttons[6] && gp.buttons[6].pressed) me.startDash();
    if (gp.buttons[7] && gp.buttons[7].pressed) me.startDash();
    if (gp.buttons[9] && gp.buttons[9].pressed) gameState = "PAUSED";
  }
}

function registerButton(id, x, y, w, h, label, bg, onClick) {
  let hov = mx >= x && mx <= x + w && my >= y && my <= y + h;
  uiButtons.push({ x, y, w, h, onClick });
  ui.push();
  let base = ui.color(bg[0], bg[1], bg[2]);
  ui.fill(hov ? ui.lerpColor(base, ui.color(255), 0.22) : base);
  if (hov) ui.stroke(255); else ui.stroke(255, 255, 255, 95);
  ui.strokeWeight(hov ? 2.5 : 1.5);
  ui.rect(x, y, w, h, 8);
  ui.noStroke();
  ui.fill(255);
  ui.textAlign(CENTER, CENTER);
  ui.textStyle(BOLD);
  ui.textSize(14);
  ui.text(label, x + w / 2, y + h / 2);
  ui.pop();
}

function T(s, x, y, size, col, align, bold) {
  ui.noStroke();
  ui.fill(col[0], col[1], col[2], col[3] === undefined ? 255 : col[3]);
  ui.textAlign(align || LEFT, CENTER);
  ui.textStyle(bold === false ? NORMAL : BOLD);
  ui.textSize(size);
  ui.text(s, x, y);
}

function box2(x, y, w, h, r, col, sc) {
  if (sc) { ui.stroke(sc[0], sc[1], sc[2]); ui.strokeWeight(2); }
  else ui.noStroke();
  ui.fill(col[0], col[1], col[2], col[3] === undefined ? 255 : col[3]);
  ui.rect(x, y, w, h, r || 0);
  ui.noStroke();
}

// ============================================================================
// STRIKER
// ============================================================================
class Striker {
  constructor(x, z, team, human) {
    this.x = x; this.z = z; this.y = 0;
    this.vx = 0; this.vz = 0;
    this.team = team; this.isHuman = human;
    this.facing = team === "BLUE" ? 0 : PI;
    this.walk = 0; this.spin = 0;
    this.hat = human ? selectedHat : 3;
    this.hype = 40;
    this.charge = 0; this.isCharging = false; this.wasCharge = false;
    this.kickBuf = 0; this.bufCharge = 0;
    this.dashT = 0; this.dashCd = 0;
    this.tackleT = 0; this.tackleCd = 0;
    this.stun = 0; this.freeze = 0; this.noClaim = 0;
    this.boost = 0; this.fireNext = false; this.celebrate = 0;
    this.aiCharge = 70; this.aiErr = 0; this.aiShootCd = 30;
    this.seed = random(100);
    this.inputDX = 0; this.inputDZ = 0; this.wantShoot = false;
    this.jerseyCol = null;
    this.style = "normal";
    this.customDiff = null;
    this.name = human ? "YOU" : "CPU";
  }

  get opp() { return this === me ? cpu : me; }
  get goalDir() { return this.team === "BLUE" ? 1 : -1; }

  maxSpeed() {
    let base = this.isHuman ? 5.2 + (stats.speed - 1) * 0.4 : (this.customDiff ? this.customDiff.spd : DIFFS[difficulty].spd);
    if (this.boost > 0) base *= 1.35;
    if (this.isCharging) base *= 0.82;
    if (ball.owner === this) base *= 0.95;
    if (THEMES[stadiumTheme].rain) base *= 0.88;
    return base;
  }

  update(ts) {
    for (let k of ["dashCd", "tackleCd", "noClaim", "boost", "celebrate", "stun", "aiShootCd"]) {
      if (this[k] > 0) this[k] -= ts;
    }
    if (this.spin > 0) this.spin -= 0.25 * ts;
    let playing = gameState === "PLAYING";

    // Shoot input is read EVERY frame (even while dashing / tackling / stunned),
    // so a SPACE press or release can never be swallowed by another action.
    if (this.isHuman) {
      if (playing) this.handleCharge(ts);
      else { this.isCharging = false; this.charge = 0; this.wasCharge = false; }
    }

    if (this.freeze > 0) {
      this.freeze -= ts;
      this.vx *= 0.8; this.vz *= 0.8;
      this.isCharging = false; this.charge = 0;
      if (ball.owner === this) ball.owner = null;
      return;
    }

    if (this.tackleT > 0) {
      this.tackleT -= ts;
      this.step(ts, 0.92);
      let o = this.opp;
      if (ball.owner === o && dist(this.x, this.z, o.x, o.z) < 30) this.stealFrom(o);
      else if (!ball.owner && dist(this.x, this.z, ball.x, ball.z) < 28) {
        ball.vx = cos(this.facing) * 13;
        ball.vz = sin(this.facing) * 13;
        ball.vy = -4;
        ball.freeze = 8;
        playSFX("kick");
      }
      return;
    }

    if (this.dashT > 0) {
      this.dashT -= ts;
      this.step(ts, 0.95);
      if (frameCount % 2 === 0) {
        trails.push({ x: this.x, y: -4, z: this.z, life: 18, col: this.isHuman ? JERSEYS[jerseyIdx].main : [255, 80, 80] });
        burst(this.x, -3, this.z, color(230, 230, 230), 1, 1.2, 4, 26, 0.02);
      }
      let o = this.opp;
      if (ball.owner === o && dist(this.x, this.z, o.x, o.z) < 28) this.stealFrom(o);
      this.claimBall();
      return;
    }

    if (this.stun > 0) {
      this.step(ts, 0.85);
      this.claimBall();
      return;
    }

    let dx = 0, dz = 0;
    if (playing) {
      if (this.isHuman) {
        let k = settings.keys;
        if (isDown(k.left) || isDown("ArrowLeft")) dx -= 1;
        if (isDown(k.right) || isDown("ArrowRight")) dx += 1;
        if (isDown(k.up) || isDown("ArrowUp")) dz -= 1;
        if (isDown(k.down) || isDown("ArrowDown")) dz += 1;
        if (abs(this.inputDX) > 0.1 || abs(this.inputDZ) > 0.1) {
          dx = this.inputDX;
          dz = this.inputDZ;
        }
        this.inputDX = 0; this.inputDZ = 0;
      } else {
        [dx, dz] = this.aiThink(ts);
      }
    }

    let len = Math.hypot(dx, dz), sp = this.maxSpeed();
    let tvx = 0, tvz = 0, a = 0.3;
    if (len > 0.01) {
      tvx = dx / len * sp;
      tvz = dz / len * sp;
      a = 0.2;
    }
    this.vx = lerp(this.vx, tvx, constrain(a * ts, 0, 1));
    this.vz = lerp(this.vz, tvz, constrain(a * ts, 0, 1));
    this.step(ts, 1);

    if (this.kickBuf > 0) {
      this.kickBuf -= ts;
      let saved = this.charge;
      this.charge = this.bufCharge;
      if (this.kickBall("shot")) this.kickBuf = 0;
      this.charge = saved;
    }
    this.claimBall();
  }

  step(ts, friction) {
    this.x += this.vx * ts;
    this.z += this.vz * ts;
    this.vx *= friction;
    this.vz *= friction;
    this.x = constrain(this.x, -PITCH_W / 2 + 16, PITCH_W / 2 - 16);
    this.z = constrain(this.z, -PITCH_D / 2 + 16, PITCH_D / 2 - 16);
    let s = Math.hypot(this.vx, this.vz);
    if (s > 0.5 && this.tackleT <= 0) this.facing = lerpAngle(this.facing, atan2(this.vz, this.vx), 0.3);
    this.walk = s > 0.4 ? this.walk + s * 0.09 * ts : this.walk * 0.8;
  }

  // SPACE (or left mouse / gamepad A): hold to charge, release to shoot
  handleCharge(ts) {
    let want = isDown(settings.keys.shoot) || (mouseLeft && !mouseCaptured) || this.wantShoot;
    this.wantShoot = false;

    if (this.freeze > 0) {            // frozen players can't charge
      this.isCharging = false;
      this.charge = 0;
      this.wasCharge = want;
      return;
    }
    if (want && !this.wasCharge) {    // button just pressed
      this.isCharging = true;
      this.charge = 0;
    }
    if (want && this.isCharging) this.charge = min(100, this.charge + 2.6 * ts);
    if (!want && this.wasCharge) {    // button just released -> kick!
      if (!this.kickBall("shot")) {
        this.kickBuf = 10;            // forgive slightly early presses
        this.bufCharge = this.charge;
        this.explainFailedKick();
      }
      this.isCharging = false;
      this.charge = 0;
    }
    this.wasCharge = want;
  }

  explainFailedKick() {
    if (!this.isHuman) return;
    let d = dist(this.x, this.z, ball.x, ball.z);
    if (ball.owner === this.opp) showHint(`THE OPPONENT HAS THE BALL – TACKLE IT [${kl("tackle")}]`);
    else if (d > 72) showHint("TOO FAR FROM THE BALL – RUN CLOSER (WATCH FOR THE GREEN RING)");
    else if (ball.y < -50) showHint("THE BALL IS TOO HIGH – WAIT FOR IT TO DROP");
    playSFX("nope");
  }

  startDash(dx, dz) {
    if (this.dashCd > 0 || this.dashT > 0 || this.tackleT > 0 || gameState !== "PLAYING" || this.freeze > 0) return;
    if (dx === undefined) {
      dx = 0; dz = 0;
      if (this.isHuman) {
        let k = settings.keys;
        if (isDown(k.left) || isDown("ArrowLeft")) dx -= 1;
        if (isDown(k.right) || isDown("ArrowRight")) dx += 1;
        if (isDown(k.up) || isDown("ArrowUp")) dz -= 1;
        if (isDown(k.down) || isDown("ArrowDown")) dz += 1;
      }
    }
    if (Math.hypot(dx, dz) < 0.1) {
      dx = cos(this.facing);
      dz = sin(this.facing);
    }
    let l = Math.hypot(dx, dz);
    this.vx = dx / l * 12.5;
    this.vz = dz / l * 12.5;
    this.facing = atan2(this.vz, this.vx);
    this.dashT = 11;
    this.dashCd = 75;
    this.isCharging = false;
    this.charge = 0;
    burst(this.x, -4, this.z, color(255, 255, 255), 8, 2, 5, 24, 0.02);
    playSFX("dash");
    if (this.isHuman && isTutorial) tut.dashes++;
  }

  startTackle() {
    if (this.tackleCd > 0 || this.tackleT > 0 || this.freeze > 0 || gameState !== "PLAYING") return;
    this.tackleT = 16;
    this.tackleCd = 55;
    this.isCharging = false;
    this.charge = 0;
    this.vx = cos(this.facing) * 13;
    this.vz = sin(this.facing) * 13;
    burst(this.x, -3, this.z, color(230, 230, 230), 6, 2, 5, 22, 0.02);
    playSFX("dash");
  }

  stealFrom(v) {
    ball.owner = null;
    ball.vx = cos(this.facing) * 9;
    ball.vz = sin(this.facing) * 9;
    ball.vy = -4;
    ball.freeze = 8;
    v.noClaim = 40;
    v.stun = 18;
    v.vx = cos(this.facing) * 5;
    v.vz = sin(this.facing) * 5;
    this.hype = min(100, this.hype + 25);
    screenShake = 6;
    burst(ball.x, -10, ball.z, color(255, 230, 80), 12, 4, 5, 30, 0.2);
    playSFX("kick");
    if (this.isHuman) {
      if (isTutorial) {
        tut.steals++;
        showToast("STEAL!");
      } else {
        matchStats.tackles++;
        counters.steals++;
        addXP(15);
        showToast("STEAL! (+15 XP)");
        setDailyProgress("steal5", matchStats.tackles);
        if (counters.steals >= 10) unlockAchievement("tenSteals");
      }
    } else showToast("CPU STOLE THE BALL!");
  }

  claimBall() {
    if (ball.owner === this) {
      let tx = this.x + cos(this.facing) * 19;
      let tz = this.z + sin(this.facing) * 19;
      ball.x = constrain(lerp(ball.x, tx, 0.5), -PITCH_W / 2 + 14, PITCH_W / 2 - 14);
      ball.z = constrain(lerp(ball.z, tz, 0.5), -PITCH_D / 2 + 14, PITCH_D / 2 - 14);
      ball.vx = this.vx;
      ball.vz = this.vz;
      ball.y = -ball.r;
      ball.vy = 0;
      if (dist(ball.x, ball.z, this.x, this.z) > 62) ball.owner = null;
      this.hype = min(100, this.hype + 0.08);
      return;
    }
    if (ball.owner || this.noClaim > 0 || ball.freeze > 0 || gameState !== "PLAYING") return;
    let d = dist(ball.x, ball.z, this.x, this.z);
    let sp = Math.hypot(ball.vx, ball.vz);
    let R = this.isHuman ? 30 + (stats.control - 1) * 5 : 30;
    if (d < R && ball.y > -26 && sp < 16) {
      ball.owner = this;
    } else if (d < 24 && sp >= 16) {
      let a = atan2(ball.z - this.z, ball.x - this.x);
      ball.vx = cos(a) * sp * 0.55;
      ball.vz = sin(a) * sp * 0.55;
      ball.freeze = 8;
      screenShake = 3;
      playSFX("kick");
    }
  }

  shotAngle() {
    let gx = this.goalDir * PITCH_W / 2;
    let ang = this.facing;
    if (cos(this.facing) * this.goalDir > 0.15) {
      let tz = constrain(this.z + sin(this.facing) * 200, -GOAL_W * 0.42, GOAL_W * 0.42);
      ang = lerp(this.facing, atan2(tz - ball.z, gx - ball.x), 0.6);
    }
    if (!this.isHuman) ang += this.aiErr;
    return ang;
  }

  // returns true if the ball was actually kicked
  kickBall(type, explain) {
    if (gameState !== "PLAYING" || this.freeze > 0 || ball.owner === this.opp) {
      if (explain && this.isHuman) this.explainFailedKick();
      return false;
    }
    let d = dist(this.x, this.z, ball.x, ball.z);
    if (d > 72 || ball.y < -50) {
      if (explain && this.isHuman) this.explainFailedKick();
      return false;
    }
    let rawCharge = this.isHuman ? this.charge : this.aiCharge;
    // A quick tap still gives a proper shot (minimum 20% power)
    let ch = (this.isHuman && type === "shot") ? max(rawCharge, 20) : rawCharge;
    let ang = this.shotAngle(), pwr, lift, fire = false;
    let bonus = this.isHuman ? (stats.power - 1) * 1.4 : 0;

    if (type === "super") {
      pwr = 27 + bonus;
      lift = -5;
      fire = true;
      this.hype = 0;
    } else if (type === "chip") {
      pwr = 11 + ch * 0.04 + bonus * 0.5;
      lift = -10.5;
      if (this.isHuman && !isTutorial) {
        matchStats.skills++;
        matchStats.chips++;
        addXP(10);
      }
    } else {
      pwr = map(ch, 0, 100, 11, 23) + bonus;
      lift = map(ch, 0, 100, -2.5, -7);
    }
    if (this.fireNext && type !== "chip") {
      pwr *= 1.3;
      fire = true;
      this.fireNext = false;
    }

    ball.owner = null;
    ball.vx = cos(ang) * pwr;
    ball.vz = sin(ang) * pwr;
    ball.vy = lift;
    ball.freeze = 14;
    this.noClaim = 14;
    ball.isFire = fire;
    ball.lastKicker = this;
    ball.lastType = type;
    this.hype = min(100, this.hype + (type === "super" ? 0 : 14));
    if (ch > 65 || fire) screenShake = fire ? 12 : 5;
    burst(ball.x, -10, ball.z, fire ? color(255, 120, 20) : color(255, 255, 255), fire ? 14 : 6, 3, 5, 26, 0.1);
    if (fire) {
      playSFX("super");
      showToast(type === "super" ? "FIREBALL SUPER KICK!" : "FIRE SHOT!");
    } else playSFX("kick");
    recordingReplay = true;

    // tutorial bookkeeping
    if (this.isHuman && isTutorial) {
      if (type === "shot") {
        if (rawCharge >= 33) tut.shots++;
        else if (TUT_STEPS[tut.step] && TUT_STEPS[tut.step].id === "shoot")
          showHint(`NICE – NOW HOLD [${kl("shoot")}] LONGER TO FILL THE POWER BAR`);
      } else if (type === "chip") tut.chips++;
      else if (type === "super") tut.supers++;
    }
    return true;
  }

  aiThink(ts) {
    if (isTutorial) return [0, 0];   // training dummy never moves or acts
    let df = this.customDiff || DIFFS[difficulty];
    let o = me, atk = -1, goalX = -PITCH_W / 2;
    let dx = 0, dz = 0, dd = dist(this.x, this.z, o.x, o.z);
    let faceGoal = cos(this.facing) * atk > 0.5;
    let style = this.style || "normal";

    if (ball.owner === this) {
      let tz = constrain(-o.z * 0.4 + sin(frameCount * 0.02 + this.seed) * 80, -130, 130);
      dx = goalX - this.x;
      dz = tz - this.z;
      if (dd < 95) dz += (this.z >= o.z ? 1 : -1) * 130;
      if (dd < 120 && random() < df.dash) this.startDash(dx, dz);
      if (style === "sniper" && abs(this.x - goalX) < df.range + 40 && faceGoal && this.aiShootCd <= 0) {
        this.aiCharge = random(70, 100);
        this.aiErr = random(-df.acc, df.acc);
        this.kickBall("shot");
        this.aiShootCd = 40;
      } else if (style === "trickster" && abs(this.x - goalX) < 380 && random() < 0.02) {
        this.kickBall("chip");
        this.aiShootCd = 50;
      } else if (abs(this.x - goalX) < df.range && faceGoal && this.aiShootCd <= 0) {
        this.aiCharge = random(55, 100);
        this.aiErr = random(-df.acc, df.acc);
        this.kickBall("shot");
        this.aiShootCd = 50;
      }
    } else if (ball.owner === o) {
      dx = o.x + o.vx * 8 - this.x;
      dz = o.z + o.vz * 8 - this.z;
      let tackleChance = df.tackle;
      if (style === "tank") tackleChance *= 1.6;
      if (dd < 48 && this.tackleCd <= 0 && random() < tackleChance) {
        this.facing = atan2(ball.z - this.z, ball.x - this.x);
        this.startTackle();
      }
      if (dd > 220 && random() < df.dash) this.startDash(dx, dz);
    } else {
      let t = constrain(dist(this.x, this.z, ball.x, ball.z) / (df.spd * 2.2), 0, 40);
      dx = ball.x + ball.vx * t * 0.5 - this.x;
      dz = ball.z + ball.vz * t * 0.5 - this.z;
      if (style === "speedster" && dist(this.x, this.z, ball.x, ball.z) > 160 && random() < df.dash * 1.4) {
        this.startDash(dx, dz);
      } else if (dist(this.x, this.z, ball.x, ball.z) > 200 && random() < df.dash) {
        this.startDash(dx, dz);
      }
    }
    return Math.hypot(dx, dz) < 8 ? [0, 0] : [dx, dz];
  }

  show() {
    let pal = JERSEYS[jerseyIdx];
    let human = this.isHuman;
    let jersey = human ? pal.main : (this.jerseyCol || [235, 45, 55]);
    let trim = human ? pal.trim : [255, 255, 255];
    let shorts = human ? [25, 35, 60] : [30, 30, 40];
    let skin = human ? [255, 214, 170] : [205, 140, 98];
    let hair = human ? [70, 42, 26] : [20, 20, 28];
    let hop = this.celebrate > 0 ? -abs(sin(frameCount * 0.3)) * 12 : 0;

    push();
    translate(this.x, this.y + hop, this.z);

    push();
    translate(0, -hop - 0.5, 0);
    rotateX(HALF_PI);
    fill(0, 0, 0, 90);
    noStroke();
    ellipse(0, 0, 30, 30);
    pop();

    if (gameState !== "MENU" && gameState !== "LOCKER" && gameState !== "SETTINGS" && gameState !== "TROPHY" && gameState !== "TITLE") {
      push();
      translate(0, -hop - 0.8, 0);
      rotateX(HALF_PI);
      noFill();
      stroke(jersey[0], jersey[1], jersey[2], 230);
      strokeWeight(3);
      ellipse(0, 0, 42, 42);
      pop();
      if (human) {
        push();
        translate(0, -78 + sin(frameCount * 0.12) * 3, 0);
        rotateY(frameCount * 0.05);
        rotateZ(QUARTER_PI);
        rotateX(QUARTER_PI);
        noStroke();
        emissiveMaterial(255, 225, 40);
        box(6);
        pop();
      }
    }

    if (human && this.isCharging && gameState === "PLAYING") {
      let a = this.shotAngle(), len = map(this.charge, 0, 100, 90, 300);
      noStroke();
      fill(255, 235, 60, 220);
      for (let i = 1; i <= 7; i++) {
        push();
        translate(cos(a) * len * i / 7, -3, sin(a) * len * i / 7);
        sphere(2 + i * 0.25, 6, 4);
        pop();
      }
    }

    rotateY(-this.facing + HALF_PI);
    if (this.spin > 0) rotateX(this.spin);
    if (this.tackleT > 0) {
      translate(0, -8, 0);
      rotateX(-HALF_PI * 0.85);
    }

    noStroke();
    let sw = sin(this.walk) * 0.8;
    let armUp = this.celebrate > 0;

    for (let s of [-1, 1]) {
      push();
      translate(s * 4.5, -16, 0);
      rotateX(s * sw);
      fill(shorts[0], shorts[1], shorts[2]);
      push(); translate(0, 4, 0); box(8.6, 8, 9); pop();
      fill(trim[0], trim[1], trim[2]);
      push(); translate(0, 12, 0); box(6.2, 8, 6.2); pop();
      fill(20, 20, 25);
      push(); translate(0, 15.5, 1.8); box(7.4, 4, 11.5); pop();
      fill(255, 200, 50);
      push(); translate(0, 16.4, 1.8); box(7.6, 1.2, 11.7); pop();
      pop();
    }

    push();
    translate(0, -26, 0);
    fill(jersey[0], jersey[1], jersey[2]);
    box(19, 17, 11);
    fill(trim[0], trim[1], trim[2]);
    push(); translate(0, 7.5, 0); box(19.4, 2.4, 11.4); pop();
    push(); translate(0, 0, 5.6); box(4.5, 17, 0.8); pop();
    push(); translate(0, -8.6, 0); box(8, 1.6, 11.4); pop();
    pop();

    for (let s of [-1, 1]) {
      push();
      translate(s * 12.5, -32, 0);
      rotateX(armUp ? -2.6 : -s * sw);
      fill(jersey[0], jersey[1], jersey[2]);
      push(); translate(0, 3, 0); box(6, 7, 6); pop();
      fill(skin[0], skin[1], skin[2]);
      push(); translate(0, 10, 0); box(4.6, 7, 4.6); pop();
      push(); translate(0, 14.5, 0); sphere(2.7, 6, 5); pop();
      pop();
    }

    push();
    translate(0, -43, 0);
    fill(skin[0], skin[1], skin[2]);
    sphere(8.4, 12, 10);
    for (let s of [-1, 1]) {
      push();
      translate(s * 3.3, -0.5, 7);
      fill(255);
      sphere(2, 6, 5);
      translate(0, 0, 1.4);
      fill(20, 25, 40);
      sphere(1.1, 5, 4);
      pop();
      push();
      translate(s * 3.3, -3.6, 7.4);
      fill(hair[0], hair[1], hair[2]);
      rotateZ(s * 0.15);
      box(4, 0.9, 1);
      pop();
    }
    push();
    translate(0, 3.6, 7.5);
    fill(150, 50, 50);
    box(this.celebrate > 0 ? 5 : 3.4, this.celebrate > 0 ? 2.2 : 0.9, 1);
    pop();
    if (this.hat === 0 || this.hat === 2 || this.hat === 3) {
      fill(hair[0], hair[1], hair[2]);
      push(); translate(0, -5.6, -0.5); box(15.5, 5, 15.5); pop();
      push(); translate(0, -1, -6.5); box(15.2, 11, 3.6); pop();
    }
    this.drawHat(trim, jersey, hair);
    pop();

    if (this.freeze > 0) {
      push();
      translate(0, -24, 0);
      fill(140, 220, 255, 110);
      stroke(200, 240, 255, 200);
      strokeWeight(1);
      box(32, 56, 30);
      pop();
    }
    pop();
  }

  drawHat(trim, jersey, hair) {
    noStroke();
    if (this.hat === 1) {
      fill(jersey[0], jersey[1], jersey[2]);
      push(); translate(0, -6.5, -0.3); box(15.6, 5, 15.6); pop();
      fill(trim[0], trim[1], trim[2]);
      push(); translate(0, -4.2, 8.6); box(13, 1.6, 7); pop();
      fill(hair[0], hair[1], hair[2]);
      push(); translate(0, -1, -6.5); box(15, 9, 3.4); pop();
    } else if (this.hat === 2) {
      fill(255, 205, 20);
      push(); translate(0, -9, 0); box(14, 4, 14); pop();
      for (let [px, pz] of [[-5.5, -5.5], [5.5, -5.5], [-5.5, 5.5], [5.5, 5.5], [0, 0]]) {
        push(); translate(px, -12.5, pz); box(3, 5, 3); pop();
      }
      fill(220, 40, 70);
      push(); translate(0, -9, 7.2); sphere(1.5, 5, 4); pop();
    } else if (this.hat === 3) {
      fill(35, 38, 48);
      push(); translate(0, -9.2, 0); box(16.5, 2, 4); pop();
      for (let s of [-1, 1]) {
        push(); translate(s * 8.8, -1, 0); sphere(3.6, 8, 6); pop();
      }
      fill(80, 220, 255);
      push(); translate(7.2, 3.4, 5); box(1, 1, 7); pop();
    } else if (this.hat === 4) {
      fill(130, 140, 155);
      push(); translate(0, -7.5, 0); box(16.6, 6, 16.6); pop();
      fill(245, 240, 225);
      for (let s of [-1, 1]) {
        push(); translate(s * 9.5, -10, 0); rotateZ(-s * 0.5); box(2.8, 8, 2.8); pop();
      }
      fill(hair[0], hair[1], hair[2]);
      push(); translate(0, -1, -6.5); box(15, 9, 3.4); pop();
    } else if (this.hat === 5) {
      fill(20, 20, 25);
      push(); translate(0, -5, 0); box(16, 6, 15); pop();
      fill(180, 30, 40);
      push(); translate(0, -5, 7); box(16.5, 3, 2); pop();
    }
  }
}

// ============================================================================
// BALL, PARTICLES, PICKUPS
// ============================================================================
class Ball3D {
  constructor(x, y, z) {
    this.x = x; this.y = y; this.z = z;
    this.vx = 0; this.vy = 0; this.vz = 0;
    this.r = 12; this.isFire = false;
    this.owner = null; this.freeze = 0; this.idle = 0;
    this.lastKicker = null; this.lastType = "";
  }

  update(ts) {
    if (this.freeze > 0) this.freeze -= ts;
    if (this.owner) {
      this.idle = 0;
      return;
    }

    if (magnetTimer > 0 && me) {
      let dx = me.x - this.x, dz = me.z - this.z;
      let d = Math.hypot(dx, dz);
      if (d > 5 && d < 280) {
        this.vx += (dx / d) * 0.6;
        this.vz += (dz / d) * 0.6;
      }
    }

    this.x += this.vx * ts;
    this.y += this.vy * ts;
    this.z += this.vz * ts;
    let sp = Math.hypot(this.vx, this.vz);
    if (sp > 14 && frameCount % 2 === 0) {
      burst(this.x, this.y, this.z, this.isFire ? color(255, 120, 20) : color(255, 255, 255, 200), 1, 0.5, this.isFire ? 6 : 3, 18, 0);
    }

    this.vy += GRAVITY * ts;
    let bounce = THEMES[stadiumTheme].rain ? 0.72 : 0.65;
    let friction = THEMES[stadiumTheme].rain ? 0.985 : 0.978;
    if (this.y > -this.r) {
      this.y = -this.r;
      if (abs(this.vy) > 1.5) this.vy *= -bounce;
      else this.vy = 0;
      this.vx *= friction;
      this.vz *= friction;
    } else {
      this.vx *= 0.994;
      this.vz *= 0.994;
    }
    if (sp < 9) this.isFire = false;

    let gl = PITCH_W / 2;
    if (abs(this.x) <= gl) {
      if (this.z < -PITCH_D / 2 + this.r) { this.z = -PITCH_D / 2 + this.r; this.vz *= -0.75; }
      if (this.z > PITCH_D / 2 - this.r) { this.z = PITCH_D / 2 - this.r; this.vz *= -0.75; }
    }

    let goalW = megaGoalTimer > 0 ? GOAL_W * 0.55 : GOAL_W;
    let inZ = this.z > -goalW / 2 && this.z < goalW / 2;
    let underBar = this.y > -GOAL_H;
    for (let s of [-1, 1]) {
      let beyond = s * this.x;
      if (beyond > gl - this.r) {
        let inNet = beyond > gl;
        if ((inZ && underBar) || inNet) {
          if (beyond > gl) this.triggerGoal(s < 0 ? "RED" : "BLUE");
          if (inNet) {
            this.z = constrain(this.z, -goalW / 2 + this.r, goalW / 2 - this.r);
            if (this.y < -GOAL_H + this.r) {
              this.y = -GOAL_H + this.r;
              this.vy = abs(this.vy) * 0.3;
            }
            this.vx *= 0.9;
            this.vz *= 0.9;
            if (beyond > gl + GOAL_DEPTH - this.r) {
              this.x = s * (gl + GOAL_DEPTH - this.r);
              this.vx *= -0.3;
            }
          }
        } else {
          this.x = s * (gl - this.r);
          this.vx *= -0.78;
        }
      }
    }

    if (sp < 0.3 && this.y >= -this.r - 0.5 && abs(this.x) < gl) this.idle++;
    else this.idle = 0;
    if (this.idle > 420 && gameState === "PLAYING" && !isTutorial) {
      this.x = 0; this.z = 0; this.vx = this.vz = 0; this.idle = 0;
      showToast("BALL RESET");
    }
  }

  triggerGoal(team) {
    if (gameState !== "PLAYING") return;
    playSFX("goal");
    this.owner = null;
    recordingReplay = false;
    if (team === "BLUE") {
      scoreBlue++;
      matchStats.goals++;
      me.celebrate = 130;
      if (isTutorial) {
        showToast("GOAL! (training goals earn no coins)");
      } else {
        comboCount++;
        let reward = 40 * comboCount;
        coins += reward;
        matchStats.coinsEarned += reward;
        addXP(45 * comboCount);
        showToast(`GOAL! ${comboCount}x COMBO (+${reward} COINS)`);
        unlockAchievement("firstGoal");
        if (this.lastKicker === me) {
          if (this.lastType === "chip") {
            counters.chipGoals++;
            updateDailyProgress("chip3");
            if (counters.chipGoals >= 5) unlockAchievement("chipMaster");
          }
          if (this.lastType === "super") unlockAchievement("superKick");
        }
      }
    } else {
      scoreRed++;
      comboCount = 0;
      if (!isTutorial) matchStats.conceded++;
      cpu.celebrate = 130;
    }
    lastScorer = team;
    screenShake = 15;
    slowMo = 50;
    goalTimer = isTutorial ? 90 : 110;
    gameState = "GOAL";
    let c = team === "BLUE" ? color(50, 150, 255) : color(255, 60, 60);
    let gold = color(255, 225, 50);
    let n = settings.quality === "LOW" ? 35 : 70;
    for (let i = 0; i < n; i++) {
      particles.push(new Particle(this.x, this.y, this.z, random() > 0.3 ? c : gold, 9, 7, 110, 0.25));
    }
  }

  show() {
    push();
    translate(this.x, -0.6, this.z);
    rotateX(HALF_PI);
    let k = constrain(map(this.y, -150, 0, 0.3, 1), 0.3, 1);
    fill(0, 0, 0, 100 * k);
    noStroke();
    ellipse(0, 0, this.r * 2.3 * k, this.r * 2.3 * k);
    pop();
    push();
    translate(this.x, this.y, this.z);
    rotateZ(this.x * 0.055);
    rotateX(this.z * 0.055);
    noStroke();
    let skin = BALL_SKINS[ballSkinIdx];
    if (this.isFire) emissiveMaterial(255, 110, 20);
    else {
      fill(skin.col[0], skin.col[1], skin.col[2]);
      if (ballSkinIdx === 0) texture(ballTexture);
    }
    sphere(this.r, 14, 12);
    pop();
  }
}

class Particle {
  constructor(x, y, z, col, spd, size, life, grav) {
    this.x = x; this.y = y; this.z = z;
    this.vx = random(-spd, spd);
    this.vy = random(-spd, spd * 0.2);
    this.vz = random(-spd, spd);
    this.r = red(col); this.g = green(col); this.b = blue(col);
    this.size = size; this.life = life; this.maxLife = life; this.grav = grav;
  }
  update() {
    this.x += this.vx;
    this.y += this.vy;
    this.z += this.vz;
    this.vy += this.grav;
    this.life -= 2;
  }
  show() {
    push();
    translate(this.x, this.y, this.z);
    rotateX(frameCount * 0.1);
    rotateY(frameCount * 0.1);
    fill(this.r, this.g, this.b, 255 * this.life / this.maxLife);
    noStroke();
    box(this.size, this.size, this.size * 0.35);
    pop();
  }
}

class Pickup {
  constructor(type) {
    this.type = type;
    this.x = random(-380, 380);
    this.z = random(-230, 230);
    this.life = 720;
    this.t = random(TWO_PI);
  }
  update() {
    this.life--;
    this.t += 0.06;
    for (let p of players) {
      if (dist(p.x, p.z, this.x, this.z) < 30) {
        if (this.type === "BOLT") {
          p.boost = 420;
          if (p.isHuman) showToast("SPEED BOOST!");
        } else if (this.type === "FIRE") {
          p.fireNext = true;
          if (p.isHuman) showToast("NEXT SHOT IS FIRE!");
        } else if (this.type === "ICE") {
          p.opp.freeze = 150;
          showToast(p.isHuman ? "CPU FROZEN!" : "YOU'RE FROZEN!");
        } else if (this.type === "MAGNET") {
          magnetTimer = 360;
          if (p.isHuman) showToast("BALL MAGNET!");
        } else if (this.type === "MEGA") {
          megaGoalTimer = 480;
          if (p.isHuman) showToast("CPU GOAL SHRUNK!");
        } else if (this.type === "CLONE") {
          cloneDecoy = new Striker(p.x + 40, p.z, p.team, false);
          cloneDecoy.isClone = true;
          cloneDecoy.life = 300;
          if (p.isHuman) showToast("CLONE DECOY!");
        }
        burst(this.x, -20, this.z, color(255, 240, 120), 20, 5, 6, 40, 0.1);
        playSFX("pickup");
        this.life = 0;
        return;
      }
    }
  }
  show() {
    let c = this.type === "BOLT" ? [255, 230, 40] :
            this.type === "FIRE" ? [255, 120, 20] :
            this.type === "ICE" ? [90, 210, 255] :
            this.type === "MAGNET" ? [180, 80, 255] :
            this.type === "MEGA" ? [255, 80, 120] : [100, 255, 180];
    push();
    translate(this.x, -24 + sin(this.t) * 5, this.z);
    rotateY(this.t);
    noStroke();
    emissiveMaterial(c[0], c[1], c[2]);
    if (this.type === "BOLT") box(12, 18, 6);
    else if (this.type === "FIRE") sphere(10, 10, 8);
    else if (this.type === "CLONE") box(10, 16, 8);
    else {
      rotateZ(QUARTER_PI);
      box(14);
    }
    pop();
    push();
    translate(this.x, -1, this.z);
    rotateX(HALF_PI);
    noFill();
    stroke(c[0], c[1], c[2], 200);
    strokeWeight(3);
    ellipse(0, 0, 36 + sin(this.t * 2) * 4, 36 + sin(this.t * 2) * 4);
    pop();
  }
}

// ============================================================================
// STADIUM  (static parts are baked into cached geometry for speed)
// ============================================================================
function drawGround() {
  let th = THEMES[stadiumTheme];
  noStroke();
  push();
  translate(0, 2, 0);
  rotateX(HALF_PI);
  fill(24, 30, 42);
  plane(PITCH_W + 520, PITCH_D + 520);
  pop();

  let stripes = 14, sw = PITCH_W / stripes;
  for (let i = 0; i < stripes; i++) {
    push();
    translate(-PITCH_W / 2 + sw * i + sw / 2, 0, 0);
    rotateX(HALF_PI);
    let c = i % 2 === 0 ? th.grass1 : th.grass2;
    fill(c[0], c[1], c[2]);
    plane(sw, PITCH_D);
    pop();
  }
}

function drawBleacherStructure() {
  noStroke();
  for (let side of [-1, 1]) {
    for (let tier = 0; tier < 4; tier++) {
      push();
      translate(0, -12 - tier * 24, side * (PITCH_D / 2 + 55 + tier * 32));
      if (tier % 2 === 0) fill(42, 52, 70); else fill(32, 40, 56);
      box(PITCH_W + 160, 24, 32);
      pop();
    }
  }
  for (let end of [-1, 1]) {
    for (let tier = 0; tier < 4; tier++) {
      push();
      translate(end * (PITCH_W / 2 + 55 + tier * 30), -12 - tier * 24, 0);
      if (tier % 2 === 0) fill(42, 52, 70); else fill(32, 40, 56);
      box(32, 24, PITCH_D + 160);
      pop();
    }
  }

  let arena = ARENA_PALETTES[stadiumTheme];
  noStroke();
  for (let side of [-1, 1]) {
    push();
    translate(0, -2, side * (PITCH_D / 2 + 36));
    fill(arena.primary[0], arena.primary[1], arena.primary[2]);
    box(PITCH_W + 120, 8, 8);
    pop();
  }
  for (let end of [-1, 1]) {
    push();
    translate(end * (PITCH_W / 2 + 36), -2, 0);
    fill(arena.secondary[0], arena.secondary[1], arena.secondary[2]);
    box(8, 8, PITCH_D + 120);
    pop();
  }

  let pal = JERSEYS[jerseyIdx];
  fill(pal.main[0], pal.main[1], pal.main[2]);
  push(); translate(0, -10, -PITCH_D / 2 - 22); box(PITCH_W + 40, 20, 6); pop();
  fill(215, 40, 50);
  push(); translate(0, -10, PITCH_D / 2 + 22); box(PITCH_W + 40, 20, 6); pop();
}

function drawArenaStructure() {
  let arena = ARENA_PALETTES[stadiumTheme];
  noStroke();

  for (let side of [-1, 1]) {
    let z = side * (PITCH_D / 2 + 165);
    push();
    translate(0, -192, z);
    fill(arena.dark[0], arena.dark[1], arena.dark[2]);
    box(PITCH_W + 340, 20, 30);
    translate(0, 11, 0);
    emissiveMaterial(arena.primary[0], arena.primary[1], arena.primary[2]);
    box(PITCH_W + 330, 3, 32);
    pop();

    for (let x = -600; x <= 600; x += 300) {
      push();
      translate(x, -100, z);
      fill(67, 78, 101);
      box(12, 184, 20);
      pop();
    }

    for (let x = -500; x <= 500; x += 100) {
      push();
      translate(x, -166, side * (PITCH_D / 2 + 142));
      fill((x / 100) % 2 === 0 ? arena.primary[0] : arena.secondary[0],
           (x / 100) % 2 === 0 ? arena.primary[1] : arena.secondary[1],
           (x / 100) % 2 === 0 ? arena.primary[2] : arena.secondary[2]);
      triangle(-12, 0, 12, 0, 0, 25);
      pop();
    }
  }

  for (let end of [-1, 1]) {
    let x = end * (PITCH_W / 2 + 165);
    push();
    translate(x, -192, 0);
    fill(arena.dark[0], arena.dark[1], arena.dark[2]);
    box(30, 20, PITCH_D + 340);
    translate(0, 11, 0);
    emissiveMaterial(arena.secondary[0], arena.secondary[1], arena.secondary[2]);
    box(32, 3, PITCH_D + 330);
    pop();

    for (let z = -300; z <= 300; z += 150) {
      push();
      translate(x, -100, z);
      fill(67, 78, 101);
      box(20, 184, 12);
      pop();
    }
  }

  for (let sx of [-1, 1]) {
    for (let sz of [-1, 1]) {
      push();
      translate(sx * (PITCH_W / 2 + 165), -155, sz * (PITCH_D / 2 + 165));
      fill(83, 98, 125);
      box(28, 260, 28);
      translate(0, -133, 0);
      emissiveMaterial(arena.primary[0], arena.primary[1], arena.primary[2]);
      box(74, 16, 48);
      for (let i = -2; i <= 2; i++) {
        push();
        translate(i * 12, 14, 0);
        sphere(5, 8, 6);
        pop();
      }
      pop();
    }
  }
}

function drawCrowdTier(tier, cheer, isStatic) {
  noStroke();
  for (let c of crowdList) {
    if (c.tier !== tier) continue;
    let b = isStatic ? 0 : abs(sin(frameCount * 0.08 + c.phase)) * (cheer || 1.5);
    push();
    translate(c.x, c.y - b, c.z);
    fill(c.col[0], c.col[1], c.col[2]);
    box(11, 14, 8);
    translate(0, -11, 0);
    fill(255, 215, 170);
    box(8, 8, 8);
    pop();
  }
}

function ensureStadiumGeo() {
  let key = stadiumTheme + "|" + jerseyIdx;
  if (key === geoKey) return;
  geoKey = key;
  geoGround = null; geoBleach = null; geoArena = null; geoCrowd = [];
  if (typeof buildGeometry !== "function") return;
  try {
    geoGround = buildGeometry(() => drawGround());
    geoBleach = buildGeometry(() => drawBleacherStructure());
    geoArena = buildGeometry(() => drawArenaStructure());
    for (let t = 0; t < 4; t++) {
      geoCrowd.push(buildGeometry(() => drawCrowdTier(t, 0, true)));
    }
  } catch (e) {
    geoGround = null; geoBleach = null; geoArena = null; geoCrowd = [];
  }
}

function paintStadiumDisplay() {
  if (!stadiumDisplay) return;
  let g = stadiumDisplay;
  let pal = ARENA_PALETTES[stadiumTheme];
  g.background(7, 12, 24);
  g.noStroke();
  g.fill(12, 22, 38);
  g.rect(8, 8, 496, 176, 12);
  g.stroke(pal.primary[0], pal.primary[1], pal.primary[2]);
  g.strokeWeight(5);
  g.noFill();
  g.rect(10, 10, 492, 172, 12);
  g.noStroke();
  for (let x = 20; x < 500; x += 24) {
    g.fill(pal.primary[0], pal.primary[1], pal.primary[2], x % 48 === 20 ? 100 : 35);
    g.rect(x, 20, 12, 3);
    g.rect(x, 169, 12, 3);
  }
  g.textAlign(CENTER, CENTER);
  g.textStyle(BOLD);
  g.fill(220, 236, 255);
  g.textSize(20);
  g.text("TURBO STRIKE  •  ARENA LIVE", 256, 39);
  g.fill(55, 160, 255);
  g.textSize(52);
  g.text(String(scoreBlue), 183, 103);
  g.fill(255, 255, 255);
  g.textSize(36);
  g.text(":", 256, 103);
  g.fill(255, 76, 91);
  g.textSize(52);
  g.text(String(scoreRed), 329, 103);
  g.fill(210, 224, 242);
  g.textSize(17);
  let clock = `${floor(max(0, matchTime) / 60)}:${String(floor(max(0, matchTime) % 60)).padStart(2, "0")}`;
  let status = gameMode === "FIRST5" ? "FIRST TO 5" :
               gameMode === "GOLDEN" ? "GOLDEN GOAL" :
               gameState === "PLAYING" ? `LIVE MATCH  •  ${clock}` : "READY FOR KICKOFF";
  g.text(status, 256, 150);
}

function drawStadiumDisplay() {
  if (!stadiumDisplay) return;
  if (frameCount % 8 === 0) paintStadiumDisplay();
  push();
  translate(0, -275, -PITCH_D / 2 - 180);
  noStroke();
  fill(8, 14, 25);
  box(330, 128, 24);
  emissiveMaterial(ARENA_PALETTES[stadiumTheme].primary[0],
                   ARENA_PALETTES[stadiumTheme].primary[1],
                   ARENA_PALETTES[stadiumTheme].primary[2]);
  box(338, 5, 28);
  translate(0, 0, 13);
  texture(stadiumDisplay);
  plane(304, 114);
  pop();
}

function drawArenaSkyFeature() {
  let size = stadiumTheme === 0 ? 48 : stadiumTheme === 3 ? 0 : 92;
  if (!size) return;
  let col = stadiumTheme === 0 ? [165, 205, 255] :
            stadiumTheme === 1 ? [255, 235, 155] : [255, 145, 105];
  push();
  translate(stadiumTheme === 2 ? 410 : -410, -470, -1050);
  noStroke();
  emissiveMaterial(col[0], col[1], col[2]);
  sphere(size, 20, 14);
  pop();
}

function drawArenaSpotlights() {
  if (stadiumTheme === 1 || settings.quality === "LOW") return;
  let arena = ARENA_PALETTES[stadiumTheme];
  for (let side of [-1, 1]) {
    let sweep = sin(frameCount * 0.012 + side) * 260;
    let x = side * (PITCH_W / 2 + 165);
    let z = -PITCH_D / 2 - 165;
    push();
    stroke(arena.primary[0], arena.primary[1], arena.primary[2], 22);
    strokeWeight(12);
    line(x, -245, z, sweep, -660, -1080);
    stroke(arena.primary[0], arena.primary[1], arena.primary[2], 130);
    strokeWeight(1.5);
    line(x, -245, z, sweep, -660, -1080);
    pop();
  }
}

function drawStadium() {
  ensureStadiumGeo();
  noStroke();
  if (geoGround) model(geoGround); else drawGround();

  let arena = ARENA_PALETTES[stadiumTheme];
  push();
  translate(0, -0.5, 0);
  rotateX(HALF_PI);
  noFill();
  stroke(arena.primary[0], arena.primary[1], arena.primary[2], 90);
  strokeWeight(12);
  rect(-PITCH_W / 2, -PITCH_D / 2, PITCH_W, PITCH_D);
  stroke(arena.secondary[0], arena.secondary[1], arena.secondary[2], 90);
  strokeWeight(3);
  ellipse(0, 0, 180, 180);
  pop();

  push();
  translate(0, -1, 0);
  rotateX(HALF_PI);
  stroke(255, 255, 255, 225);
  strokeWeight(4);
  noFill();
  rect(-PITCH_W / 2, -PITCH_D / 2, PITCH_W, PITCH_D);
  line(0, -PITCH_D / 2, 0, PITCH_D / 2);
  ellipse(0, 0, 165, 165);
  rect(-PITCH_W / 2, -170, 145, 340);
  rect(PITCH_W / 2 - 145, -170, 145, 340);
  rect(-PITCH_W / 2, -GOAL_W / 2 - 20, 55, GOAL_W + 40);
  rect(PITCH_W / 2 - 55, -GOAL_W / 2 - 20, 55, GOAL_W + 40);
  fill(255);
  noStroke();
  ellipse(0, 0, 8, 8);
  ellipse(-PITCH_W / 2 + 105, 0, 7, 7);
  ellipse(PITCH_W / 2 - 105, 0, 7, 7);
  pop();

  drawGoal3D(-PITCH_W / 2, -1);
  drawGoal3D(PITCH_W / 2, 1);
  drawArenaSkyFeature();
  drawArenaSpotlights();

  if (gameState !== "LOCKER" && gameState !== "SETTINGS" && gameState !== "TROPHY") {
    noStroke();
    if (geoBleach) model(geoBleach); else drawBleacherStructure();
    if (geoArena) model(geoArena); else drawArenaStructure();
    drawStadiumDisplay();
    if (settings.quality !== "LOW") {
      let cheering = gameState === "GOAL" || gameState === "REPLAY";
      for (let t = 0; t < 4; t++) {
        if (geoCrowd[t]) {
          push();
          if (cheering) translate(0, -abs(sin(frameCount * 0.16 + t * 0.9)) * 7, 0);
          model(geoCrowd[t]);
          pop();
        } else {
          drawCrowdTier(t, cheering ? 7 : 1.5, false);
        }
      }
      drawFloodlights();
    }
  }
}

function drawGoal3D(xp, dir) {
  let gw = (megaGoalTimer > 0 && dir > 0) ? GOAL_W * 0.55 : GOAL_W;
  let goalGlow = dir > 0 ? [45, 165, 255] : [255, 65, 85];
  push();
  noStroke();
  fill(250);
  push(); translate(xp, -GOAL_H / 2, -gw / 2); cylinder(4.5, GOAL_H, 10, 1); pop();
  push(); translate(xp, -GOAL_H / 2, gw / 2); cylinder(4.5, GOAL_H, 10, 1); pop();
  push(); translate(xp, -GOAL_H, 0); rotateX(HALF_PI); cylinder(4.5, gw + 9, 10, 1); pop();
  emissiveMaterial(goalGlow[0], goalGlow[1], goalGlow[2]);
  push(); translate(xp, -GOAL_H, -gw / 2); sphere(8, 10, 8); pop();
  push(); translate(xp, -GOAL_H, gw / 2); sphere(8, 10, 8); pop();
  stroke(235, 235, 235, 130);
  strokeWeight(1);
  let bx = xp + dir * GOAL_DEPTH, hw = gw / 2;
  for (let i = -4; i <= 4; i++) {
    let z = i * hw / 4;
    line(bx, 0, z, bx, -GOAL_H * 0.78, z);
    line(xp, -GOAL_H, z, bx, -GOAL_H * 0.78, z);
  }
  for (let j = 0; j <= 3; j++) line(bx, -j * GOAL_H * 0.26, -hw, bx, -j * GOAL_H * 0.26, hw);
  for (let s of [-1, 1]) {
    line(xp, -GOAL_H, s * hw, bx, -GOAL_H * 0.78, s * hw);
    line(xp, 0, s * hw, bx, 0, s * hw);
    line(bx, 0, s * hw, bx, -GOAL_H * 0.78, s * hw);
  }
  pop();
}

function drawFloodlights() {
  let arena = ARENA_PALETTES[stadiumTheme];
  noStroke();
  for (let sx of [-1, 1]) {
    for (let sz of [-1, 1]) {
      push();
      translate(sx * (PITCH_W / 2 + 120), -120, sz * (PITCH_D / 2 + 200));
      fill(70, 78, 95);
      cylinder(5, 240, 8, 1);
      translate(0, -125, 0);
      emissiveMaterial(arena.primary[0], arena.primary[1], arena.primary[2]);
      box(54, 14, 24);
      for (let i = -1; i <= 1; i++) {
        push();
        translate(i * 16, 0, 0);
        sphere(5, 8, 6);
        pop();
      }
      pop();
    }
  }
}

// ============================================================================
// UI SCREENS
// ============================================================================
function drawTopBar() {
  box2(16, 14, 195, 42, 10, [15, 20, 32, 235]);
  T(`RANK LVL ${playerLevel}`, 28, 28, 14, [255, 215, 50]);
  box2(28, 40, 165, 7, 4, [45, 55, 75]);
  box2(28, 40, constrain(map(xp, 0, playerLevel * 100, 0, 165), 0, 165), 7, 4, [60, 200, 255]);
  box2(222, 14, 125, 42, 10, [15, 20, 32, 235]);
  ui.fill(255, 210, 40);
  ui.ellipse(242, 35, 16, 16);
  T(String(coins), 258, 35, 15, [255, 255, 255]);
}

function drawTitleUI() {
  let pal = ARENA_PALETTES[stadiumTheme];
  let pulse = 110 + 35 * sin(frameCount * 0.06);
  box2(W / 2 - 270, H / 2 - 138, 540, 218, 16, [8, 14, 28, 145], [pal.primary[0], pal.primary[1], pal.primary[2]]);
  box2(W / 2 - 185, H / 2 - 11, 370, 2, 0, [pal.secondary[0], pal.secondary[1], pal.secondary[2], 180]);
  T(`LIVE FROM ${THEMES[stadiumTheme].name.toUpperCase()}`, W / 2, H / 2 - 122, 12, [pal.primary[0], pal.primary[1], pal.primary[2]], CENTER);
  T(GAME_NAME, W / 2, H / 2 - 80, 56, [255, 215, 40], CENTER);
  T("1V1 ARENA SOCCER  •  CHASE THE SPOTLIGHT", W / 2, H / 2 - 30, 16, [200, 220, 255], CENTER, false);
  if (frameCount % 60 < 40) {
    T("PRESS ANY KEY OR CLICK TO START", W / 2, H / 2 + 58, 18, [255, 255, 255, pulse], CENTER);
  }
  T("LEAGUE NIGHT  •  SEASON ZERO", W / 2, H / 2 + 82, 10, [155, 175, 205], CENTER, false);
}

function drawMainMenuUI() {
  box2(24, 72, 430, 460, 14, [12, 17, 28, 235]);
  drawTopBar();
  T(GAME_NAME, 46, 112, 36, [255, 215, 40]);
  T("1v1 ARENA SOCCER  •  BEAT THE CPU", 48, 146, 13, [190, 210, 235], LEFT, false);

  let m = MODES.find(x => x.id === gameMode);
  T("GAME MODE:", 48, 180, 13, [255, 255, 255]);
  T(m.desc, 150, 180, 12, [150, 175, 210], LEFT, false);
  MODES.forEach((md, i) => {
    registerButton("m" + i, 48 + (i % 2) * 190, 194 + floor(i / 2) * 42, 180, 36, md.label,
      gameMode === md.id ? [30, 135, 255] : [38, 48, 68], () => { gameMode = md.id; });
  });

  T("DIFFICULTY:", 48, 290, 13, [255, 255, 255]);
  Object.keys(DIFFS).forEach((d, i) => {
    registerButton("d" + i, 48 + i * 128, 304, 120, 36, d,
      difficulty === d ? [45, 185, 95] : [38, 48, 68], () => { difficulty = d; });
  });

  T("STADIUM:", 48, 360, 13, [255, 255, 255]);
  THEMES.forEach((t, i) => {
    registerButton("t" + i, 48 + (i % 2) * 190, 374 + floor(i / 2) * 38, 180, 34, t.name,
      stadiumTheme === i ? [215, 135, 25] : [38, 48, 68], () => {
        stadiumTheme = i;
        generateCrowd();
        initRain();
        paintStadiumDisplay();
      });
  });

  registerButton("play", 48, 460, 180, 48, "PLAY MATCH", [35, 195, 95], () => {
    isCareer = gameMode === "CAREER";
    if (isCareer) careerOpponent = min(careerProgress, 3);
    startNewMatch(false);
  });
  registerButton("tutorial", 240, 460, 180, 48, achievements.graduate ? "TUTORIAL" : "TUTORIAL  ★ NEW", [60, 140, 220], () => startNewMatch(true));

  registerButton("locker", 48, 520, 180, 36, "LOCKER & UPGRADES", [145, 65, 235], () => transitionTo("LOCKER"));
  registerButton("settings", 240, 520, 180, 36, "SETTINGS", [70, 80, 100], () => transitionTo("SETTINGS"));
  registerButton("trophy", W - 160, 14, 140, 36, "TROPHIES", [180, 140, 40], () => transitionTo("TROPHY"));

  box2(W - 310, H - 110, 290, 90, 10, [20, 28, 45, 230]);
  T("DAILY CHALLENGE", W - 295, H - 95, 13, [255, 215, 50]);
  T(dailyChallenge.text || "None", W - 295, H - 72, 12, [220, 230, 245], LEFT, false);
  T(`${dailyChallenge.progress}/${dailyChallenge.target}`, W - 295, H - 50, 14, dailyChallenge.completed ? [80, 255, 120] : [255, 200, 80]);

  drawControlsCard(W - 310, H - 300);
  if (toastTimer > 0) drawToast();
}

function drawControlsCard(x, y) {
  box2(x, y, 290, 175, 12, [12, 17, 28, 225]);
  T("CONTROLS", x + 16, y + 18, 14, [255, 215, 50]);
  let rows = [
    ["MOVE", "WASD / Arrows / Stick"],
    ["SHOOT", "Hold SPACE, release / Click / A"],
    ["DASH", "F / LT-RT"],
    ["TACKLE", "C / Right-Click / B"],
    ["CHIP", "E / X"],
    ["SUPER", "R (full hype) / Y"],
    ["CAM / PAUSE", "V / P / Start"]
  ];
  rows.forEach((r, i) => {
    T(r[0], x + 16, y + 42 + i * 17, 11, [120, 200, 255]);
    T(r[1], x + 100, y + 42 + i * 17, 11, [230, 235, 245], LEFT, false);
  });
}

function drawLockerUI() {
  drawTopBar();
  let cx = W / 2;
  box2(cx - 140, 80, 290, 380, 12, [15, 20, 32, 235]);
  T("PLAYER UPGRADES", cx - 120, 108, 18, [255, 215, 50]);
  let list = [["speed", "Sprint Speed"], ["power", "Shot Power"], ["control", "Ball Control"]];
  list.forEach(([key, name], i) => {
    let lvl = stats[key], cost = lvl * 75, y = 145 + i * 95;
    T(`${name} (LVL ${lvl}/5)`, cx - 120, y + 8, 15, [255, 255, 255]);
    for (let p = 0; p < 5; p++) {
      box2(cx - 120 + p * 48, y + 24, 42, 8, 3, p < lvl ? [60, 210, 120] : [50, 60, 80]);
    }
    registerButton("u" + key, cx - 120, y + 40, 240, 34, lvl >= 5 ? "MAXED OUT" : `UPGRADE (${cost}c)`,
      lvl >= 5 ? [60, 70, 85] : [30, 130, 255], () => {
        if (stats[key] >= 5) return;
        let c = stats[key] * 75;
        if (coins >= c) {
          coins -= c;
          stats[key]++;
          showToast(`${name.toUpperCase()} → LVL ${stats[key]}!`);
          saveGame();
        } else showToast("NOT ENOUGH COINS!");
      });
  });

  box2(W - 290, 80, 265, 420, 12, [15, 20, 32, 235]);
  T("COSMETICS", W - 270, 106, 16, [255, 255, 255]);
  let pal = JERSEYS[jerseyIdx];
  registerButton("jersey", W - 270, 130, 225, 36, `Jersey: ${pal.name}`, pal.main, () => {
    jerseyIdx = (jerseyIdx + 1) % JERSEYS.length;
    saveGame();
  });

  T("HATS", W - 270, 180, 13, [200, 210, 230]);
  HAT_NAMES.forEach((n, i) => {
    let owned = unlockedHats[i], eq = selectedHat === i;
    registerButton("h" + i, W - 270, 198 + i * 38, 225, 34,
      eq ? `✓ ${n}` : (owned ? n : `${n} (${HAT_PRICES[i]}c)`),
      eq ? [40, 185, 95] : (owned ? [50, 65, 90] : [195, 130, 25]), () => {
        if (unlockedHats[i]) {
          selectedHat = i;
          saveGame();
        } else if (coins >= HAT_PRICES[i]) {
          coins -= HAT_PRICES[i];
          unlockedHats[i] = true;
          selectedHat = i;
          showToast(`UNLOCKED ${n.toUpperCase()}!`);
          saveGame();
        } else showToast("NOT ENOUGH COINS!");
      });
  });

  T("BALL SKIN", W - 270, 440, 12, [200, 210, 230]);
  let bs = BALL_SKINS[ballSkinIdx];
  registerButton("ball", W - 270, 455, 225, 32, bs.name, bs.col, () => {
    let next = (ballSkinIdx + 1) % BALL_SKINS.length;
    if (unlockedBalls[next] || next === 0) {
      ballSkinIdx = next;
      saveGame();
    } else if (coins >= 180) {
      coins -= 180;
      unlockedBalls[next] = true;
      ballSkinIdx = next;
      showToast(`UNLOCKED ${BALL_SKINS[next].name} BALL!`);
      saveGame();
    } else showToast("Need 180 coins to unlock next ball");
  });

  registerButton("back", cx - 170, H - 66, 150, 46, "MAIN MENU", [60, 70, 90], () => goMenu());
  registerButton("kick", cx + 10, H - 66, 170, 46, "KICK OFF!", [35, 195, 95], () => startNewMatch(false));
  if (toastTimer > 0) drawToast();
}

function drawSettingsUI() {
  drawTopBar();
  box2(W / 2 - 220, 80, 440, 450, 12, [15, 20, 32, 240]);
  T("SETTINGS", W / 2, 110, 24, [255, 215, 50], CENTER);

  T(`SFX Volume: ${floor(settings.sfxVol * 100)}%`, W / 2 - 180, 160, 15, [230, 230, 240]);
  registerButton("sfx-", W / 2 - 40, 145, 50, 32, "-", [60, 70, 90], () => {
    settings.sfxVol = max(0, settings.sfxVol - 0.1);
    saveGame();
  });
  registerButton("sfx+", W / 2 + 20, 145, 50, 32, "+", [60, 70, 90], () => {
    settings.sfxVol = min(1, settings.sfxVol + 0.1);
    saveGame();
  });

  T(`Music: ${settings.musicOn ? "ON" : "OFF"}`, W / 2 - 180, 210, 15, [230, 230, 240]);
  registerButton("mus", W / 2 - 40, 195, 110, 32, settings.musicOn ? "MUTE MUSIC" : "UNMUTE", [80, 100, 140], () => {
    settings.musicOn = !settings.musicOn;
    setMusicVolume(settings.musicVol);
    if (!settings.musicOn) stopMusic();
    saveGame();
  });

  T(`Camera Shake: ${settings.shake ? "ON" : "OFF"}`, W / 2 - 180, 260, 15, [230, 230, 240]);
  registerButton("shake", W / 2 - 40, 245, 110, 32, "TOGGLE", [80, 100, 140], () => {
    settings.shake = !settings.shake;
    saveGame();
  });

  T(`Graphics: ${settings.quality}`, W / 2 - 180, 310, 15, [230, 230, 240]);
  registerButton("quality", W / 2 - 40, 295, 110, 32, "TOGGLE", [80, 100, 140], () => {
    settings.quality = settings.quality === "HIGH" ? "LOW" : "HIGH";
    initRain();
    saveGame();
  });
  T("LOW hides the crowd for max speed", W / 2 + 85, 311, 11, [140, 150, 170], LEFT, false);

  T(`FPS Counter: ${settings.showFps ? "ON" : "OFF"}`, W / 2 - 180, 360, 15, [230, 230, 240]);
  registerButton("fps", W / 2 - 40, 345, 110, 32, "TOGGLE", [80, 100, 140], () => {
    settings.showFps = !settings.showFps;
    saveGame();
  });
  T("(F3 also works)", W / 2 + 85, 361, 11, [140, 150, 170], LEFT, false);

  T("Progress is auto-saved", W / 2, 420, 13, [150, 160, 180], CENTER, false);
  T("Gamepad is auto-detected when connected", W / 2, 442, 13, [150, 160, 180], CENTER, false);

  registerButton("backS", W / 2 - 80, 472, 160, 42, "BACK", [60, 70, 90], () => transitionTo("MENU"));
}

function drawTrophyUI() {
  drawTopBar();
  box2(80, 80, W - 160, H - 160, 12, [15, 20, 32, 240]);
  T("ACHIEVEMENTS", W / 2, 104, 24, [255, 215, 50], CENTER);
  let winPct = record.matches > 0 ? round(100 * record.wins / record.matches) : 0;
  T(`Matches ${record.matches}   Wins ${record.wins} (${winPct}%)   Goals ${record.goals}   Streak ${record.streak}   Best streak ${record.best}`,
    W / 2, 130, 13, [150, 220, 255], CENTER, false);
  ACHIEVEMENT_LIST.forEach((a, i) => {
    let unlocked = achievements[a.id];
    let y = 160 + i * 32;
    box2(110, y - 12, W - 220, 28, 6, unlocked ? [30, 80, 50, 200] : [40, 45, 60, 200]);
    T(unlocked ? "★" : "○", 130, y, 16, unlocked ? [255, 220, 60] : [120, 120, 130]);
    T(a.name, 160, y, 15, unlocked ? [255, 255, 255] : [160, 165, 175]);
    T(a.desc, 340, y, 13, [180, 190, 200], LEFT, false);
  });
  registerButton("backT", W / 2 - 80, H - 90, 160, 42, "BACK", [60, 70, 90], () => transitionTo("MENU"));
}

function drawGameHUD() {
  let cx = W / 2;
  box2(cx - 185, 12, 370, 50, 10, [15, 20, 30, 230]);
  let pal = JERSEYS[jerseyIdx];
  box2(cx - 176, 18, 100, 38, 6, pal.main);
  T("YOU  " + scoreBlue, cx - 126, 37, 18, [255, 255, 255], CENTER);
  box2(cx + 76, 18, 100, 38, 6, cpu.jerseyCol || [230, 50, 55]);
  T(scoreRed + "  " + (isTutorial ? "DUMMY" : (cpu.name || "CPU")), cx + 126, 37, 16, [255, 255, 255], CENTER);
  if (isTutorial) T("TRAINING", cx, 37, 14, [100, 200, 255], CENTER);
  else if (gameMode === "FIRST5") T("FIRST TO 5", cx, 37, 14, [255, 215, 50], CENTER);
  else {
    let t = ceil(matchTime);
    T(`${floor(t / 60)}:${t % 60 < 10 ? "0" : ""}${t % 60}`, cx, 37, 20, matchTime <= 10 ? [255, 80, 80] : [255, 255, 255], CENTER);
  }
  if (comboCount > 1) T(`${comboCount}x GOAL COMBO!`, cx, 76, 13, [255, 185, 30], CENTER);

  registerButton("pause", 16, 14, 90, 36, "PAUSE (P)", [30, 40, 58], () => {
    if (gameState === "PLAYING") gameState = "PAUSED";
  });

  let rW = 115, rH = 70, rX = W - rW - 18, rY = 14;
  box2(rX, rY, rW, rH, 5, [20, 65, 38, 215]);
  ui.stroke(255, 255, 255, 150);
  ui.strokeWeight(1.5);
  ui.line(rX + rW / 2, rY, rX + rW / 2, rY + rH);
  ui.noStroke();
  for (let p of players) {
    let px = map(p.x, -PITCH_W / 2, PITCH_W / 2, rX + 5, rX + rW - 5);
    let pz = map(p.z, -PITCH_D / 2, PITCH_D / 2, rY + 5, rY + rH - 5);
    ui.fill(p.isHuman ? [60, 165, 255] : [255, 70, 70]);
    ui.ellipse(px, pz, 8);
  }
  ui.fill(255, 240, 60);
  ui.ellipse(map(ball.x, -PITCH_W / 2, PITCH_W / 2, rX + 5, rX + rW - 5),
             map(ball.z, -PITCH_D / 2, PITCH_D / 2, rY + 5, rY + rH - 5), 6);

  box2(18, H - 76, 205, 62, 8, [15, 20, 30, 220]);
  let dashReady = me.dashCd <= 0;
  T(dashReady ? `DASH READY [${kl("dash")}]` : "DASH RECHARGING", 28, H - 66, 10, dashReady ? [120, 255, 160] : [210, 210, 210]);
  box2(28, H - 56, 185, 7, 4, [50, 50, 50]);
  box2(28, H - 56, 185 * (1 - constrain(me.dashCd / 75, 0, 1)), 7, 4, [60, 220, 110]);
  T(me.hype >= 100 ? `SUPER KICK READY! [${kl("super")}]` : "HYPE METER", 28, H - 38, 10, me.hype >= 100 ? [255, 190, 40] : [210, 210, 210]);
  box2(28, H - 28, 185, 7, 4, [50, 50, 50]);
  box2(28, H - 28, map(me.hype, 0, 100, 0, 185), 7, 4, me.hype >= 100 ? [255, 110, 20] : [65, 165, 255]);

  let st = [];
  if (me.boost > 0) st.push(`SPEED ${ceil(me.boost / 60)}s`);
  if (me.fireNext) st.push("FIRE SHOT");
  if (me.freeze > 0) st.push("FROZEN!");
  if (cpu.freeze > 0) st.push("CPU FROZEN!");
  if (magnetTimer > 0) st.push("MAGNET");
  if (megaGoalTimer > 0) st.push("GOAL SHRUNK");
  st.forEach((s, i) => T(s, cx, 92 + (comboCount > 1 ? 16 : 0) + i * 16, 12, [120, 230, 255], CENTER));

  if (me.isCharging) {
    box2(W - 210, H - 58, 190, 38, 8, [15, 20, 30, 225]);
    T("SHOT POWER", W - 198, H - 50, 10, [255, 220, 60]);
    box2(W - 198, H - 34, 166, 8, 4, [50, 50, 50]);
    let c = me.charge / 100;
    box2(W - 198, H - 34, 166 * c, 8, 4, [lerp(60, 255, c), lerp(255, 40, c), 60]);
  }

  if (isCareer) {
    T(`vs ${cpu.name} – ${CAREER_OPPONENTS[careerOpponent].desc}`, cx, H - 18, 12, [200, 210, 230], CENTER, false);
  } else if (!isTutorial) {
    box2(cx - 270, H - 34, 540, 24, 6, [15, 20, 30, 200]);
    T(`${kl("up")}${kl("left")}${kl("down")}${kl("right")} Move | ${kl("shoot")} Shoot | ${kl("dash")} Dash | ${kl("tackle")} Tackle | ${kl("chip")} Chip | ${kl("super")} Super | V Cam`,
      cx, H - 22, 10, [225, 225, 225], CENTER, false);
  }

  if (hintTimer > 0) {
    let a = constrain(hintTimer * 8, 0, 255);
    box2(cx - 290, H - 118, 580, 30, 8, [40, 20, 20, a * 0.9], [255, 120, 100]);
    T(hintText, cx, H - 103, 13, [255, 200, 180, a], CENTER);
  }
  if (toastTimer > 0) drawToast();
}

function drawCountdown(remainMs) {
  let n = ceil(remainMs / 1000);
  let frac = n - remainMs / 1000;
  let pop = 1 - constrain(frac * 3, 0, 1);
  let alpha = 255 * (1 - constrain((frac - 0.75) * 4, 0, 1));
  T(String(n), W / 2, H / 2 - 40, 96 + pop * 44, [255, 215, 50, alpha], CENTER);
  T(isTutorial ? "TRAINING STARTS…" : "KICKOFF • EVEN START", W / 2, H / 2 + 30, 22, [255, 255, 255], CENTER);
}

function drawToast() {
  box2(W / 2 - 185, 86, 370, 34, 8, [20, 28, 45, 235], [255, 215, 50]);
  T(toastMessage, W / 2, 103, 14, [255, 230, 80], CENTER);
}

function drawPauseUI() {
  let cx = W / 2, cy = H / 2;
  box2(0, 0, W, H, 0, [10, 15, 25, 215]);
  T("PAUSED", cx, cy - 150, 44, [255, 255, 255], CENTER);
  drawControlsCard(cx - 145, cy - 120);
  registerButton("resume", cx - 215, cy + 70, 200, 46, "RESUME", [40, 185, 95], () => { gameState = "PLAYING"; });
  registerButton("quit", cx + 15, cy + 70, 200, 46, "QUIT TO MENU", [215, 55, 60], () => goMenu());
}

function drawGoalOverlay() {
  let cx = W / 2, cy = H / 2;
  box2(0, cy - 55, W, 110, 0, [0, 0, 0, 130]);
  T("GOAL !!!", cx, cy - 8, 60, lastScorer === "BLUE" ? [60, 170, 255] : [255, 70, 70], CENTER);
  T(lastScorer === "BLUE" ? "YOU SCORE!" : "CPU SCORES!", cx, cy + 34, 20, [255, 255, 255], CENTER);
}

function drawGameOverUI() {
  let cx = W / 2, cy = H / 2;
  box2(0, 0, W, H, 0, [10, 15, 25, 225]);
  let col = scoreBlue > scoreRed ? [60, 220, 120] : (scoreBlue === scoreRed ? [255, 215, 50] : [255, 75, 75]);
  T(scoreBlue > scoreRed ? "VICTORY!" : (scoreBlue === scoreRed ? "DRAW!" : "FULL TIME"), cx, cy - 165, 50, col, CENTER);
  T(`YOU ${scoreBlue}  -  ${scoreRed} ${cpu.name || "CPU"}`, cx, cy - 105, 30, [255, 255, 255], CENTER);
  box2(cx - 190, cy - 60, 380, 175, 12, [20, 28, 44, 240], [80, 150, 255]);
  T(`Goals: ${matchStats.goals}   Steals: ${matchStats.tackles}`, cx, cy - 30, 16, [200, 220, 245], CENTER, false);
  T(`Skill Moves: ${matchStats.skills}   Chips: ${matchStats.chips}`, cx, cy, 16, [200, 220, 245], CENTER, false);
  T(`Coins Earned: +${matchStats.coinsEarned}`, cx, cy + 40, 16, [255, 215, 50], CENTER);
  T(`Level ${playerLevel}  •  ${coins} coins  •  Win streak ${record.streak}`, cx, cy + 75, 16, [80, 210, 255], CENTER);

  if (isCareer && scoreBlue > scoreRed && careerOpponent < 3) {
    registerButton("nextOpp", cx - 100, cy + 130, 200, 42, "NEXT OPPONENT", [40, 180, 90], () => {
      careerOpponent++;
      startNewMatch(false);
    });
  } else {
    registerButton("again", cx - 290, cy + 145, 180, 50, "PLAY AGAIN", [35, 195, 95], () => startNewMatch(false));
    registerButton("up", cx - 90, cy + 145, 180, 50, "UPGRADES", [145, 65, 235], () => transitionTo("LOCKER"));
    registerButton("menu", cx + 110, cy + 145, 180, 50, "MAIN MENU", [60, 70, 90], () => goMenu());
  }
} 
// ============================================================================
// TURBO STRIKE  –  v5 ADD-ON
// PASTE THIS AT THE VERY BOTTOM OF YOUR v4 SKETCH (after the last function).
//
// NEW
//  * SPRINT (hold SHIFT / gamepad bumpers) with a stamina bar
//  * PERFECT STRIKE: release the shot inside the gold zone of the power bar
//  * CURVE SHOTS: hold Z (bend left) or B (bend right) while you shoot
//  * BOOST PADS on the pitch that give a speed burst
//  * NEW PICKUPS: SHIELD (blocks one steal), SHOCKWAVE (blasts the CPU away),
//    COIN (+25 coins)
//  * SMARTER CPU: it now retreats to block your shots (scaled by difficulty)
//  * LONG-RANGE / CHIP goal bonuses and a new achievement
//
// FIXES
//  * Difficulty dash rates were backwards (ROOKIE dashed more than LEGEND)
//  * Clone Decoy used to play for the wrong side, grab the ball and was drawn
//    in the CPU's colour. It now shadows you, can't take the ball, uses your jersey
//  * Gamepad chip/super/dash/tackle fired every frame while held (now one per press)
//  * Gamepad pause now also needs a fresh press
// ============================================================================

// ---------- difficulty fix ----------
DIFFS.ROOKIE.dash = 0.012;
DIFFS.PRO.dash = 0.020;
DIFFS.LEGEND.dash = 0.030;

// ---------- new achievement ----------
ACHIEVEMENT_LIST.push({ id: "perfect", name: "Perfectionist", desc: "Land 3 Perfect Strikes" });

// ---------- shared state ----------
const EXTRA_PICKUPS = { SHIELD: [80, 170, 255], SHOCK: [255, 255, 110], COIN: [255, 200, 40] };
const boostPads = [
  { x: -300, z: -230, cd: 0 }, { x: -300, z: 230, cd: 0 },
  { x: 300, z: -230, cd: 0 },  { x: 300, z: 230, cd: 0 }
];
let extraPickupTimer = 600;
let padPrev = {};

// ---------- input helpers ----------
function humanMove() {
  let k = settings.keys, dx = 0, dz = 0;
  if (isDown(k.left) || isDown("ArrowLeft")) dx -= 1;
  if (isDown(k.right) || isDown("ArrowRight")) dx += 1;
  if (isDown(k.up) || isDown("ArrowUp")) dz -= 1;
  if (isDown(k.down) || isDown("ArrowDown")) dz += 1;
  return [dx, dz];
}

function padEdge(gp, i) {
  let now = !!(gp.buttons[i] && gp.buttons[i].pressed);
  let was = !!padPrev[i];
  padPrev[i] = now;
  return now && !was;
}

// Replaces the original handleInput (duplicate declaration: the last one wins)
function handleInput() {
  me.padSprint = false;
  let pads = navigator.getGamepads ? navigator.getGamepads() : [];
  let gp = null;
  for (let i = 0; i < pads.length; i++) {
    if (pads[i] && pads[i].connected) { gp = pads[i]; break; }
  }
  if (!gp) { padPrev = {}; return; }

  let ax = gp.axes[0] || 0, ay = gp.axes[1] || 0;
  if (abs(ax) > 0.18 || abs(ay) > 0.18) { me.inputDX = ax; me.inputDZ = ay; }
  if (gp.buttons[0] && gp.buttons[0].pressed) me.wantShoot = true;
  if (padEdge(gp, 1)) me.startTackle();
  if (padEdge(gp, 2)) me.kickBall("chip", true);
  if (padEdge(gp, 3)) {
    if (me.hype >= 100) me.kickBall("super", true);
    else showHint("HYPE METER NOT FULL YET");
  }
  let e6 = padEdge(gp, 6), e7 = padEdge(gp, 7);
  if (e6 || e7) me.startDash();
  me.padSprint = !!((gp.buttons[4] && gp.buttons[4].pressed) || (gp.buttons[5] && gp.buttons[5].pressed));
  if (padEdge(gp, 9)) gameState = "PAUSED";
}

// ============================================================================
// STRIKER UPGRADES
// ============================================================================
const _stUpdate = Striker.prototype.update;
Striker.prototype.update = function (ts) {
  if (this.stamina === undefined) { this.stamina = 100; this.shield = 0; this.exhausted = false; this.sprinting = false; }
  if (this.shield > 0) this.shield -= ts;
  if (this.isClone) {
    this.noClaim = 1e9;                       // decoys never take the ball
    this.jerseyCol = JERSEYS[jerseyIdx].main; // and wear your colours
  }
  if (this.isHuman && gameState === "PLAYING") this.updateSprint(ts);
  else this.sprinting = false;
  _stUpdate.call(this, ts);
};

Striker.prototype.updateSprint = function (ts) {
  let [dx, dz] = humanMove();
  let moving = Math.hypot(dx, dz) > 0.1 || abs(this.inputDX) > 0.1 || abs(this.inputDZ) > 0.1;
  let want = isDown("ShiftLeft") || isDown("ShiftRight") || this.padSprint;
  this.sprinting = want && moving && this.stamina > 0 && !this.exhausted && this.freeze <= 0;
  if (this.sprinting) {
    this.stamina = Math.max(0, this.stamina - 0.75 * ts);
    if (this.stamina <= 0) { this.exhausted = true; showHint("OUT OF BREATH – RECOVERING"); }
    if (frameCount % 4 === 0) burst(this.x, -3, this.z, color(220, 220, 220), 1, 1, 4, 20, 0.02);
  } else {
    this.stamina = Math.min(100, this.stamina + (want ? 0.12 : 0.32) * ts);
    if (this.exhausted && this.stamina > 35) this.exhausted = false;
  }
};

const _stMax = Striker.prototype.maxSpeed;
Striker.prototype.maxSpeed = function () {
  if (kickoffActive) return KICKOFF_SPEED;
  let s = _stMax.call(this);
  if (this.sprinting) s *= 1.22;
  return Math.min(s, 8.2);
};

// Shield blocks one steal
const _stSteal = Striker.prototype.stealFrom;
Striker.prototype.stealFrom = function (v) {
  if (v.shield > 0) {
    v.shield = 0;
    this.tackleT = 0; this.dashT = 0;
    this.stun = 30;
    this.vx = -cos(this.facing) * 6;
    this.vz = -sin(this.facing) * 6;
    burst(v.x, -24, v.z, color(120, 190, 255), 18, 4, 5, 30, 0.05);
    showToast("SHIELD BLOCKED THE STEAL!");
    playSFX("nope");
    return;
  }
  _stSteal.call(this, v);
};

// Perfect strike + curve shots
const _stKick = Striker.prototype.kickBall;
Striker.prototype.kickBall = function (type, explain) {
  let chargeBefore = this.charge;
  let ok = _stKick.call(this, type, explain);
  if (!ok) return false;

  ball.kickId = (ball.kickId || 0) + 1;
  ball.kickX = ball.x; ball.kickZ = ball.z;
  ball.curve = 0;

  if (this.isHuman && type === "shot") {
    if (chargeBefore >= 72 && chargeBefore <= 90) {
      ball.vx *= 1.22; ball.vz *= 1.22;
      screenShake = max(screenShake, 8);
      burst(ball.x, -10, ball.z, color(255, 215, 40), 18, 4, 5, 30, 0.1);
      if (isTutorial) showToast("PERFECT STRIKE!");
      else {
        coins += 15; matchStats.coinsEarned += 15;
        counters.perfects = (counters.perfects || 0) + 1;
        showToast("PERFECT STRIKE!  +15 COINS");
        if (counters.perfects >= 3) unlockAchievement("perfect");
        saveGame();
      }
    }
    let bend = 0;
    if (isDown("KeyZ")) bend = -1;       // bend left
    else if (isDown("KeyB")) bend = 1;   // bend right
    if (bend !== 0) { ball.curve = bend; showHint(bend < 0 ? "CURVE LEFT!" : "CURVE RIGHT!"); }
  }
  return true;
};

// CPU: retreat to block your shots, and sometimes chase your clone
const _stAI = Striker.prototype.aiThink;
Striker.prototype.aiThink = function (ts) {
  if (isTutorial) return [0, 0];

  if (this.isClone) {
    let tx = me.x + 90, tz = me.z + sin(frameCount * 0.03) * 120;
    let dx = tx - this.x, dz = tz - this.z;
    return Math.hypot(dx, dz) < 12 ? [0, 0] : [dx, dz];
  }

  if (this === cpu) {
    if (cloneDecoy && !this.decoyT && ball.owner === me && random() < 0.012) this.decoyT = 70;
    if (this.decoyT > 0) {
      this.decoyT -= ts;
      if (cloneDecoy) return [cloneDecoy.x - this.x, cloneDecoy.z - this.z];
    }
    if (!ball.owner && ball.lastKicker === me && ball.vx > 7 && ball.x > -100) {
      if (ball.kickId !== this.blockId) {
        this.blockId = ball.kickId;
        let p = { ROOKIE: 0.3, PRO: 0.65, LEGEND: 0.95 }[difficulty] || 0.5;
        this.blocking = random() < p;
      }
      if (this.blocking) {
        let tx = PITCH_W / 2 - 70;
        let t = max(1, (tx - ball.x) / ball.vx);
        let tz = constrain(ball.z + ball.vz * t, -GOAL_W * 0.45, GOAL_W * 0.45);
        let dx = tx - this.x, dz = tz - this.z;
        if (Math.hypot(dx, dz) > 8) {
          if (random() < 0.04 && this.dashCd <= 0) this.startDash(dx, dz);
          return [dx, dz];
        }
        return [0, 0];
      }
    }
  }
  return _stAI.call(this, ts);
};

// Shield bubble
const _stShow = Striker.prototype.show;
Striker.prototype.show = function () {
  _stShow.call(this);
  if (this.shield > 0) {
    push();
    translate(this.x, -24, this.z);
    noStroke();
    fill(80, 170, 255, 70 + 40 * sin(frameCount * 0.2));
    sphere(30, 14, 10);
    pop();
  }
};

// ============================================================================
// BALL: curve + goal bonuses
// ============================================================================
const _ballUpdate = Ball3D.prototype.update;
Ball3D.prototype.update = function (ts) {
  if (this.owner) this.curve = 0;
  else if (this.curve) {
    let sp = Math.hypot(this.vx, this.vz);
    if (sp > 5) {
      let a = this.curve * 0.012 * ts, c = Math.cos(a), s = Math.sin(a);
      let nx = this.vx * c - this.vz * s, nz = this.vx * s + this.vz * c;
      this.vx = nx; this.vz = nz;
    }
    this.curve *= Math.pow(0.985, ts);
    if (Math.abs(this.curve) < 0.05) this.curve = 0;
    if (frameCount % 2 === 0) burst(this.x, this.y, this.z, color(120, 200, 255), 1, 0.4, 4, 16, 0);
  }
  _ballUpdate.call(this, ts);
};

const _ballGoal = Ball3D.prototype.triggerGoal;
Ball3D.prototype.triggerGoal = function (team) {
  let was = gameState === "PLAYING";
  _ballGoal.call(this, team);
  if (!was || isTutorial || team !== "BLUE" || this.lastKicker !== me) return;
  if (typeof this.kickX !== "number") return;
  let d = Math.hypot(this.kickX - PITCH_W / 2, this.kickZ);
  if (d > 560) {
    coins += 60; matchStats.coinsEarned += 60;
    showToast("LONG RANGE BOMB!  +60 COINS");
    saveGame();
  } else if (this.lastType === "chip") {
    showToast("CHEEKY CHIP!");
  }
};

// ============================================================================
// PICKUPS: shield, shockwave, coin
// ============================================================================
function shockwave(p) {
  let o = p.opp;
  let a = atan2(o.z - p.z, o.x - p.x);
  if (dist(p.x, p.z, o.x, o.z) < 260) {
    o.vx += cos(a) * 16; o.vz += sin(a) * 16;
    o.stun = 45; o.dashT = 0; o.tackleT = 0;
    if (ball.owner === o) {
      ball.owner = null;
      ball.vx = cos(a) * 6; ball.vz = sin(a) * 6; ball.vy = -3;
      ball.freeze = 6; o.noClaim = 30;
    }
  }
  if (!ball.owner && dist(p.x, p.z, ball.x, ball.z) < 220) {
    let b = atan2(ball.z - p.z, ball.x - p.x);
    ball.vx += cos(b) * 10; ball.vz += sin(b) * 10;
  }
  for (let i = 0; i < 36; i++) {
    let ang = (i / 36) * TWO_PI;
    particles.push(new Particle(p.x + cos(ang) * 20, -8, p.z + sin(ang) * 20, color(255, 255, 140), 0.1, 6, 30, 0));
    let pt = particles[particles.length - 1];
    pt.vx = cos(ang) * 7; pt.vz = sin(ang) * 7; pt.vy = 0;
  }
  screenShake = max(screenShake, 8);
}

const _pkUpdate = Pickup.prototype.update;
Pickup.prototype.update = function () {
  if (!EXTRA_PICKUPS[this.type]) return _pkUpdate.call(this);
  this.life--;
  this.t += 0.06;
  for (let p of players) {
    if (dist(p.x, p.z, this.x, this.z) < 30) {
      if (this.type === "SHIELD") {
        p.shield = 600;
        if (p.isHuman) showToast("SHIELD! BLOCKS ONE STEAL");
      } else if (this.type === "SHOCK") {
        shockwave(p);
        showToast(p.isHuman ? "SHOCKWAVE!" : "CPU SHOCKWAVE!");
      } else if (this.type === "COIN") {
        if (p.isHuman) { coins += 25; matchStats.coinsEarned += 25; showToast("+25 COINS"); saveGame(); }
      }
      burst(this.x, -20, this.z, color(255, 240, 120), 20, 5, 6, 40, 0.1);
      playSFX("pickup");
      this.life = 0;
      return;
    }
  }
};

const _pkShow = Pickup.prototype.show;
Pickup.prototype.show = function () {
  let c = EXTRA_PICKUPS[this.type];
  if (!c) return _pkShow.call(this);
  push();
  translate(this.x, -24 + sin(this.t) * 5, this.z);
  rotateY(this.t);
  noStroke();
  emissiveMaterial(c[0], c[1], c[2]);
  if (this.type === "SHIELD") sphere(11, 12, 10);
  else if (this.type === "COIN") { rotateX(HALF_PI); cylinder(10, 3, 14, 1); }
  else { rotateZ(QUARTER_PI); box(13, 13, 4); }
  pop();
  push();
  translate(this.x, -1, this.z);
  rotateX(HALF_PI);
  noFill();
  stroke(c[0], c[1], c[2], 200);
  strokeWeight(3);
  ellipse(0, 0, 36 + sin(this.t * 2) * 4, 36 + sin(this.t * 2) * 4);
  pop();
};

const _updatePickups = updatePickups;
updatePickups = function () {
  _updatePickups();
  if (isTutorial) return;
  if (--extraPickupTimer <= 0 && pickups.length < 3) {
    let pk = new Pickup("BOLT");
    pk.type = random(["SHIELD", "SHOCK", "COIN", "COIN"]);
    pickups.push(pk);
    extraPickupTimer = random(700, 1100);
  }
};

// ============================================================================
// BOOST PADS
// ============================================================================
const _updateWorld = updateWorld;
updateWorld = function (ts) {
  _updateWorld(ts);
  if (isTutorial || gameState !== "PLAYING") return;
  for (let pad of boostPads) {
    if (pad.cd > 0) { pad.cd -= ts; continue; }
    for (let p of players) {
      if (dist(p.x, p.z, pad.x, pad.z) < 34) {
        p.boost = max(p.boost, 150);
        pad.cd = 480;
        burst(pad.x, -6, pad.z, color(255, 210, 60), 14, 4, 5, 30, 0.05);
        if (p.isHuman) playSFX("dash");
        break;
      }
    }
  }
};

function drawBoostPads() {
  let pulse = sin(frameCount * 0.15);
  for (let pad of boostPads) {
    let ready = pad.cd <= 0;
    push();
    translate(pad.x, -1.6, pad.z);
    rotateX(HALF_PI);
    noStroke();
    if (ready) emissiveMaterial(255, 200, 40); else fill(70, 70, 55);
    ellipse(0, 0, 46 + (ready ? pulse * 4 : 0), 46 + (ready ? pulse * 4 : 0));
    fill(25, 25, 30);
    triangle(-10, 8, 0, -12, 10, 8);
    pop();
  }
}

const _renderWorld = renderWorld;
renderWorld = function (skipBall) {
  _renderWorld(skipBall);
  if (!skipBall && !isTutorial) drawBoostPads();
};

const _startNewMatch = startNewMatch;
startNewMatch = function (tutorial = false) {
  _startNewMatch(tutorial);
  extraPickupTimer = 500;
  for (let pad of boostPads) pad.cd = 0;
};

// ============================================================================
// HUD / MENUS
// ============================================================================
const _drawGameHUD = drawGameHUD;
drawGameHUD = function () {
  _drawGameHUD();
  if (!me || gameState === "REPLAY") return;

  // stamina bar (above the shot-power bar)
  let st = me.stamina === undefined ? 100 : me.stamina;
  let tired = me.exhausted;
  box2(W - 210, H - 88, 190, 26, 8, [15, 20, 30, 225]);
  T(tired ? "OUT OF BREATH" : `SPRINT [SHIFT]`, W - 198, H - 80, 10, tired ? [255, 110, 90] : [255, 255, 255]);
  box2(W - 198, H - 71, 166, 6, 3, [50, 50, 50]);
  box2(W - 198, H - 71, 166 * (st / 100), 6, 3, tired ? [255, 90, 70] : [255, 200, 40]);

  // gold PERFECT zone on the shot power bar
  if (me.isCharging) {
    ui.push();
    ui.noFill();
    ui.stroke(255, 215, 40);
    ui.strokeWeight(2);
    ui.rect(W - 198 + 166 * 0.72, H - 36, 166 * 0.18, 12, 3);
    ui.pop();
  }
};

const _drawPauseUI = drawPauseUI;
drawPauseUI = function () {
  _drawPauseUI();
  let cx = W / 2, cy = H / 2;
  T("SHIFT = Sprint   |   Z / B while shooting = Curve left / right", cx, cy + 140, 13, [255, 225, 100], CENTER);
  T("Release SHOOT inside the gold zone = PERFECT STRIKE   |   Step on boost pads for speed", cx, cy + 162, 12, [200, 215, 235], CENTER, false);
};

const _drawTitleUI = drawTitleUI;
drawTitleUI = function () {
  _drawTitleUI();
  T("v5  •  SPRINT  •  CURVE SHOTS  •  PERFECT STRIKES  •  BOOST PADS  •  SHIELDS", W / 2, H - 70, 12, [255, 215, 80], CENTER, false);
};