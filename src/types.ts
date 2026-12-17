export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'secret';

export type BossId = 'mama_melon' | 'mega_maki' | 'daddy_cakelegs' | 'mothza_supreme';

export type ZoneId = 'coral_meadow' | 'kelp_cascades' | 'frosted_reef' | 'pizza_atoll';

export type BugsnakId =
  | 'strabby'
  | 'peelbug'
  | 'applecrab'
  | 'bunger'
  | 'cinnasnail'
  | 'fryder'
  | 'shishkabug'
  | 'bopsicle'
  | 'picantis'
  | 'golden_strabby'
  | 'diamond_bunger';

export type PetSpeciesId = BugsnakId | BossId;

export interface BugsnakSpecies {
  id: BugsnakId;
  name: string;
  rarity: Rarity;
  points: number;
  aggressive: boolean;
  speed: number;
  scale: number;
  color: string;
  accent: string;
  description: string;
  petBonusType: 'shield' | 'speed' | 'lure' | 'stun' | 'score';
  petBonusLabel: string;
  secretOnly?: boolean;
}

export interface BossDefinition {
  id: BossId;
  name: string;
  level: number;
  rarity: Rarity;
  points: number;
  maxStuns: number;
  subtitle: string;
  tip: string;
  petBonusType: 'shield' | 'speed' | 'lure' | 'stun' | 'score';
  petBonusLabel: string;
  skinUnlockId: string;
}

export interface SkinDefinition {
  id: string;
  name: string;
  furColor: number;
  vestColor: number;
  accentColor: number;
  hat: 'none' | 'cap' | 'safari' | 'melon' | 'headband' | 'chef' | 'crystal' | 'crown';
  unlockDesc: string;
  unlockType: 'free' | 'score' | 'boss' | 'secret';
  unlockTarget?: number | string;
}

export interface LevelDefinition {
  level: number;
  zone: ZoneId;
  zoneName: string;
  title: string;
  targetCatches: number;
  bossId: BossId | null;
  spawns: BugsnakId[];
  secretSpecies: BugsnakId;
  speedMult: number;
  aggressionMult: number;
  islandRadius: number;
  platformCount: number;
  hasWaterfallCave: boolean;
  hasCoralLedge: boolean;
  seed: number;
}

export interface SaveState {
  currentLevel: number;
  highestUnlockedLevel: number;
  score: number;
  highScore: number;
  snackTreats: number;
  caughtCounts: Record<string, number>;
  defeatedBosses: BossId[];
  unlockedSkins: string[];
  equippedSkin: string;
  equippedPet: PetSpeciesId | null;
  petLevels: Record<string, number>;
  secretsFound: number[];
  bossRushUnlocked: boolean;
  gameCompleted: boolean;
  muted: boolean;
  cameraMode: 'third' | 'first';
}

export interface HudSnapshot {
  level: number;
  maxLevels: number;
  zoneName: string;
  levelTitle: string;
  objective: string;
  catchesDone: number;
  catchesTarget: number;
  score: number;
  highScore: number;
  health: number;
  maxHealth: number;
  shield: number;
  maxShield: number;
  trapState: 'ready' | 'deployed' | 'snapping' | 'cooldown';
  trapHasTarget: boolean;
  baitCooldown: number;
  petId: PetSpeciesId | null;
  petName: string;
  petLevel: number;
  cameraMode: 'third' | 'first';
  checkpointActive: boolean;
  boss: {
    active: boolean;
    name: string;
    rarity: Rarity;
    hp: number;
    maxHp: number;
    dazed: boolean;
    dazeRatio: number;
    prompt: string;
  } | null;
  isBossRush: boolean;
  bossRushIndex: number;
  secretFoundHere: boolean;
  finaleActive: boolean;
}
