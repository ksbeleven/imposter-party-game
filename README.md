# Imposter — Party Game

A pass-the-phone social deduction game for 3 to 10 players. Everyone sees a secret word except the Imposter. Give clues, discuss, and vote them out.

**Play:** https://karansinghbisht011.github.io/imposter-party-game/

Made for phones, also works in a desktop browser. No accounts, no tracking; settings and scores stay on your device. An internet connection is needed to load the page.

## Features
- Seven word categories plus Mixed, at four difficulty levels
- Two Imposters as an option from 8 players
- Discussion timer with an alarm
- Scoreboard across rounds

## Run locally
No build step and no dependencies. The game uses ES modules, so serve the folder rather than opening `index.html` directly:

```sh
npm start        # python3 -m http.server 8000, then open http://localhost:8000
```

## Test
Needs Node 20 or later.

```sh
npm test
```

## Docs
- [Product requirements](docs/PRD.md): rules, flows and scope
- [Implementation](docs/IMPLEMENTATION.md): architecture, data formats, testing and deployment

## Licence
[MIT](LICENSE). Some words are adapted from other projects; see [third-party notices](THIRD_PARTY_NOTICES.md).
