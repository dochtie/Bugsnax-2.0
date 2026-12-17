import * as THREE from 'three';
import {
  BossDefinition,
  BossId,
  BugsnakId,
  BugsnakSpecies,
  HudSnapshot,
  LevelDefinition,
  PetSpeciesId,
  SaveState,
} from './types';
import {
  BOSS_DEFINITIONS,
  BOSS_ORDER,
  BUGSNAX_SPECIES,
  getLevelDefinition,
  getPetDisplayInfo,
  SKINS,
} from './data';
import {
  applyGrumpusSkin,
  createBugsnakMesh,
  createCheckpointFlag,
  createDizzyStars,
  createGrumpus,
  createLostJournalistMesh,
  createSnackTrapMesh,
  GrumpusRig,
} from './models';
import { buildWorldForLevel, WorldInstance } from './world';
import { BossBattle } from './bosses';
import { SoundEngine } from './audio';
import { checkAndUnlockSkins, writeSave } from './storage';

interface BugsnakEntity {
  id: number;
  species: BugsnakSpecies;
  mesh: THREE.Group;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  homePos: THREE.Vector3;
  yaw: number;
  state: 'wander' | 'flee' | 'lured' | 'charge_windup' | 'charge' | 'stunned';
  timer: number;
  stunTimer: number;
  caught: boolean;
  isSecret: boolean;
  telegraphRing: THREE.Mesh;
  dizzyMesh: THREE.Group;
}

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

export interface GameEvents {
  onHudUpdate: (hud: HudSnapshot) => void;
  onToast: (text: string, tone?: 'info' | 'good' | 'warn' | 'boss') => void;
  onFloatingPoints: (text: string, tone?: string) => void;
  onLevelClear: (level: number, nextLevel: number, scoreGained: number) => void;
  onVictory: (save: SaveState) => void;
  onMenuToggle: () => void;
  onSaveChanged: (save: SaveState) => void;
}

export class BugsnaxGame {
  public save: SaveState;
  public readonly audio: SoundEngine;

  private readonly container: HTMLElement;
  private readonly events: GameEvents;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly clock = new THREE.Clock();

  private playerRig: GrumpusRig;
  private fpTrapView: THREE.Group;
  private playerPos = new THREE.Vector3(0, 0, 14);
  private playerVel = new THREE.Vector3();
  private playerYaw = Math.PI;
  private camYaw = 0;
  private camPitch = 0.24;
  private onGround = true;
  private coyoteTimer = 0;
  private jumpBuffer = 0;

  private health = 200;
  private readonly maxHealth = 200;
  private shield = 150;
  private readonly maxShield = 150;
  private outOfCombatTimer = 0;
  private invulnTimer = 0;

  private world: WorldInstance | null = null;
  private levelDef: LevelDefinition;
  private catchesDone = 0;
  private levelStartScore = 0;
  private checkpointFlag: THREE.Group | null = null;
  private checkpointActivated = false;
  private respawnPos = new THREE.Vector3(0, 0, 14);

  // Snack Trap state
  private trapMesh: THREE.Group;
  private trapRing: THREE.Mesh;
  private trapState: 'ready' | 'deployed' | 'snapping' | 'cooldown' = 'ready';
  private trapPos = new THREE.Vector3();
  private trapTimer = 0;
  private trapHasTarget = false;

  // Bait state
  private baitMesh: THREE.Group;
  private baitActive = false;
  private baitPos = new THREE.Vector3();
  private baitTimer = 0;
  private baitCooldown = 0;

  // Pet Helper entity
  private petMesh: THREE.Group | null = null;
  private petPos = new THREE.Vector3();
  private petDashTimer = 0;

  // Bugsnax, Boss, Finale NPC, Particles
  private creatures: BugsnakEntity[] = [];
  private nextCreatureId = 1;
  private boss: BossBattle | null = null;
  private journalistNpc: THREE.Group | null = null;
  private finaleActive = false;
  private particles: Particle[] = [];
  private particleGeo = new THREE.SphereGeometry(0.18, 6, 6);

  // Boss Rush mode
  private isBossRush = false;
  private bossRushIndex = 0;

  // Input state
  private keys = new Set<string>();
  private playing = false;
  private paused = false;
  private pointerLocked = false;
  private draggingLook = false;
  private lastMouseX = 0;
  private lastMouseY = 0;
  private elapsed = 0;
  private hudTimer = 0;
  private animFrameId = 0;
  private levelTransitionLock = false;

  constructor(container: HTMLElement, save: SaveState, events: GameEvents) {
    this.container = container;
    this.save = save;
    this.events = events;
    this.audio = new SoundEngine(save.muted);
    this.levelDef = getLevelDefinition(save.currentLevel);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 0.15, 380);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.container.appendChild(this.renderer.domElement);

    // Bright cartoon sunlit sky-ocean lighting!
    const hemi = new THREE.HemisphereLight(0xc2f2ff, 0x3b8c3b, 1.05);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff8e6, 1.45);
    sun.position.set(34, 52, 28);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 1024;
    sun.shadow.mapSize.height = 1024;
    sun.shadow.camera.near = 5;
    sun.shadow.camera.far = 150;
    const d = 44;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    this.scene.add(sun);

    // Grumpus Player
    const skin = SKINS.find((s) => s.id === save.equippedSkin) ?? SKINS[0];
    this.playerRig = createGrumpus(skin);
    this.scene.add(this.playerRig.root);

    // First-person Snack Trap viewmodel attached to camera
    this.fpTrapView = createSnackTrapMesh(0.42);
    this.fpTrapView.position.set(0.55, -0.5, -1.05);
    this.fpTrapView.rotation.set(0.35, -0.35, 0.12);
    this.camera.add(this.fpTrapView);
    this.scene.add(this.camera);

    // World Snack Trap + glowing capture ring
    this.trapMesh = createSnackTrapMesh(1.35);
    this.trapMesh.visible = false;
    this.scene.add(this.trapMesh);

    this.trapRing = new THREE.Mesh(
      new THREE.RingGeometry(2.6, 3.1, 32),
      new THREE.MeshBasicMaterial({
        color: 0xffe03d,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
      }),
    );
    this.trapRing.rotation.x = -Math.PI / 2;
    this.trapRing.visible = false;
    this.scene.add(this.trapRing);

    // Bait jar splat mesh (strawberry-sauce lure!)
    this.baitMesh = new THREE.Group();
    const splat = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.1, 0.16, 14),
      new THREE.MeshStandardMaterial({ color: 0xff2e88, emissive: 0x800038, emissiveIntensity: 0.45 }),
    );
    const berry = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xffe03d }),
    );
    berry.position.y = 0.34;
    this.baitMesh.add(splat, berry);
    this.baitMesh.visible = false;
    this.scene.add(this.baitMesh);

    this.rebuildPetMesh();
    this.loadLevel(this.save.currentLevel);
    this.bindEvents();
    this.loop();
  }

  public startPlaying(level?: number): void {
    this.audio.unlock();
    this.playing = true;
    this.paused = false;
    this.isBossRush = false;
    if (level !== undefined) {
      this.loadLevel(level);
    }
    this.snapCameraBehindPlayer();
    this.emitHud();
  }

  public startPreviewLevel(level: number, opts?: { finale?: boolean; daze?: boolean }): void {
    this.playing = true;
    this.paused = false;
    this.isBossRush = false;
    const prevCurrent = this.save.currentLevel;
    const prevHighest = this.save.highestUnlockedLevel;
    this.loadLevel(level);
    this.save.currentLevel = prevCurrent;
    this.save.highestUnlockedLevel = prevHighest;
    writeSave(this.save);
    if (opts?.daze && this.boss) {
      this.boss.forceDaze();
    }
    if (opts?.finale && this.boss) {
      this.boss.forceCapture();
    }
    this.snapCameraBehindPlayer();
    this.emitHud();
  }

  private snapCameraBehindPlayer(): void {
    const clampedPitch = THREE.MathUtils.clamp(this.camPitch, 0.1, 0.72);
    const dist = 9.4;
    const horiz = Math.cos(clampedPitch) * dist;
    const vert = Math.sin(clampedPitch) * dist + 2.6;
    this.camera.position.set(
      this.playerPos.x + Math.sin(this.camYaw) * horiz,
      this.playerPos.y + vert,
      this.playerPos.z + Math.cos(this.camYaw) * horiz,
    );
    this.camera.lookAt(this.playerPos.x, this.playerPos.y + 1.9, this.playerPos.z);
  }

  public startBossRush(): void {
    this.audio.unlock();
    this.playing = true;
    this.paused = false;
    this.isBossRush = true;
    this.bossRushIndex = 0;
    const bossLevel = BOSS_DEFINITIONS[BOSS_ORDER[0]].level;
    this.loadLevel(bossLevel);
    this.events.onToast('BOSS RUSH STARTED! Defeat all 4 Bosses back-to-back!', 'boss');
  }

  public setPaused(p: boolean): void {
    this.paused = p;
    if (p && document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock();
    }
  }

  public isPaused(): boolean {
    return this.paused;
  }

  public isPlaying(): boolean {
    return this.playing;
  }

  public toggleMute(): boolean {
    const next = !this.audio.isMuted();
    this.audio.setMuted(next);
    this.save.muted = next;
    writeSave(this.save);
    return next;
  }

  public toggleCamera(): void {
    this.save.cameraMode = this.save.cameraMode === 'third' ? 'first' : 'third';
    writeSave(this.save);
    this.events.onToast(
      this.save.cameraMode === 'first' ? 'First-Person Camera [V]' : 'Third-Person Camera [V]',
      'info',
    );
    this.emitHud();
  }

  public equipSkin(skinId: string): void {
    if (!this.save.unlockedSkins.includes(skinId)) return;
    const skin = SKINS.find((s) => s.id === skinId);
    if (!skin) return;
    this.save.equippedSkin = skinId;
    applyGrumpusSkin(this.playerRig, skin);
    writeSave(this.save);
    this.events.onSaveChanged(this.save);
  }

  public equipPet(petId: PetSpeciesId | null): void {
    this.save.equippedPet = petId;
    this.rebuildPetMesh();
    writeSave(this.save);
    this.events.onSaveChanged(this.save);
    this.emitHud();
  }

  public upgradePet(petId: PetSpeciesId): boolean {
    const curLv = this.save.petLevels[petId] ?? 1;
    if (curLv >= 3) return false;
    const cost = curLv * 80;
    if (this.save.snackTreats < cost) return false;
    this.save.snackTreats -= cost;
    this.save.petLevels[petId] = curLv + 1;
    this.audio.playCheckpoint();
    writeSave(this.save);
    this.events.onSaveChanged(this.save);
    return true;
  }

  private getPetBonus(): { shieldMult: number; speedMult: number; trapExtra: number; scoreMult: number; bonusType: string | null; level: number } {
    const id = this.save.equippedPet;
    if (!id) return { shieldMult: 1, speedMult: 1, trapExtra: 0, scoreMult: 1, bonusType: null, level: 0 };
    const lv = this.save.petLevels[id] ?? 1;
    const info = getPetDisplayInfo(id);
    const lvScale = 1 + (lv - 1) * 0.35;
    let shieldMult = 1;
    let speedMult = 1;
    let trapExtra = 0;
    let scoreMult = 1;
    if (info.bonusType === 'shield') shieldMult += 0.55 * lvScale;
    if (info.bonusType === 'speed') speedMult += 0.16 * lvScale;
    if (info.bonusType === 'lure') trapExtra += 0.85 * lvScale;
    if (info.bonusType === 'score') scoreMult += 0.25 * lvScale;
    if (id === 'mothza_supreme') {
      shieldMult += 0.4;
      speedMult += 0.14;
      trapExtra += 0.7;
      scoreMult += 0.35;
    }
    return { shieldMult, speedMult, trapExtra, scoreMult, bonusType: info.bonusType, level: lv };
  }

  private rebuildPetMesh(): void {
    if (this.petMesh) {
      this.scene.remove(this.petMesh);
      this.petMesh = null;
    }
    if (!this.save.equippedPet) return;
    this.petMesh = createBugsnakMesh(this.save.equippedPet, 0.72);
    this.petPos.copy(this.playerPos).add(new THREE.Vector3(-1.8, 0, 1.5));
    this.petMesh.position.copy(this.petPos);
    this.scene.add(this.petMesh);
  }

  public loadLevel(levelNum: number): void {
    this.levelTransitionLock = false;
    this.levelDef = getLevelDefinition(levelNum);
    if (!this.isBossRush) {
      this.save.currentLevel = this.levelDef.level;
      if (this.levelDef.level > this.save.highestUnlockedLevel) {
        this.save.highestUnlockedLevel = this.levelDef.level;
      }
      writeSave(this.save);
    }

    // Cleanup previous world, creatures, boss, checkpoint, NPC
    if (this.world) this.world.dispose();
    for (const c of this.creatures) {
      this.scene.remove(c.mesh);
      this.scene.remove(c.telegraphRing);
    }
    this.creatures = [];
    if (this.boss) {
      this.boss.dispose();
      this.boss = null;
    }
    if (this.checkpointFlag) {
      this.scene.remove(this.checkpointFlag);
      this.checkpointFlag = null;
    }
    if (this.journalistNpc) {
      this.scene.remove(this.journalistNpc);
      this.journalistNpc = null;
    }
    this.finaleActive = false;
    this.catchesDone = 0;
    this.levelStartScore = this.save.score;

    // Build sky-ocean world
    this.world = buildWorldForLevel(this.levelDef, this.scene);
    this.playerPos.copy(this.world.spawnPos);
    this.respawnPos.copy(this.world.spawnPos);
    this.playerVel.set(0, 0, 0);
    this.playerYaw = Math.PI;
    this.camYaw = 0;
    this.camPitch = 0.24;
    this.health = this.maxHealth;
    this.shield = this.maxShield;
    this.outOfCombatTimer = 0;
    this.invulnTimer = 0;

    // Reset trap & bait
    this.trapState = 'ready';
    this.trapMesh.visible = false;
    this.trapRing.visible = false;
    this.baitActive = false;
    this.baitMesh.visible = false;

    // Mid-stage glowing Checkpoint Flag
    this.checkpointFlag = createCheckpointFlag();
    this.checkpointFlag.position.copy(this.world.checkpointPos);
    this.scene.add(this.checkpointFlag);
    this.checkpointActivated = false;

    if (this.petMesh) {
      this.petPos.copy(this.playerPos).add(new THREE.Vector3(-1.8, 0, 1.6));
      this.petMesh.position.copy(this.petPos);
    }

    // Spawn regular Bugsnax around island
    const count = this.levelDef.spawns.length;
    for (let i = 0; i < count; i++) {
      const spId = this.levelDef.spawns[i];
      const angle = (i / count) * Math.PI * 2 + 0.4;
      const dist = this.levelDef.bossId ? this.world.mainRadius * 0.68 : 7 + (i % 3) * 5.2;
      const pos = new THREE.Vector3(Math.cos(angle) * dist, 0, Math.sin(angle) * dist);
      this.spawnBugsnak(spId, pos, false);
    }

    // Spawn Secret Bugsnax inside Waterfall Cave & High Coral Ledge!
    for (const sec of this.world.secrets) {
      const secretSp: BugsnakId = sec.id === 'waterfall_cave' ? 'golden_strabby' : 'diamond_bunger';
      this.spawnBugsnak(secretSp, sec.position.clone().add(new THREE.Vector3(1.5, 0, 0.8)), true);
    }

    // Spawn Boss if milestone level (10, 25, 40, 50)!
    if (this.levelDef.bossId) {
      this.audio.setMusicMode('boss');
      this.boss = new BossBattle(
        this.levelDef.bossId,
        this.world.bossSpawnPos,
        this.world.mainRadius,
        this.scene,
        {
          onDamagePlayer: (amount, knock) => this.damagePlayer(amount, knock),
          onWindPush: (force) => {
            this.playerPos.add(force);
          },
          onSpawnParticles: (pos, color, n) => this.spawnParticles(pos, color, n),
          onBossWarn: () => this.audio.playBossWarning(),
          onBossStunned: () => this.audio.playBossStun(),
          onBonusPoints: (pts, label, pos) => this.awardPoints(pts, label, pos),
          onBossCaptured: (def) => this.handleBossCaptured(def),
        },
      );
      this.events.onToast(`BOSS BATTLE: ${this.boss.def.name}! ${this.boss.def.tip}`, 'boss');
    } else {
      this.audio.setMusicMode('calm');
      this.events.onToast(`Level ${this.levelDef.level}: ${this.levelDef.title} (${this.levelDef.zoneName})`, 'info');
    }

    this.events.onSaveChanged(this.save);
    this.emitHud();
  }

  private spawnBugsnak(speciesId: BugsnakId, pos: THREE.Vector3, isSecret: boolean): void {
    const sp = BUGSNAX_SPECIES[speciesId];
    const mesh = createBugsnakMesh(speciesId, sp.scale);
    const dizzy = createDizzyStars();
    dizzy.position.y = 1.8;
    dizzy.scale.setScalar(0.5);
    dizzy.visible = false;
    mesh.add(dizzy);

    // Pink danger ring beneath aggressive Bugsnax
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.75, 1.15, 18),
      new THREE.MeshBasicMaterial({
        color: 0xff2e88,
        transparent: true,
        opacity: sp.aggressive ? 0.52 : 0,
        side: THREE.DoubleSide,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(pos.x, pos.y + 0.08, pos.z);
    ring.visible = sp.aggressive;

    mesh.position.copy(pos);
    this.scene.add(mesh);
    this.scene.add(ring);

    this.creatures.push({
      id: this.nextCreatureId++,
      species: sp,
      mesh,
      pos: pos.clone(),
      vel: new THREE.Vector3(),
      homePos: pos.clone(),
      yaw: Math.random() * Math.PI * 2,
      state: 'wander',
      timer: 1 + Math.random() * 2,
      stunTimer: 0,
      caught: false,
      isSecret,
      telegraphRing: ring,
      dizzyMesh: dizzy,
    });
  }

  private awardPoints(basePts: number, label: string, worldPos?: THREE.Vector3): void {
    const bonus = this.getPetBonus();
    const pts = Math.round(basePts * bonus.scoreMult);
    this.save.score += pts;
    this.save.snackTreats += Math.max(5, Math.round(pts * 0.5));
    if (this.save.score > this.save.highScore) this.save.highScore = this.save.score;

    const newSkins = checkAndUnlockSkins(this.save);
    for (const s of newSkins) {
      this.events.onToast(`NEW SKIN UNLOCKED: ${s}! Check the Menu [Tab]`, 'good');
    }
    writeSave(this.save);
    this.events.onFloatingPoints(`+${pts} ${label}`, 'good');
    if (worldPos) this.spawnParticles(worldPos, 0xffe03d, 14);
    this.events.onSaveChanged(this.save);
  }

  private handleBossCaptured(def: BossDefinition): void {
    this.audio.playBossFanfare();
    if (!this.save.defeatedBosses.includes(def.id)) {
      this.save.defeatedBosses.push(def.id);
    }
    this.save.caughtCounts[def.id] = (this.save.caughtCounts[def.id] ?? 0) + 1;
    if (!this.save.petLevels[def.id]) this.save.petLevels[def.id] = 1;
    if (this.save.defeatedBosses.length >= 4) {
      this.save.bossRushUnlocked = true;
    }

    this.awardPoints(def.points, `${def.name.toUpperCase()} CAPTURED!`);
    this.events.onToast(`${def.name} added to your Pet Sanctuary! (+${def.points} pts)`, 'boss');

    if (this.isBossRush) {
      this.bossRushIndex++;
      if (this.bossRushIndex < BOSS_ORDER.length) {
        const nextBoss = BOSS_DEFINITIONS[BOSS_ORDER[this.bossRushIndex]];
        window.setTimeout(() => {
          if (this.isBossRush) {
            this.loadLevel(nextBoss.level);
            this.events.onToast(`BOSS RUSH ${this.bossRushIndex + 1}/4: ${nextBoss.name}!`, 'boss');
          }
        }, 2400);
      } else {
        this.isBossRush = false;
        this.awardPoints(500, 'BOSS RUSH CHAMPION!');
        this.events.onToast('BOSS RUSH COMPLETE! +500 Bonus Points!', 'boss');
        this.audio.setMusicMode('victory');
      }
      return;
    }

    // Level 50 Grand Finale: Reveal the Long-Lost Journalist!
    if (this.levelDef.level === 50 && this.world) {
      this.finaleActive = true;
      this.audio.setMusicMode('victory');
      this.journalistNpc = createLostJournalistMesh();
      this.journalistNpc.position.copy(this.world.journalistPos);
      this.scene.add(this.journalistNpc);
      this.spawnParticles(this.world.journalistPos.clone().add(new THREE.Vector3(0, 2, 0)), 0xffe03d, 35);
      this.events.onToast('THE LONG-LOST JOURNALIST APPEARED by the Waterfall! Walk up to rescue them!', 'boss');
      this.emitHud();
      return;
    }

    this.completeRegularLevel();
  }

  private completeRegularLevel(): void {
    if (this.levelTransitionLock) return;
    this.levelTransitionLock = true;
    this.audio.playLevelClear();
    const nextLv = Math.min(50, this.levelDef.level + 1);
    if (nextLv > this.save.highestUnlockedLevel) {
      this.save.highestUnlockedLevel = nextLv;
    }
    writeSave(this.save);
    const gained = Math.max(0, this.save.score - this.levelStartScore);
    this.events.onLevelClear(this.levelDef.level, nextLv, gained);
  }

  public advanceToNextLevel(): void {
    const nextLv = Math.min(50, this.levelDef.level + 1);
    this.loadLevel(nextLv);
  }

  public triggerSnackTrap(): void {
    if (!this.playing || this.paused) return;
    this.audio.unlock();

    if (this.trapState === 'ready') {
      // Deploy Snack Trap cleanly in front of Grumpus!
      const forward = new THREE.Vector3(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
      const desired = this.playerPos.clone().addScaledVector(forward, 3.6);
      const gy = this.world ? this.world.getGroundHeight(desired.x, desired.z, this.playerPos.y + 1.5) : 0;
      this.trapPos.set(desired.x, gy > -50 ? gy : this.playerPos.y, desired.z);
      this.trapMesh.position.copy(this.trapPos);
      this.trapMesh.scale.set(1.35, 1.35, 1.35);
      this.trapMesh.visible = true;

      const extraR = this.getPetBonus().trapExtra;
      this.trapRing.position.set(this.trapPos.x, this.trapPos.y + 0.1, this.trapPos.z);
      this.trapRing.scale.setScalar(1 + extraR * 0.25);
      this.trapRing.visible = true;

      this.trapState = 'deployed';
      this.trapTimer = 0;
      this.audio.playTrapDeploy();

      // Quick-catch check: if a passive/stunned Bugsnak or dazed boss is already right inside on deploy, highlight immediately!
      this.checkTrapTargets();
      this.emitHud();
    } else if (this.trapState === 'deployed') {
      // SNAP the Snack Trap plunger shut!
      this.trapState = 'snapping';
      this.trapTimer = 0.36;
      const plunger = this.trapMesh.getObjectByName('plunger');
      if (plunger) plunger.position.y = -0.35;

      const extraR = this.getPetBonus().trapExtra;
      const captureR = 3.35 + extraR;
      let caughtAny = false;

      // Check regular & secret Bugsnax
      for (const c of this.creatures) {
        if (c.caught) continue;
        const dist = Math.hypot(c.pos.x - this.trapPos.x, c.pos.z - this.trapPos.z);
        const dy = Math.abs(c.pos.y - this.trapPos.y);
        if (dist <= captureR && dy < 2.8) {
          // Aggressive Bugsnax can be trapped if stunned, lured, or bonked — or stunned by trap snap!
          if (c.species.aggressive && c.state !== 'stunned' && c.state !== 'lured') {
            c.state = 'stunned';
            c.stunTimer = 4.2;
            c.dizzyMesh.visible = true;
            this.events.onToast(`${c.species.name} is DAZED! Snap again [E] to catch!`, 'warn');
            this.spawnParticles(c.pos.clone().add(new THREE.Vector3(0, 1, 0)), 0xffe03d, 10);
            caughtAny = true;
          } else {
            this.captureCreature(c);
            caughtAny = true;
          }
        }
      }

      // Check Boss!
      if (this.boss) {
        const res = this.boss.onTrapSnap(this.trapPos, extraR);
        if (res.hit || res.bonusMinion) caughtAny = true;
      }

      this.audio.playTrapSnap(caughtAny);
      this.spawnParticles(this.trapPos.clone().add(new THREE.Vector3(0, 0.8, 0)), caughtAny ? 0x7dff4d : 0xffffff, caughtAny ? 18 : 8);
      this.emitHud();
    }
  }

  private captureCreature(c: BugsnakEntity): void {
    c.caught = true;
    this.scene.remove(c.mesh);
    this.scene.remove(c.telegraphRing);

    const rarityRank = { common: 0, uncommon: 1, rare: 2, epic: 3, secret: 4, legendary: 5 }[c.species.rarity];
    this.audio.playCoinCatch(rarityRank);

    this.save.caughtCounts[c.species.id] = (this.save.caughtCounts[c.species.id] ?? 0) + 1;
    if (!this.save.petLevels[c.species.id]) this.save.petLevels[c.species.id] = 1;
    if (!this.save.equippedPet) {
      this.save.equippedPet = c.species.id;
      this.rebuildPetMesh();
      this.events.onToast(`${c.species.name} joined as your first Pet Helper!`, 'good');
    }

    this.awardPoints(c.species.points, c.species.name, c.pos.clone().add(new THREE.Vector3(0, 1, 0)));

    if (!this.levelDef.bossId) {
      this.catchesDone++;
      if (this.catchesDone >= this.levelDef.targetCatches) {
        this.completeRegularLevel();
      }
    } else {
      // Catching helper critters in boss arenas restores a crisp burst of shield!
      this.shield = Math.min(this.maxShield, this.shield + 28);
    }
    this.emitHud();
  }

  public triggerBaitAndPet(): void {
    if (!this.playing || this.paused || this.baitCooldown > 0) return;
    this.audio.unlock();
    this.baitCooldown = 2.6;

    // Throw bait toward deployed trap if active, otherwise ahead of player
    let target: THREE.Vector3;
    if (this.trapState === 'deployed') {
      target = this.trapPos.clone();
    } else {
      const forward = new THREE.Vector3(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
      target = this.playerPos.clone().addScaledVector(forward, 6.2);
    }
    const gy = this.world ? this.world.getGroundHeight(target.x, target.z, this.playerPos.y + 2) : 0;
    this.baitPos.set(target.x, gy > -50 ? gy : this.playerPos.y, target.z);
    this.baitMesh.position.copy(this.baitPos);
    this.baitMesh.visible = true;
    this.baitActive = true;
    this.baitTimer = 7.0;
    this.audio.playBaitThrow();
    this.spawnParticles(this.baitPos.clone().add(new THREE.Vector3(0, 0.4, 0)), 0xff2e88, 12);

    // Notify boss if bait lands nearby!
    if (this.boss) {
      this.boss.onBaitThrown(this.baitPos);
    }

    // Active Pet Helper Ability!
    const pet = this.getPetBonus();
    if (pet.bonusType === 'shield') {
      const heal = 30 * (1 + (pet.level - 1) * 0.4);
      this.shield = Math.min(this.maxShield, this.shield + heal);
      this.spawnParticles(this.playerPos.clone().add(new THREE.Vector3(0, 1.4, 0)), 0x5cecff, 14);
    } else if (pet.bonusType === 'speed') {
      this.petDashTimer = 3.2;
      this.spawnParticles(this.playerPos.clone().add(new THREE.Vector3(0, 1.0, 0)), 0x7dff4d, 14);
    } else if (pet.bonusType === 'stun') {
      for (const c of this.creatures) {
        if (!c.caught && c.pos.distanceTo(this.playerPos) < 11) {
          c.state = 'stunned';
          c.stunTimer = 4.5;
          c.dizzyMesh.visible = true;
          this.spawnParticles(c.pos.clone().add(new THREE.Vector3(0, 1, 0)), 0x5cecff, 10);
        }
      }
    } else if (pet.bonusType === 'lure') {
      for (const c of this.creatures) {
        if (!c.caught && c.pos.distanceTo(this.baitPos) < 18) {
          c.state = 'lured';
          c.timer = 5.0;
        }
      }
    }
    this.emitHud();
  }

  private damagePlayer(amount: number, knockDir: THREE.Vector3): void {
    if (this.invulnTimer > 0 || !this.playing || this.paused) return;
    this.invulnTimer = 0.72;
    this.outOfCombatTimer = 0;

    let remaining = amount;
    let shieldAbsorbed = false;
    if (this.shield > 0) {
      shieldAbsorbed = true;
      const absorbed = Math.min(this.shield, remaining);
      this.shield -= absorbed;
      remaining -= absorbed;
    }
    if (remaining > 0) {
      this.health = Math.max(0, this.health - remaining);
    }

    this.audio.playHit(shieldAbsorbed && remaining === 0);
    this.playerVel.x = knockDir.x * 9.5;
    this.playerVel.z = knockDir.z * 9.5;
    this.playerVel.y = Math.max(this.playerVel.y, 5.5);
    this.spawnParticles(this.playerPos.clone().add(new THREE.Vector3(0, 1.3, 0)), shieldAbsorbed ? 0x5cecff : 0xff2e88, 14);

    if (this.health <= 0) {
      this.respawnAtCheckpoint();
    }
    this.emitHud();
  }

  private respawnAtCheckpoint(): void {
    this.health = this.maxHealth;
    this.shield = this.maxShield;
    this.playerPos.copy(this.respawnPos).add(new THREE.Vector3(0, 1.0, 0));
    this.playerVel.set(0, 0, 0);
    this.audio.playCheckpoint();
    this.events.onToast('Respawned at your last checkpoint! Shield & Health restored!', 'warn');
  }

  private spawnParticles(pos: THREE.Vector3, color: number, count: number): void {
    const mat = new THREE.MeshBasicMaterial({ color });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this.particleGeo, mat);
      m.position.copy(pos);
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 9,
          3 + Math.random() * 6,
          (Math.random() - 0.5) * 9,
        ),
        life: 0.55 + Math.random() * 0.45,
        maxLife: 1.0,
      });
    }
  }

  private checkTrapTargets(): void {
    this.trapHasTarget = false;
    if (this.trapState !== 'deployed') return;
    const captureR = 3.35 + this.getPetBonus().trapExtra;
    for (const c of this.creatures) {
      if (!c.caught && Math.hypot(c.pos.x - this.trapPos.x, c.pos.z - this.trapPos.z) <= captureR) {
        this.trapHasTarget = true;
        break;
      }
    }
    if (!this.trapHasTarget && this.boss && this.boss.dazed && this.boss.isTrapInRange(this.trapPos, this.getPetBonus().trapExtra)) {
      this.trapHasTarget = true;
    }
    const ringMat = this.trapRing.material as THREE.MeshBasicMaterial;
    ringMat.color.setHex(this.trapHasTarget ? 0x7dff4d : 0xffe03d);
  }

  private updatePlayer(dt: number): void {
    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    if (this.baitCooldown > 0) this.baitCooldown = Math.max(0, this.baitCooldown - dt);
    if (this.petDashTimer > 0) this.petDashTimer = Math.max(0, this.petDashTimer - dt);

    // Out-of-combat Shield regeneration
    this.outOfCombatTimer += dt;
    if (this.outOfCombatTimer > 3.5 && this.shield < this.maxShield) {
      const regen = 18 * this.getPetBonus().shieldMult;
      this.shield = Math.min(this.maxShield, this.shield + regen * dt);
    }

    // Keyboard camera yaw fallback (Q / C or ArrowLeft / ArrowRight when moving)
    const turnSpeed = 2.35;
    if (this.keys.has('KeyQ') || this.keys.has('ArrowLeft')) this.camYaw += turnSpeed * dt;
    if (this.keys.has('KeyC') || this.keys.has('ArrowRight')) this.camYaw -= turnSpeed * dt;

    // Movement vector relative to camera
    let moveF = 0;
    let moveR = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveF += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveF -= 1;
    if (this.keys.has('KeyD')) moveR += 1;
    if (this.keys.has('KeyA')) moveR -= 1;

    const forward = new THREE.Vector3(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
    const right = new THREE.Vector3(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw));
    const wish = new THREE.Vector3().addScaledVector(forward, moveF).addScaledVector(right, moveR);

    const speedBonus = this.getPetBonus().speedMult * (this.petDashTimer > 0 ? 1.32 : 1);
    const maxSpeed = 10.6 * speedBonus;

    if (wish.lengthSq() > 0.01) {
      wish.normalize();
      this.playerVel.x = THREE.MathUtils.lerp(this.playerVel.x, wish.x * maxSpeed, Math.min(1, dt * 12));
      this.playerVel.z = THREE.MathUtils.lerp(this.playerVel.z, wish.z * maxSpeed, Math.min(1, dt * 12));
      const targetYaw = Math.atan2(wish.x, wish.z);
      const diff = Math.atan2(Math.sin(targetYaw - this.playerYaw), Math.cos(targetYaw - this.playerYaw));
      this.playerYaw += diff * Math.min(1, dt * 13);
    } else {
      this.playerVel.x = THREE.MathUtils.lerp(this.playerVel.x, 0, Math.min(1, dt * 11));
      this.playerVel.z = THREE.MathUtils.lerp(this.playerVel.z, 0, Math.min(1, dt * 11));
    }

    // Jump with coyote time & jump buffer
    if (this.onGround) this.coyoteTimer = 0.14;
    else this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    if (this.jumpBuffer > 0) this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);

    if (this.jumpBuffer > 0 && this.coyoteTimer > 0) {
      const bossJumpBoost = this.save.equippedPet === 'mega_maki' ? 1.15 : 1;
      this.playerVel.y = 12.6 * bossJumpBoost;
      this.onGround = false;
      this.coyoteTimer = 0;
      this.jumpBuffer = 0;
      this.audio.playJump(false);
    }

    // Gravity
    this.playerVel.y -= 28 * dt;
    this.playerPos.addScaledVector(this.playerVel, dt);

    // Resolve obstacles (rocks/tent)
    if (this.world) {
      for (const o of this.world.obstacles) {
        if (this.playerPos.y < o.height) {
          const dx = this.playerPos.x - o.x;
          const dz = this.playerPos.z - o.z;
          const dist = Math.hypot(dx, dz);
          const minDist = o.radius + 0.65;
          if (dist < minDist && dist > 0.001) {
            this.playerPos.x = o.x + (dx / dist) * minDist;
            this.playerPos.z = o.z + (dz / dist) * minDist;
          }
        }
      }

      // Ground height
      const gy = this.world.getGroundHeight(this.playerPos.x, this.playerPos.z, this.playerPos.y);
      if (gy > -50 && this.playerPos.y <= gy && this.playerVel.y <= 0) {
        this.playerPos.y = gy;
        this.playerVel.y = 0;
        this.onGround = true;
      } else if (gy <= -50 || this.playerPos.y > gy + 0.15) {
        this.onGround = false;
      }

      // Bubble Geyser Launch Pads!
      for (const g of this.world.geysers) {
        if (
          Math.hypot(this.playerPos.x - g.x, this.playerPos.z - g.z) < g.radius &&
          Math.abs(this.playerPos.y - g.y) < 1.6
        ) {
          this.playerVel.y = g.boostY;
          this.onGround = false;
          this.audio.playJump(true);
          this.spawnParticles(new THREE.Vector3(g.x, g.y + 0.8, g.z), 0x7dffea, 12);
        }
      }

      // Fall into the Sky-Ocean below → safe bubbly bounce respawn at checkpoint!
      if (this.playerPos.y < -15) {
        this.damagePlayer(25, new THREE.Vector3(0, 0, 1));
        this.playerPos.copy(this.respawnPos).add(new THREE.Vector3(0, 1.5, 0));
        this.playerVel.set(0, 0, 0);
      }

      // Mid-stage Checkpoint Flag touch!
      if (
        !this.checkpointActivated &&
        this.playerPos.distanceTo(this.world.checkpointPos) < 2.8
      ) {
        this.checkpointActivated = true;
        this.respawnPos.copy(this.world.checkpointPos);
        this.health = this.maxHealth;
        this.shield = this.maxShield;
        this.audio.playCheckpoint();
        this.spawnParticles(this.world.checkpointPos.clone().add(new THREE.Vector3(0, 2.2, 0)), 0x7dff4d, 22);
        if (this.checkpointFlag) {
          const banner = this.checkpointFlag.getObjectByName('flagBanner') as THREE.Mesh | undefined;
          if (banner) (banner.material as THREE.MeshStandardMaterial).color.setHex(0x7dff4d);
        }
        this.events.onToast('CHECKPOINT REACHED! Health & Shield 100% restored!', 'good');
      }

      // Secret Areas Discovery (Waterfall Cave & Floating Sky-Coral Island!)
      for (const sec of this.world.secrets) {
        if (!sec.discovered && this.playerPos.distanceTo(sec.position) < sec.radius) {
          sec.discovered = true;
          this.audio.playSecretFound();
          const secretKey = this.levelDef.level * 10 + (sec.id === 'waterfall_cave' ? 1 : 2);
          if (!this.save.secretsFound.includes(secretKey)) {
            this.save.secretsFound.push(secretKey);
          }
          this.awardPoints(100, `SECRET: ${sec.label}!`, sec.position);
          this.events.onToast(`SECRET AREA FOUND: ${sec.label}! Catch the rare Bugsnak inside!`, 'good');
        }
      }

      // Level 50 Grand Finale — Reach the Long-Lost Journalist!
      if (
        this.finaleActive &&
        this.journalistNpc &&
        this.playerPos.distanceTo(this.world.journalistPos) < 4.0
      ) {
        this.finaleActive = false;
        this.save.gameCompleted = true;
        this.save.bossRushUnlocked = true;
        checkAndUnlockSkins(this.save);
        writeSave(this.save);
        this.audio.playBossFanfare();
        this.setPaused(true);
        this.events.onVictory(this.save);
      }
    }

    // Animate Grumpus player mesh
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.y = this.save.cameraMode === 'first' ? this.camYaw + Math.PI : this.playerYaw;
    const hSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    const walkPhase = this.elapsed * 11;
    const stride = Math.min(1, hSpeed / 8) * (this.onGround ? 0.65 : 0.2);
    this.playerRig.leftLeg.rotation.x = Math.sin(walkPhase) * stride;
    this.playerRig.rightLeg.rotation.x = -Math.sin(walkPhase) * stride;
    this.playerRig.leftArm.rotation.x = -Math.sin(walkPhase) * stride * 0.8;
    this.playerRig.rightArm.rotation.x = this.trapState === 'ready' ? -0.35 + Math.sin(walkPhase) * stride * 0.4 : 0.2;
    this.playerRig.heldTrap.visible = this.trapState === 'ready';
    this.playerRig.root.visible = this.save.cameraMode === 'third';

    // First-person Snack Trap bobbing viewmodel
    this.fpTrapView.visible = this.save.cameraMode === 'first' && this.trapState === 'ready';
    if (this.fpTrapView.visible) {
      this.fpTrapView.position.y = -0.5 + Math.sin(walkPhase) * stride * 0.04;
      this.fpTrapView.position.x = 0.55 + Math.cos(walkPhase * 0.5) * stride * 0.03;
    }

    // Animate Journalist NPC waving happily during finale
    if (this.journalistNpc) {
      this.journalistNpc.position.y = Math.abs(Math.sin(this.elapsed * 5)) * 0.55;
      this.journalistNpc.rotation.y = Math.atan2(
        this.playerPos.x - this.journalistNpc.position.x,
        this.playerPos.z - this.journalistNpc.position.z,
      );
    }
  }

  private updateCamera(dt: number): void {
    if (this.save.cameraMode === 'first') {
      this.camera.position.set(this.playerPos.x, this.playerPos.y + 1.92, this.playerPos.z);
      const euler = new THREE.Euler(this.camPitch * -1, this.camYaw, 0, 'YXZ');
      this.camera.quaternion.setFromEuler(euler);
    } else {
      const clampedPitch = THREE.MathUtils.clamp(this.camPitch, 0.1, 0.72);
      const lookTarget = new THREE.Vector3(this.playerPos.x, this.playerPos.y + 1.9, this.playerPos.z);
      let dist = 9.4;

      // Prevent clipping behind elevated platforms or waterfall cliffs
      if (this.world) {
        const dirX = Math.sin(this.camYaw) * Math.cos(clampedPitch);
        const dirY = Math.sin(clampedPitch);
        const dirZ = Math.cos(this.camYaw) * Math.cos(clampedPitch);
        for (const t of [0.35, 0.6, 0.85, 1.0]) {
          const sx = lookTarget.x + dirX * dist * t;
          const sy = lookTarget.y + dirY * dist * t + 1.1;
          const sz = lookTarget.z + dirZ * dist * t;
          for (const p of this.world.platforms) {
            if (p.topY <= 0.1) continue;
            const d = Math.hypot(sx - p.x, sz - p.z);
            if (d < p.radius + 0.9 && sy < p.topY + 1.2 && sy > p.topY - 5.5) {
              dist = Math.min(dist, Math.max(4.4, dist * t - 1.2));
            }
          }
        }
      }

      const horiz = Math.cos(clampedPitch) * dist;
      const vert = Math.sin(clampedPitch) * dist + 2.6;
      const desired = new THREE.Vector3(
        this.playerPos.x + Math.sin(this.camYaw) * horiz,
        this.playerPos.y + vert,
        this.playerPos.z + Math.cos(this.camYaw) * horiz,
      );

      // Keep camera safely above whatever ground surface sits under it
      if (this.world) {
        const groundUnderCam = this.world.getGroundHeight(desired.x, desired.z, desired.y + 3);
        if (groundUnderCam > -50 && desired.y < groundUnderCam + 1.6) {
          desired.y = groundUnderCam + 1.6;
        }
      }
      desired.y = Math.max(desired.y, this.playerPos.y + 1.8);

      this.camera.position.lerp(desired, Math.min(1, dt * 12));
      this.camera.lookAt(lookTarget);
    }
  }

  private updateCreatures(dt: number): void {
    const speedScale = this.levelDef.speedMult;
    const aggScale = this.levelDef.aggressionMult;

    for (const c of this.creatures) {
      if (c.caught) continue;

      if (c.state === 'stunned') {
        c.stunTimer -= dt;
        c.dizzyMesh.visible = true;
        c.dizzyMesh.rotation.y += dt * 6;
        c.mesh.rotation.z = Math.sin(this.elapsed * 14) * 0.18;
        if (c.stunTimer <= 0) {
          c.state = 'wander';
          c.dizzyMesh.visible = false;
          c.mesh.rotation.z = 0;
        }
        continue;
      }

      const distToPlayer = Math.hypot(this.playerPos.x - c.pos.x, this.playerPos.z - c.pos.z);
      const baitDist = this.baitActive ? Math.hypot(this.baitPos.x - c.pos.x, this.baitPos.z - c.pos.z) : 999;

      // Bait attraction!
      if (this.baitActive && baitDist < 15.5) {
        c.state = 'lured';
      } else if (c.state === 'lured') {
        c.state = 'wander';
      }

      if (c.state === 'lured') {
        const dir = new THREE.Vector3(this.baitPos.x - c.pos.x, 0, this.baitPos.z - c.pos.z);
        if (dir.length() > 1.1) {
          dir.normalize();
          c.pos.addScaledVector(dir, c.species.speed * 0.9 * dt);
          c.yaw = Math.atan2(dir.x, dir.z);
        }
      } else if (c.species.aggressive) {
        // Aggressive Bugsnax telegraph & charge!
        if (c.state === 'wander') {
          c.timer -= dt;
          if (distToPlayer < 12.5 * Math.min(1.4, aggScale) && Math.abs(this.playerPos.y - c.pos.y) < 3.5) {
            c.state = 'charge_windup';
            c.timer = 0.65;
            c.yaw = Math.atan2(this.playerPos.x - c.pos.x, this.playerPos.z - c.pos.z);
          } else {
            if (c.timer <= 0) {
              c.timer = 1.6 + Math.random() * 1.8;
              const toHome = new THREE.Vector3(c.homePos.x - c.pos.x, 0, c.homePos.z - c.pos.z);
              c.yaw = toHome.length() > 8 ? Math.atan2(toHome.x, toHome.z) : Math.random() * Math.PI * 2;
            }
            c.pos.x += Math.sin(c.yaw) * c.species.speed * 0.45 * dt;
            c.pos.z += Math.cos(c.yaw) * c.species.speed * 0.45 * dt;
          }
        } else if (c.state === 'charge_windup') {
          c.timer -= dt;
          c.yaw = Math.atan2(this.playerPos.x - c.pos.x, this.playerPos.z - c.pos.z);
          c.mesh.scale.setScalar(c.species.scale * (1 + Math.sin(this.elapsed * 26) * 0.09));
          c.telegraphRing.scale.setScalar(1.45);
          if (c.timer <= 0) {
            c.mesh.scale.setScalar(c.species.scale);
            c.state = 'charge';
            c.timer = 1.05;
          }
        } else if (c.state === 'charge') {
          c.timer -= dt;
          const spd = c.species.speed * 1.8 * speedScale;
          c.pos.x += Math.sin(c.yaw) * spd * dt;
          c.pos.z += Math.cos(c.yaw) * spd * dt;

          // Player hit check
          if (distToPlayer < 1.55 && Math.abs(this.playerPos.y - c.pos.y) < 1.8) {
            const knock = new THREE.Vector3(Math.sin(c.yaw), 0, Math.cos(c.yaw));
            this.damagePlayer(Math.round(14 * Math.min(1.5, aggScale)), knock);
            c.state = 'wander';
            c.timer = 1.4;
          }

          // Bonking into a deployed Snack Trap stuns the aggressive Bugsnak!
          if (
            this.trapState === 'deployed' &&
            Math.hypot(this.trapPos.x - c.pos.x, this.trapPos.z - c.pos.z) < 2.2
          ) {
            c.state = 'stunned';
            c.stunTimer = 4.5;
            c.dizzyMesh.visible = true;
            this.spawnParticles(c.pos.clone().add(new THREE.Vector3(0, 1, 0)), 0xffe03d, 10);
          }

          if (c.timer <= 0) {
            c.state = 'wander';
            c.timer = 1.2;
          }
        }
      } else {
        // Passive Bugsnax flee playfully when you get close, wander otherwise
        if (distToPlayer < 5.8 && !c.isSecret) {
          const away = new THREE.Vector3(c.pos.x - this.playerPos.x, 0, c.pos.z - this.playerPos.z).normalize();
          c.yaw = Math.atan2(away.x, away.z);
          c.pos.addScaledVector(away, c.species.speed * 0.92 * speedScale * dt);
        } else {
          c.timer -= dt;
          if (c.timer <= 0) {
            c.timer = 1.4 + Math.random() * 2.0;
            const toHome = new THREE.Vector3(c.homePos.x - c.pos.x, 0, c.homePos.z - c.pos.z);
            c.yaw = toHome.length() > (c.isSecret ? 2.5 : 10) ? Math.atan2(toHome.x, toHome.z) : Math.random() * Math.PI * 2;
          }
          c.pos.x += Math.sin(c.yaw) * c.species.speed * 0.4 * dt;
          c.pos.z += Math.cos(c.yaw) * c.species.speed * 0.4 * dt;
        }
      }

      // Keep inside safe home/island bounds
      if (c.isSecret) {
        const dx = c.pos.x - c.homePos.x;
        const dz = c.pos.z - c.homePos.z;
        if (Math.hypot(dx, dz) > 3.5) {
          const ang = Math.atan2(dz, dx);
          c.pos.x = c.homePos.x + Math.cos(ang) * 3.5;
          c.pos.z = c.homePos.z + Math.sin(ang) * 3.5;
        }
      } else if (this.world) {
        const maxR = this.world.mainRadius - 2.6;
        const d = Math.hypot(c.pos.x, c.pos.z);
        if (d > maxR) {
          c.pos.x = (c.pos.x / d) * maxR;
          c.pos.z = (c.pos.z / d) * maxR;
          c.yaw += Math.PI * 0.8;
        }
        const gy = this.world.getGroundHeight(c.pos.x, c.pos.z, c.pos.y + 1.5);
        if (gy > -50) c.pos.y = gy;
      }

      // Cute hopping animation
      const hop = Math.abs(Math.sin(this.elapsed * 8 + c.id)) * 0.22;
      c.mesh.position.set(c.pos.x, c.pos.y + hop, c.pos.z);
      c.mesh.rotation.y = c.yaw;
      c.telegraphRing.position.set(c.pos.x, c.pos.y + 0.08, c.pos.z);
      if (c.state !== 'charge_windup') c.telegraphRing.scale.setScalar(1);
    }
  }

  private updateTrapAndBait(dt: number): void {
    if (this.trapState === 'deployed') {
      this.trapTimer += dt;
      this.checkTrapTargets();
      this.trapRing.rotation.z += dt * 1.4;
      const plunger = this.trapMesh.getObjectByName('plunger');
      if (plunger) plunger.position.y = Math.sin(this.elapsed * 6) * 0.05;
    } else if (this.trapState === 'snapping') {
      this.trapTimer -= dt;
      const s = Math.max(0.2, 1.35 * (this.trapTimer / 0.36));
      this.trapMesh.scale.set(s * 1.15, s * 0.85, s * 1.15);
      if (this.trapTimer <= 0) {
        this.trapState = 'cooldown';
        this.trapTimer = 0.22;
        this.trapMesh.visible = false;
        this.trapRing.visible = false;
        const plunger = this.trapMesh.getObjectByName('plunger');
        if (plunger) plunger.position.y = 0;
      }
    } else if (this.trapState === 'cooldown') {
      this.trapTimer -= dt;
      if (this.trapTimer <= 0) {
        this.trapState = 'ready';
      }
    }

    if (this.baitActive) {
      this.baitTimer -= dt;
      this.baitMesh.rotation.y += dt * 2.5;
      if (this.baitTimer <= 0) {
        this.baitActive = false;
        this.baitMesh.visible = false;
      }
    }
  }

  private updatePet(dt: number): void {
    if (!this.petMesh) return;
    const followTarget = this.baitActive && this.getPetBonus().bonusType === 'lure'
      ? this.baitPos.clone().add(new THREE.Vector3(1.2, 0, 0))
      : this.playerPos.clone().add(
          new THREE.Vector3(
            Math.sin(this.playerYaw + 2.3) * 2.1,
            0,
            Math.cos(this.playerYaw + 2.3) * 2.1,
          ),
        );

    this.petPos.lerp(followTarget, Math.min(1, dt * 4.5));
    const hop = Math.abs(Math.sin(this.elapsed * 9)) * 0.28;
    this.petMesh.position.set(this.petPos.x, this.petPos.y + hop, this.petPos.z);
    this.petMesh.lookAt(this.playerPos.x, this.petPos.y + 0.6, this.playerPos.z);
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.vel.y -= 16 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      const s = Math.max(0.01, p.life / p.maxLife);
      p.mesh.scale.setScalar(s);
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
      }
    }
  }

  private emitHud(): void {
    const petInfo = this.save.equippedPet ? getPetDisplayInfo(this.save.equippedPet) : null;
    let objective = '';
    if (this.finaleActive) {
      objective = 'Rescue the Long-Lost Journalist by the Waterfall!';
    } else if (this.boss && !this.boss.captured) {
      objective = `Boss: Trap ${this.boss.def.name} (${this.boss.hp}/${this.boss.maxHp})`;
    } else {
      objective = `Catch Bugsnax (${this.catchesDone}/${this.levelDef.targetCatches})`;
    }

    const secretFoundHere = this.world ? this.world.secrets.some((s) => s.discovered) : false;

    this.events.onHudUpdate({
      level: this.levelDef.level,
      maxLevels: 50,
      zoneName: this.levelDef.zoneName,
      levelTitle: this.levelDef.title,
      objective,
      catchesDone: this.catchesDone,
      catchesTarget: this.levelDef.targetCatches,
      score: this.save.score,
      highScore: this.save.highScore,
      health: Math.ceil(this.health),
      maxHealth: this.maxHealth,
      shield: Math.ceil(this.shield),
      maxShield: this.maxShield,
      trapState: this.trapState,
      trapHasTarget: this.trapHasTarget,
      baitCooldown: this.baitCooldown,
      petId: this.save.equippedPet,
      petName: petInfo ? petInfo.name : 'No Pet Equipped',
      petLevel: this.save.equippedPet ? (this.save.petLevels[this.save.equippedPet] ?? 1) : 0,
      cameraMode: this.save.cameraMode,
      checkpointActive: this.checkpointActivated,
      boss: this.boss && !this.boss.captured
        ? {
            active: true,
            name: this.boss.def.name,
            rarity: this.boss.def.rarity,
            hp: this.boss.hp,
            maxHp: this.boss.maxHp,
            dazed: this.boss.dazed,
            dazeRatio: this.boss.dazed ? Math.max(0, this.boss.dazeTimer / this.boss.maxDazeTime) : 0,
            prompt: this.boss.prompt,
          }
        : null,
      isBossRush: this.isBossRush,
      bossRushIndex: this.bossRushIndex,
      secretFoundHere,
      finaleActive: this.finaleActive,
    });
  }

  private loop = (): void => {
    this.animFrameId = requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, this.clock.getDelta());
    this.elapsed += dt;

    if (this.world) {
      this.world.update(dt, this.elapsed);
    }

    if (this.playing && !this.paused) {
      this.updatePlayer(dt);
      this.updateTrapAndBait(dt);
      this.updateCreatures(dt);
      if (this.boss) {
        this.boss.update(
          dt,
          this.playerPos,
          this.trapState === 'deployed' ? this.trapPos : null,
          this.baitActive ? this.baitPos : null,
        );
      }
      this.updatePet(dt);
      this.updateParticles(dt);
      this.updateCamera(dt);

      this.hudTimer += dt;
      if (this.hudTimer >= 0.08) {
        this.hudTimer = 0;
        this.emitHud();
      }
    } else {
      // Gentle scenic orbit camera on title screen / paused backdrop!
      const orbitA = this.elapsed * 0.22;
      this.camera.position.set(
        Math.sin(orbitA) * 26,
        12 + Math.sin(this.elapsed * 0.5) * 1.8,
        Math.cos(orbitA) * 26,
      );
      this.camera.lookAt(0, 3, -2);
    }

    this.renderer.render(this.scene, this.camera);
  };

  private bindEvents(): void {
    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });

    window.addEventListener('keydown', (e) => {
      if (e.code === 'Tab' || e.code === 'Escape') {
        if (this.playing) {
          e.preventDefault();
          this.events.onMenuToggle();
        }
        return;
      }
      if (!this.playing || this.paused) return;

      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
      this.keys.add(e.code);

      if (e.code === 'Space') this.jumpBuffer = 0.14;
      if (e.code === 'KeyE') this.triggerSnackTrap();
      if (e.code === 'KeyF') this.triggerBaitAndPet();
      if (e.code === 'KeyV') this.toggleCamera();
      if (e.code === 'KeyM') this.toggleMute();
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    const canvas = this.renderer.domElement;
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    canvas.addEventListener('mousedown', (e) => {
      if (!this.playing || this.paused) return;
      this.audio.unlock();
      if (e.button === 0) {
        if (!this.pointerLocked && canvas.requestPointerLock) {
          try {
            canvas.requestPointerLock();
          } catch {
            // Fallback drag look still works seamlessly
          }
        }
        this.draggingLook = true;
        this.lastMouseX = e.clientX;
        this.lastMouseY = e.clientY;
        this.triggerSnackTrap();
      } else if (e.button === 2) {
        this.triggerBaitAndPet();
      }
    });

    window.addEventListener('mouseup', () => {
      this.draggingLook = false;
    });

    document.addEventListener('pointerlockchange', () => {
      this.pointerLocked = document.pointerLockElement === canvas;
    });

    window.addEventListener('mousemove', (e) => {
      if (!this.playing || this.paused) return;
      if (this.pointerLocked) {
        this.camYaw -= e.movementX * 0.0028;
        this.camPitch = THREE.MathUtils.clamp(this.camPitch + e.movementY * 0.0024, -0.35, 0.85);
      } else if (this.draggingLook) {
        const dx = e.clientX - this.lastMouseX;
        const dy = e.clientY - this.lastMouseY;
        this.lastMouseX = e.clientX;
        this.lastMouseY = e.clientY;
        this.camYaw -= dx * 0.0045;
        this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.0038, -0.35, 0.85);
      }
    });
  }

  // Diagnostic/verification helper for automated QA testing
  public getDebugHandle() {
    return {
      loadLevel: (lv: number) => this.loadLevel(lv),
      startBossRush: () => this.startBossRush(),
      toggleCamera: () => this.toggleCamera(),
      dazeBoss: () => {
        if (this.boss && !this.boss.dazed) {
          this.boss.onBaitThrown(this.boss.getTargetPosition());
        }
      },
      triggerFinale: () => {
        this.loadLevel(50);
        if (this.boss) {
          this.boss.hp = 1;
          this.boss.onBaitThrown(this.boss.getTargetPosition());
          this.boss.onTrapSnap(this.boss.getTargetPosition(), 4);
        }
      },
      getState: () => ({
        level: this.levelDef.level,
        score: this.save.score,
        health: this.health,
        shield: this.shield,
        cameraMode: this.save.cameraMode,
        creaturesLeft: this.creatures.filter((c) => !c.caught).length,
        boss: this.boss ? { id: this.boss.def.id, hp: this.boss.hp, dazed: this.boss.dazed, captured: this.boss.captured } : null,
        finaleActive: this.finaleActive,
      }),
    };
  }

  public dispose(): void {
    cancelAnimationFrame(this.animFrameId);
    if (this.world) this.world.dispose();
    if (this.boss) this.boss.dispose();
    this.renderer.dispose();
  }
}
