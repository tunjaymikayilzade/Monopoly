# Testing

There is no test framework. The tests are plain Node scripts in `test/`.

## Logic simulation (`npm test`)
```bash
npm test
```
Runs `test/sim.js`, which imports `public/game.js` directly (no server needed) and plays 300 games with 2–6 random players:
- players roll, randomly buy or decline, build on monopolies, and sell, mortgage or go bankrupt when they are in debt;
- each game runs for up to 6000 steps.

It prints `{ finished, stuck }`. "Stuck" only means the game did not end within 6000 steps, which is normal for random players who never trade; it is not a failure. The script also checks whether the game state stops changing for more than 30 steps in a row, which would mean a step the players cannot get out of, and prints `STALLED` with the game number, step, turn and debt when that happens.

The only hard assertion is that no player's money becomes `NaN`. The simulation is a robustness check for crashes, dead ends and broken state transitions, not a check of exact rule outcomes.

## Live server helpers
These need the local server running in another terminal:
```bash
npm run dev
```

**`test/voice-signal.mjs`** connects two clients to a fresh room and checks the voice signaling relay:
```bash
node test/voice-signal.mjs
```
Every check should print `true`: the voice flag reaches the other player (and is not set on the player who did not join voice), an `rtc` message is forwarded to its target, and the sender does not receive its own message.

**`test/bot.mjs`** joins a room as a bot that rolls, buys and ends its turns, so you can play an online game alone:
```bash
node test/bot.mjs ABCDE
```
Create the room in the browser first so that you are the host, then start the bot with the same code.

Both scripts use the global `WebSocket` built into recent Node.js versions.

## Not covered
The 3D scene, sounds, voice audio and the PWA are checked manually in the browser.
