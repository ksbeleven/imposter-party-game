// Pure game logic: no DOM, no storage. Rules are in docs/PRD.md section 3.
import { BANK } from "./words.js";

export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 10;
export const TWO_IMPOSTERS_FROM = 8; // 8 or more players can have two Imposters
export const TIMES = [[0, "Off"], [2, "2 min"], [3, "3 min"], [5, "5 min"]];

export const imposterCount = (count, bigGroupImposters) =>
  count >= TWO_IMPOSTERS_FROM ? bigGroupImposters : 1;

// In Mixed, the word's real category; otherwise the chosen one
export function categoryOf(word, category, difficulty) {
  if (category !== "Mixed") return category;
  return Object.keys(BANK).find(c => BANK[c][difficulty].includes(word));
}

// Blank names become "Player 1" and so on; repeated names get a number, so votes and points stay clear
export function finalNames(typed, count) {
  const used = new Set();
  return Array.from({ length: count }, (_, i) => {
    const base = (typed[i] || "").trim() || "Player " + (i + 1);
    let name = base, k = 2;
    while (used.has(name.toLowerCase())) name = `${base} (${k++})`;
    used.add(name.toLowerCase());
    return name;
  });
}

// Points follow the name, and wait on the bench for anyone who sits out.
// If a seat gets a new name and its old one is gone, that player was renamed and keeps the points.
export function carryScores(names, scores, bench) {
  const seats = scores, known = [...scores, ...bench], renamed = new Set();
  const next = names.map((name, i) => {
    let p = known.find(p => p.name === name);
    if (!p && seats[i] && !names.includes(seats[i].name)) {
      p = seats[i];
      renamed.add(p.name);
    }
    return { name, points: p ? p.points : 0 };
  });
  return {
    scores: next,
    bench: known.filter(p => !names.includes(p.name) && !renamed.has(p.name)),
  };
}

export function wordPool(category, difficulty) {
  return category === "Mixed"
    ? Object.values(BANK).flatMap(levels => levels[difficulty])
    : BANK[category][difficulty];
}

// No word repeats until its whole pool has been played. Updates `played` (a Set of "Level:Word" keys).
export function pickWord(pool, difficulty, played, lastWord, rng = Math.random) {
  const key = w => difficulty + ":" + w;
  let fresh = pool.filter(w => !played.has(key(w)));
  if (!fresh.length) {
    pool.forEach(w => played.delete(key(w)));
    fresh = pool.filter(w => w !== lastWord);
  }
  const word = fresh[Math.floor(rng() * fresh.length)];
  played.add(key(word));
  return word;
}

export function assignRoles(count, imposters, rng = Math.random) {
  const roles = Array(count).fill("civilian");
  for (let left = imposters; left;) {
    const i = Math.floor(rng() * count);
    if (roles[i] === "civilian") {
      roles[i] = "imposter";
      left--;
    }
  }
  return roles;
}

// An Imposter is half as likely as anyone else to go first. If they never did, the first speaker
// would be cleared at once, and with 3 players that gives the Imposter away.
export function pickFirst(roles, rng = Math.random) {
  const chance = roles.map(r => (r === "imposter" ? 0.5 : 1));
  let x = rng() * chance.reduce((a, b) => a + b);
  return chance.findIndex(c => (x -= c) < 0);
}

// Points gained this round. outcome: "caught", "stolen" (caught, but guessed the word) or "survived"
export function points(roles, outcome) {
  const civiliansWin = outcome === "caught";
  return roles.map(r => (r === "civilian" ? (civiliansWin ? 1 : 0) : civiliansWin ? 0 : 2));
}
