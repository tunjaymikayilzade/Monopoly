# Technical decisions

## Cloudflare Workers and Durable Objects instead of a game server
Online play needs a process that holds one authoritative state per room and pushes updates to everyone in it. A Durable Object is exactly that: a single instance per room id with its own storage and WebSocket handling. Deriving the id with `idFromName(roomCode)` means rooms need no registry or lookup table. Static hosting such as GitHub Pages was not enough on its own, because it cannot run the room logic.

The objects use the SQLite storage backend (`new_sqlite_classes` in `wrangler.jsonc`) because it is the backend available on the Workers free plan.

## One rules module for server and browser
`game.js` sits in `public/` and is imported by both `src/worker.js` and `app.js`. This keeps pass-and-play mode identical to online play and lets it run without a server.

Trade-off: the rules are visible to every client. Online, that does not matter, because the server only accepts action messages and runs every rule itself, so a modified client cannot change the state directly.

## Full state broadcast instead of diffs
After each action the room sends the whole public state. A Monopoly state is a few kilobytes and actions are infrequent, so sending diffs would add complexity for little gain. The client computes its own diff (previous state against new state) to decide which animations and sounds to play.

To keep traffic and work low:
- invalid actions are answered only to the sender and never broadcast;
- there is no text log, so state messages carry no growing history. Sound cues come from a small `ev` tag list (`go`, `jail`, `bankrupt`, `trade`) with a sequence number `evSeq`;
- keepalive `ping` messages are answered by `setWebSocketAutoResponse`, which does not wake the object.

## Hibernatable WebSockets and alarm-based cleanup
Sockets are accepted with `ctx.acceptWebSocket`, so the object can be evicted from memory between messages. Per-socket data (player id, voice flag) is kept in `serializeAttachment`, not in instance fields, so it survives hibernation. When the last player leaves, a 30-minute alarm deletes all storage for the room. Rooms therefore leave nothing behind, but a game that is abandoned for more than 30 minutes cannot be resumed.

## Identity without accounts
Each browser generates a random id once and keeps it in `localStorage`. Reconnecting with the same id restores the same seat; new ids can only join while the room is in the lobby, afterwards they are spectators. The first player to join is the host and only the host can start the game or a rematch; host status never moves to another player.

This is a deliberate trust model for playing with friends: anyone who knows the room code can join, and there is no authentication or moderation.

## Voice chat over WebRTC
Audio goes directly between browsers in a full mesh; the room only relays signaling messages. This keeps voice traffic off Cloudflare entirely. To avoid both sides offering at once, only the player with the lower index creates the offer. The client uses public STUN servers (Cloudflare and Google) and no TURN relay, so two players behind strict NATs or firewalls may not hear each other.

## No build step
The client is plain ES modules loaded directly by the browser, with an import map for Three.js. Three.js and its add-ons are copied into `public/vendor/` so the game does not depend on a CDN at runtime. The cost is that updating Three.js means copying the files again by hand.

## Procedural 3D and merged meshes
Every model (tokens, houses, buildings, trees, factories) is built from Three.js primitives in code, and every texture is drawn on a canvas at startup. There are no model or image files to download besides the PWA icons. Meshes sharing a material are merged with `BufferGeometryUtils.mergeGeometries`, which keeps draw calls low enough for phones. Phones (detected with `pointer: coarse`) also get a smaller shadow map.

City buildings have a height cap that decreases toward the far side of the board (`capAt` in `models3d.js`), so tall buildings never hide the tile names on the top and side rows.

## Synthesized sound
All sound effects are generated with WebAudio oscillators and filtered noise, so there are no audio files to load and every sound can be tuned in code. The audio context is unlocked on the first pointer event, as browsers require.

## Network-first service worker
The service worker always tries the network, stores each successful response in the cache, and only serves from the cache when the network fails. There is no precache step, so a file is only available offline after it has been fetched while the worker was active. Cache-first would make the game start faster, but players could keep an old version after a deploy, which matters when friends must run the same rules.

## Rules left out on purpose
- No auctions: a declined property stays with the bank until someone else lands on it.
- No text event log in the UI.
