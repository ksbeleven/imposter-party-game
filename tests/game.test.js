import { test } from "node:test";
import assert from "node:assert/strict";
import { BANK } from "../js/words.js";
import {
  imposterCount, categoryOf, finalNames, carryScores, wordPool, pickWord, assignRoles, pickFirst, points,
} from "../js/game.js";
import { seeded } from "./helpers.js";

test("imposterCount: 1 below 8 players, the chosen number from 8", () => {
  assert.equal(imposterCount(7, 2), 1);
  assert.equal(imposterCount(8, 2), 2);
  assert.equal(imposterCount(10, 1), 1);
});

test("finalNames: blanks become Player N, duplicates are numbered case-insensitively", () => {
  assert.deepEqual(finalNames(["  Sam ", "", "sam", "Sam"], 5), ["Sam", "Player 2", "sam (2)", "Sam (3)", "Player 5"]);
  assert.deepEqual(finalNames(["Player 2", ""], 2), ["Player 2", "Player 2 (2)"]);
});

test("carryScores: points follow names, sitters-out wait on the bench and come back", () => {
  const scores = [{ name: "A", points: 3 }, { name: "B", points: 1 }, { name: "C", points: 2 }];
  // C sits out (the game shrinks to 2 players), then comes back
  let r = carryScores(["A", "B"], scores, []);
  assert.deepEqual(r.scores, [{ name: "A", points: 3 }, { name: "B", points: 1 }]);
  assert.deepEqual(r.bench, [{ name: "C", points: 2 }]);
  r = carryScores(["A", "B", "C"], r.scores, r.bench);
  assert.deepEqual(r.scores.map(p => p.points), [3, 1, 2]);
  assert.deepEqual(r.bench, []);
});

test("carryScores: a seat with a new name, whose old name has gone, keeps its points (rename)", () => {
  const scores = [{ name: "A", points: 3 }, { name: "B", points: 1 }];
  const r = carryScores(["A", "Bea"], scores, []);
  assert.deepEqual(r.scores, [{ name: "A", points: 3 }, { name: "Bea", points: 1 }]);
  assert.deepEqual(r.bench, []);
});

test("carryScores: a moved player keeps their own points, a new player starts at 0", () => {
  const scores = [{ name: "A", points: 3 }, { name: "B", points: 1 }];
  const r = carryScores(["B", "A", "New"], scores, []);
  assert.deepEqual(r.scores, [{ name: "B", points: 1 }, { name: "A", points: 3 }, { name: "New", points: 0 }]);
});

test("wordPool: one category, or every category at that level for Mixed", () => {
  assert.equal(wordPool("Sports", "Easy"), BANK.Sports.Easy);
  assert.equal(wordPool("Mixed", "Hard").length, Object.values(BANK).reduce((n, c) => n + c.Hard.length, 0));
});

test("pickWord: no repeats until the pool is used up, then no immediate repeat", () => {
  const pool = ["a", "b", "c"], played = new Set(), rng = seeded(7);
  const first = [1, 2, 3].map(() => pickWord(pool, "Easy", played, null, rng));
  assert.deepEqual([...first].sort(), pool);
  for (let i = 0; i < 50; i++) {
    const last = first[2];
    const next = pickWord(pool, "Easy", played, last, rng);
    if (played.size === 1) assert.notEqual(next, last); // pool just restarted
    first.push(next); first.shift();
  }
});

test("pickWord: played keys are per level", () => {
  const played = new Set(["Hard:a"]);
  pickWord(["a"], "Easy", played, null, () => 0);
  assert.ok(played.has("Easy:a"));
});

test("assignRoles: exactly the asked number of imposters", () => {
  const rng = seeded(3);
  for (let i = 0; i < 200; i++) {
    const count = 3 + (i % 8), n = count >= 8 ? 2 : 1;
    const roles = assignRoles(count, n, rng);
    assert.equal(roles.length, count);
    assert.equal(roles.filter(r => r === "imposter").length, n);
  }
});

test("pickFirst: an Imposter goes first about half as often as a civilian", () => {
  const roles = ["imposter", "civilian", "civilian"], tally = [0, 0, 0], rng = seeded(11), runs = 50000;
  for (let i = 0; i < runs; i++) tally[pickFirst(roles, rng)]++;
  assert.ok(Math.abs(tally[0] / runs - 0.2) < 0.01, `imposter share ${tally[0] / runs}`);
  assert.ok(tally.every(n => n > 0));
});

test("points: civilians 1 each when caught, imposters 2 each otherwise", () => {
  const roles = ["civilian", "imposter", "civilian", "imposter"];
  assert.deepEqual(points(roles, "caught"), [1, 0, 1, 0]);
  assert.deepEqual(points(roles, "stolen"), [0, 2, 0, 2]);
  assert.deepEqual(points(roles, "survived"), [0, 2, 0, 2]);
});

test("categoryOf: the real category in Mixed, the chosen one otherwise", () => {
  assert.equal(categoryOf("Cricket", "Mixed", "Easy"), "Sports");
  assert.equal(categoryOf("Skeleton", "Mixed", "Easy"), "General Knowledge");
  assert.equal(categoryOf("Skeleton", "Mixed", "Expert"), "Sports");
  assert.equal(categoryOf("anything", "Music", "Easy"), "Music");
});
