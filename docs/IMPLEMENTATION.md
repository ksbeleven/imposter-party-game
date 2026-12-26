# Imposter: Implementation

Status: agreed 2026-12-26. All phases done. What the game does and why lives in [PRD.md](PRD.md); requirement numbers (R1…) refer to it.

## 1. Architecture
A static site: HTML, CSS and native ES modules. No framework, no build step, no runtime or npm dependencies. Node's built-in test runner tests the logic.

ES modules don't load from `file://`, so opening `index.html` by double-click won't work. Serve the folder (`python3 -m http.server`) or use the Pages URL.

```
index.html                markup only, loads css/styles.css and js/main.js (type="module")
css/styles.css            all styles; no inline style="" attributes
js/words.js               BANK, CATEGORIES, LEVELS (data only)
js/game.js                pure game logic, no DOM, no storage
js/storage.js             load/save + validation and migration
js/ui.js                  screens, rendering, timer, sound, wake lock, history
js/main.js                entry point: load, wire events, first draw
tests/game.test.js        logic tests
tests/words.test.js       word bank integrity (R5)
tests/storage.test.js     validation and migration of saved data (R3, R12)
tests/helpers.js          seeded random numbers for repeatable tests
package.json              "type":"module", no dependencies; scripts: test (node --test), start (python3 -m http.server 8000)
.github/workflows/test.yml   runs npm test on push and pull request
docs/PRD.md  docs/IMPLEMENTATION.md
LICENSE  THIRD_PARTY_NOTICES.md  .gitignore  README.md
```

Rule: `game.js` and `storage.js` never touch `document` or `window`, so Node can import them. `storage.js` takes the storage object as an argument (defaults to `localStorage`).

## 2. Data contracts
### Word bank (`js/words.js`)
```js
BANK: { [category]: { Easy: string[], Medium: string[], Hard: string[], Expert: string[] } }
CATEGORIES: [name, emoji][]      // the 7 bank categories + ["Mixed","🎲"]
LEVELS: [name, emoji, description][]
```
Invariants (tested): within one level, a word appears in only one category (case-insensitive); Easy/Medium/Hard have at least 25 words per category; Expert at least 9.

### Settings and scores (state)
```js
settings = { category, difficulty, count, bigGroupImposters: 1|2, minutes: 0|2|3|5, categoryHint: boolean, typed: string[] }
history  = { scores: {name, points}[], bench: {name, points}[], rounds: number, played: string[] }  // played keys: "Level:Word"
round    = { names: string[], roles: ("civilian"|"imposter")[], word, first, index, selected }    // memory only
```

### Saved data (localStorage key `imposter-party-game`)
```js
{ version: 1, ...settings, ...history }
```
Missing `version` means the current single-file game's format, which has the same fields; it loads unchanged (R12). Every field is checked on load and falls back to its default if invalid (current rules in `load()`, kept). Scores load only when `rounds > 0`.

### `js/game.js` functions (moved from the current file, behaviour unchanged)
| Function | From | Contract |
|---|---|---|
| `imposterCount(count, bigGroupImposters)` | `imposterCount` | 1, or `bigGroupImposters` when count ≥ 8 |
| `finalNames(typed, count)` | `finalNames` | blank → "Player N"; case-insensitive duplicates get " (2)", " (3)" |
| `carryScores(names, scores, bench)` | `carryScores` | returns `{scores, bench}`, same rename/bench rules |
| `wordPool(category, difficulty)` | inside `pickWord` | list of words for the round |
| `pickWord(pool, difficulty, played, lastWord, rng)` | `pickWord` | returns word; updates `played` Set |
| `assignRoles(count, imposters, rng)` | inside `start` | roles array with exactly `imposters` imposters |
| `pickFirst(roles, rng)` | `pickFirst` | weighted index, Imposter weight 0.5 |
| `categoryOf(word, category, difficulty)` | `catOf` | the word's real category in Mixed |
| `points(roles, outcome)` | inside `finish` | per-player gain: civilian 1 on "caught"; imposter 2 on "stolen"/"survived" |

`rng` defaults to `Math.random`; tests pass a seeded function.

## 3. UI notes (`js/ui.js`)
- One `screen(id)` switches sections, updates the progress bar, scrolls to top and sets the tap lock (600 ms).
- Selected state for all option buttons, including vote buttons, uses `.active` + `aria-pressed`.
- User text goes into the page only through `textContent` or `esc()`.
- No inline `style` attributes: one-off spacing uses the small helper classes at the end of `styles.css` (`mt-12`, `center`, `wrap`…).
- Phase 2 (done):
  - R6: `button { touch-action: manipulation }`.
  - R7: `html, body { overscroll-behavior-y: none }`.
  - R8: one history entry `{imposter: true}` stands for "in the game". `holdBack()` pushes it at round start if it isn't there. On `popstate`: during a round (`inRound`, from round start until results) → `confirm("Quit this round? No points are given.")`; Yes → `endRound()` and setup, No → push the entry again. From results, Back goes to setup with no prompt. "Change game settings" removes the entry (`releaseBack()`, with `ignorePop` so its own `popstate` is skipped). On load, a leftover entry from before a reload is cleared with `replaceState`.
  - R9: `keepAwake(on)` sets `wantAwake`; `syncWakeLock()` makes the held lock match it. At most one lock; the phone dropping the lock on hide clears it, and it is asked for again on return. A release asked for while a request is pending is applied when the request lands. On from round start, off in `endRound()` (results or quit). The timer no longer touches it.
  - R10: `visibilitychange` to hidden while a role is shown calls `showPlayer()`, so the card is locked again.
  - R11: `alarm()` resumes the `AudioContext`, then beeps.
  - `main { min-height: 100vh; min-height: 100dvh }` fallback.
  - R12: `save()` writes `version: 1`; `load()` reads data with or without it.

## 4. Phases
Each phase ends with a summary and your sign-off.
0. **Docs:** this file and the PRD.
1. **Restructure, no behaviour change (done 2026-12-26):** split into the layout above, add tests. The original `imposter_party_game.html` stays on the author's machine, outside the repo (decided 2026-12-26).
2. **Fixes (done 2026-12-26):** R6 to R12, vote-button state, inline styles moved to CSS; docs updated in the same change.
3. **GitHub (done 2026-12-26):** public repo `ksbeleven/imposter-party-game` (moved from the personal account on 2026-12-26), commits use the GitHub noreply address, Pages from `main` / root. CI passed and the 26 browser checks passed against the live site. Not yet tried on a real phone.
4. **README (done 2026-12-26):** what it is, how to run and test, links to these docs and the live URL.

## 5. Testing
- `npm test` (runs `node --test`, Node 20 or later). No dependencies.
- Unit tests: name rules, score carry-over (sit-out, return, rename), word pool exhaustion and no immediate repeat, exactly N imposters, first-speaker weighting (statistical with a seeded rng), points per outcome, category lookup in Mixed.
- Data tests: word bank invariants; saved-data validation and loading of old (unversioned) data.
- Phase 1 equivalence check (done 2026-12-26): headless Chrome played the same seeded script (two game setups, 10 rounds covering all three outcomes, a reload, bench and reset) in the original single file and in the split version. All 146 screens and the saved data matched, with no console errors.
- Phase 2 browser checks (done 2026-12-26), in headless Chrome at phone size with recording stand-ins for wake lock, audio, clock and page visibility:
  - Moving the inline styles to CSS changed no computed style on any element on any screen, compared with the original.
  - The same seeded game differed from the original only in the intended ways: the selected vote button is marked, and saved data has `version`.
  - 26 checks of R6 to R11 passed. They covered: Back with No, Yes and from the results screen; the lock across reveal, pause, results and quit, including quitting while a lock request is pending, and never two locks at once; the role hiding on page hide; and audio resuming before the beep.
- Manual checklist (each release): serve locally; play 3 players/1 Imposter and 8 players/2 Imposters; timer pause, +1 minute, time's up; innocent vote; Imposter vote with right and wrong guess; reload keeps settings and scores; Reset scores. Phase 2 adds: back button prompt, role hides after app switch, no double-tap zoom on a real iPhone.

## 6. Deployment
GitHub Pages, deployed from branch `main`, folder `/` (no workflow needed). `.github/workflows/test.yml` only runs tests. The site lives at https://ksbeleven.github.io/imposter-party-game/; all asset paths are relative so the sub-path works.
