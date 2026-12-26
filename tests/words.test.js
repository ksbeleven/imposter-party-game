import { test } from "node:test";
import assert from "node:assert/strict";
import { BANK, CATEGORIES, LEVELS } from "../js/words.js";

const levels = LEVELS.map(([l]) => l);

test("every category in CATEGORIES (except Mixed) is in the bank, and the other way round", () => {
  const listed = CATEGORIES.map(([c]) => c).filter(c => c !== "Mixed");
  assert.deepEqual(listed.sort(), Object.keys(BANK).sort());
});

test("every category has every level with enough words", () => {
  for (const [cat, byLevel] of Object.entries(BANK)) {
    assert.deepEqual(Object.keys(byLevel).sort(), [...levels].sort(), cat);
    for (const level of levels) {
      const min = level === "Expert" ? 9 : 25;
      assert.ok(byLevel[level].length >= min, `${cat}/${level} has ${byLevel[level].length} words, needs ${min}`);
    }
  }
});

test("no word appears twice within one level (Mixed relies on this)", () => {
  for (const level of levels) {
    const seen = new Map();
    for (const [cat, byLevel] of Object.entries(BANK)) {
      for (const word of byLevel[level]) {
        const key = word.toLowerCase();
        assert.ok(!seen.has(key), `"${word}" is in ${seen.get(key)} and ${cat} at ${level}`);
        seen.set(key, cat);
      }
    }
  }
});

test("words are non-empty and trimmed", () => {
  for (const byLevel of Object.values(BANK))
    for (const words of Object.values(byLevel))
      for (const w of words) assert.ok(w && w === w.trim(), JSON.stringify(w));
});
