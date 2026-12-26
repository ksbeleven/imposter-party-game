# Imposter: Product Requirements

Status: agreed 2026-12-26. Released 2026-12-26. How it is built lives in [IMPLEMENTATION.md](IMPLEMENTATION.md).

## 1. Problem
A group in one room wants a quick social deduction game with no cards, no accounts and no app install. One phone is passed around. Everyone but the Imposter sees a secret word. Players give clues, then vote out the person they think is the Imposter.

## 2. Users and devices
- **Main use:** one phone passed around a group of 3 to 10 people, often offline or on a weak signal, in portrait mode.
- **Second use:** a laptop or desktop browser in the same pass-around way.
- Players of mixed ages and language levels. Many words have an Indian context (Dosa, IPL, Sholay).

## 3. Game rules (current behaviour, kept as is)
- **Players:** 3 to 10. Optional names. A blank name becomes "Player N". Repeated names get a number, for example "Sam (2)".
- **Imposters:** exactly 1. With 8 or more players the group can choose 1 or 2 (default 2). Two Imposters don't know about each other.
- **Category:** Food & Drinks, Movies & TV, Geography, Sports, Music, General Knowledge, Technology, or Mixed (any of these, chosen at random).
- **Difficulty:** Easy, Medium, Hard (25 words per category each) or Expert (9 to 14 obscure words per category).
- **Category hint for the Imposter:** On (the Imposter sees the category) or Off. Civilians always see the category. With Off and one named category, the setup screen notes that the group already knows it, and suggests Mixed.
- **Word choice:** no word repeats until every word in the chosen pool has been played. When a pool runs out it starts over, never with the word just played.
- **First speaker:** picked at random. An Imposter is half as likely as a civilian to go first, so going first doesn't clear a player at once.
- **Discussion timer:** Off, 2, 3 or 5 minutes. Pause/Resume and +1 minute. At zero the phone beeps and vibrates where it can, and the screen shows "Time's up!".
- **Vote:** the group picks one player to eliminate.
  - Innocent player → the Imposters win ("survived").
  - An Imposter → that Imposter says one guess out loud, then the word is shown. Correct guess → the Imposters win ("stolen"). Wrong guess → the civilians win ("caught").
- **Points:** each civilian gets 1 when the civilians win. Each Imposter gets 2 when the Imposters win.
- **Scores across rounds:** points follow the player's name. A player who sits out a round keeps their points for when they return. A seat that gets a new name, where the old name has left the game, counts as a rename and keeps its points. "Reset scores" needs two taps within 4 seconds.

## 4. Flow
Setup → Role reveal (one player at a time: name shown, tap to reveal, tap to hide and pass) → Discussion (first speaker, timer) → Vote → Last guess (only if an Imposter was voted out) → Results and scoreboard → Next round (same settings) or Change settings.

## 5. Requirements
### Must keep
- R1. Privacy during the reveal: both roles have the same layout, size and colour. A role shows only after a deliberate tap. Taps are ignored briefly after each screen change, so a double tap can't show the next player's role or skip a screen.
- R2. Works with no network once loaded, no account, no tracking, no data leaves the device.
- R3. Settings and scores survive a page reload (saved on the device). The game still works if the browser blocks storage.
- R4. Usable on small phones (320 px wide) and on desktop; safe-area insets respected; keyboard focus visible.
- R5. Word list changes are checked automatically: no word twice in one level (Mixed relies on this to show the right category), and each pool keeps a minimum size.

### New in this project (Phase 2, done)
- R6. Buttons don't zoom the page on double tap (iOS).
- R7. Pull-to-refresh doesn't fire by accident during a round.
- R8. The phone's Back button or back swipe during a round asks "Quit this round? No points are given." instead of leaving the page. Yes returns to setup and the round doesn't count. From the results screen, Back goes to setup.
- R9. The screen stays on from the start of a round to the results, not only while the timer runs.
- R10. If the phone is locked or the app is switched while a role is showing, the role is hidden again on return.
- R11. The time's-up beep still plays after the app has been in the background (iOS).
- R12. Saved data has a version number. Data saved by the current single-file game still loads, so existing scores survive the move.

## 6. Out of scope
Installable app / offline cache (PWA): decided against. Online multiplayer, accounts, custom word lists in the UI, translations, sounds beyond the alarm, analytics.

## 7. Known limits
- iPhones: no vibration, and the beep is silent when the mute switch is on. The screen still shows "Time's up!".
- Expert pools are small (9 to 14 words) and repeat after a few rounds. Adding words is a content task, not code.
- A full page reload mid-round ends that round (setup is kept). R7 and R8 make this rarer.

## 8. Success criteria
- A full round plays with no errors on current iOS Safari, Android Chrome and desktop Chrome, Firefox and Safari.
- All automated tests pass on every push.
- Players' existing saved scores survive the update.
- The game is playable from the public GitHub Pages URL.

## 9. Licence and credits
Code: MIT. Words adapted from pq-words (MIT, Pandaqi), imposter-game (MIT, Mattias Geniar) and corpora (CC0), with their notices in `THIRD_PARTY_NOTICES.md`.

## 10. Decision log
| Date | Decision | Reason |
|---|---|---|
| 2026-12-26 | Split into separate files, no build step, no npm dependencies | Testable logic, easy to maintain, still a plain static site |
| 2026-12-26 | No PWA | User choice; keep it a plain web page |
| 2026-12-26 | Public repo `imposter-party-game`, hosted on GitHub Pages | User choice |
| 2026-12-26 | Code licence MIT; ES modules, so the game is served (local server or Pages), not opened from a file | Agreed at Phase 0 |
| 2026-12-26 | Repo moved to the `ksbeleven` organisation | Keeps the personal username out of the site link; one repo, no copy to sync |
| 2026-12-26 | Back from results goes to setup; quitting a round mid-way gives no points | Natural Back behaviour; a half-played round has no result |
