// Screens, rendering, timer, sound and wake lock. Game rules live in game.js.
import { CATEGORIES, LEVELS } from "./words.js";
import {
  MIN_PLAYERS, MAX_PLAYERS, TWO_IMPOSTERS_FROM, TIMES,
  imposterCount as countFor, categoryOf, finalNames, carryScores, wordPool, pickWord, assignRoles, pickFirst, points,
} from "./game.js";
import { save as store } from "./storage.js";

let s; // settings and scores (see storage.js)
// The round being played
const round = { names: [], roles: [], word: "", first: 0, index: 0, selected: -1 };

const $ = id => document.getElementById(id);
const esc = str => String(str).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const plural = (n, thing) => `${n} ${thing}${n === 1 ? "" : "s"}`;
const imposterCount = () => countFor(s.count, s.bigGroupImposters);
const catOf = w => categoryOf(w, s.category, s.difficulty);
const save = () => store(s);

/* ---------- Screens ---------- */
// After every screen change, taps are ignored for a moment. Otherwise a double tap could show the next player's role or skip a screen
let tapLock = 0;
const lockTaps = () => { tapLock = Date.now() + 600; };
const tooSoon = () => Date.now() < tapLock;
const onTap = (id, action) => { $(id).onclick = () => { if (!tooSoon()) action(); }; };
const STEPS = { setup: 0, reveal: 1, discussion: 2, voting: 3, guess: 3, results: 4 };
function screen(id) {
  Object.keys(STEPS).forEach(x => $(x).classList.toggle("hidden", x !== id));
  document.querySelectorAll(".progress span").forEach((el, i) => el.classList.toggle("on", i <= STEPS[id]));
  scrollTo(0, 0);
  lockTaps();
}

/* ---------- Setup ---------- */
function drawOptions(id, list, pick) {
  $(id).innerHTML = list.map(([value, label]) => `<button class="choice" data-value="${esc(value)}">${label}</button>`).join("");
  $(id).querySelectorAll("button").forEach((b, i) => b.onclick = () => { pick(list[i][0]); save(); drawSetup(); });
}
function mark(id, value) {
  $(id).querySelectorAll("button").forEach(b => {
    const on = b.dataset.value === String(value);
    b.classList.toggle("active", on);
    b.setAttribute("aria-pressed", on);
  });
}
function drawNames() {
  $("namesLabel").textContent = `Name your ${s.count} players (optional)`;
  if ($("names").children.length === s.count) return;
  $("names").innerHTML = Array.from({ length: s.count }, (_, i) =>
    `<input aria-label="Player ${i + 1} name" placeholder="Player ${i + 1}" maxlength="24" autocomplete="off" value="${esc(s.typed[i] || "")}" data-name="${i}">`).join("");
  document.querySelectorAll("[data-name]").forEach(x => x.oninput = () => { s.typed[+x.dataset.name] = x.value; save(); });
}
function drawSetup() {
  const two = imposterCount() === 2;
  mark("cats", s.category); mark("diffs", s.difficulty); mark("counts", s.count);
  mark("imposters", s.bigGroupImposters); mark("timers", s.minutes); mark("hints", s.categoryHint);
  drawNames();
  $("diffDesc").textContent = LEVELS.find(([l]) => l === s.difficulty)[2];
  $("twoImposters").classList.toggle("hidden", s.count < TWO_IMPOSTERS_FROM);
  $("imposterNote").textContent = two ? "They don't know about each other. Voting out either one wins the round." : "One Imposter against the whole group.";
  $("ruleWinLabel").textContent = two ? "Imposters win if" : "Imposter wins if";
  $("ruleWin").textContent = two ? "Neither is voted out" : "Survives the vote";
  // Hiding the hint only helps when the category is a surprise, so point to Mixed if one category is picked
  $("hintNote").textContent = s.categoryHint ? "The Imposter sees the category of the secret word."
    : s.category === "Mixed" ? "The Imposter gets no hint. Everyone else still sees the category."
    : `If the group knows you picked ${s.category}, so does the Imposter. Choose Mixed to keep it secret.`;
  $("ruleSees").textContent = s.categoryHint ? "Category only" : "No hint";
  $("ruleCount").textContent = "Exactly " + imposterCount();
  $("roundLabel").textContent = "Round " + (s.rounds + 1);
  $("start").textContent = s.rounds ? `START ROUND ${s.rounds + 1} →` : "START GAME →";
  $("soFar").classList.toggle("hidden", !s.rounds);
  if (s.rounds) {
    const top = Math.max(...s.scores.map(p => p.points)), lead = s.scores.filter(p => p.points === top).map(p => p.name);
    $("soFarTitle").textContent = plural(s.rounds, "round") + " played";
    $("soFarText").textContent = lead.length > 2 ? `${lead.length} players share the lead with ${plural(top, "point")}.`
      : `${lead.join(" and ")} ${lead.length > 1 ? "lead" : "leads"} with ${plural(top, "point")}.`;
  }
}
let resetTimer = 0;
function resetScores() {
  const b = $("resetScores");
  if (!resetTimer) {
    b.textContent = "Tap again to reset";
    lockTaps();
    resetTimer = setTimeout(() => { resetTimer = 0; b.textContent = "Reset scores"; }, 4000);
    return;
  }
  clearTimeout(resetTimer);
  resetTimer = 0;
  b.textContent = "Reset scores";
  s.scores = []; s.bench = []; s.rounds = 0;
  save();
  drawSetup();
}

/* ---------- Starting a round ---------- */
function start() {
  round.word = pickWord(wordPool(s.category, s.difficulty), s.difficulty, s.played, round.word);
  round.roles = assignRoles(s.count, imposterCount());
  round.first = pickFirst(round.roles);
  round.index = 0;
  round.selected = -1;
  save();
  inRound = true;
  holdBack();
  keepAwake(true);
  $("roundLabel").textContent = "Round " + (s.rounds + 1);
  showPlayer();
  screen("reveal");
}
function startGame() {
  round.names = finalNames(s.typed, s.count);
  ({ scores: s.scores, bench: s.bench } = carryScores(round.names, s.scores, s.bench));
  start();
}

/* ---------- Role reveal ---------- */
const lockedCard = (title, text) => `<div class="icon">🔒</div><b>${title}</b><span class="muted">${text}</span>`;
function showPlayer() {
  $("revealName").textContent = round.names[round.index];
  $("revealIndex").textContent = `${round.index + 1} of ${s.count}`;
  $("roleCard").innerHTML = lockedCard("Your role is hidden", "Make sure nobody else is looking.");
  $("showRole").classList.remove("hidden");
  $("nextPlayer").classList.add("hidden");
  lockTaps();
}
// Both roles share one layout, size and colour, so a glance from the next seat gives nothing away
function showRole() {
  const imp = round.roles[round.index] === "imposter";
  $("roleCard").innerHTML = `<div class="icon">🎭</div><div class="eyebrow">${imp ? "YOU ARE " + (imposterCount() === 2 ? "AN" : "THE") : "YOUR SECRET WORD"}</div>`
    + `<div class="big">${imp ? "Imposter" : esc(round.word)}</div>`
    + `<b>Category: ${imp && !s.categoryHint ? "Hidden" : esc(catOf(round.word))}</b>`
    + `<span class="muted">${imp ? "Blend in and guess the word." : "Don't say the word out loud."}</span>`;
  $("showRole").classList.add("hidden");
  $("nextPlayer").classList.remove("hidden");
  lockTaps();
}
function nextPlayer() {
  round.index++;
  if (round.index === s.count) startDiscussion();
  else showPlayer();
}

/* ---------- Discussion and timer ---------- */
let left = 0, endsAt = 0, tick = 0, resume = false, sound = null; // left = milliseconds remaining while the clock is stopped
function startDiscussion() {
  const two = imposterCount() === 2;
  $("talkTitle").textContent = two ? "Find one of the 2 Imposters." : "Find the Imposter.";
  $("firstSpeaker").textContent = round.names[round.first] + " goes first";
  $("talkText").textContent = s.categoryHint
    ? `Take turns describing the secret word without saying it directly. The ${two ? "Imposters" : "Imposter"} must blend in.`
    : `Take turns describing the secret word without saying it. The ${two ? "Imposters weren't" : "Imposter wasn't"} shown the category.`;
  $("timerCard").classList.toggle("hidden", !s.minutes);
  left = s.minutes * 60000;
  if (s.minutes) { armSound(); runClock(); }
  screen("discussion");
}
const remaining = () => (tick ? endsAt - Date.now() : left);
function drawClock() {
  const sec = Math.max(0, Math.ceil(remaining() / 1000));
  $("clock").textContent = sec ? `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}` : "Time's up!";
  $("clock").classList.toggle("up", !sec);
  $("clockNote").textContent = !sec ? "Vote now, or add a minute." : tick ? "Time left to discuss" : "Paused";
  $("pause").textContent = tick || !sec ? "Pause" : "Resume";
  $("pause").disabled = !sec;
}
function stopClock() {
  left = Math.max(0, remaining());
  clearInterval(tick);
  tick = 0;
  drawClock();
}
function runClock() {
  clearInterval(tick);
  endsAt = Date.now() + left;
  tick = setInterval(() => {
    if (remaining() > 0) return drawClock();
    stopClock();
    alarm();
  }, 200);
  drawClock();
}
function addMinute() {
  const go = tick || !left;
  left = Math.max(0, remaining()) + 60000;
  if (go) runClock();
  else drawClock();
}
// Phones only allow sound that a tap has switched on, so the tap that opens the discussion does it
function armSound() {
  try { sound = sound || new (window.AudioContext || window.webkitAudioContext)(); sound.resume(); } catch {}
}
function alarm() {
  try { navigator.vibrate?.([200, 100, 200, 100, 400]); } catch {}
  if (!sound) return;
  // iOS suspends audio while the page is in the background, so wake it before beeping (R11)
  Promise.resolve().then(() => sound.resume()).catch(() => {}).then(beep);
}
function beep() {
  try {
    [0, 0.25, 0.5].forEach(t => {
      const o = sound.createOscillator(), g = sound.createGain(), at = sound.currentTime + t;
      o.frequency.value = 880;
      g.gain.setValueAtTime(0.25, at);
      g.gain.exponentialRampToValueAtTime(0.001, at + 0.2);
      o.connect(g); g.connect(sound.destination);
      o.start(at); o.stop(at + 0.2);
    });
  } catch {}
}

/* ---------- Screen wake lock (R9) ---------- */
// Keeps the screen on from round start to results, where the phone allows it. One lock at a time:
// `wantAwake` is what we want, `awake` is the lock we hold. The phone drops the lock when the page is hidden,
// so it is asked for again on return. A release asked for while a request is pending is applied once it lands.
let wantAwake = false, awake = null, requesting = false;
function keepAwake(on) {
  wantAwake = on;
  syncWakeLock();
}
async function syncWakeLock() {
  if (wantAwake && !awake && !requesting && !document.hidden && navigator.wakeLock) {
    requesting = true;
    try {
      const lock = await navigator.wakeLock.request("screen");
      lock.addEventListener("release", () => { if (awake === lock) awake = null; });
      awake = lock;
    } catch {}
    requesting = false;
  }
  if (!wantAwake && awake) {
    const lock = awake;
    awake = null;
    try { await lock.release(); } catch {}
  }
}

/* ---------- Leaving the page by accident ---------- */
// R8: one history entry stands for "in the game". Back during a round asks first; back from the results goes to setup.
let inRound = false, ignorePop = false;
const GAME_STATE = { imposter: true };
function holdBack() {
  if (!history.state?.imposter) history.pushState(GAME_STATE, "");
}
function releaseBack() {
  if (history.state?.imposter) { ignorePop = true; history.back(); }
}
function onBack() {
  if (ignorePop) { ignorePop = false; return; }
  if (inRound && !confirm("Quit this round? No points are given.")) { history.pushState(GAME_STATE, ""); return; }
  endRound();
  drawSetup();
  screen("setup");
}
function endRound() {
  inRound = false;
  stopClock();
  keepAwake(false);
}
// R10: a role left on screen when the phone locks or the app is switched is hidden again
function onVisibility() {
  if (document.hidden) {
    if (!$("reveal").classList.contains("hidden") && $("showRole").classList.contains("hidden")) showPlayer();
    return;
  }
  syncWakeLock();
  if (tick) drawClock();
}

/* ---------- Vote and last guess ---------- */
function goVote() {
  const two = imposterCount() === 2;
  resume = !!tick;
  stopClock();
  round.selected = -1;
  $("submitVote").disabled = true;
  $("voteTitle").textContent = two ? "Who is an Imposter?" : "Who is the Imposter?";
  $("voteText").textContent = two ? "Select the player with the most votes. Catching either Imposter wins the round."
    : "Discuss as a group, then select the player with the most votes.";
  $("voteOptions").innerHTML = round.names.map((n, i) =>
    `<button class="secondary vote" data-vote="${i}" aria-pressed="false">${esc(n)}　→</button>`).join("");
  document.querySelectorAll("[data-vote]").forEach(b => b.onclick = () => {
    round.selected = +b.dataset.vote;
    document.querySelectorAll("[data-vote]").forEach(x => {
      x.classList.toggle("active", x === b);
      x.setAttribute("aria-pressed", x === b);
    });
    $("submitVote").disabled = false;
  });
  screen("voting");
}
function backToDiscussion() {
  if (resume) runClock();
  screen("discussion");
}
function submitVote() {
  if (round.selected < 0) return;
  if (round.roles[round.selected] !== "imposter") return finish("survived");
  $("guessTitle").textContent = `${round.names[round.selected]} is ${imposterCount() === 2 ? "an" : "the"} Imposter!`;
  $("guessCard").innerHTML = lockedCard("The word is hidden", "Make your guess before you look.");
  $("showWord").classList.remove("hidden");
  $("verdict").classList.add("hidden");
  screen("guess");
}
function showWord() {
  $("guessCard").innerHTML = `<div class="icon">🎯</div><div class="eyebrow">THE SECRET WORD</div><div class="big">${esc(round.word)}</div>`
    + `<b>Did ${esc(round.names[round.selected])} guess it?</b>`;
  $("showWord").classList.add("hidden");
  $("verdict").classList.remove("hidden");
  lockTaps();
}

/* ---------- Results and scoreboard ---------- */
function finish(outcome) { // "caught", "stolen" (caught, but guessed the word) or "survived"
  const civiliansWin = outcome === "caught", two = imposterCount() === 2, out = round.names[round.selected];
  const gained = points(round.roles, outcome);
  s.scores.forEach((p, i) => p.points += gained[i]);
  s.rounds++;
  save();
  endRound();
  $("resultEmoji").textContent = civiliansWin ? "🎉" : "🕵️";
  $("resultTitle").textContent = civiliansWin ? "CIVILIANS WIN!" : two ? "IMPOSTERS WIN!" : "IMPOSTER WINS!";
  $("resultSubtitle").textContent = {
    caught: `${out} was caught and couldn't name the word.`,
    stolen: `${out} was caught, but named the word and stole the win.`,
    survived: `${out} was eliminated, but they were innocent. ${two ? "Both Imposters" : "The Imposter"} survived the vote!`,
  }[outcome];
  $("secretWord").textContent = round.word;
  $("secretCategory").textContent = catOf(round.word);
  $("imposterLabel").textContent = two ? "Imposters" : "Imposter";
  $("imposterName").textContent = round.names.filter((_, i) => round.roles[i] === "imposter").join(" & ");
  $("scoreRound").textContent = "After " + plural(s.rounds, "round");
  $("resultPlayers").innerHTML = s.scores.map((p, i) => ({ ...p, i }))
    .sort((a, b) => b.points - a.points || a.i - b.i)
    .map(p => `<div class="player"><div class="name"><b>${esc(p.name)}</b>`
      + (round.roles[p.i] === "imposter" ? '<span class="pill warn">🕵️ IMPOSTER</span>' : "")
      + (p.i === round.selected ? '<span class="pill">ELIMINATED</span>' : "")
      + `</div><div class="points">${gained[p.i] ? `<span class="gain">+${gained[p.i]}</span>` : ""}<span class="total">${p.points}</span></div></div>`)
    .join("");
  screen("results");
}

/* ---------- Wiring ---------- */
export function init(state) {
  s = state;
  onTap("resetScores", resetScores);
  onTap("start", startGame);
  onTap("showRole", showRole);
  onTap("nextPlayer", nextPlayer);
  $("pause").onclick = () => (tick ? stopClock() : runClock());
  $("addMinute").onclick = addMinute;
  document.addEventListener("visibilitychange", onVisibility);
  // After a reload the page may still carry the game's history entry; clear it so holdBack() adds a fresh one
  if (history.state?.imposter) history.replaceState(null, "");
  addEventListener("popstate", onBack);
  onTap("goVote", goVote);
  onTap("back", backToDiscussion);
  onTap("submitVote", submitVote);
  onTap("showWord", showWord);
  onTap("guessRight", () => finish("stolen"));
  onTap("guessWrong", () => finish("caught"));
  onTap("nextRound", start);
  onTap("newGame", () => { releaseBack(); drawSetup(); screen("setup"); });

  drawOptions("cats", CATEGORIES.map(([c, e]) => [c, `${e}<br>${esc(c)}`]), v => s.category = v);
  drawOptions("diffs", LEVELS.map(([l, e]) => [l, `${e}<br>${l}`]), v => s.difficulty = v);
  drawOptions("counts", Array.from({ length: MAX_PLAYERS - MIN_PLAYERS + 1 }, (_, i) => [MIN_PLAYERS + i, MIN_PLAYERS + i]), v => s.count = v);
  drawOptions("imposters", [[1, 1], [2, 2]], v => s.bigGroupImposters = v);
  drawOptions("timers", TIMES, v => s.minutes = v);
  drawOptions("hints", [[true, "On"], [false, "Off"]], v => s.categoryHint = v);
  drawSetup();
}
