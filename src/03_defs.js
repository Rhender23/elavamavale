/* ---------- 3. Game data ---------- */
const DAY = 240, DT = 0.05;               // seconds per in-game day at 1x, fixed timestep
const RES = ['wood', 'stone', 'food', 'tools', 'gold', 'ore', 'grain', 'flour', 'water', 'light'];
const RNAME = { wood: 'Wood', stone: 'Stone', food: 'Food', tools: 'Tools', gold: 'Gold', ore: 'Ore', grain: 'Grain', flour: 'Flour', water: 'Water', light: 'Light' };
const RCOL = { wood: 0x9a6a42, stone: 0x9b9aa3, food: 0xc9573a, tools: 0x7f93a8, gold: 0xe6b84a, ore: 0x5d6f8c, grain: 0xdcb45a, flour: 0xeadfc8, water: 0x6fb0d8, light: 0xffd87a };
const STATS = { might: 'Strength', craft: 'Craft', green: 'Farming', nerve: 'Courage' };
const SLOW = 12 / 7;                         // daylight hours pass slower: 240 seconds of day, 100 of night
/* w,d footprint; h model height; time = builder-seconds; job = workers; stat = the skill that speeds the job */
const BT = {
  hall: { n: 'Hearth Hall', w: 5, d: 5, h: 7.5, hp: 700, cost: {}, time: 1, store: 60, beds: 8, light: 12, d1: 'The heart of the vale. Stores goods, shelters folk, and hides the Undercroft below.' },
  cottage: { n: 'Cottage', w: 3, d: 3, h: 4, hp: 150, cost: { wood: 20, stone: 4 }, time: 14, beds: 4, light: 4, cat: 'Homes', d1: 'Beds for four. More beds bring more newcomers at dawn.' },
  chapel: { n: 'Chapel', w: 3, d: 4, h: 7, hp: 220, cost: { wood: 30, stone: 30 }, time: 26, job: 1, stat: 'nerve', light: 5, cat: 'Homes', d1: 'A keeper lights candles. Fear fades faster for everyone.' },
  well: { n: 'Well', w: 2, d: 2, h: 2.6, hp: 120, cost: { wood: 10, stone: 8 }, time: 10, job: 1, stat: 'might', recipe: { i: {}, o: { water: 4 }, t: 8 }, cat: 'Gather', d1: 'Draws water. Everyone drinks every day.' },
  chandler: { n: 'Candle maker', w: 3, d: 3, h: 3.6, hp: 140, cost: { wood: 18, stone: 6 }, time: 14, job: 1, stat: 'craft', light: 5, recipe: { i: {}, o: { light: 4 }, t: 11 }, cat: 'Make', d1: 'Makes light for your Lanterns to burn at night.' },
  lantern: { n: 'Lantern', w: 1, d: 1, h: 2.4, hp: 40, cost: { wood: 4, stone: 1 }, time: 3, light: 10, cat: 'Homes', d1: 'Its light slows and burns every creature. Most stay out of it. Uses up light every night.' },
  store: { n: 'Barn', w: 4, d: 3, h: 4, hp: 200, cost: { wood: 30, stone: 10 }, time: 18, store: 60, cat: 'Homes', d1: 'Adds 60 to every storage limit and shortens hauling.' },
  lodge: { n: 'Woodcutter', w: 3, d: 3, h: 3.6, hp: 140, cost: { wood: 15 }, time: 10, job: 3, stat: 'might', gather: { kind: [0, 1, 2], rad: 26, time: 2.6, y: 5, res: 'wood', snd: 'chop' }, cat: 'Gather', d1: 'Fells trees nearby. Saplings grow back in time.' },
  forager: { n: 'Forager', w: 3, d: 3, h: 3.2, hp: 120, cost: { wood: 12 }, time: 9, job: 2, stat: 'green', gather: { kind: [3], rad: 34, time: 2.6, y: 4, res: 'food', snd: 'rustle' }, cat: 'Gather', d1: 'Picks berries from bushes, which regrow each day.' },
  farm: { n: 'Farm', w: 6, d: 5, h: 2.4, hp: 90, cost: { wood: 14 }, time: 10, job: 3, stat: 'green', farm: 1, out: 'food', cat: 'Gather', d1: 'Grows plenty of food. Best on dark soil near the river.' },
  quarry: { n: 'Quarry', w: 3, d: 3, h: 3.4, hp: 160, cost: { wood: 18 }, time: 12, job: 3, stat: 'might', gather: { kind: [4], rad: 16, time: 4.2, y: 3, res: 'stone', snd: 'pick' }, cat: 'Gather', d1: 'Breaks boulders within 16 tiles into stone.' },
  mine: { n: 'Ore mine', w: 3, d: 3, h: 3.6, hp: 180, cost: { wood: 25, stone: 10 }, time: 18, job: 3, stat: 'might', gather: { kind: [5], rad: 7, time: 4.6, y: 2, res: 'ore', snd: 'pick' }, cat: 'Gather', d1: 'Digs ore. Must stand within 7 tiles of blue-veined rocks.' },
  mill: { n: 'Windmill', w: 3, d: 3, h: 7, hp: 170, cost: { wood: 25, stone: 15 }, time: 20, cat: 'Make', d1: 'All your Farms give half as much food again. Needs no workers.' },
  bakery: { n: 'Bakery', w: 3, d: 3, h: 4, hp: 170, cost: { wood: 20, stone: 20 }, time: 18, job: 2, stat: 'craft', light: 4, recipe: { i: { flour: 2, wood: 1 }, o: { food: 7 }, t: 7 }, cat: 'Make', d1: 'Bakes 2 flour and 1 wood into 7 food.' },
  smithy: { n: 'Smithy', w: 3, d: 3, h: 4, hp: 200, cost: { wood: 25, stone: 25 }, time: 22, job: 2, stat: 'craft', light: 5, recipe: { i: { ore: 2, wood: 1 }, o: { tools: 1 }, t: 8 }, cat: 'Make', d1: 'Forges 2 ore and 1 wood into tools. Tools speed all work.' },
  market: { n: 'Market', w: 4, d: 3, h: 3.4, hp: 150, cost: { wood: 25, stone: 10 }, time: 16, job: 1, stat: 'craft', market: 1, recipe: { i: {}, o: { gold: 4 }, t: 9 }, cat: 'Make', d1: 'Sells 8 of whatever you have most of for 4 gold.' },
  watch: { n: 'Watch house', w: 4, d: 3, h: 4.6, hp: 300, cost: { wood: 30, stone: 15 }, time: 20, light: 6, guards: 5, cat: 'Defend', d1: 'Trains villagers into guards you can command. Houses five.' },
  tower: { n: 'Watchtower', w: 2, d: 2, h: 6.5, hp: 240, cost: { wood: 20, stone: 10 }, time: 16, light: 7, cat: 'Defend', d1: 'With a guard inside, it shoots any creature within 13 tiles.' },
  wall: { n: 'Palisade', w: 1, d: 1, h: 2, hp: 110, cost: { wood: 2 }, time: 1.6, line: 1, cat: 'Defend', d1: 'Drag to draw a line. Draw it across a road and that part becomes a gate.' },
  gate: { n: 'Gate', w: 1, d: 1, h: 2.4, hp: 160, cost: { wood: 6 }, time: 3, gate: 1, cat: 'Defend', d1: 'Folk pass through. The Hollow cannot. Place it on a palisade.' },
  road: { n: 'Road', w: 1, d: 1, cost: { stone: 1 }, line: 1, road: 1, cat: 'Roads', d1: 'Drag to draw. Folk walk 70% faster. Over water it becomes a bridge for 2 wood.' },
  raze: { n: 'Demolish', w: 1, d: 1, cost: {}, line: 1, raze: 1, cat: 'Roads', d1: 'Drag over buildings and roads to pull them down. Returns half the cost.' }
};
/* rooms dug beneath the hall, in the manner of a shelter cross-section */
const ROOMS = {
  bunks: { n: 'Bunks', cost: { wood: 20, stone: 20 }, d1: '+6 shelter places and beds' },
  larder: { n: 'Larder', cost: { wood: 15, stone: 25 }, d1: '+80 food storage' },
  vault: { old: 1, n: 'Vault', cost: { wood: 20, stone: 40 }, d1: '+50 storage for everything' },
  shrine: { old: 1, n: 'Shrine', cost: { stone: 40, gold: 15 }, d1: 'Sheltering folk lose dread fast' },
  infirm: { n: 'Infirmary', cost: { wood: 25, stone: 30, gold: 10 }, d1: 'Sheltering folk heal' },
  armoury: { n: 'Armoury', cost: { stone: 40, tools: 6, gold: 20 }, d1: 'Guards and towers hit 30% harder' }
};
/* the build list stays short: gives = its purpose in a few words, from = the goal that unlocks it */
const GROUPS = { supply: ['Goods', 'wood'], village: ['Village', 'bed'], defend: ['Defend', 'guard'], craft: ['Tools', 'tools'] };
const MENU = [
  ['lodge', 'Wood', 0, 'supply'], ['quarry', 'Stone', 0, 'supply'], ['well', 'Water', 0, 'supply'], ['forager', 'Food from berries', 0, 'supply'], ['farm', 'Lots of food', 5, 'supply'], ['mill', 'Farms give more', 6, 'supply'], ['chandler', 'Light for Lanterns', 3, 'supply'],
  ['cottage', 'Beds for 4 more people', 0, 'village'], ['store', 'Room to store more', 7, 'village'], ['road', 'Faster walking', 7, 'village'], ['raze', 'Remove a building or road', 1, 'village'],
  ['lantern', 'Light burns creatures', 0, 'defend'], ['watch', 'Trains up to 5 guards', 1, 'defend'], ['tower', 'A guard shoots from it', 5, 'defend'], ['wall', 'Blocks creatures', 5, 'defend'],
  ['mine', 'Ore for the Smithy', 8, 'craft'], ['smithy', 'Tools: everyone works faster', 8, 'craft'], ['market', 'Makes gold by selling extras', 5, 'craft']];
const ET = {
  husk: { n: 'Husk', hp: 32, sp: 1.7, dmg: 5, rate: 1.2, scale: 1, d1: 'Slow. Keeps out of the light. On later nights it may risk it, and burns.' },
  stalker: { n: 'Stalker', hp: 24, sp: 3.2, dmg: 7, rate: 1, scale: 1, d1: 'Fast. Never steps into light.' },
  wailer: { n: 'Wailer', hp: 42, sp: 1.4, dmg: 3, rate: 1.5, scale: 1.1, d1: 'Rare. Puts out Lanterns. Send guards at it first.' },
  king: { n: 'Barrow King', hp: 230, sp: 1.2, dmg: 22, rate: 1.9, scale: 2.1, d1: 'Light only slows and singes it. Bring every guard.' }
};
const NAMES = 'Ada Alder Anwen Arlo Bram Briar Brin Cass Cedric Clem Corin Dara Delph Edda Edwin Elowen Enid Esme Fenn Fern Finch Flora Garrick Greta Hale Hazel Hob Ines Isolde Ivo Jory Juno Kit Lark Linnet Lorcan Mabel Maeve Marlo Merrin Moss Nell Nico Odo Olive Orla Osric Perrin Petra Pip Quill Rafe Rowan Rue Sable Sorrel Tamsin Teasel Thorn Tilda Una Vesper Wilf Willa Wren Yarrow Zeb'.split(' ');
const CLOTH = [0xb5533c, 0x4f7a78, 0xc78f3f, 0x6b5a8e, 0x7d8a4a, 0x9c4f63, 0x51729c, 0xa87850];
/* t: what to do. why: plain reason. open: what the goal button opens */
const has = (g, k) => g.b.some(b => b.k === k && b.done), count = (g, k) => g.b.filter(b => b.k === k && b.done).length;
const GOALS = [
  { t: 'Build a Quarry', why: 'You need stone for most buildings.', open: () => 'quarry', ok: g => has(g, 'quarry'), gold: 5 },
  { t: 'Build another Cottage', why: 'Empty beds bring new villagers each morning.', open: () => 'cottage', ok: g => count(g, 'cottage') >= 3, gold: 5 },
  { t: 'Put up more Lanterns, 5 in all', why: 'Creatures will not step into light. It burns them.', open: () => 'lantern', ok: g => count(g, 'lantern') >= 5, gold: 5 },
  { t: 'Build a Candle maker', why: 'Lanterns burn light every night. Run out and they go dark.', open: () => 'chandler', ok: g => has(g, 'chandler'), gold: 5 },
  { t: 'Train 2 guards at a Watch house', why: 'Guards fight what comes at night.', open: g => has(g, 'watch') ? 'guards' : 'watch', ok: g => g.v.filter(v => v.guard).length >= 2, gold: 10 },
  { t: 'Plant a Farm', why: 'Berries will not feed everyone for long.', open: () => 'farm', ok: g => has(g, 'farm'), gold: 5 },
  { t: 'Build a Windmill', why: 'Your Farms will give half as much food again.', open: () => 'mill', ok: g => has(g, 'mill'), gold: 15 },
  { t: 'Dig a room under the hall', why: 'Rooms add beds, storage or healing.', open: () => 'hall', ok: g => g.rooms.some(r => r && r.k && !r.dig), gold: 10 },
  { t: 'Forge tools: Ore mine, then Smithy', why: 'Everyone works faster with tools.', open: g => has(g, 'mine') ? 'smithy' : 'mine', ok: g => has(g, 'smithy') && has(g, 'mine'), gold: 20 },
  { t: 'Send guards to break a barrow', why: 'Creatures come from barrows. Fewer barrows, quieter nights.', open: () => 'guards', ok: g => g.barrows.some(b => b.hp <= 0), gold: 40 },
  { t: 'Win: break all 4 barrows, or last 10 nights', why: 'Keep building until you are ready.', open: () => 'guards', ok: g => g.won, gold: 0 }
];
