import { HudSnapshot, PetSpeciesId, SaveState } from './types';
import {
  BOSS_DEFINITIONS,
  BOSS_ORDER,
  BUGSNAX_SPECIES,
  getLevelDefinition,
  getPetDisplayInfo,
  SKINS,
} from './data';
import { BugsnaxGame } from './game';
import { resetSave } from './storage';

type JournalTab = 'pets' | 'skins' | 'bosses' | 'levels' | 'controls';

export class GameUI {
  private readonly game: BugsnaxGame;
  private activeTab: JournalTab = 'pets';

  // HUD refs
  private hud = document.getElementById('hud')!;
  private hudLevel = document.getElementById('hud-level')!;
  private hudZone = document.getElementById('hud-zone')!;
  private hudObjective = document.getElementById('hud-objective')!;
  private hudCheckpoint = document.getElementById('hud-checkpoint')!;
  private hudSecret = document.getElementById('hud-secret')!;
  private hudScore = document.getElementById('hud-score')!;
  private hudHighscore = document.getElementById('hud-highscore')!;
  private hudHealthText = document.getElementById('hud-health-text')!;
  private hudHealthFill = document.getElementById('hud-health-fill')!;
  private hudShieldText = document.getElementById('hud-shield-text')!;
  private hudShieldFill = document.getElementById('hud-shield-fill')!;
  private hudTrapCard = document.getElementById('hud-trap-card')!;
  private hudTrapStatus = document.getElementById('hud-trap-status')!;
  private hudBaitStatus = document.getElementById('hud-bait-status')!;
  private hudPetDot = document.getElementById('hud-pet-dot')!;
  private hudPetName = document.getElementById('hud-pet-name')!;
  private hudPetSub = document.getElementById('hud-pet-sub')!;
  private fpCrosshair = document.getElementById('fp-crosshair')!;
  private btnCamToggle = document.getElementById('btn-cam-toggle')!;
  private btnMute = document.getElementById('btn-mute')!;

  // Boss HUD refs
  private hudBoss = document.getElementById('hud-boss')!;
  private bossName = document.getElementById('boss-name')!;
  private bossRarity = document.getElementById('boss-rarity')!;
  private bossPips = document.getElementById('boss-pips')!;
  private bossDazeWrap = document.getElementById('boss-daze-wrap')!;
  private bossDazeFill = document.getElementById('boss-daze-fill')!;
  private bossPrompt = document.getElementById('boss-prompt')!;

  // Overlays
  private startScreen = document.getElementById('start-screen')!;
  private btnPlayStart = document.getElementById('btn-play-start')!;
  private btnStartBossRush = document.getElementById('btn-start-bossrush') as HTMLButtonElement;
  private startControlsDrawer = document.getElementById('start-controls-drawer')!;
  private levelClearModal = document.getElementById('level-clear-modal')!;
  private clearTitle = document.getElementById('clear-title')!;
  private clearSummary = document.getElementById('clear-summary')!;
  private menuModal = document.getElementById('menu-modal')!;
  private journalStats = document.getElementById('journal-stats')!;
  private journalContent = document.getElementById('journal-content')!;
  private victoryScreen = document.getElementById('victory-screen')!;
  private victoryStats = document.getElementById('victory-stats')!;
  private toastBar = document.getElementById('toast-bar')!;
  private floatingLayer = document.getElementById('floating-layer')!;

  constructor(game: BugsnaxGame) {
    this.game = game;
    this.bindControls();
    this.refreshStartScreen();
  }

  private bindControls(): void {
    this.btnPlayStart.addEventListener('click', () => {
      this.startScreen.classList.add('hidden');
      this.hud.classList.remove('hidden');
      this.game.startPlaying(this.game.save.currentLevel);
    });

    document.getElementById('btn-start-controls')!.addEventListener('click', () => {
      this.startControlsDrawer.classList.toggle('hidden');
    });

    this.btnStartBossRush.addEventListener('click', () => {
      if (!this.game.save.bossRushUnlocked && this.game.save.defeatedBosses.length === 0) {
        this.showToast('Defeat bosses in the main adventure to unlock Boss Rush!', 'warn');
        return;
      }
      this.startScreen.classList.add('hidden');
      this.hud.classList.remove('hidden');
      this.game.startBossRush();
    });

    this.btnCamToggle.addEventListener('click', () => this.game.toggleCamera());
    this.btnMute.addEventListener('click', () => {
      const muted = this.game.toggleMute();
      this.btnMute.textContent = muted ? 'MUTED' : 'SOUND';
    });

    document.getElementById('btn-open-menu')!.addEventListener('click', () => this.toggleMenu());
    document.getElementById('btn-resume-game')!.addEventListener('click', () => this.closeMenu());
    this.hudTrapCard.addEventListener('click', () => this.game.triggerSnackTrap());
    document.getElementById('hud-bait-card')!.addEventListener('click', () => this.game.triggerBaitAndPet());

    document.getElementById('btn-next-level')!.addEventListener('click', () => {
      this.levelClearModal.classList.add('hidden');
      this.game.setPaused(false);
      this.game.advanceToNextLevel();
    });

    document.getElementById('btn-clear-menu')!.addEventListener('click', () => {
      this.levelClearModal.classList.add('hidden');
      this.openMenu('pets');
    });

    document.getElementById('btn-victory-bossrush')!.addEventListener('click', () => {
      this.victoryScreen.classList.add('hidden');
      this.game.startBossRush();
    });

    document.getElementById('btn-victory-continue')!.addEventListener('click', () => {
      this.victoryScreen.classList.add('hidden');
      this.game.setPaused(false);
    });

    document.querySelectorAll<HTMLButtonElement>('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tab = btn.dataset.tab as JournalTab;
        this.activeTab = tab;
        document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.renderJournalTab();
      });
    });
  }

  public refreshStartScreen(): void {
    const s = this.game.save;
    this.btnPlayStart.textContent = s.currentLevel > 1
      ? `CONTINUE LEVEL ${s.currentLevel}`
      : 'PLAY LEVEL 1';
    this.btnMute.textContent = s.muted ? 'MUTED' : 'SOUND';
    const unlocked = s.bossRushUnlocked || s.defeatedBosses.length > 0;
    this.btnStartBossRush.textContent = unlocked
      ? `BOSS RUSH (${s.defeatedBosses.length}/4)`
      : 'BOSS RUSH (DEFEAT A BOSS)';
    this.btnStartBossRush.disabled = !unlocked;
  }

  public updateHud(h: HudSnapshot): void {
    this.hudLevel.textContent = h.isBossRush
      ? `BOSS RUSH ${h.bossRushIndex + 1} / 4`
      : `LEVEL ${h.level} / ${h.maxLevels}`;
    this.hudZone.textContent = `${h.zoneName} · ${h.levelTitle}`;
    this.hudObjective.textContent = h.objective;
    this.hudCheckpoint.classList.toggle('hidden', !h.checkpointActive);
    this.hudSecret.classList.toggle('hidden', !h.secretFoundHere);

    this.hudScore.textContent = String(h.score);
    this.hudHighscore.textContent = `BEST ${h.highScore}`;

    const healthPct = Math.max(0, Math.min(100, (h.health / h.maxHealth) * 100));
    const shieldPct = Math.max(0, Math.min(100, (h.shield / h.maxShield) * 100));
    this.hudHealthText.textContent = `${h.health} / ${h.maxHealth}`;
    this.hudHealthFill.style.width = `${healthPct}%`;
    this.hudHealthFill.classList.toggle('low', healthPct < 35);
    this.hudShieldText.textContent = `${h.shield} / ${h.maxShield}`;
    this.hudShieldFill.style.width = `${shieldPct}%`;

    this.btnCamToggle.textContent = h.cameraMode === 'first' ? '1ST [V]' : '3RD [V]';
    this.fpCrosshair.classList.toggle('hidden', h.cameraMode !== 'first');

    // Snack Trap status
    this.hudTrapCard.classList.toggle('deployed', h.trapState === 'deployed' && !h.trapHasTarget);
    this.hudTrapCard.classList.toggle('snap-ready', h.trapState === 'deployed' && h.trapHasTarget);
    if (h.trapState === 'ready') this.hudTrapStatus.textContent = 'READY TO DEPLOY';
    else if (h.trapState === 'deployed') this.hudTrapStatus.textContent = h.trapHasTarget ? 'IN RANGE — SNAP NOW!' : 'DEPLOYED · SNAP [E]';
    else this.hudTrapStatus.textContent = 'SNAPPING...';

    this.hudBaitStatus.textContent = h.baitCooldown > 0 ? `${h.baitCooldown.toFixed(1)}s` : 'READY';

    // Pet card
    this.hudPetName.textContent = h.petId ? `${h.petName} (Lv.${h.petLevel})` : 'No Pet Equipped';
    if (h.petId) {
      const info = getPetDisplayInfo(h.petId);
      this.hudPetDot.style.background = info.color;
      this.hudPetSub.textContent = info.bonusLabel;
    } else {
      this.hudPetDot.style.background = '#d8e3ed';
      this.hudPetSub.textContent = 'Catch a Bugsnak!';
    }

    // Boss Bar
    if (h.boss && h.boss.active) {
      this.hudBoss.classList.remove('hidden');
      this.bossName.textContent = h.boss.name;
      this.bossRarity.textContent = `${h.boss.rarity} boss`;
      this.bossRarity.className = `rarity-badge ${h.boss.rarity}`;

      if (this.bossPips.childElementCount !== h.boss.maxHp) {
        this.bossPips.innerHTML = '';
        for (let i = 0; i < h.boss.maxHp; i++) {
          const pip = document.createElement('div');
          pip.className = 'boss-pip';
          this.bossPips.appendChild(pip);
        }
      }
      Array.from(this.bossPips.children).forEach((el, idx) => {
        el.classList.toggle('filled', idx < h.boss!.hp);
      });

      this.bossDazeWrap.classList.toggle('hidden', !h.boss.dazed);
      this.bossDazeFill.style.width = `${Math.round(h.boss.dazeRatio * 100)}%`;
      this.bossPrompt.textContent = h.boss.prompt;
      this.bossPrompt.classList.toggle('dazed', h.boss.dazed);
    } else {
      this.hudBoss.classList.add('hidden');
    }
  }

  public showToast(text: string, tone: 'info' | 'good' | 'warn' | 'boss' = 'info'): void {
    const el = document.createElement('div');
    el.className = `toast ${tone}`;
    el.textContent = text;
    this.toastBar.appendChild(el);
    while (this.toastBar.childElementCount > 2) {
      this.toastBar.removeChild(this.toastBar.firstChild!);
    }
    window.setTimeout(() => el.remove(), 4200);
  }

  public showFloatingPoints(text: string): void {
    const el = document.createElement('div');
    el.className = 'float-pop';
    el.textContent = text;
    el.style.left = `${44 + Math.random() * 12}%`;
    this.floatingLayer.appendChild(el);
    window.setTimeout(() => el.remove(), 1350);
  }

  public showLevelClear(level: number, nextLevel: number, scoreGained: number): void {
    this.game.setPaused(true);
    const nextDef = getLevelDefinition(nextLevel);
    this.clearTitle.textContent = `Level ${level} Cleared!`;
    this.clearSummary.textContent = nextDef.bossId
      ? `+${scoreGained} pts earned! Checkpoint saved. Get ready—Level ${nextLevel} is a BOSS BATTLE against ${BOSS_DEFINITIONS[nextDef.bossId].name}!`
      : `+${scoreGained} pts earned! Checkpoint saved. Next up: Level ${nextLevel} — ${nextDef.title} (${nextDef.zoneName}).`;
    this.levelClearModal.classList.remove('hidden');
  }

  public showVictory(save: SaveState): void {
    const uniqueSpecies = Object.keys(save.caughtCounts).length;
    this.victoryStats.innerHTML = `
      <div class="vstat"><strong>${save.score}</strong><span>FINAL SCORE</span></div>
      <div class="vstat"><strong>${save.defeatedBosses.length} / 4</strong><span>BOSSES CAPTURED</span></div>
      <div class="vstat"><strong>${uniqueSpecies}</strong><span>SPECIES CAUGHT</span></div>
      <div class="vstat"><strong>${save.secretsFound.length}</strong><span>SECRETS FOUND</span></div>
    `;
    this.victoryScreen.classList.remove('hidden');
  }

  public toggleMenu(): void {
    if (this.menuModal.classList.contains('hidden')) {
      this.openMenu(this.activeTab);
    } else {
      this.closeMenu();
    }
  }

  public openMenu(tab: JournalTab = 'pets'): void {
    this.activeTab = tab;
    this.game.setPaused(true);
    this.menuModal.classList.remove('hidden');
    document.querySelectorAll<HTMLButtonElement>('.tab-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.tab === tab);
    });
    this.renderJournalTab();
  }

  public closeMenu(): void {
    this.menuModal.classList.add('hidden');
    this.game.setPaused(false);
  }

  public renderJournalTab(): void {
    const s = this.game.save;
    this.journalStats.textContent = `Score: ${s.score} · High Score: ${s.highScore} · Snack Treats: ${s.snackTreats} · Secrets Found: ${s.secretsFound.length}`;

    if (this.activeTab === 'pets') {
      const allIds: PetSpeciesId[] = [
        ...(Object.keys(BUGSNAX_SPECIES) as PetSpeciesId[]),
        ...BOSS_ORDER,
      ];
      const cards = allIds.map((id) => {
        const count = s.caughtCounts[id] ?? 0;
        const owned = count > 0;
        const equipped = s.equippedPet === id;
        const lv = s.petLevels[id] ?? 1;
        const cost = lv * 80;
        const info = getPetDisplayInfo(id);
        return `
          <div class="item-card ${owned ? '' : 'locked'} ${equipped ? 'equipped' : ''}">
            <div class="item-top">
              <strong>${info.name}</strong>
              <span class="swatch" style="background:${info.color}"></span>
            </div>
            <div class="item-top">
              <span class="rarity-badge ${info.rarity}">${info.rarity}</span>
              <span class="lv-tag">${owned ? `Caught ×${count} · Lv.${lv}` : 'Not caught yet'}</span>
            </div>
            <p class="item-desc">${info.bonusLabel}</p>
            <div class="item-actions">
              <button class="mini-btn green" data-equip-pet="${id}" ${!owned || equipped ? 'disabled' : ''}>
                ${equipped ? 'EQUIPPED' : 'EQUIP PET'}
              </button>
              <button class="mini-btn gold" data-feed-pet="${id}" ${!owned || lv >= 3 || s.snackTreats < cost ? 'disabled' : ''}>
                ${lv >= 3 ? 'MAX LV' : `FEED (${cost})`}
              </button>
            </div>
          </div>
        `;
      });
      this.journalContent.innerHTML = `<div class="card-grid">${cards.join('')}</div>`;
      this.journalContent.querySelectorAll<HTMLButtonElement>('[data-equip-pet]').forEach((b) => {
        b.addEventListener('click', () => {
          this.game.equipPet(b.dataset.equipPet as PetSpeciesId);
          this.renderJournalTab();
        });
      });
      this.journalContent.querySelectorAll<HTMLButtonElement>('[data-feed-pet]').forEach((b) => {
        b.addEventListener('click', () => {
          if (this.game.upgradePet(b.dataset.feedPet as PetSpeciesId)) {
            this.showToast('Pet leveled up! Helper perk boosted!', 'good');
            this.renderJournalTab();
          }
        });
      });
    } else if (this.activeTab === 'skins') {
      const cards = SKINS.map((skin) => {
        const unlocked = s.unlockedSkins.includes(skin.id);
        const equipped = s.equippedSkin === skin.id;
        const hex = `#${skin.furColor.toString(16).padStart(6, '0')}`;
        return `
          <div class="item-card ${unlocked ? '' : 'locked'} ${equipped ? 'equipped' : ''}">
            <div class="item-top">
              <strong>${skin.name}</strong>
              <span class="swatch" style="background:${hex}"></span>
            </div>
            <p class="item-desc">${skin.unlockDesc}</p>
            <div class="item-actions">
              <button class="mini-btn green" data-equip-skin="${skin.id}" ${!unlocked || equipped ? 'disabled' : ''}>
                ${equipped ? 'EQUIPPED' : unlocked ? 'WEAR SKIN' : 'LOCKED'}
              </button>
            </div>
          </div>
        `;
      });
      this.journalContent.innerHTML = `<div class="card-grid">${cards.join('')}</div>`;
      this.journalContent.querySelectorAll<HTMLButtonElement>('[data-equip-skin]').forEach((b) => {
        b.addEventListener('click', () => {
          this.game.equipSkin(b.dataset.equipSkin!);
          this.showToast('Grumpus outfit updated!', 'good');
          this.renderJournalTab();
        });
      });
    } else if (this.activeTab === 'bosses') {
      const bossCards = BOSS_ORDER.map((id) => {
        const b = BOSS_DEFINITIONS[id];
        const beaten = s.defeatedBosses.includes(id);
        const canFight = beaten || s.highestUnlockedLevel >= b.level;
        return `
          <div class="item-card ${beaten ? 'equipped' : ''}">
            <div class="item-top">
              <strong>${b.name}</strong>
              <span class="rarity-badge ${b.rarity}">${b.points} PTS</span>
            </div>
            <p class="item-desc"><strong>Level ${b.level}</strong> · ${b.subtitle}</p>
            <p class="item-desc">${b.tip}</p>
            <div class="item-actions">
              <button class="mini-btn pink" data-fight-boss="${b.level}" ${!canFight ? 'disabled' : ''}>
                ${beaten ? 'REPLAY BOSS' : canFight ? 'FIGHT BOSS' : `REACH LV ${b.level}`}
              </button>
            </div>
          </div>
        `;
      });
      const rushReady = s.bossRushUnlocked || s.defeatedBosses.length > 0;
      this.journalContent.innerHTML = `
        <div style="margin-bottom: 14px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
          <p class="item-desc">Defeat all 4 Giant Food Bosses and capture Mothza Supreme on Level 50 to find the Long-Lost Journalist!</p>
          <button id="btn-menu-bossrush" class="btn-cartoon btn-pink btn-sm" ${!rushReady ? 'disabled' : ''}>
            ${rushReady ? 'LAUNCH 4-BOSS RUSH!' : 'DEFEAT A BOSS TO UNLOCK RUSH'}
          </button>
        </div>
        <div class="card-grid">${bossCards.join('')}</div>
      `;
      this.journalContent.querySelectorAll<HTMLButtonElement>('[data-fight-boss]').forEach((b) => {
        b.addEventListener('click', () => {
          const lv = Number(b.dataset.fightBoss);
          this.closeMenu();
          this.game.startPlaying(lv);
        });
      });
      const rushBtn = document.getElementById('btn-menu-bossrush');
      if (rushBtn) {
        rushBtn.addEventListener('click', () => {
          this.closeMenu();
          this.game.startBossRush();
        });
      }
    } else if (this.activeTab === 'levels') {
      const zones = [
        { title: 'Zone 1: Coral Meadow Shoals (Levels 1–10 · Mama Melon)', start: 1, end: 10 },
        { title: 'Zone 2: Kelp Canopy Cascades (Levels 11–25 · Mega Maki)', start: 11, end: 25 },
        { title: 'Zone 3: Frosted Reef Spires (Levels 26–40 · Daddy Cakelegs)', start: 26, end: 40 },
        { title: 'Zone 4: Tempest Pizza Atoll (Levels 41–50 · Mothza Supreme)', start: 41, end: 50 },
      ];
      const html = zones.map((z) => {
        const btns: string[] = [];
        for (let lv = z.start; lv <= z.end; lv++) {
          const isBoss = lv === 10 || lv === 25 || lv === 40 || lv === 50;
          const unlocked = lv <= s.highestUnlockedLevel;
          const current = lv === s.currentLevel;
          btns.push(`
            <button class="lv-btn ${isBoss ? 'boss-lv' : ''} ${current ? 'current-lv' : ''}" data-go-lv="${lv}" ${!unlocked ? 'disabled' : ''}>
              <span>${isBoss ? '★ ' : ''}${lv}</span>
              <span class="lv-tag">${isBoss ? 'BOSS' : unlocked ? 'PLAY' : 'LOCK'}</span>
            </button>
          `);
        }
        return `<h3 class="zone-heading">${z.title}</h3><div class="level-grid">${btns.join('')}</div>`;
      }).join('');
      this.journalContent.innerHTML = html;
      this.journalContent.querySelectorAll<HTMLButtonElement>('[data-go-lv]').forEach((b) => {
        b.addEventListener('click', () => {
          const lv = Number(b.dataset.goLv);
          this.closeMenu();
          this.game.startPlaying(lv);
        });
      });
    } else {
      this.journalContent.innerHTML = `
        <div class="controls-drawer" style="margin-top:0;">
          <div class="ctrl-grid">
            <div><kbd>W A S D</kbd> / <kbd>↑ ↓</kbd> Move your Grumpus</div>
            <div><kbd>Mouse</kbd> / <kbd>← →</kbd> / <kbd>Q C</kbd> Rotate Camera</div>
            <div><kbd>Space</kbd> Jump & Clear Boss Shockwaves</div>
            <div><kbd>E</kbd> / <kbd>Left Click</kbd> Deploy & Snap Snack Trap</div>
            <div><kbd>F</kbd> / <kbd>Right Click</kbd> Throw Bait + Pet Helper</div>
            <div><kbd>V</kbd> Toggle First-Person / Third-Person</div>
            <div><kbd>Tab</kbd> / <kbd>Esc</kbd> Open Field Menu</div>
            <div><kbd>M</kbd> Mute / Unmute Music & SFX</div>
          </div>
          <p class="item-desc" style="margin-top:14px;">
            <strong>Pro Tip:</strong> Walk straight through the cascading waterfall on any island to discover the Hidden Waterfall Grotto, or ride the glowing cyan Bubble Geysers up to the Floating Sky-Coral Ledge for rare Golden & Crystal Bugsnax!
          </p>
          <div style="margin-top:16px;">
            <button id="btn-reset-save" class="mini-btn pink" style="max-width:220px;">RESET ALL PROGRESS</button>
          </div>
        </div>
      `;
      document.getElementById('btn-reset-save')?.addEventListener('click', () => {
        if (window.confirm('Reset all Bugsnax 2.0 progress, skins, and pets?')) {
          this.game.save = resetSave();
          this.game.loadLevel(1);
          this.refreshStartScreen();
          this.renderJournalTab();
          this.showToast('Save reset to Level 1!', 'warn');
        }
      });
    }
  }
}
