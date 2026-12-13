# API

The only server interface is one WebSocket endpoint per room. Everything else the Worker serves is static files from `public/`.

## HTTP

| Method | Path | Result |
|---|---|---|
| `GET` | `/ws/<code>` with `Upgrade: websocket` | `101 Switching Protocols`, connected to the room |
| `GET` | `/ws/<code>` without the upgrade header | `426 WebSocket required` |
| `GET` | `/ws/` with an empty code | `400 Missing room code` |
| `GET` | any static file path | the file from `public/` |
| any | other paths | `404 Not found` |

**Room code:** the path segment is uppercased, everything except `A–Z` and `0–9` is removed, and it is cut to 8 characters. `/ws/abc-12` and `/ws/ABC12` open the same room. The client creates 5-character codes from `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`.

**Authentication:** none. Anyone who knows the code can connect.

## Messages
All messages are JSON text frames, except the keepalive strings.

### Client → server

| Message | Fields | Effect |
|---|---|---|
| `{ "t": "hello", "id", "name" }` | `id`: up to 40 chars, `name`: up to 16 chars | Identifies the socket. Joins the room as a new player while it is in the lobby (max 8 players); an id already in the room reclaims its seat. |
| `{ "t": "token", "token" }` | one of `cat`, `hat`, `car`, `dog`, `boot`, `ship`, `thimble`, `wheelbarrow` | Pick a token in the lobby. |
| `{ "t": "start" }` | | Host only, needs at least 2 players. Picks a random first player. |
| `{ "t": "act", "a", ... }` | see [Actions](#actions) | A game action. |
| `{ "t": "voice", "on" }` | `on`: boolean | Joins or leaves voice chat; shown to others as `players[i].voice`. |
| `{ "t": "rtc", "to", "data" }` | `to`: player index, `data`: SDP or ICE candidate | Forwarded unchanged to that player's sockets. |
| `ping` (plain text) | | Answered with `pong` by the runtime without waking the room. |

Sockets that send anything before `hello` are ignored. A socket whose id is not a player (it connected after the game started) gets `{ "t": "err", "m": "You are a spectator" }` for every action.

### Server → client

| Message | Fields | When |
|---|---|---|
| `{ "t": "state", "s", "you", "host" }` | `s`: public state, `you`: your player index or `-1`, `host`: whether you are the host | After every successful change, and to all sockets when someone connects, disconnects or toggles voice |
| `{ "t": "err", "m" }` | `m`: readable message | Only to the sender of a rejected message |
| `{ "t": "rtc", "from", "data" }` | `from`: sender's player index | Voice signaling from another player |
| `pong` (plain text) | | Reply to `ping` |

### Public state `s`

| Field | Meaning |
|---|---|
| `code` | Room code |
| `phase` | `lobby`, `play` or `over` |
| `hostId` | Id of the host player |
| `players[]` | `name`, `token`, `money`, `pos` (0–39), `jail`, `jt` (failed jail rolls), `jc` (number of jail cards), `out`, `online`, `voice` |
| `props` | Owned squares by board index: `{ o: owner index, h: 0–5 (5 = hotel), m: mortgaged }` |
| `turn`, `step` | Current player index and step: `roll`, `buy`, `debt` or `end` |
| `dice`, `rollSeq`, `dbl` | Last roll, a counter that changes on every roll, doubles in a row |
| `buy` | Board index the current player may buy, or `null` |
| `debt` | `{ p, amount, to, each }` while a player cannot pay, else `null` |
| `trade` | Open offer `{ from, to, give, get }`, else `null` |
| `card`, `cardSeq` | Last drawn card `{ pi, deck, text }` and a counter |
| `ev`, `evSeq` | Event tags of the last action (`go`, `jail`, `bankrupt`, `trade`) and a counter, used for sound cues |
| `houses`, `hotels` | Buildings left in the bank (start: 32 and 12) |
| `winner` | Winner's index when `phase` is `over` |

The card decks are never sent, and the `id` field is removed from every entry in `players[]`. The host's id is still included as `hostId`.

## Actions
Sent as `{ "t": "act", "a": "<action>", ... }`. Turn actions are only accepted from the current player.

| Action | Extra fields | Allowed when |
|---|---|---|
| `roll` | | Your turn, step `roll` |
| `buy` | | Your turn, step `buy`, enough money |
| `decline` | | Your turn, step `buy`. The property stays with the bank. |
| `endTurn` | | Your turn, step `end` |
| `payJail` | | Your turn, step `roll`, in jail, at least ₥50 |
| `jailCard` | | Your turn, step `roll`, in jail, holding a Get Out of Jail Free card |
| `build` | `pos` | You own the whole color group, none of it mortgaged, building evenly, bank has a house or hotel |
| `sell` | `pos` | Selling evenly; returns half the house cost |
| `mortgage` | `pos` | No buildings in the group; pays half the price |
| `unmortgage` | `pos` | Costs half the price plus 10%, rounded up |
| `trade` | `to`, `give`, `get` | No other offer open. `give` and `get` are `{ money, props: [pos], jc }`. Properties from a group with buildings cannot be traded. |
| `tradeAccept` | | You are the recipient of the open offer |
| `tradeReject` | | You are the recipient or the proposer (withdraw) |
| `bankrupt` | | Any time. Assets go to the creditor if you owe a player, otherwise back to the bank. |
| `rematch` | | Host only, after the game is over. Creates a fresh game with the same players and tokens and returns the room to the lobby, where the host starts it again. |

`build`, `sell`, `mortgage`, `unmortgage`, the trade actions and `bankrupt` work outside your turn too. While a player is in `debt`, every sale or mortgage that brings their money up to the amount owed pays the debt automatically.

## Error handling
Rejected actions return a single `err` message to the sender and leave the state unchanged, for example:

```json
{ "t": "err", "m": "It is not your turn" }
```

Common messages: `It is not your turn`, `Not now`, `Not enough money`, `You need the whole color group`, `You must build evenly`, `Another offer is already open`, `Only the host can start the game`, `At least 2 players are needed`.

## Example session
```js
const ws = new WebSocket('ws://localhost:8787/ws/ABCDE'); // npm run dev
ws.onopen = () => ws.send(JSON.stringify({ t: 'hello', id: crypto.randomUUID(), name: 'Bot' }));
ws.onmessage = (e) => {
  if (e.data === 'pong') return;
  const m = JSON.parse(e.data);
  if (m.t === 'state' && m.s.phase === 'play' && m.s.turn === m.you && m.s.step === 'roll') {
    ws.send(JSON.stringify({ t: 'act', a: 'roll' }));
  }
};
```
`test/bot.mjs` is a complete version of this that rolls, buys and ends its turns.
