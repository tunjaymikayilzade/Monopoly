# Monopoly

[![Play now](https://img.shields.io/badge/%E2%96%B6%20PLAY%20NOW-IN%20YOUR%20BROWSER-5ba35b?labelColor=555555&style=for-the-badge)](https://tunjay.mikayilzade.workers.dev)

**https://tunjay.mikayilzade.workers.dev**

No download, no sign-up.

## 📚 Documentation
| | |
|---|---|
| [⚙️ Architecture](docs/architecture.md) | System design, components and flow |
| [📁 Structure](docs/structure.md) | Project organization and responsibilities |
| [🚀 Installation](docs/installation.md) | Requirements and steps to run the project |
| [🧠 Technical decisions](docs/decisions.md) | Trade-offs and design justifications |
| [📖 Usage guide](docs/usage.md) | Online rooms, pass and play, voice chat, installing as an app |
| [🔌 API](docs/api.md) | The `/ws/:code` WebSocket protocol and game actions |
| [🧪 Testing](docs/testing.md) | How to run the tests and what they cover |

---

## Description
- A browser Monopoly game for a small group of friends, styled after the Monopoly mobile game: a 3D board with color-themed city districts, 3D tokens, dice and synthesized sound effects.
- Play online in a private room (join with a 5-character code or a link), or pass one device around with **Play on this device**, which needs no server at all.
- Built-in voice chat between players in the same room, and installable on phones as a full-screen app (PWA).
- Classic rules run on the server: buying, rent, houses and hotels with even building, mortgages, Chance and Community Chest, jail, trades and bankruptcy. Unbought properties simply stay with the bank (there are no auctions).

## Quick start
```bash
npm install
npm run dev
```
Open http://localhost:8787, enter a name and press **Create a new room**. Open the room link in a private window or another browser to join as a second player (windows that share a browser profile count as the same player), or press **Play on this device** to try it alone with several local players.

## Technologies used
- **Server:** Cloudflare Workers, Durable Objects (SQLite-backed, one per room), hibernatable WebSockets
- **Client:** plain ES modules with no build step, Three.js 0.160 (vendored), WebAudio for sound, WebRTC for voice chat
- **Tooling:** Wrangler 4 for local development and deployment, Node.js for the logic simulation

## Quick installation
1. Install Node.js 22.12 or newer and run `npm install`.
2. Run `npm run dev` to play locally at http://localhost:8787.
3. Run `npx wrangler login` once, then `npm run deploy` to publish on `workers.dev`.

Full steps in [docs/installation.md](docs/installation.md).

## Architecture (summary)
A single Cloudflare Worker serves the static client from `public/` and routes `/ws/<code>` WebSocket connections to a `GameRoom` Durable Object named after the room code. The room keeps the authoritative game state, applies every player action with the shared rules module `public/game.js`, saves it to Durable Object storage and broadcasts the new state to everyone in the room. The browser renders that state in 3D. Pass-and-play runs the same `game.js` locally in the browser. See [docs/architecture.md](docs/architecture.md).

## Project structure
```
├── src/worker.js        Worker entry point and the GameRoom Durable Object
├── public/              Static client, served as-is
│   ├── game.js          Game rules (shared by server and browser)
│   ├── board.js         Board squares, Chance/Community Chest cards, tokens
│   ├── app.js           UI, networking, pass-and-play, sound triggers
│   ├── scene3d.js       Three.js scene, board texture, camera, dice, token movement
│   ├── models3d.js      Procedural 3D tokens, houses, city and surroundings
│   ├── sound.js         Synthesized sound effects
│   ├── voice.js         WebRTC voice chat
│   ├── sw.js            Service worker (PWA)
│   └── vendor/          Three.js and its add-ons
├── test/                Logic simulation and helper scripts
└── wrangler.jsonc       Worker, assets and Durable Object configuration
```
Details in [docs/structure.md](docs/structure.md).
