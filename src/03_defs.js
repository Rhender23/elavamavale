/* ---------- 3. Game data ---------- */
const DAY = 240, DT = 0.05;               // seconds per in-game day at 1x, fixed timestep
const RES = ['wood', 'stone', 'food', 'tools', 'gold', 'ore', 'grain', 'flour', 'water', 'light', 'herb', 'bone', 'gem', 'moss', 'tooth', 'honey', 'salt', 'eye', 'feather', 'root', 'ink'];
const RNAME = { wood: 'Wood', stone: 'Stone', food: 'Food', tools: 'Tools', gold: 'Gold', ore: 'Ore', grain: 'Grain', flour: 'Flour', water: 'Water', light: 'Light', herb: 'Herbs', bone: 'Bones', gem: 'Gems', moss: 'Grave moss', tooth: 'King\'s tooth', honey: 'Black honey', salt: 'Moon salt', eye: 'Spare eye', feather: 'Burnt feather', root: 'Loud root', ink: 'Cave ink' };
const RCOL = { wood: 0x9a6a42, stone: 0x9b9aa3, food: 0xc9573a, tools: 0x7f93a8, gold: 0xe6b84a, ore: 0x5d6f8c, grain: 0xdcb45a, flour: 0xeadfc8, water: 0x6fb0d8, light: 0xffd87a, herb: 0x8fc05a, bone: 0xe6dcc4, gem: 0xb07af0, moss: 0x5f9a6a, tooth: 0xf0e6c8, honey: 0x4a2a18, salt: 0xc8dcf0, eye: 0xf08a8a, feather: 0xe8743c, root: 0xb0784c, ink: 0x3a3a6a };
const STATS = { might: 'Strength', craft: 'Craft', green: 'Farming', nerve: 'Courage', wits: 'Intelligence' };
const SLOW = 180 / 140, SLOWN = 120 / 100;   // how much slower the clock runs than G.t: 180 seconds of day, 120 of night
/* w,d footprint; h model height; time = builder-seconds; job = workers; stat = the skill that speeds the job */
const BT = {
  hall: { n: 'Hearth Hall', w: 5, d: 5, h: 7.5, hp: 700, cost: {}, time: 1, store: 60, beds: 8, light: 12, d1: 'The heart of the vale. Stores goods, shelters folk, and hides the Undercroft below.' },
  cottage: { n: 'Cottage', w: 3, d: 3, h: 4, hp: 150, cost: { wood: 20, stone: 4 }, time: 14, beds: 4, light: 4, cat: 'Homes', d1: 'Beds for four. More beds bring more newcomers at dawn.' },
  chapel: { n: 'Chapel', w: 3, d: 4, h: 7, hp: 220, cost: { wood: 30, stone: 30 }, time: 26, job: 1, stat: 'nerve', light: 5, cat: 'Homes', d1: 'A keeper lights candles. Fear fades faster for everyone.' },
  well: { n: 'Well', w: 2, d: 2, h: 2.6, hp: 120, cost: { wood: 10, stone: 8 }, time: 10, job: 1, stat: 'might', recipe: { i: {}, o: { water: 4 }, t: 8 }, cat: 'Gather', d1: 'Draws water. Everyone drinks every day.' },
  chandler: { n: 'Candle maker', w: 3, d: 3, h: 3.6, hp: 140, cost: { wood: 18, stone: 6 }, time: 14, job: 1, stat: 'craft', light: 5, recipe: { i: {}, o: { light: 4 }, t: 11 }, cat: 'Make', d1: 'Makes light for your Lanterns to burn at night.' },
  lantern: { n: 'Lantern', w: 1, d: 1, h: 2.4, hp: 40, cost: { wood: 4, stone: 1 }, time: 3, light: 10, cat: 'Homes', d1: 'Creatures in its light burn, and every blow hurts them more. In the dark they are tough.' },
  store: { n: 'Barn', w: 4, d: 3, h: 4, hp: 200, cost: { wood: 30, stone: 10 }, time: 18, store: 120, cat: 'Homes', d1: 'Adds 120 to every storage limit and shortens hauling.' },
  lodge: { n: 'Woodcutter', w: 3, d: 3, h: 3.6, hp: 140, cost: { wood: 15 }, time: 10, job: 3, stat: 'might', gather: { kind: [0, 1, 2], rad: 26, time: 2.6, y: 5, res: 'wood', snd: 'chop' }, cat: 'Gather', d1: 'Fells trees nearby. Saplings grow back in time.' },
  forager: { n: 'Forager', w: 3, d: 3, h: 3.2, hp: 120, cost: { wood: 12 }, time: 9, job: 2, stat: 'green', gather: { kind: [3], rad: 34, time: 2.6, y: 4, res: 'food', snd: 'rustle' }, cat: 'Gather', d1: 'Picks berries from bushes, which regrow each day.' },
  farm: { n: 'Farm', w: 6, d: 5, h: 2.4, hp: 90, cost: { wood: 14 }, time: 10, job: 3, stat: 'green', farm: 1, out: 'food', cat: 'Gather', d1: 'Grows plenty of food. Best on dark soil near the river.' },
  quarry: { n: 'Quarry', w: 3, d: 3, h: 3.4, hp: 160, cost: { wood: 18 }, time: 12, job: 3, stat: 'might', gather: { kind: [4], rad: 16, time: 4.2, y: 3, res: 'stone', snd: 'pick' }, cat: 'Gather', d1: 'Breaks boulders within 16 tiles into stone.' },
  mine: { n: 'Ore mine', w: 3, d: 3, h: 3.6, hp: 180, cost: { wood: 25, stone: 10 }, time: 18, job: 3, stat: 'might', gather: { kind: [5], rad: 7, time: 4.6, y: 2, res: 'ore', snd: 'pick' }, cat: 'Gather', d1: 'Digs ore. Must stand within 7 tiles of blue-veined rocks.' },
  mill: { n: 'Windmill', w: 3, d: 3, h: 7, hp: 170, cost: { wood: 25, stone: 15 }, time: 20, cat: 'Make', d1: 'All your Farms give half as much food again. Needs no workers.' },
  bakery: { n: 'Bakery', w: 3, d: 3, h: 4, hp: 170, cost: { wood: 20, stone: 20 }, time: 18, job: 2, stat: 'craft', light: 4, recipe: { i: { flour: 2, wood: 1 }, o: { food: 7 }, t: 7 }, cat: 'Make', d1: 'Bakes 2 flour and 1 wood into 7 food.' },
  smithy: { n: 'Smithy', w: 3, d: 3, h: 4, hp: 200, cost: { wood: 25, stone: 25 }, time: 22, job: 2, stat: 'craft', light: 5, recipe: { i: { ore: 2, wood: 1 }, o: { tools: 2 }, t: 8 }, cat: 'Make', d1: 'Forges 2 ore and 1 wood into tools. Tools speed all work. Makes weapons and armor for guards.' },
  alch: { n: 'Alchemist', w: 3, d: 3, h: 4.4, hp: 170, cost: { wood: 25, stone: 15 }, time: 18, job: 1, stat: 'wits', light: 5, cat: 'Make', d1: 'Brews clouds to throw. Strong ones can go wrong, less often with a clever Alchemist.' },
  market: { n: 'Market', w: 4, d: 3, h: 3.4, hp: 150, cost: { wood: 25, stone: 10 }, time: 16, job: 1, stat: 'craft', market: 1, recipe: { i: {}, o: { gold: 4 }, t: 9 }, cat: 'Make', d1: 'Sells 8 of whatever you have most of for 4 gold.' },
  workshop: { n: 'Workshop', w: 4, d: 3, h: 4.4, hp: 260, cost: { wood: 35, stone: 25, ore: 8 }, time: 24, job: 1, stat: 'craft', light: 5, cat: 'Make', d1: 'The Engineer builds turrets without being asked. Give it time, and it builds something bigger.' },
  turret: { n: 'Turret', w: 1, d: 1, h: 1.6, hp: 130, cost: { wood: 8, ore: 4 }, time: 4, cat: 'Defend', d1: 'Shoots by itself. Needs no guard.' },
  watch: { n: 'Watch house', w: 4, d: 3, h: 4.6, hp: 300, cost: { wood: 30, stone: 15 }, time: 20, light: 6, guards: 5, cat: 'Defend', d1: 'Trains villagers into guards you can command.' },
  tower: { n: 'Watchtower', w: 2, d: 2, h: 6.5, hp: 240, cost: { wood: 20, stone: 10 }, time: 16, light: 7, cat: 'Defend', d1: 'With a guard inside, it shoots any creature that comes near.' },
  wall: { n: 'Palisade', w: 1, d: 1, h: 2, hp: 110, cost: { wood: 2 }, time: 1.6, line: 1, cat: 'Defend', d1: 'Drag to draw a line. Draw it across a road and that part becomes a gate.' },
  gate: { n: 'Gate', w: 1, d: 1, h: 2.4, hp: 160, cost: { wood: 6 }, time: 3, gate: 1, cat: 'Defend', d1: 'Your people walk through. Creatures have to break it down.' },
  road: { n: 'Road', w: 1, d: 1, cost: { stone: 1 }, line: 1, road: 1, cat: 'Roads', d1: 'Drag to draw. Folk walk 70% faster. Over water it becomes a bridge for 2 wood.' },
  raze: { n: 'Demolish', w: 1, d: 1, cost: {}, line: 1, raze: 1, cat: 'Roads', d1: 'Drag over buildings and roads to pull them down. Returns half the cost.' }
};
/* rooms dug beneath the hall, in the manner of a shelter cross-section */
const ROOMS = {
  bunks: { n: 'Bunks', cost: { wood: 20, stone: 20 }, d1: '+6 shelter places and beds' },
  larder: { n: 'Larder', cost: { wood: 15, stone: 25 }, d1: '+80 food storage' },
  vault: { old: 1, n: 'Vault', cost: { wood: 20, stone: 40 }, d1: '+50 storage for everything' },
  shrine: { old: 1, n: 'Shrine', cost: { stone: 40, gold: 15 }, d1: 'Sheltering folk lose dread fast' },
  infirm: { n: 'Infirmary', cost: { wood: 25, stone: 30, gold: 10 }, d1: 'Anyone hurt comes here to heal' },
  armoury: { n: 'Armoury', cost: { stone: 40, tools: 6, gold: 20 }, d1: 'Guards and towers hit 30% harder' }
};
/* the build list stays short: gives = its purpose in a few words, from = the goal that unlocks it */
const GROUPS = { supply: ['Goods', 'wood'], village: ['Village', 'bed'], defend: ['Defend', 'guard'], craft: ['Craft', 'sword'] };
const MENU = [
  ['lodge', 'Wood', 0, 'supply'], ['quarry', 'Stone', 0, 'supply'], ['well', 'Water', 0, 'supply'], ['forager', 'Food from berries', 0, 'supply'], ['farm', 'Lots of food', 5, 'supply'], ['mill', 'Farms give more', 10, 'supply'], ['chandler', 'Light for Lanterns', 3, 'supply'],
  ['cottage', 'Beds for 4 more people', 0, 'village'], ['store', 'Room to store more', 6, 'village'], ['road', 'Faster walking', 6, 'village'], ['raze', 'Remove a building or road', 1, 'village'],
  ['lantern', 'Light burns creatures', 0, 'defend'], ['watch', 'Trains up to 5 guards', 1, 'defend'], ['tower', 'A guard shoots from it', 5, 'defend'], ['wall', 'Blocks creatures', 5, 'defend'], ['gate', 'Lets your people through', 5, 'defend'],
  ['mine', 'Ore for the Smithy', 6, 'craft'], ['smithy', 'Weapons, armor and tools', 6, 'craft'], ['alch', 'Clouds of fire, light, healing', 6, 'craft'], ['workshop', 'An Engineer builds machines', 8, 'craft'], ['market', 'Makes gold by selling extras', 5, 'craft']];
/* lit: how much light burns it (every creature feels some). shy: will not step into light until it finds the nerve. cost: its share of a night. drop: what is left behind, how many, how often */
const ET = {
  husk: { n: 'Husk', hp: 32, sp: 1.7, dmg: 5, rate: 1.2, scale: 1, lit: 4, shy: 1, cost: 1, drop: ['bone', 1, .7], d1: 'Slow. Keeps out of the light. On later nights it may risk it, and burns.' },
  stalker: { n: 'Stalker', hp: 24, sp: 3.2, dmg: 7, rate: 1, scale: 1, lit: 4, shy: 1, cost: 1.3, drop: ['bone', 1, .7], d1: 'Fast. Hates light.' },
  wailer: { n: 'Wailer', hp: 42, sp: 1.4, dmg: 3, rate: 1.5, scale: 1.1, lit: 2, shy: 1, cost: 2.4, drop: ['gem', 1, .3], d1: 'Puts out Lanterns. Send guards at it first.' },
  skitter: { n: 'Skitter', hp: 9, sp: 3.7, dmg: 3, rate: .8, scale: .7, lit: 6, shy: 1, cost: .4, drop: ['bone', 1, .2], d1: 'Tiny and quick. Never alone. Light burns it fast.' },
  brute: { n: 'Brute', hp: 130, sp: 1.15, dmg: 20, rate: 1.8, scale: 1.9, lit: 2, big: 1, cost: 4.5, drop: ['bone', 4, 1], d1: 'Breaks walls. Light slows it. Hammers hurt it most.' },
  spitter: { n: 'Spitter', hp: 34, sp: 1.6, dmg: 8, rate: 2.6, scale: 1.15, lit: 4, shy: 1, reach: 8, cost: 2, drop: ['herb', 2, .6], d1: 'Spits from outside the light. Go out and get it.' },
  knight: { n: 'Barrow Knight', hp: 80, sp: 1.5, dmg: 12, rate: 1.3, scale: 1.2, lit: 2.5, mail: 1, cost: 2.6, drop: ['bone', 3, .8], d1: 'Its armor stops half of every arrow.' },
  king: { n: 'Barrow King', hp: 230, sp: 1.2, dmg: 22, rate: 1.9, scale: 2.1, lit: 2, big: 1, cost: 8, drop: ['gem', 2, 1], d1: 'Light only slows and singes it. Bring every guard.' },
  brood: { n: 'Broodmother', hp: 380, sp: .95, dmg: 18, rate: 2, scale: 2.8, lit: 1.5, big: 1, cost: 9, drop: ['gem', 2, 1], d1: 'Skitters pour out when it is hurt.' },
  giant: { n: 'Giant', hp: 800, sp: 1, dmg: 45, rate: 2.6, scale: 4.6, lit: 1.2, big: 1, cost: 14, drop: ['gem', 4, 1], d1: 'Very large. Tears buildings apart. Hammers, towers and fire.' }
};
/* the plan for nights 1 to 50. Every night changes something for good (a new creature, or a new habit they all keep from then on), or for one night only.
   [title, picture, { mod: one night only, add: extra creatures that night, up: a habit from now on }] */
const NIGHTS = [null,
  ['Husks', 'husk', {}], ['Stalkers', 'stalker', { up: 'stalker' }], ['From every side', 'husk', { up: 'sides' }], ['Husks brave the light', 'husk', { up: 'nerve' }], ['The Barrow King', 'king', { add: { king: 1 } }],
  ['Wailers', 'wailer', { up: 'wailer' }], ['Skitters', 'skitter', { up: 'skitter', add: { skitter: 6 } }], ['Storm', 'rain', { mod: 'storm' }], ['Brutes', 'brute', { up: 'brute', add: { brute: 1 } }], ['The King and his guard', 'king', { add: { king: 1, brute: 2 } }],
  ['Stalkers dash through light', 'stalker', { up: 'dart' }], ['Spitters', 'spitter', { up: 'spitter', add: { spitter: 2 } }], ['Red moon', 'red', { mod: 'red' }], ['Barrow Knights', 'knight', { up: 'knight', add: { knight: 2 } }], ['A Giant', 'giant', { add: { giant: 1 } }],
  ['Fog', 'fog', { mod: 'fog' }], ['Skitters swarm', 'skitter', { up: 'swarm', add: { skitter: 8 } }], ['Spitters reach further', 'spitter', { up: 'far', add: { spitter: 2 } }], ['Storm', 'rain', { mod: 'storm', add: { brute: 1 } }], ['Two Kings', 'king', { add: { king: 2 } }],
  ['Brutes charge', 'brute', { up: 'charge', add: { brute: 2 } }], ['The Broodmother', 'brood', { add: { brood: 1 } }], ['Red moon', 'red', { mod: 'red' }], ['They heal in the dark', 'husk', { up: 'mend' }], ['The Tall King', 'king', { add: { tall: 1 } }],
  ['A second wave after midnight', 'stalker', { up: 'wave2' }], ['Stalkers hunt in packs', 'stalker', { up: 'pack', add: { stalker: 6 } }], ['Fog', 'fog', { mod: 'fog', add: { knight: 2 } }], ['Wailers call them to anger', 'wailer', { up: 'howl', add: { wailer: 2 } }], ['Two Giants', 'giant', { add: { giant: 2 } }],
  ['Thicker hides', 'knight', { up: 'thick' }], ['Storm', 'rain', { mod: 'storm', add: { skitter: 14 } }], ['Red moon', 'red', { mod: 'red', add: { brood: 1 } }], ['Spit sets fires', 'spitter', { up: 'scorch', add: { spitter: 3 } }], ['Three Kings', 'king', { add: { king: 3 } }],
  ['A third wave before dawn', 'husk', { up: 'wave3' }], ['The wounded go wild', 'husk', { up: 'frenzy' }], ['Fog', 'fog', { mod: 'fog', add: { giant: 1 } }], ['Brutes grow huge', 'brute', { up: 'huge', add: { brute: 2 } }], ['The Tall King and a Giant', 'king', { add: { tall: 1, giant: 1 } }],
  ['Storm', 'rain', { mod: 'storm', add: { knight: 5 } }], ['Darker skins, light burns less', 'stalker', { up: 'shroud' }], ['Red moon', 'red', { mod: 'red', add: { brood: 1 } }], ['Giants shake the ground', 'giant', { up: 'quake', add: { giant: 1 } }], ['Three Giants', 'giant', { add: { giant: 3 } }],
  ['Two Broodmothers', 'brood', { add: { brood: 2 } }], ['Fog', 'fog', { mod: 'fog', add: { spitter: 6 } }], ['They come at nightfall', 'stalker', { up: 'early' }], ['Hungrier, and faster', 'skitter', { up: 'haste' }], ['The Elder', 'giant', { add: { elder: 1, king: 1 } }]];
/* after night 50 the plan repeats its worst nights and every night adds a little more, for ever */
const nightPlan = n => n <= 50 ? NIGHTS[Math.max(1, n)] : n % 10 === 0 ? ['The Elder', 'giant', { add: { elder: 1 + ((n - 50) / 30 | 0), king: 2 } }] : n % 5 === 0 ? ['Giants', 'giant', { add: { giant: 3 + ((n - 50) / 15 | 0) } }] : [['Red moon', 'red', { mod: 'red' }], ['Broodmothers', 'brood', { add: { brood: 2 } }], ['Storm', 'rain', { mod: 'storm' }], ['Kings', 'king', { add: { king: 3 } }], ['Fog', 'fog', { mod: 'fog' }]][n % 7 % 5];
const past = n => 1 + .03 * Math.max(0, n - 50), habit = (k, n) => { const i = HABIT[k]; return i !== undefined && n >= i; }, HABIT = {}; NIGHTS.forEach((q, i) => { if (q && q[2].up) HABIT[q[2].up] = i; });
/* gear for guards. d: added harm, rate: steps between blows, reach in tiles, big: harm to large creatures and barrows, a: armor */
const GEAR = {
  spear: { n: 'Spear', t: 'w', d: 4, rate: 15, reach: 2, cost: { wood: 8, ore: 3, bone: 2 }, d1: 'Longer reach' },
  sword: { n: 'Sword', t: 'w', d: 1, rate: 10, reach: 1.35, cost: { ore: 6, bone: 2 }, d1: 'Quick' },
  hammer: { n: 'Hammer', t: 'w', d: 11, rate: 22, reach: 1.45, big: 1.7, cost: { wood: 6, ore: 8 }, d1: 'Crushes large creatures' },
  bow: { n: 'Bow', t: 'w', d: 2, rate: 20, reach: 8, cost: { wood: 14, bone: 3 }, d1: 'Shoots from afar' },
  leather: { n: 'Leather', t: 'a', a: .35, cost: { bone: 6, wood: 4 }, d1: 'Light' },
  mail: { n: 'Mail', t: 'a', a: .8, sp: .88, cost: { ore: 12, bone: 2 }, d1: 'Strong, a little slow' },
  cloak: { n: 'Lantern cloak', t: 'a', a: .2, glow: 1, cost: { light: 12, herb: 4, bone: 2 }, d1: 'Carries light into the dark' }
};
const QUAL = [['Plain', 1, '#cbbd9f'], ['Fine', 1.25, '#a9c86a'], ['Uncommon', 1.6, '#7fb4f0'], ['Masterwork', 2.1, '#c79aff'], ['Legendary', 2.7, '#ffb040']];
const PERK = { fire: 'burns', keen: 'often hits twice as hard', drain: 'heals its owner', thorn: 'hurts attackers', mend: 'heals its owner' };
/* what a cloud can do */
const BREW = { fire: { n: 'Fire' }, bright: { n: 'Light' }, heal: { n: 'Healing' }, frost: { n: 'Frost' }, acid: { n: 'Acid' }, sleep: { n: 'Sleep' }, might: { n: 'Strength' }, stone: { n: 'Stone skin' } };
/* ingredients: how many go in at a time. The first three are known to everyone. What the rest do is different in every village */
const ING = { herb: 3, bone: 3, gem: 1, moss: 1, tooth: 1, honey: 1, salt: 1, eye: 1, feather: 1, root: 1, ink: 1 }, KNOWN = { herb: ['heal', 'fire'], bone: ['fire', 'bright'], gem: ['bright', 'heal'] }, ODDITIES = Object.keys(ING).slice(3);
/* buildings that can be upgraded, how far, and from which day each step is open */
const UPS = { hall: 6, lodge: 6, quarry: 6, well: 6, forager: 6, farm: 6, mine: 6, chandler: 6, smithy: 6, alch: 6, workshop: 6, market: 6, cottage: 5, watch: 6, mill: 5, lantern: 6, store: 6 }, UPDAY = [0, 0, 2, 6, 11, 17, 25], BARNDAY = [0, 0, 1, 3, 6, 10, 15], ROOMY = [0, 120, 260, 440, 660, 920, 1240];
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
  { t: 'Build an Ore mine and a Smithy', why: 'A smith arms your guards.', open: g => has(g, 'mine') ? 'smithy' : 'mine', ok: g => has(g, 'smithy') && has(g, 'mine'), gold: 15 },
  { t: 'Make a weapon at the Smithy', why: '', open: g => !has(g, 'smithy') || has(g, 'mine') || g.res.ore >= 6 ? 'smithy' : 'mine', ok: g => !!g.stat.made, gold: 10, gem: 1 },
  { t: 'Build an Alchemist', why: '', open: () => 'alch', ok: g => has(g, 'alch'), gold: 10 },
  { t: 'Brew a cloud', why: '', open: () => 'alch', ok: g => !!g.stat.brewed, gold: 10, gem: 1 },
  { t: 'Build a Windmill', why: 'Your Farms will give half as much food again.', open: () => 'mill', ok: g => has(g, 'mill'), gold: 15 },
  { t: 'Dig a room under the hall', why: 'Rooms add beds, storage or healing.', open: () => 'hall', ok: g => g.rooms.some(r => r && r.k && !r.dig), gold: 10 },
  { t: 'Upgrade a Watchtower', why: '', open: g => has(g, 'mine') || g.res.ore >= 5 ? 'tower' : 'mine', ok: g => g.b.some(b => b.k === 'tower' && b.lv > 1), gold: 15 },
  { t: 'Send guards to break a barrow', why: 'Creatures come from barrows. Fewer barrows, quieter nights.', open: () => 'guards', ok: g => !!g.stat.broken, gold: 40, gem: 2 }
];
/* after the list there is always one more quest */
const goalAt = i => { const j = i - GOALS.length; if (j < 0) return GOALS[i]; const r = j / 3 | 0, n = 10 + 5 * r; return [{ t: n === 10 ? 'Survive 10 nights' : `Hold the hall through night ${n}`, open: () => 'nights', ok: () => nextNight() > n, gold: 40, gem: 2 }, { t: `Break into ${2 + r} places in all`, open: () => 'guards', ok: g => (g.stat.broken || 0) >= 2 + r, gold: 40, gem: 2 }, { t: `Bring a weapon, armor or tower to level ${3 + r}`, open: () => 'smithy', ok: g => g.b.some(b => b.lv >= 3 + r) || g.v.some(v => v.w && v.w.lv >= 3 + r || v.a && v.a.lv >= 3 + r) || (g.items || []).some(q => q.lv >= 3 + r), gold: 30, gem: 3 + r }][j % 3]; };
