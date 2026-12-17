import './styles.css';
import { loadSave } from './storage';
import { BugsnaxGame } from './game';
import { GameUI } from './ui';

const host = document.getElementById('game-canvas-host')!;
const initialSave = loadSave();

let ui: GameUI | null = null;

const game = new BugsnaxGame(host, initialSave, {
  onHudUpdate: (hud) => ui?.updateHud(hud),
  onToast: (text, tone) => ui?.showToast(text, tone),
  onFloatingPoints: (text) => ui?.showFloatingPoints(text),
  onLevelClear: (level, next, gained) => ui?.showLevelClear(level, next, gained),
  onVictory: (save) => ui?.showVictory(save),
  onMenuToggle: () => ui?.toggleMenu(),
  onSaveChanged: () => ui?.refreshStartScreen(),
});

ui = new GameUI(game);

// Optional query-param preview mode (e.g. ?preview=10) without altering saved progression
const params = new URLSearchParams(window.location.search);
const previewLv = Number(params.get('preview'));
if (Number.isInteger(previewLv) && previewLv >= 1 && previewLv <= 50) {
  document.getElementById('start-screen')?.classList.add('hidden');
  document.getElementById('hud')?.classList.remove('hidden');
  game.startPreviewLevel(previewLv, {
    daze: params.get('daze') === '1',
    finale: params.get('finale') === '1',
  });
}

// Expose lightweight verification handle for testing
(window as unknown as Record<string, unknown>).__BUGSNAX_DEBUG__ = game.getDebugHandle();
