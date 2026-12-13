# Structure

```
.
├── README.md
├── docs/
│   ├── architecture.md
│   ├── structure.md
│   ├── installation.md
│   ├── decisions.md
│   ├── usage.md
│   ├── api.md
│   └── testing.md
├── src/
│   └── worker.js
├── public/
│   ├── index.html
│   ├── style.css
│   ├── app.js
│   ├── game.js
│   ├── board.js
│   ├── scene3d.js
│   ├── models3d.js
│   ├── sound.js
│   ├── voice.js
│   ├── sw.js
│   ├── manifest.webmanifest
│   ├── icons/
│   │   ├── icon-192.png
│   │   ├── icon-512.png
│   │   ├── maskable-512.png
│   │   └── apple-touch-icon.png
│   └── vendor/
│       ├── three.module.js
│       ├── OrbitControls.js
│       └── BufferGeometryUtils.js
├── test/
│   ├── sim.js
│   ├── bot.mjs
│   └── voice-signal.mjs
├── .gitignore
├── package.json
├── package-lock.json
└── wrangler.jsonc
```

## Root files
| File | Role |
|---|---|
| `wrangler.jsonc` | Worker name (`tunjay`, which sets the `workers.dev` URL), entry point, assets folder, the `GAME` Durable Object binding and its SQLite migration |
| `package.json` | npm scripts: `dev` (`wrangler dev`), `deploy` (`wrangler deploy`), `test` (`node test/sim.js`); dev dependencies `wrangler` and `three` |
| `.gitignore` | Excludes `node_modules`, `.wrangler`, `.dev.vars` and `.claude` |
| `docs/` | This documentation |

## Folders

### `src/`
Server code that only runs inside the Worker. `worker.js` exports the fetch handler and the `GameRoom` Durable Object class. It imports the rules from `public/game.js` instead of keeping its own copy.

Keep browser-only code out of here, and keep game rules out of here too: rules belong in `public/game.js` so that pass-and-play stays identical to online play.

### `public/`
Everything the browser loads. Wrangler serves this folder as static assets (`assets.directory` in `wrangler.jsonc`), unchanged: there is no bundler, so files are plain ES modules and `index.html` maps the bare `three` import to `./vendor/three.module.js` with an import map.

| File | Role |
|---|---|
| `index.html` | Static screens (home, lobby container, game layout), PWA meta tags, import map |
| `style.css` | Layout for desktop, portrait phones (`orientation: portrait` and `max-width: 820px`) and landscape phones (`orientation: landscape` and `max-height: 600px`) |
| `app.js` | Client entry: UI rendering, WebSocket client, pass-and-play engine, sound triggers, voice buttons |
| `game.js` | Rules engine shared with the server. Must stay free of DOM and Worker APIs. |
| `board.js` | Static data: squares, card decks, tokens, group colors |
| `scene3d.js` | Three.js renderer, board canvas texture, camera fitting, dice and token animation, tile picking |
| `models3d.js` | Procedural models: tokens, houses and hotels, city districts and landmarks, ground, highway, sea and factories |
| `sound.js` | WebAudio sound effects and the mute setting |
| `voice.js` | WebRTC voice chat |
| `sw.js` | Network-first service worker with a cache fallback |
| `manifest.webmanifest`, `icons/` | PWA metadata and home-screen icons |

### `public/vendor/`
Third-party browser modules: Three.js core, `OrbitControls` and `BufferGeometryUtils`, all from `three@0.160.0`. They were copied by hand from `node_modules/three/build` and `node_modules/three/examples/jsm`; no script keeps them in sync. If you change the `three` version in `package.json`, copy the three files again.

Do not edit these files.

### `test/`
Node scripts, not a test framework. `sim.js` runs the rules engine headless. `bot.mjs` and `voice-signal.mjs` connect to a running `wrangler dev` server. See [testing.md](testing.md).

## Layers

| Layer | Where | Depends on |
|---|---|---|
| Data | `public/board.js` | nothing |
| Rules | `public/game.js` | `board.js` |
| Server | `src/worker.js` | `game.js`, Cloudflare runtime |
| Presentation | `public/app.js`, `scene3d.js`, `models3d.js`, `style.css` | `game.js` (pass and play), `board.js`, Three.js |
| Media | `public/sound.js`, `public/voice.js` | browser APIs only |

Generated folders that are not committed: `node_modules/` and `.wrangler/` (local Durable Object storage used by `wrangler dev`).
