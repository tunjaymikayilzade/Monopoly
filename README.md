# Monopoly

[![Play now](https://img.shields.io/badge/%E2%96%B6%20PLAY%20NOW-IN%20YOUR%20BROWSER-5ba35b?labelColor=555555&style=for-the-badge)](https://tunjay.mikayilzade.workers.dev)

**https://tunjay.mikayilzade.workers.dev**

No download, no sign-up.

Online Monopoly to play with friends: a 3D board and city, voice chat, rooms you join with a code, and a pass-and-play mode for one device.

## How to play
- **Online:** press "Create a new room" and send the room link to your friends.
- **On one device:** press "Play on this device" and take turns on the same screen.
- **Install as an app:** on your phone, use "Add to Home Screen" in the browser menu to open the game full screen.

## Tech
Cloudflare Workers + Durable Objects + WebSocket. Every room is its own Durable Object and the rules run on the server. The 3D view uses Three.js, sounds are synthesized with WebAudio, and voice chat uses WebRTC directly between players.

## Run locally
```
npm install
npm run dev        # http://localhost:8787
```

## Deploy to Cloudflare
```
npx wrangler login   # once
npm run deploy
```

## Tests
`npm test` runs a simulation of the game logic with random players.
