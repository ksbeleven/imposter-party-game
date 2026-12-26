import { test } from "node:test";
import assert from "node:assert/strict";
import { load, save, defaults, STORE, VERSION } from "../js/storage.js";

const memory = (init = {}) => {
  const data = { ...init };
  return { getItem: k => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = String(v); }, data };
};

test("load with nothing saved gives the defaults", () => {
  assert.deepEqual(load(memory()), defaults());
});

test("load survives storage that throws or holds junk", () => {
  const throwing = { getItem() { throw new Error("blocked"); }, setItem() { throw new Error("blocked"); } };
  assert.deepEqual(load(throwing), defaults());
  assert.doesNotThrow(() => save(defaults(), throwing));
  assert.deepEqual(load(memory({ [STORE]: "{not json" })), defaults());
});

test("save then load round-trips settings and scores", () => {
  const store = memory(), s = defaults();
  Object.assign(s, { category: "Mixed", difficulty: "Hard", count: 8, bigGroupImposters: 1, minutes: 0, categoryHint: false,
    typed: ["A", "B"], scores: [{ name: "A", points: 2 }], bench: [{ name: "Z", points: 1 }], rounds: 3, played: new Set(["Hard:Polo"]) });
  save(s, store);
  assert.deepEqual(load(store), s);
});

test("invalid fields fall back to defaults one by one", () => {
  const raw = { category: "Nope", difficulty: "Insane", count: 42, bigGroupImposters: 5, minutes: 4, categoryHint: "no",
    typed: ["ok", 7, null], scores: [{ name: "A", points: "x" }, { points: 3 }], rounds: 2.7 };
  const s = load(memory({ [STORE]: JSON.stringify(raw) }));
  const d = defaults();
  for (const k of ["category", "difficulty", "count", "bigGroupImposters", "minutes", "categoryHint"]) assert.equal(s[k], d[k], k);
  assert.deepEqual(s.typed, ["ok", "", ""]);
  assert.deepEqual(s.scores, [{ name: "A", points: 0 }]);
  assert.equal(s.rounds, 2);
});

test("scores are ignored when no round has been played", () => {
  const s = load(memory({ [STORE]: JSON.stringify({ scores: [{ name: "A", points: 2 }], rounds: 0 }) }));
  assert.deepEqual(s.scores, []);
});

test("saved data carries the format version", () => {
  const store = memory();
  save(defaults(), store);
  assert.equal(JSON.parse(store.data[STORE]).version, VERSION);
});

test("data saved by the original single-file game (no version) still loads", () => {
  // Exactly what imposter_party_game.html wrote after a round
  const old = '{"category":"Mixed","difficulty":"Medium","count":4,"bigGroupImposters":2,"minutes":5,"categoryHint":false,'
    + '"typed":["Asha","",null,"Raj"],"scores":[{"name":"Asha","points":2},{"name":"Player 2","points":0},'
    + '{"name":"Player 3","points":1},{"name":"Raj","points":1}],"bench":[],"rounds":2,"played":["Medium:Sushi","Medium:Polo"]}';
  const s = load(memory({ [STORE]: old }));
  assert.equal(s.category, "Mixed");
  assert.equal(s.count, 4);
  assert.equal(s.minutes, 5);
  assert.equal(s.categoryHint, false);
  assert.deepEqual(s.typed, ["Asha", "", "", "Raj"]);
  assert.equal(s.rounds, 2);
  assert.deepEqual(s.scores.map(p => p.points), [2, 0, 1, 1]);
  assert.deepEqual([...s.played], ["Medium:Sushi", "Medium:Polo"]);
});
