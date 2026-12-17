import { BossId, SaveState } from './types';
import { SKINS } from './data';

const STORAGE_KEY = 'bugsnax2_colby_save_v1';

export function createDefaultSave(): SaveState {
  return {
    currentLevel: 1,
    highestUnlockedLevel: 1,
    score: 0,
    highScore: 0,
    snackTreats: 0,
    caughtCounts: {},
    defeatedBosses: [],
    unlockedSkins: ['classic_orange'],
    equippedSkin: 'classic_orange',
    equippedPet: null,
    petLevels: {},
    secretsFound: [],
    bossRushUnlocked: false,
    gameCompleted: false,
    muted: false,
    cameraMode: 'third',
  };
}

export function loadSave(): SaveState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultSave();
    const parsed = JSON.parse(raw) as Partial<SaveState>;
    const def = createDefaultSave();
    return {
      ...def,
      ...parsed,
      caughtCounts: { ...(parsed.caughtCounts ?? {}) },
      defeatedBosses: Array.isArray(parsed.defeatedBosses) ? parsed.defeatedBosses : [],
      unlockedSkins: Array.isArray(parsed.unlockedSkins) && parsed.unlockedSkins.length > 0
        ? Array.from(new Set(['classic_orange', ...parsed.unlockedSkins]))
        : ['classic_orange'],
      petLevels: { ...(parsed.petLevels ?? {}) },
      secretsFound: Array.isArray(parsed.secretsFound) ? parsed.secretsFound : [],
    };
  } catch {
    return createDefaultSave();
  }
}

export function writeSave(state: SaveState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in restricted/private tabs
  }
}

export function resetSave(): SaveState {
  const fresh = createDefaultSave();
  writeSave(fresh);
  return fresh;
}

export function checkAndUnlockSkins(state: SaveState): string[] {
  const newlyUnlocked: string[] = [];
  for (const skin of SKINS) {
    if (state.unlockedSkins.includes(skin.id)) continue;
    let earned = false;
    if (skin.unlockType === 'free') earned = true;
    else if (skin.unlockType === 'score' && typeof skin.unlockTarget === 'number') {
      earned = Math.max(state.score, state.highScore) >= skin.unlockTarget;
    } else if (skin.unlockType === 'boss' && typeof skin.unlockTarget === 'string') {
      earned = state.defeatedBosses.includes(skin.unlockTarget as BossId);
    } else if (skin.unlockType === 'secret' && typeof skin.unlockTarget === 'number') {
      earned = state.secretsFound.length >= skin.unlockTarget;
    }
    if (earned) {
      state.unlockedSkins.push(skin.id);
      newlyUnlocked.push(skin.name);
    }
  }
  return newlyUnlocked;
}
