# Installation

## Prerequisites
- Node.js 22.12 or newer (required by Wrangler 4)
- npm
- A Cloudflare account, only for deploying. The free plan is enough: the room objects use the SQLite storage backend, which the free plan supports.

No environment variables, secrets or external database are needed.

## Run locally

1. Clone the repository
   ```bash
   git clone https://github.com/tunjaymikayilzade/Monopoly.git
   cd Monopoly
   ```
2. Install dependencies (Wrangler and Three.js)
   ```bash
   npm install
   ```
3. Start the local server
   ```bash
   npm run dev
   ```
   Wrangler runs the Worker and a local Durable Object store at http://localhost:8787. Room data lives in `.wrangler/` and is not committed.

## Verify it works
- Open http://localhost:8787. The home screen should show **Create a new room**, **Join** and **Play on this device**.
- Create a room, then open the room link in a second browser window or a private window (each window needs its own `localStorage` to count as a separate player). Both players should appear in the lobby, and the host can press **Start game**.
- Run the logic simulation:
  ```bash
  npm test
  ```
  It prints a line like `{ finished: 140, stuck: 160 }` and exits without an error.

## Deploy to Cloudflare

1. Log in once. This opens the browser to authorize Wrangler.
   ```bash
   npx wrangler login
   ```
2. Deploy
   ```bash
   npm run deploy
   ```
   Wrangler uploads `public/` as static assets, deploys `src/worker.js` and applies the `v1` Durable Object migration on the first deploy.

The game is published at `https://<name>.<your-account-subdomain>.workers.dev`, where `<name>` is the `"name"` in `wrangler.jsonc` (currently `tunjay`). If you fork the project, change that name before deploying.

A freshly created `workers.dev` subdomain can fail with an SSL error for a few minutes while Cloudflare issues the certificate. Wait and reload.

## Troubleshooting
- **`npm install` warns about blocked install scripts for `workerd`.** Recent npm versions block dependency install scripts by default. If `npm run dev` then fails to start, allow them with the command npm prints (`npm install-scripts approve <pkg>`) and run `npm install` again.
- **Voice chat does not ask for the microphone.** Browsers only allow microphone access on `https://` pages or on `localhost`.
- **Old files after a deploy.** The service worker fetches from the network first, so a normal reload shows the new version. On desktop, `Ctrl+Shift+R` forces it.
