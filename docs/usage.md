# Usage guide

## Play online with friends
1. Open the game, type your name and press **Create a new room**.
2. The lobby shows the room code and a link (`/?room=CODE`). Press **Copy** and send the link to your friends. They can also type the code on the home screen and press **Join**.
3. Everyone picks a token. Each token can be taken by only one player.
4. The host (the player who created the room) presses **Start game** once at least 2 players are in. Up to 8 players can join; nobody can join after the start.

Each browser remembers its player through `localStorage`. If someone's connection drops or they reload, they get their seat back automatically. Two windows of the same browser profile count as the same player, so use a private window or another browser to test alone.

## Play on one device
Press **Play on this device**, add 2–8 players with **＋ Add player**, tap a token to switch it and press **Start game**. Pass the device to whoever's name is shown in the status line.

- Trade offers ask the receiving player to take the device and answer.
- The game is saved after every move. **Menu** goes back to the home screen, and **▶ Continue saved game** resumes it later on the same browser.
- This mode runs entirely in the browser; after the page has loaded, moves do not need the server.

## A turn
| You see | What to do |
|---|---|
| **🎲 Roll dice** | Roll. The dice and your token animate, then the landing square is resolved. |
| **Buy ₥X / Don't buy** | Buy the property, or leave it with the bank. There are no auctions. |
| **You owe ₥X!** | Open **My properties**, sell houses or mortgage until you can pay, or press **Bankrupt**. |
| **End turn ➜** | Finish your turn. Doubles give you another roll instead. |
| **You are in jail** | Roll for doubles, pay ₥50, or use a Get Out of Jail Free card. After the third failed roll you pay ₥50 and move. |

Tap any square on the board to see its card with rents, house cost and owner.

## Side buttons
| Button | Function |
|---|---|
| 🤝 **Trade** | Offer money, properties and jail cards for the other player's. Only one offer can be open at a time. |
| 🏠 **Properties** | Build (➕), sell (➖), mortgage or unmortgage your properties, or give up. |
| 🎥 **Camera** | Switch between the angled view and a top-down view. Drag to rotate and pinch or scroll to zoom. |
| 🔊 **Sound** | Mute or unmute sound effects. |
| 🎤 **Voice chat** | Online only. Asks for the microphone, then shows 🎙️ to mute yourself and 📴 to leave. |
| 🚪 **Menu** | One-device mode only. Back to the home screen. |

Click a player card to see their properties, propose a trade, or mute that player's voice for yourself only. A green glow around a card shows who is speaking.

## Building rules
- You need every property of a color group, with none of them mortgaged.
- Build evenly: a property can have at most one more house than the others in its group. Sell evenly too.
- The fifth level is a hotel. The bank has 32 houses and 12 hotels; when they run out, nobody can build.
- Properties in a group that has buildings cannot be mortgaged or traded until the buildings are sold.

## Install as an app
On a phone, open the game in the browser and choose **Add to Home Screen** (or **Install app**). The game then opens full screen from its own red **M** icon, in portrait or landscape.

## Common problems
| Problem | Cause and fix |
|---|---|
| "You are a spectator" | You joined after the game started. Only players from the lobby can play. |
| A player cannot join | The game already started, or the room is full (8 players). |
| Room is gone | Rooms are deleted 30 minutes after the last player disconnects. Create a new one. |
| Two players cannot hear each other | Voice is peer to peer without a relay server, so it can fail on strict networks such as some mobile carriers or office Wi-Fi. |
| The microphone prompt does not appear | Voice needs `https://` (or `localhost`) and microphone permission for the site. |
