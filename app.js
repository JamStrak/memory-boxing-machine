const pads = [...document.querySelectorAll(".pad")];
const scoreEl = document.querySelector("#score");
const comboEl = document.querySelector("#combo");
const roundEl = document.querySelector("#round");
const phaseText = document.querySelector("#phaseText");
const hitFeedback = document.querySelector("#hitFeedback");
const startButton = document.querySelector("#startButton");
const startLabel = document.querySelector("#startLabel");
const modeLabel = document.querySelector("#modeLabel");
const soundButton = document.querySelector("#soundButton");
const disc = document.querySelector("#disc");
const ringFill = document.querySelector("#ringFill");
const sequenceDots = document.querySelector("#sequenceDots");
const xpFill = document.querySelector("#xpFill");
const rankName = document.querySelector("#rankName");
const bestScore = document.querySelector("#bestScore");
const totalXp = document.querySelector("#totalXp");
const streak = document.querySelector("#streak");
const difficultyButtons = [...document.querySelectorAll("[data-difficulty]")];

const difficulties = {
  rookie: {
    name: "热身",
    label: "热身 · 慢节奏记忆",
    baseLength: 3,
    showMs: 620,
    gapMs: 220,
    inputMs: 5600,
    score: 80,
  },
  contender: {
    name: "进阶",
    label: "进阶 · 更长序列",
    baseLength: 4,
    showMs: 470,
    gapMs: 160,
    inputMs: 4300,
    score: 125,
  },
  champion: {
    name: "冠军",
    label: "冠军 · 快节奏极限",
    baseLength: 5,
    showMs: 340,
    gapMs: 120,
    inputMs: 3300,
    score: 180,
  },
};

const ranks = [
  [0, "新手拳手"],
  [450, "节拍练习生"],
  [1200, "街角挑战者"],
  [2600, "拳馆主力"],
  [4800, "记忆冠军"],
  [7800, "霓虹拳王"],
];

let state = {
  difficulty: "rookie",
  sequence: [],
  inputIndex: 0,
  round: 1,
  score: 0,
  combo: 0,
  phase: "idle",
  timer: null,
  audio: null,
  sound: true,
};

let profile = loadProfile();
renderProfile();
renderStats();

function loadProfile() {
  const fallback = { xp: 0, best: 0, lastDay: "", streak: 0 };
  try {
    return { ...fallback, ...JSON.parse(localStorage.getItem("memoryBoxerProfile") || "{}") };
  } catch {
    return fallback;
  }
}

function saveProfile() {
  localStorage.setItem("memoryBoxerProfile", JSON.stringify(profile));
}

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

function bumpStreak() {
  const today = todayKey();
  if (profile.lastDay === today) return;
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  profile.streak = profile.lastDay === yesterday ? profile.streak + 1 : 1;
  profile.lastDay = today;
}

function renderProfile() {
  const currentRank = ranks.reduce((last, rank) => (profile.xp >= rank[0] ? rank : last), ranks[0]);
  const nextRank = ranks.find((rank) => rank[0] > profile.xp) || [currentRank[0] + 3000, "传奇"];
  const progress = Math.min(100, ((profile.xp - currentRank[0]) / (nextRank[0] - currentRank[0])) * 100);
  rankName.textContent = currentRank[1];
  xpFill.style.width = `${Number.isFinite(progress) ? progress : 100}%`;
  bestScore.textContent = `最佳 ${profile.best}`;
  totalXp.textContent = `XP ${profile.xp}`;
  streak.textContent = `连续 ${profile.streak} 天`;
}

function renderStats() {
  scoreEl.textContent = state.score;
  comboEl.textContent = state.combo;
  roundEl.textContent = state.round;
  document.documentElement.style.setProperty("--meter", "0deg");
  sequenceDots.innerHTML = state.sequence.map(() => '<span class="dot"></span>').join("");
}

function setDifficulty(id) {
  if (state.phase !== "idle") return;
  state.difficulty = id;
  difficultyButtons.forEach((button) => button.classList.toggle("active", button.dataset.difficulty === id));
  modeLabel.textContent = difficulties[id].label;
}

function ensureAudio() {
  if (state.audio || !state.sound) return;
  state.audio = new (window.AudioContext || window.webkitAudioContext)();
}

function tone(frequency, duration = 0.08, type = "sine", gain = 0.05) {
  if (!state.sound) return;
  ensureAudio();
  if (!state.audio) return;
  const oscillator = state.audio.createOscillator();
  const volume = state.audio.createGain();
  oscillator.type = type;
  oscillator.frequency.value = frequency;
  volume.gain.value = gain;
  oscillator.connect(volume);
  volume.connect(state.audio.destination);
  oscillator.start();
  volume.gain.exponentialRampToValueAtTime(0.001, state.audio.currentTime + duration);
  oscillator.stop(state.audio.currentTime + duration);
}

function vibrate(pattern) {
  if ("vibrate" in navigator) navigator.vibrate(pattern);
}

function randomPad(previous) {
  let next = Math.floor(Math.random() * pads.length);
  if (next === previous) next = (next + 3) % pads.length;
  return next;
}

function buildSequence() {
  const settings = difficulties[state.difficulty];
  const length = settings.baseLength + Math.floor((state.round - 1) / 2);
  const seq = [];
  for (let index = 0; index < length; index += 1) {
    seq.push(randomPad(seq[index - 1]));
  }
  return seq;
}

async function startRound(reset = true) {
  if (reset) {
    state.round = 1;
    state.score = 0;
    state.combo = 0;
  }
  clearTimeout(state.timer);
  state.sequence = buildSequence();
  state.inputIndex = 0;
  state.phase = "showing";
  startLabel.textContent = "观察节奏";
  phaseText.textContent = "看";
  renderStats();
  await sleep(360);
  await showSequence();
  beginInput();
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function showSequence() {
  const settings = difficulties[state.difficulty];
  for (const [index, padIndex] of state.sequence.entries()) {
    if (state.phase !== "showing") return;
    flashPad(padIndex, "show", settings.showMs);
    setDot(index, "done");
    tone(420 + padIndex * 38, settings.showMs / 1000, "triangle", 0.045);
    await sleep(settings.showMs + settings.gapMs);
  }
  sequenceDots.querySelectorAll(".dot").forEach((dot) => dot.classList.remove("done"));
}

function beginInput() {
  const settings = difficulties[state.difficulty];
  state.phase = "input";
  startLabel.textContent = "按顺序击打";
  phaseText.textContent = "打";
  const started = performance.now();
  const tick = () => {
    if (state.phase !== "input") return;
    const elapsed = performance.now() - started;
    const ratio = Math.max(0, 1 - elapsed / settings.inputMs);
    document.documentElement.style.setProperty("--meter", `${ratio * 360}deg`);
    if (ratio <= 0) {
      failRound("超时");
      return;
    }
    state.timer = setTimeout(tick, 48);
  };
  tick();
}

function handlePadPress(padIndex, event) {
  if (state.phase !== "input") return;
  const expected = state.sequence[state.inputIndex];
  if (padIndex !== expected) {
    flashPad(padIndex, "miss", 260);
    failRound("错拳");
    return;
  }

  const settings = difficulties[state.difficulty];
  state.combo += 1;
  state.score += settings.score + state.combo * 9 + state.round * 13;
  flashPad(padIndex, "hit", 160);
  spawnSparks(event);
  tone(620 + state.combo * 12, 0.075, "square", 0.035);
  vibrate(18);
  setDot(state.inputIndex, "done");
  state.inputIndex += 1;
  showFeedback(state.combo % 5 === 0 ? `连击 ${state.combo}` : "命中");
  renderStats();

  if (state.inputIndex >= state.sequence.length) {
    completeRound();
  }
}

function completeRound() {
  clearTimeout(state.timer);
  state.phase = "clear";
  phaseText.textContent = "好";
  state.score += state.round * difficulties[state.difficulty].score;
  state.round += 1;
  showFeedback("节奏记住了");
  tone(880, 0.12, "triangle", 0.05);
  tone(1170, 0.18, "triangle", 0.04);
  vibrate([20, 40, 20]);
  renderStats();
  state.timer = setTimeout(() => startRound(false), 900);
}

function failRound(reason) {
  clearTimeout(state.timer);
  state.phase = "idle";
  phaseText.textContent = "停";
  startLabel.textContent = "再来一局";
  disc.classList.add("shake");
  setTimeout(() => disc.classList.remove("shake"), 300);
  showFeedback(`${reason} · 得分 ${state.score}`);
  tone(130, 0.2, "sawtooth", 0.05);
  vibrate([40, 40, 80]);
  bumpStreak();
  const gained = Math.max(18, Math.round(state.score / 14));
  profile.xp += gained;
  profile.best = Math.max(profile.best, state.score);
  saveProfile();
  renderProfile();
}

function flashPad(index, className, ms) {
  const pad = pads[index];
  pad.classList.add(className);
  setTimeout(() => pad.classList.remove(className), ms);
}

function setDot(index, className) {
  const dot = sequenceDots.children[index];
  if (dot) dot.classList.add(className);
}

function showFeedback(text) {
  hitFeedback.textContent = text;
  hitFeedback.classList.add("visible");
  clearTimeout(showFeedback.timer);
  showFeedback.timer = setTimeout(() => hitFeedback.classList.remove("visible"), 720);
}

function spawnSparks(event) {
  const rect = disc.getBoundingClientRect();
  const x = event?.clientX ?? rect.left + rect.width / 2;
  const y = event?.clientY ?? rect.top + rect.height / 2;
  for (let index = 0; index < 10; index += 1) {
    const spark = document.createElement("span");
    spark.className = "spark";
    spark.style.left = `${x - rect.left}px`;
    spark.style.top = `${y - rect.top}px`;
    const angle = (Math.PI * 2 * index) / 10;
    const distance = 28 + Math.random() * 38;
    spark.style.setProperty("--x", `${Math.cos(angle) * distance}px`);
    spark.style.setProperty("--y", `${Math.sin(angle) * distance}px`);
    disc.appendChild(spark);
    spark.addEventListener("animationend", () => spark.remove(), { once: true });
  }
}

difficultyButtons.forEach((button) => {
  button.addEventListener("click", () => setDifficulty(button.dataset.difficulty));
});

pads.forEach((pad) => {
  pad.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    handlePadPress(Number(pad.dataset.pad), event);
  });
});

startButton.addEventListener("click", () => {
  if (state.phase === "showing" || state.phase === "input") return;
  ensureAudio();
  startRound(true);
});

soundButton.addEventListener("click", () => {
  state.sound = !state.sound;
  soundButton.classList.toggle("muted", !state.sound);
  soundButton.textContent = state.sound ? "♪" : "×";
});
