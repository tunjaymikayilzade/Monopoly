# Architecture

## Overview
The project is one Cloudflare Worker plus a static browser client. There is no separate backend, database server or build step.

```
Browser (public/)                         Cloudflare
┌───────────────────────────┐             ┌──────────────────────────────┐
│ app.js  UI + networking   │  WebSocket  │ Worker (src/worker.js)       │
│ scene3d.js / models3d.js  │ ──/ws/CODE─▶│   routes by room code        │
│ sound.js  voice.js        │             │        │ idFromName(CODE)    │
│ game.js (pass and play)   │ ◀── state ──│ GameRoom Durable Object      │
└───────────────────────────┘             │   game.js rules + storage    │
         ▲   WebRTC audio (peer to peer)  └──────────────────────────────┘
         └──────────────── other players' browsers
```

## Components

| Component | File | Responsibility |
|---|---|---|
| Worker entry | `src/worker.js` (`default.fetch`) | Serves `public/` through the assets binding; sends `/ws/<code>` upgrades to the room object. |
| Room | `src/worker.js` (`GameRoom`) | Holds one room's state, accepts WebSockets, applies actions, persists, broadcasts, cleans up. |
| Rules | `public/game.js` | Pure functions over a plain state object: `newGame`, `join`, `setToken`, `start`, `act`, `rematch`. |
| Data | `public/board.js` | The 40 squares, rents and house costs, 16 Chance and 16 Community Chest cards, 8 tokens and their colors. |
| Client shell | `public/app.js` | Screens (home, lobby, game), WebSocket client, modals, trade UI, pass-and-play engine, sound triggers. |
| 3D view | `public/scene3d.js`, `public/models3d.js` | Board texture drawn on a canvas, procedural city and tokens, dice animation, step-by-step token movement, tile picking. |
| Audio | `public/sound.js` | All effects synthesized with WebAudio oscillators and filtered noise. |
| Voice | `public/voice.js` | WebRTC mesh between players; uses the room socket only for signaling. |
| PWA | `public/sw.js`, `public/manifest.webmanifest` | Installable full-screen app; network-first service worker that caches files as they are fetched. |

## Request and data flow

### Online game
1. The browser opens `wss://<host>/ws/<CODE>`. The Worker uppercases the code, strips non-alphanumerics, caps it at 8 characters and forwards the request to `env.GAME.get(env.GAME.idFromName(CODE))`.
2. `GameRoom.fetch` creates the state with `newGame` if the room is new, cancels any pending cleanup alarm and accepts the socket through the hibernation API (`ctx.acceptWebSocket`).
3. The client sends `hello` with a persistent random id (`localStorage.mono_id`) and a name. The id is stored as the socket attachment and `join` adds the player while the room is still in the lobby. Later sockets with an unknown id become spectators.
4. Every action (`act`, `token`, `start`) runs through `game.js`. On error, only the sender gets `{ t: 'err' }`. On success the room saves the state to storage under the key `s` and broadcasts it.
5. The broadcast is the full public state: the shuffled card decks are removed, the `id` field is stripped from every player (the host's id stays in `hostId`), and each player gets `online`, `voice` and the number of jail cards. Each socket also receives its own player index (`you`) and whether it is the host.
6. The client diffs the previous and new state to trigger animations and sounds, then re-renders the HTML panels and syncs the 3D scene.

### Turn state machine (`game.js`)
`phase` moves `lobby → play → over`. Inside `play`, `step` drives the current player's options:

```
roll ──(land on unowned property)──▶ buy ──buy/decline──▶ end ──endTurn──▶ next player's roll
  │                                                         ▲
  ├──(cannot pay)──▶ debt ──sell/mortgage until paid──────────┤
  └──(rolled doubles, not jailed)───────────────▶ roll again ┘
```

`resolve()` picks the step from pending state: `debt` first, then `buy`, then another `roll` for doubles, otherwise `end`. Three doubles in a row, the Go To Jail square or a card sends the player to jail. In jail the player rolls for doubles, pays ₥50 or uses a card, and after the third failed roll pays ₥50 and moves.

### Pass and play
`app.js` imports `game.js` directly. `localSend` calls `act` on a local state object, always acting as the current player (or as the trade recipient for accept/decline), and `localEmit` builds the same public state the server would send. The state is saved to `localStorage.mono_local` after every move so a reload can continue the game.

### Voice chat
When a player joins voice, the room marks their socket attachment with `voice: true` and broadcasts. Each client connects to every other online voice player; the lower player index creates the offer. SDP and ICE candidates travel as `rtc` messages that the room forwards to the target player's sockets without looking inside. Audio then flows directly between browsers using public STUN servers.

## Persistence and lifecycle
- Storage: one key (`s`) per Durable Object, written after every successful action. Durable Objects use the SQLite backend (`new_sqlite_classes`).
- Keepalive: the client sends the raw string `ping` every 40 seconds; `setWebSocketAutoResponse` answers `pong` without waking the object.
- Cleanup: when the last socket closes, an alarm is set for 30 minutes. If nobody reconnected by then, `alarm()` calls `storage.deleteAll()`. Any new connection cancels the alarm.

## Rendering
- The board top is one 2560×2560 canvas texture: tiles, drawn icons, the city ground, roads and the plaza are painted from `tileInfo()` and `cityLayout()`.
- The city, tokens and houses are built from Three.js primitives in `models3d.js`. Meshes that share a material are merged with `mergeGeometries` to keep draw calls low.
- Ownership, houses, hotels and mortgages are separate dynamic meshes that are only rebuilt for tiles whose state signature changed.
- The camera fits the board to the container's width or height, so the same scene works on desktop, portrait and landscape phones. A top-down view is available from the camera button.
