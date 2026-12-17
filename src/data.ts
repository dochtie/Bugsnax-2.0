import {
  BossDefinition,
  BossId,
  BugsnakId,
  BugsnakSpecies,
  LevelDefinition,
  SkinDefinition,
  ZoneId,
} from './types';

export const BUGSNAX_SPECIES: Record<BugsnakId, BugsnakSpecies> = {
  strabby: {
    id: 'strabby',
    name: 'Strabby',
    rarity: 'common',
    points: 25,
    aggressive: false,
    speed: 4.4,
    scale: 1.0,
    color: '#ff3b4e',
    accent: '#4cd94c',
    description: 'Sweet strawberry scuttler. Skittish, but adores berry bait!',
    petBonusType: 'shield',
    petBonusLabel: '+45% Shield Regen',
  },
  peelbug: {
    id: 'peelbug',
    name: 'Orange Peelbug',
    rarity: 'common',
    points: 30,
    aggressive: false,
    speed: 5.0,
    scale: 1.0,
    color: '#ff9526',
    accent: '#ffe066',
    description: 'Zesty citrus wedge bug that zips across grassy sky-islands.',
    petBonusType: 'speed',
    petBonusLabel: '+15% Move Speed',
  },
  applecrab: {
    id: 'applecrab',
    name: 'Crapple',
    rarity: 'common',
    points: 35,
    aggressive: false,
    speed: 4.6,
    scale: 1.05,
    color: '#f5e4b3',
    accent: '#e34234',
    description: 'Crisp split-apple crab that sidesteps around waterfalls.',
    petBonusType: 'score',
    petBonusLabel: '+15% Catch Points',
  },
  bunger: {
    id: 'bunger',
    name: 'Bunger',
    rarity: 'uncommon',
    points: 50,
    aggressive: true,
    speed: 5.8,
    scale: 1.25,
    color: '#e59a45',
    accent: '#ff2e88',
    description: 'Feisty cheeseburger with fry legs! Lure with bait or dodge its charge.',
    petBonusType: 'lure',
    petBonusLabel: 'Lures Aggressive Bugsnax',
  },
  cinnasnail: {
    id: 'cinnasnail',
    name: 'Cinnasnail',
    rarity: 'uncommon',
    points: 45,
    aggressive: false,
    speed: 3.5,
    scale: 1.15,
    color: '#c97b3e',
    accent: '#fff6e8',
    description: 'Swirled iced cinnamon snail. Leaves sugary trails near coral ledges.',
    petBonusType: 'shield',
    petBonusLabel: '+60% Shield Regen',
  },
  fryder: {
    id: 'fryder',
    name: 'Fryder',
    rarity: 'uncommon',
    points: 55,
    aggressive: false,
    speed: 6.4,
    scale: 1.1,
    color: '#ffd13b',
    accent: '#e03131',
    description: 'Speedy french-fry spider with a ketchup-pack body.',
    petBonusType: 'speed',
    petBonusLabel: '+20% Move Speed',
  },
  shishkabug: {
    id: 'shishkabug',
    name: 'Shishkabug',
    rarity: 'rare',
    points: 75,
    aggressive: true,
    speed: 6.6,
    scale: 1.25,
    color: '#ff6b35',
    accent: '#63e642',
    description: 'Skewered veggie-and-sausage charger that guards kelp terraces.',
    petBonusType: 'lure',
    petBonusLabel: 'Strong Bait Pull',
  },
  bopsicle: {
    id: 'bopsicle',
    name: 'Bopsicle',
    rarity: 'rare',
    points: 85,
    aggressive: true,
    speed: 6.2,
    scale: 1.35,
    color: '#3ec6ff',
    accent: '#ff4dc4',
    description: 'Chilly twin-popsicle hopper with frosty bounce attacks!',
    petBonusType: 'stun',
    petBonusLabel: 'Chills Nearby Foes',
  },
  picantis: {
    id: 'picantis',
    name: 'Preying Picantis',
    rarity: 'epic',
    points: 120,
    aggressive: true,
    speed: 7.4,
    scale: 1.4,
    color: '#f2b705',
    accent: '#ff1f70',
    description: 'Spicy taco mantis with lightning-fast magenta dash attacks!',
    petBonusType: 'stun',
    petBonusLabel: 'Spice Stun Pulse',
  },
  golden_strabby: {
    id: 'golden_strabby',
    name: 'Golden Strabby',
    rarity: 'secret',
    points: 160,
    aggressive: false,
    speed: 5.6,
    scale: 1.15,
    color: '#ffd700',
    accent: '#7dff4d',
    description: 'Mythic glittering berry found inside hidden waterfall caves!',
    petBonusType: 'score',
    petBonusLabel: '+30% Catch Points',
    secretOnly: true,
  },
  diamond_bunger: {
    id: 'diamond_bunger',
    name: 'Sky-Crystal Bunger',
    rarity: 'secret',
    points: 220,
    aggressive: true,
    speed: 6.8,
    scale: 1.35,
    color: '#5cecff',
    accent: '#ff5ca8',
    description: 'Rare sky-ocean jewel burger guarding secret coral islands!',
    petBonusType: 'score',
    petBonusLabel: '+40% Catch Points',
    secretOnly: true,
  },
};

export const BOSS_DEFINITIONS: Record<BossId, BossDefinition> = {
  mama_melon: {
    id: 'mama_melon',
    name: 'Mama Melon',
    level: 10,
    rarity: 'common',
    points: 100,
    maxStuns: 3,
    subtitle: 'Common Boss · Giant Watermelon Terror',
    tip: 'Jump over her slam shockwaves and dodge her melon roll—when she spins dizzy, SNAP your Snack Trap [E]!',
    petBonusType: 'shield',
    petBonusLabel: 'Boss Pet: +85% Shield Regen',
    skinUnlockId: 'melon_smasher',
  },
  mega_maki: {
    id: 'mega_maki',
    name: 'Mega Maki',
    level: 25,
    rarity: 'rare',
    points: 200,
    maxStuns: 3,
    subtitle: 'Rare Boss · Segmented Sushi Dragon',
    tip: 'Weave past the sushi dragon and drop Bait [F] or a Snack Trap [E] in its swoop path to crash and daze it!',
    petBonusType: 'speed',
    petBonusLabel: 'Boss Pet: +28% Speed & Jump',
    skinUnlockId: 'sushi_sensei',
  },
  daddy_cakelegs: {
    id: 'daddy_cakelegs',
    name: 'Daddy Cakelegs',
    level: 40,
    rarity: 'epic',
    points: 400,
    maxStuns: 3,
    subtitle: 'Epic Boss · Candle-Walking Birthday Cake',
    tip: 'Jump the candle-stomp rings and place your Snack Trap [E] or Bait [F] near his lit candle legs to topple him!',
    petBonusType: 'lure',
    petBonusLabel: 'Boss Pet: Super Lure & Wide Trap',
    skinUnlockId: 'party_baker',
  },
  mothza_supreme: {
    id: 'mothza_supreme',
    name: 'Mothza Supreme',
    level: 50,
    rarity: 'legendary',
    points: 600,
    maxStuns: 4,
    subtitle: 'Legendary Boss · Flying Pizza Moth',
    tip: 'Dodge pepperoni bombs and wind gusts—throw Bait [F] or snap your Trap [E] during her low dive to ground her!',
    petBonusType: 'score',
    petBonusLabel: 'Boss Pet: +50% Points & All Boosts',
    skinUnlockId: 'sky_legend',
  },
};

export const BOSS_ORDER: BossId[] = [
  'mama_melon',
  'mega_maki',
  'daddy_cakelegs',
  'mothza_supreme',
];

export const SKINS: SkinDefinition[] = [
  {
    id: 'classic_orange',
    name: 'Classic Journalist',
    furColor: 0xf58220,
    vestColor: 0xcab082,
    accentColor: 0xffd54f,
    hat: 'none',
    unlockDesc: 'Default Grumpus reporter look',
    unlockType: 'free',
  },
  {
    id: 'seafoam_scout',
    name: 'Sky-Sea Scout',
    furColor: 0x35c9b8,
    vestColor: 0x2a6fb3,
    accentColor: 0x7dff4d,
    hat: 'cap',
    unlockDesc: 'Earn 250 total points',
    unlockType: 'score',
    unlockTarget: 250,
  },
  {
    id: 'berry_explorer',
    name: 'Berry Safari',
    furColor: 0xff6b9d,
    vestColor: 0xf2d179,
    accentColor: 0x4cd94c,
    hat: 'safari',
    unlockDesc: 'Earn 700 total points',
    unlockType: 'score',
    unlockTarget: 700,
  },
  {
    id: 'waterfall_secret',
    name: 'Grotto Diver',
    furColor: 0x3ba7ff,
    vestColor: 0x1e4f8a,
    accentColor: 0x7dffea,
    hat: 'crystal',
    unlockDesc: 'Discover any hidden Secret Area',
    unlockType: 'secret',
    unlockTarget: 1,
  },
  {
    id: 'melon_smasher',
    name: 'Melon Wrangler',
    furColor: 0x52c445,
    vestColor: 0xff5c8a,
    accentColor: 0xffe03d,
    hat: 'melon',
    unlockDesc: 'Capture Mama Melon (Level 10)',
    unlockType: 'boss',
    unlockTarget: 'mama_melon',
  },
  {
    id: 'sushi_sensei',
    name: 'Maki Master',
    furColor: 0xff9f5a,
    vestColor: 0x264d36,
    accentColor: 0xff4b4b,
    hat: 'headband',
    unlockDesc: 'Capture Mega Maki (Level 25)',
    unlockType: 'boss',
    unlockTarget: 'mega_maki',
  },
  {
    id: 'party_baker',
    name: 'Frosting Knight',
    furColor: 0xffd166,
    vestColor: 0xff7eb6,
    accentColor: 0x6ce5ff,
    hat: 'chef',
    unlockDesc: 'Capture Daddy Cakelegs (Level 40)',
    unlockType: 'boss',
    unlockTarget: 'daddy_cakelegs',
  },
  {
    id: 'sky_legend',
    name: 'Legendary Reporter',
    furColor: 0xffc400,
    vestColor: 0x1b75d0,
    accentColor: 0xff2e88,
    hat: 'crown',
    unlockDesc: 'Capture Mothza Supreme (Level 50)',
    unlockType: 'boss',
    unlockTarget: 'mothza_supreme',
  },
];

const ZONE_META: Record<ZoneId, { name: string; subtitles: string[] }> = {
  coral_meadow: {
    name: 'Coral Meadow Shoals',
    subtitles: [
      'Sunny Landing',
      'Berry Brook',
      'Peelbug Bluff',
      'Cascade Basin',
      'Bunger Bend',
      'Kelp Overlook',
      'Cinnasnail Terrace',
      'Waterfall Trail',
      'Melon Approach',
      'Mama Melon Arena',
    ],
  },
  kelp_cascades: {
    name: 'Kelp Canopy Cascades',
    subtitles: [
      'Driftwood Arch',
      'Fryder Ridge',
      'Sky-Stream Crossing',
      'Coral Step-Stones',
      'Shishka Hollow',
      'Geyser Heights',
      'Nori Mist Cliff',
      'Tidepool Perch',
      'Twin Falls Oasis',
      'Bopsicle Drift',
      'Amber Kelp Spire',
      'Sky-Ribbon Strait',
      'Dragon’s Shadow',
      'Sushi Shrine',
      'Mega Maki Arena',
    ],
  },
  frosted_reef: {
    name: 'Frosted Reef Spires',
    subtitles: [
      'Sugar Spray Shoal',
      'Sprinkle Mesa',
      'Candlelight Arch',
      'Picantis Canyon',
      'Bubble Lift Peak',
      'Frosting Falls',
      'Berry Crown Isle',
      'Crispy Atoll',
      'Starlight Coral',
      'Taco Tempest Ridge',
      'Whipped Cloud Terrace',
      'Flame-Wick Bridge',
      'Sweetwave Basin',
      'Bakery Citadel',
      'Daddy Cakelegs Arena',
    ],
  },
  pizza_atoll: {
    name: 'Tempest Pizza Atoll',
    subtitles: [
      'Cheesecloud Gate',
      'Pepperoni Reef',
      'Sky-Ocean Crest',
      'Gale Falls Basin',
      'Golden Berry Sanctuary',
      'Mothwing Cliffs',
      'Crimson Coral Peak',
      'Journalist’s Trail',
      'Watchtower Summit',
      'Mothza Supreme Finale',
    ],
  },
};

export function getLevelDefinition(levelNum: number): LevelDefinition {
  const level = Math.max(1, Math.min(50, Math.floor(levelNum)));
  let zone: ZoneId;
  let zoneIdx: number;
  if (level <= 10) {
    zone = 'coral_meadow';
    zoneIdx = level - 1;
  } else if (level <= 25) {
    zone = 'kelp_cascades';
    zoneIdx = level - 11;
  } else if (level <= 40) {
    zone = 'frosted_reef';
    zoneIdx = level - 26;
  } else {
    zone = 'pizza_atoll';
    zoneIdx = level - 41;
  }

  let bossId: BossId | null = null;
  if (level === 10) bossId = 'mama_melon';
  else if (level === 25) bossId = 'mega_maki';
  else if (level === 40) bossId = 'daddy_cakelegs';
  else if (level === 50) bossId = 'mothza_supreme';

  const meta = ZONE_META[zone];
  const title = meta.subtitles[zoneIdx] ?? `Sky Island ${level}`;

  // Construct escalating spawn pools per zone and level
  const spawns: BugsnakId[] = [];
  if (bossId) {
    // Boss arena also has 2 helpful little critters around edges for shield/points
    spawns.push(level <= 25 ? 'strabby' : 'peelbug', level <= 25 ? 'applecrab' : 'cinnasnail');
  } else {
    const count = Math.min(8, 4 + Math.floor(level / 9));
    const pools: Record<ZoneId, BugsnakId[]> = {
      coral_meadow:
        level <= 3
          ? ['strabby', 'peelbug', 'applecrab']
          : ['strabby', 'peelbug', 'applecrab', 'bunger', 'cinnasnail'],
      kelp_cascades: ['peelbug', 'bunger', 'cinnasnail', 'fryder', 'shishkabug', 'bopsicle'],
      frosted_reef: ['bunger', 'fryder', 'shishkabug', 'bopsicle', 'picantis', 'cinnasnail'],
      pizza_atoll: ['bunger', 'shishkabug', 'bopsicle', 'picantis', 'fryder'],
    };
    const pool = pools[zone];
    for (let i = 0; i < count; i++) {
      spawns.push(pool[(level * 3 + i * 2) % pool.length]);
    }
  }

  const targetCatches = bossId ? 1 : Math.min(6, 3 + Math.floor((level - 1) / 14));
  const secretSpecies: BugsnakId = level % 2 === 1 ? 'golden_strabby' : 'diamond_bunger';

  return {
    level,
    zone,
    zoneName: meta.name,
    title,
    targetCatches,
    bossId,
    spawns,
    secretSpecies,
    speedMult: 1 + (level - 1) * 0.014,
    aggressionMult: 1 + (level - 1) * 0.018,
    islandRadius: bossId ? 32 : 27 + (level % 3) * 2.5,
    platformCount: bossId ? 3 : 4 + (level % 3),
    hasWaterfallCave: true,
    hasCoralLedge: true,
    seed: level * 7919 + 1337,
  };
}

export function getPetDisplayInfo(id: string): {
  name: string;
  rarity: string;
  bonusType: 'shield' | 'speed' | 'lure' | 'stun' | 'score';
  bonusLabel: string;
  color: string;
} {
  if (id in BUGSNAX_SPECIES) {
    const s = BUGSNAX_SPECIES[id as BugsnakId];
    return {
      name: s.name,
      rarity: s.rarity,
      bonusType: s.petBonusType,
      bonusLabel: s.petBonusLabel,
      color: s.color,
    };
  }
  const b = BOSS_DEFINITIONS[id as BossId];
  const bossColors: Record<BossId, string> = {
    mama_melon: '#44b847',
    mega_maki: '#2e7d52',
    daddy_cakelegs: '#ff85b3',
    mothza_supreme: '#f5a623',
  };
  return {
    name: b ? b.name : id,
    rarity: b ? b.rarity : 'rare',
    bonusType: b ? b.petBonusType : 'score',
    bonusLabel: b ? b.petBonusLabel : '+20% Bonus',
    color: bossColors[id as BossId] ?? '#ff9526',
  };
}
