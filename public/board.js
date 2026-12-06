// Board, cards and tokens — used by both the server and the browser.
const S = (name, price, g, rents, hc) => ({ type: 'street', name, price, g, rents, hc });
const R = (name) => ({ type: 'rail', name, price: 200, g: 'rail' });
const U = (name) => ({ type: 'util', name, price: 150, g: 'util' });

export const GROUP_COLORS = {
  brown: '#8b4a2b', lblue: '#9fd8f2', pink: '#e0489a', orange: '#f28c1e',
  red: '#d8281f', yellow: '#f5d21b', green: '#1fa24a', dblue: '#1f4fb4',
  rail: '#2b2b2b', util: '#9aa5b1',
};

export const BOARD = [
  { type: 'go', name: 'GO' },
  S('Mediterranean Avenue', 60, 'brown', [2, 10, 30, 90, 160, 250], 50),
  { type: 'chest', name: 'Community Chest' },
  S('Baltic Avenue', 60, 'brown', [4, 20, 60, 180, 320, 450], 50),
  { type: 'tax', name: 'Income Tax', amount: 200 },
  R('Reading Railroad'),
  S('Oriental Avenue', 100, 'lblue', [6, 30, 90, 270, 400, 550], 50),
  { type: 'chance', name: 'Chance' },
  S('Vermont Avenue', 100, 'lblue', [6, 30, 90, 270, 400, 550], 50),
  S('Connecticut Avenue', 120, 'lblue', [8, 40, 100, 300, 450, 600], 50),
  { type: 'jail', name: 'Jail / Just Visiting' },
  S('St. Charles Place', 140, 'pink', [10, 50, 150, 450, 625, 750], 100),
  U('Electric Company'),
  S('States Avenue', 140, 'pink', [10, 50, 150, 450, 625, 750], 100),
  S('Virginia Avenue', 160, 'pink', [12, 60, 180, 500, 700, 900], 100),
  R('Pennsylvania Railroad'),
  S('St. James Place', 180, 'orange', [14, 70, 200, 550, 750, 950], 100),
  { type: 'chest', name: 'Community Chest' },
  S('Tennessee Avenue', 180, 'orange', [14, 70, 200, 550, 750, 950], 100),
  S('New York Avenue', 200, 'orange', [16, 80, 220, 600, 800, 1000], 100),
  { type: 'park', name: 'Free Parking' },
  S('Kentucky Avenue', 220, 'red', [18, 90, 250, 700, 875, 1050], 150),
  { type: 'chance', name: 'Chance' },
  S('Indiana Avenue', 220, 'red', [18, 90, 250, 700, 875, 1050], 150),
  S('Illinois Avenue', 240, 'red', [20, 100, 300, 750, 925, 1100], 150),
  R('B&O Railroad'),
  S('Atlantic Avenue', 260, 'yellow', [22, 110, 330, 800, 975, 1150], 150),
  S('Ventnor Avenue', 260, 'yellow', [22, 110, 330, 800, 975, 1150], 150),
  U('Water Works'),
  S('Marvin Gardens', 280, 'yellow', [24, 120, 360, 850, 1025, 1200], 150),
  { type: 'gotojail', name: 'Go To Jail' },
  S('Pacific Avenue', 300, 'green', [26, 130, 390, 900, 1100, 1275], 200),
  S('North Carolina Avenue', 300, 'green', [26, 130, 390, 900, 1100, 1275], 200),
  { type: 'chest', name: 'Community Chest' },
  S('Pennsylvania Avenue', 320, 'green', [28, 150, 450, 1000, 1200, 1400], 200),
  R('Short Line'),
  { type: 'chance', name: 'Chance' },
  S('Park Place', 350, 'dblue', [35, 175, 500, 1100, 1300, 1500], 200),
  { type: 'tax', name: 'Luxury Tax', amount: 100 },
  S('Boardwalk', 400, 'dblue', [50, 200, 600, 1400, 1700, 2000], 200),
];

// k: gain | pay | moveTo | moveBy | jail | jailcard | repairs | eachPay | eachGet | nearest
export const CHANCE = [
  { text: 'Advance to GO. Collect ₥200.', k: 'moveTo', v: 0 },
  { text: 'Advance to Illinois Avenue.', k: 'moveTo', v: 24 },
  { text: 'Advance to St. Charles Place.', k: 'moveTo', v: 11 },
  { text: 'Advance to the nearest Railroad. If owned, pay the owner twice the rent.', k: 'nearest', v: 'rail' },
  { text: 'Advance to the nearest Railroad. If owned, pay the owner twice the rent.', k: 'nearest', v: 'rail' },
  { text: 'Advance to the nearest Utility. If owned, pay the owner 10 times the dice roll.', k: 'nearest', v: 'util' },
  { text: 'The bank pays you a dividend of ₥50.', k: 'gain', v: 50 },
  { text: 'Get Out of Jail Free. Keep this card or trade it.', k: 'jailcard' },
  { text: 'Go back 3 spaces.', k: 'moveBy', v: -3 },
  { text: 'Go directly to Jail. Do not pass GO.', k: 'jail' },
  { text: 'General repairs: pay ₥25 per house and ₥100 per hotel.', k: 'repairs', v: [25, 100] },
  { text: 'Speeding fine. Pay ₥15.', k: 'pay', v: 15 },
  { text: 'Take a trip to Reading Railroad.', k: 'moveTo', v: 5 },
  { text: 'Advance to Boardwalk.', k: 'moveTo', v: 39 },
  { text: 'You were elected chairman of the board. Pay each player ₥50.', k: 'eachPay', v: 50 },
  { text: 'Your building loan matures. Collect ₥150.', k: 'gain', v: 150 },
];

export const CHEST = [
  { text: 'Advance to GO. Collect ₥200.', k: 'moveTo', v: 0 },
  { text: 'Bank error in your favor. Collect ₥200.', k: 'gain', v: 200 },
  { text: "Doctor's fee. Pay ₥50.", k: 'pay', v: 50 },
  { text: 'From the sale of stock you get ₥50.', k: 'gain', v: 50 },
  { text: 'Get Out of Jail Free. Keep this card or trade it.', k: 'jailcard' },
  { text: 'Go directly to Jail. Do not pass GO.', k: 'jail' },
  { text: "It's your birthday! Collect ₥10 from every player.", k: 'eachGet', v: 10 },
  { text: 'Income tax refund. Collect ₥20.', k: 'gain', v: 20 },
  { text: 'Life insurance matures. Collect ₥100.', k: 'gain', v: 100 },
  { text: 'Hospital fees. Pay ₥100.', k: 'pay', v: 100 },
  { text: 'School fees. Pay ₥50.', k: 'pay', v: 50 },
  { text: 'Receive a ₥25 consultancy fee.', k: 'gain', v: 25 },
  { text: 'Street repairs: pay ₥40 per house and ₥115 per hotel.', k: 'repairs', v: [40, 115] },
  { text: 'You won second prize in a beauty contest. Collect ₥10.', k: 'gain', v: 10 },
  { text: 'You inherit ₥100.', k: 'gain', v: 100 },
  { text: 'Holiday fund matures. Collect ₥100.', k: 'gain', v: 100 },
];

export const TOKENS = [
  { id: 'cat', name: 'Cat', icon: '🐈', color: '#e0489a' },
  { id: 'hat', name: 'Top Hat', icon: '🎩', color: '#d8281f' },
  { id: 'car', name: 'Race Car', icon: '🏎️', color: '#2fb6c9' },
  { id: 'dog', name: 'Dog', icon: '🐕', color: '#f28c1e' },
  { id: 'boot', name: 'Boot', icon: '🥾', color: '#8b4a2b' },
  { id: 'ship', name: 'Battleship', icon: '🚢', color: '#1f4fb4' },
  { id: 'thimble', name: 'Thimble', icon: '🧵', color: '#8f4fd8' },
  { id: 'wheelbarrow', name: 'Wheelbarrow', icon: '🛒', color: '#1fa24a' },
];
