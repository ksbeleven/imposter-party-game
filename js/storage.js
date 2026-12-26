// Settings and scores, saved on this device so a refresh keeps them. Format: docs/IMPLEMENTATION.md section 2.
// Some browsers block storage (even reading `localStorage` can throw); the game still works without it.
import { CATEGORIES, LEVELS } from "./words.js";
import { MIN_PLAYERS, MAX_PLAYERS, TIMES } from "./game.js";

export const STORE = "imposter-party-game";
// R12: bump when the saved format changes, and convert older data in load(). Version 1 has the same fields as the
// unversioned data saved by the original single-file game, so that data loads as is.
export const VERSION = 1;

export const defaults = () => ({
  category: "Food & Drinks", difficulty: "Easy", count: 6, bigGroupImposters: 2, minutes: 3,
  categoryHint: true, typed: [],
  scores: [], bench: [], rounds: 0, played: new Set(), // bench = points of players who have stepped out
});

export function save(s, storage) {
  try {
    storage ??= globalThis.localStorage;
    const { category, difficulty, count, bigGroupImposters, minutes, categoryHint, typed, scores, bench, rounds } = s;
    storage.setItem(STORE, JSON.stringify({
      version: VERSION, category, difficulty, count, bigGroupImposters, minutes, categoryHint, typed, scores, bench, rounds,
      played: [...s.played],
    }));
  } catch {}
}

// Every field is checked; anything missing or invalid keeps its default
export function load(storage) {
  const st = defaults();
  try {
    storage ??= globalThis.localStorage;
    const s = JSON.parse(storage.getItem(STORE)) || {};
    if (CATEGORIES.some(([c]) => c === s.category)) st.category = s.category;
    if (LEVELS.some(([l]) => l === s.difficulty)) st.difficulty = s.difficulty;
    if (Number.isInteger(s.count) && s.count >= MIN_PLAYERS && s.count <= MAX_PLAYERS) st.count = s.count;
    if (s.bigGroupImposters === 1) st.bigGroupImposters = 1;
    if (TIMES.some(([m]) => m === s.minutes)) st.minutes = s.minutes;
    if (s.categoryHint === false) st.categoryHint = false;
    if (Array.isArray(s.typed)) st.typed = s.typed.map(n => (typeof n === "string" ? n : ""));
    const points = list => (Array.isArray(list) ? list : [])
      .filter(p => p && p.name)
      .map(p => ({ name: String(p.name), points: +p.points || 0 }));
    if (points(s.scores).length && s.rounds > 0) {
      st.scores = points(s.scores);
      st.bench = points(s.bench);
      st.rounds = Math.floor(s.rounds);
    }
    if (Array.isArray(s.played)) st.played = new Set(s.played);
  } catch {}
  return st;
}
