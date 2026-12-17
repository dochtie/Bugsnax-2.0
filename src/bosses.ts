import * as THREE from 'three';
import { BossDefinition, BossId } from './types';
import { BOSS_DEFINITIONS } from './data';
import {
  createDaddyCakelegsMesh,
  createDizzyStars,
  createMamaMelonMesh,
  createMegaMakiRig,
  createMelonSliceMesh,
  createMothzaSupremeMesh,
  MegaMakiRig,
} from './models';

export interface BossCallbacks {
  onDamagePlayer: (amount: number, knockDir: THREE.Vector3) => void;
  onWindPush: (force: THREE.Vector3) => void;
  onSpawnParticles: (pos: THREE.Vector3, color: number, count: number) => void;
  onBossWarn: () => void;
  onBossStunned: () => void;
  onBonusPoints: (pts: number, label: string, pos: THREE.Vector3) => void;
  onBossCaptured: (def: BossDefinition) => void;
}

interface Shockwave {
  mesh: THREE.Mesh;
  center: THREE.Vector3;
  radius: number;
  maxRadius: number;
  speed: number;
  damage: number;
  hitPlayer: boolean;
}

interface BossProjectile {
  mesh: THREE.Group;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  radius: number;
  damage: number;
  life: number;
  kind: 'melon_slice' | 'frost_lob' | 'pizza_bomb' | 'wasabi_orb';
  targetMarker?: THREE.Mesh;
  gravity: number;
}

interface TelegraphRing {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
}

export class BossBattle {
  public readonly def: BossDefinition;
  public readonly root = new THREE.Group();
  public readonly position = new THREE.Vector3();
  public hp: number;
  public maxHp: number;
  public dazed = false;
  public dazeTimer = 0;
  public maxDazeTime = 6.5;
  public captured = false;
  public prompt = '';
  public captureRadius = 5.4;

  private readonly scene: THREE.Scene;
  private readonly arenaRadius: number;
  private readonly cb: BossCallbacks;
  private mesh: THREE.Group;
  private makiRig: MegaMakiRig | null = null;
  private makiTrail: THREE.Vector3[] = [];
  private dizzyStars: THREE.Group;
  private dazeRing: THREE.Mesh;

  private state: 'intro' | 'move' | 'telegraph' | 'attack' | 'dazed' | 'captured' = 'intro';
  private stateTimer = 1.6;
  private attackCycle = 0;
  private elapsed = 0;
  private chargeDir = new THREE.Vector3(0, 0, 1);
  private slamTarget = new THREE.Vector3();
  private damageCooldown = 0;
  private captureAnim = 0;

  private shockwaves: Shockwave[] = [];
  private projectiles: BossProjectile[] = [];
  private telegraphs: TelegraphRing[] = [];
  private hazardGroup = new THREE.Group();

  constructor(
    bossId: BossId,
    spawnPos: THREE.Vector3,
    arenaRadius: number,
    scene: THREE.Scene,
    cb: BossCallbacks,
  ) {
    this.def = BOSS_DEFINITIONS[bossId];
    this.hp = this.def.maxStuns;
    this.maxHp = this.def.maxStuns;
    this.arenaRadius = arenaRadius - 4;
    this.scene = scene;
    this.cb = cb;
    this.position.copy(spawnPos);

    if (bossId === 'mama_melon') {
      this.mesh = createMamaMelonMesh(1);
      this.captureRadius = 5.4;
    } else if (bossId === 'mega_maki') {
      this.makiRig = createMegaMakiRig(7);
      this.mesh = this.makiRig.root;
      this.captureRadius = 5.8;
      for (let i = 0; i < 90; i++) {
        this.makiTrail.push(new THREE.Vector3(spawnPos.x, 3.2, spawnPos.z - i * 0.25));
      }
    } else if (bossId === 'daddy_cakelegs') {
      this.mesh = createDaddyCakelegsMesh(1);
      this.captureRadius = 5.8;
    } else {
      this.mesh = createMothzaSupremeMesh(1);
      this.position.y = 4.2;
      this.captureRadius = 6.0;
    }

    this.root.add(this.mesh);

    this.dizzyStars = createDizzyStars();
    this.dizzyStars.visible = false;
    this.root.add(this.dizzyStars);

    // Bright green capture-ready ring when boss is DAZED
    this.dazeRing = new THREE.Mesh(
      new THREE.RingGeometry(this.captureRadius - 0.55, this.captureRadius, 32),
      new THREE.MeshBasicMaterial({
        color: 0x7dff4d,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
      }),
    );
    this.dazeRing.rotation.x = -Math.PI / 2;
    this.dazeRing.position.y = 0.14;
    this.dazeRing.visible = false;
    this.hazardGroup.add(this.dazeRing);

    if (bossId !== 'mega_maki') {
      this.root.position.copy(this.position);
    }

    this.scene.add(this.root);
    this.scene.add(this.hazardGroup);
    this.prompt = `${this.def.name} approaches!`;
  }

  public getTargetPosition(): THREE.Vector3 {
    return this.position.clone();
  }

  public isTrapInRange(trapPos: THREE.Vector3, extraRadius = 0): boolean {
    if (this.captured) return false;
    const dx = trapPos.x - this.position.x;
    const dz = trapPos.z - this.position.z;
    const r = this.captureRadius + extraRadius;
    return dx * dx + dz * dz <= r * r && this.position.y < 4.5;
  }

  public onTrapSnap(trapPos: THREE.Vector3, extraRadius = 0): { hit: boolean; captured: boolean; bonusMinion: boolean } {
    // Check if any rolling melon slice minion is inside trap!
    let bonusMinion = false;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      if (p.kind === 'melon_slice' && p.pos.distanceTo(trapPos) < 4.0 + extraRadius) {
        this.cb.onBonusPoints(20, 'Melon Slice!', p.pos.clone());
        this.cb.onSpawnParticles(p.pos, 0x5be84c, 12);
        this.removeProjectile(i);
        bonusMinion = true;
      }
    }

    if (this.captured) return { hit: false, captured: false, bonusMinion };

    if (this.isTrapInRange(trapPos, extraRadius)) {
      if (this.dazed) {
        this.hp = Math.max(0, this.hp - 1);
        this.cb.onSpawnParticles(this.position.clone().add(new THREE.Vector3(0, 2, 0)), 0xffe03d, 26);
        if (this.hp <= 0) {
          this.state = 'captured';
          this.dazed = false;
          this.captured = true;
          this.captureAnim = 0;
          this.dazeRing.visible = false;
          this.dizzyStars.visible = false;
          this.clearHazards();
          this.prompt = `${this.def.name} CAPTURED!`;
          this.cb.onBossCaptured(this.def);
          return { hit: true, captured: true, bonusMinion };
        } else {
          // Recover slightly faster and angrier for next phase!
          this.dazed = false;
          this.dazeRing.visible = false;
          this.dizzyStars.visible = false;
          this.state = 'move';
          this.stateTimer = 1.6;
          this.attackCycle++;
          this.cb.onBonusPoints(35, 'BOSS STUN HIT!', this.position.clone().add(new THREE.Vector3(0, 3, 0)));
          this.prompt = `${this.hp} more trap hit${this.hp === 1 ? '' : 's'} to capture!`;
          return { hit: true, captured: false, bonusMinion };
        }
      } else if (
        this.state === 'attack' ||
        (this.def.id === 'daddy_cakelegs' && this.state === 'move') ||
        (this.def.id === 'mega_maki' && this.position.y < 3.6) ||
        (this.def.id === 'mothza_supreme' && this.position.y < 4.5)
      ) {
        // Active trap counterplay directly stuns the boss!
        this.enterDazed();
        return { hit: true, captured: false, bonusMinion };
      }
    }
    return { hit: false, captured: false, bonusMinion };
  }

  public onBaitThrown(baitPos: THREE.Vector3): void {
    if (this.captured || this.dazed || this.state === 'intro') return;
    const dx = baitPos.x - this.position.x;
    const dz = baitPos.z - this.position.z;
    const horizDist = Math.hypot(dx, dz);
    // Throwing bait close during vulnerable windows or swoops trips/dazes the boss!
    if (horizDist < 7.8 && (this.position.y < 5.8 || this.def.id === 'daddy_cakelegs')) {
      this.enterDazed();
      this.cb.onBonusPoints(15, 'BAIT STUN!', this.position.clone().add(new THREE.Vector3(0, 3, 0)));
    }
  }

  public forceDaze(): void {
    this.enterDazed();
  }

  public forceCapture(): void {
    if (this.captured) return;
    this.hp = 0;
    this.state = 'captured';
    this.dazed = false;
    this.captured = true;
    this.captureAnim = 0;
    this.dazeRing.visible = false;
    this.dizzyStars.visible = false;
    this.clearHazards();
    this.prompt = `${this.def.name} CAPTURED!`;
    this.cb.onBossCaptured(this.def);
  }

  private enterDazed(): void {
    if (this.dazed || this.captured) return;
    this.dazed = true;
    this.state = 'dazed';
    this.dazeTimer = this.maxDazeTime;
    this.position.y = 0;
    this.dizzyStars.visible = true;
    this.dazeRing.visible = true;
    this.cb.onBossStunned();
    this.cb.onSpawnParticles(this.position.clone().add(new THREE.Vector3(0, 2.5, 0)), 0xffe03d, 20);
    this.prompt = this.hp <= 1
      ? `DAZED! SNAP SNACK TRAP [E / Click] TO CAPTURE!`
      : `DAZED! SNAP SNACK TRAP [E / Click] NOW!`;
  }

  private spawnShockwave(center: THREE.Vector3, maxRadius: number, speed: number, damage: number): void {
    const mesh = new THREE.Mesh(
      new THREE.TorusGeometry(1, 0.24, 8, 32),
      new THREE.MeshBasicMaterial({ color: 0xff2e88, transparent: true, opacity: 0.92 }),
    );
    mesh.rotation.x = Math.PI / 2;
    mesh.position.set(center.x, 0.26, center.z);
    this.hazardGroup.add(mesh);
    this.shockwaves.push({
      mesh,
      center: center.clone(),
      radius: 1.2,
      maxRadius,
      speed,
      damage,
      hitPlayer: false,
    });
  }

  private spawnTelegraph(pos: THREE.Vector3, radius: number, duration: number): void {
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(radius * 0.2, radius, 26),
      new THREE.MeshBasicMaterial({
        color: 0xff2e88,
        transparent: true,
        opacity: 0.52,
        side: THREE.DoubleSide,
      }),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(pos.x, 0.12, pos.z);
    this.hazardGroup.add(mesh);
    this.telegraphs.push({ mesh, life: duration, maxLife: duration });
  }

  private removeProjectile(idx: number): void {
    const p = this.projectiles[idx];
    this.hazardGroup.remove(p.mesh);
    if (p.targetMarker) this.hazardGroup.remove(p.targetMarker);
    this.projectiles.splice(idx, 1);
  }

  private clearHazards(): void {
    for (const s of this.shockwaves) this.hazardGroup.remove(s.mesh);
    this.shockwaves = [];
    for (const t of this.telegraphs) this.hazardGroup.remove(t.mesh);
    this.telegraphs = [];
    for (let i = this.projectiles.length - 1; i >= 0; i--) this.removeProjectile(i);
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    deployedTrapPos: THREE.Vector3 | null,
    baitPos: THREE.Vector3 | null,
  ): void {
    this.elapsed += dt;
    if (this.damageCooldown > 0) this.damageCooldown -= dt;

    if (this.state === 'captured') {
      this.captureAnim = Math.min(1, this.captureAnim + dt * 1.9);
      const s = Math.max(0.01, 1 - this.captureAnim);
      this.mesh.scale.setScalar(s);
      this.mesh.rotation.y += dt * 14;
      this.mesh.position.y += dt * 2.5;
      return;
    }

    // Update shockwaves, telegraphs, and projectiles
    this.updateHazards(dt, playerPos);

    // Update DAZED state
    if (this.state === 'dazed') {
      this.dazeTimer -= dt;
      this.dazeRing.position.set(this.position.x, 0.14, this.position.z);
      const pulse = 1 + Math.sin(this.elapsed * 9) * 0.06;
      this.dazeRing.scale.setScalar(pulse);
      this.dizzyStars.position.set(
        this.def.id === 'mega_maki' ? this.position.x : 0,
        this.def.id === 'daddy_cakelegs' ? 5.2 : 5.4,
        this.def.id === 'mega_maki' ? this.position.z : 0,
      );
      this.dizzyStars.rotation.y += dt * 5;
      this.mesh.rotation.z = Math.sin(this.elapsed * 12) * 0.12;
      if (this.def.id === 'daddy_cakelegs') {
        const cb = this.mesh.getObjectByName('cakeBody');
        if (cb) cb.position.y = THREE.MathUtils.lerp(cb.position.y, 1.5, dt * 7);
      }
      if (this.dazeTimer <= 0) {
        this.dazed = false;
        this.dazeRing.visible = false;
        this.dizzyStars.visible = false;
        this.mesh.rotation.z = 0;
        this.state = 'move';
        this.stateTimer = 1.6;
        this.attackCycle++;
      }
      this.syncRootTransform();
      return;
    }

    this.mesh.rotation.z = THREE.MathUtils.lerp(this.mesh.rotation.z, 0, dt * 6);

    if (this.state === 'intro') {
      this.stateTimer -= dt;
      this.facePoint(playerPos, dt * 4);
      if (this.def.id === 'mothza_supreme') this.animateMothWings(dt, 10);
      if (this.def.id === 'mega_maki') this.updateMakiSpline(dt);
      if (this.stateTimer <= 0) {
        this.state = 'move';
        this.stateTimer = 1.9;
      }
      this.syncRootTransform();
      return;
    }

    // Dispatch distinct AI per Boss!
    if (this.def.id === 'mama_melon') {
      this.updateMamaMelon(dt, playerPos, deployedTrapPos);
    } else if (this.def.id === 'mega_maki') {
      this.updateMegaMaki(dt, playerPos, deployedTrapPos, baitPos);
    } else if (this.def.id === 'daddy_cakelegs') {
      this.updateDaddyCakelegs(dt, playerPos, deployedTrapPos, baitPos);
    } else {
      this.updateMothzaSupreme(dt, playerPos, deployedTrapPos, baitPos);
    }

    // Clamp horizontally inside boss island
    const d = Math.hypot(this.position.x, this.position.z);
    if (d > this.arenaRadius) {
      this.position.x = (this.position.x / d) * this.arenaRadius;
      this.position.z = (this.position.z / d) * this.arenaRadius;
    }

    this.syncRootTransform();
  }

  private syncRootTransform(): void {
    if (this.def.id !== 'mega_maki') {
      this.root.position.copy(this.position);
    }
  }

  private facePoint(target: THREE.Vector3, lerpSpeed: number): void {
    const desired = Math.atan2(target.x - this.position.x, target.z - this.position.z);
    if (this.def.id === 'mega_maki' && this.makiRig) {
      this.makiRig.head.rotation.y = desired;
    } else {
      const diff = Math.atan2(Math.sin(desired - this.root.rotation.y), Math.cos(desired - this.root.rotation.y));
      this.root.rotation.y += diff * Math.min(1, lerpSpeed);
    }
  }

  private checkBodyHitPlayer(playerPos: THREE.Vector3, hitDist: number, damage: number): void {
    if (this.damageCooldown > 0 || this.dazed) return;
    const dist = Math.hypot(playerPos.x - this.position.x, playerPos.z - this.position.z);
    const dy = Math.abs(playerPos.y - this.position.y);
    if (dist < hitDist && dy < 3.4) {
      this.damageCooldown = 1.05;
      const knock = new THREE.Vector3(playerPos.x - this.position.x, 0, playerPos.z - this.position.z).normalize();
      this.cb.onDamagePlayer(damage, knock);
    }
  }

  // ================================================================
  // BOSS 1: MAMA MELON (Roll Charge + Slam Shockwave + Melon Slices)
  // ================================================================
  private updateMamaMelon(dt: number, playerPos: THREE.Vector3, trapPos: THREE.Vector3 | null): void {
    const phaseBoost = 1 + (this.maxHp - this.hp) * 0.16;
    const isSlam = this.attackCycle % 2 === 1;

    if (this.state === 'move') {
      this.stateTimer -= dt;
      this.facePoint(playerPos, dt * 5);
      // Stalk slightly toward player
      const toP = new THREE.Vector3(playerPos.x - this.position.x, 0, playerPos.z - this.position.z);
      if (toP.length() > 7) {
        toP.normalize();
        this.position.addScaledVector(toP, 4.2 * phaseBoost * dt);
      }
      // Bounce vine legs
      for (let i = 0; i < 4; i++) {
        const leg = this.mesh.getObjectByName(`leg_${i}`);
        if (leg) leg.rotation.x = Math.sin(this.elapsed * 9 + i * Math.PI * 0.5) * 0.4;
      }
      this.prompt = isSlam ? 'Mama Melon is winding up a SLAM!' : 'Mama Melon is lining up a ROLL!';
      if (this.stateTimer <= 0) {
        this.state = 'telegraph';
        this.stateTimer = 0.95;
        this.chargeDir.set(playerPos.x - this.position.x, 0, playerPos.z - this.position.z).normalize();
        this.slamTarget.copy(playerPos);
        this.cb.onBossWarn();
        this.spawnTelegraph(isSlam ? playerPos : this.position, isSlam ? 5.6 : 4.2, 0.95);
      }
    } else if (this.state === 'telegraph') {
      this.stateTimer -= dt;
      this.facePoint(playerPos, dt * 6);
      // Cartoon squash windup!
      this.mesh.scale.set(1.16, 0.84, 1.16);
      this.prompt = isSlam ? 'JUMP the Melon Slam shockwave! [Space]' : 'DODGE the Watermelon Roll!';
      if (this.stateTimer <= 0) {
        this.mesh.scale.set(1, 1, 1);
        this.state = 'attack';
        this.stateTimer = isSlam ? 1.15 : 1.7;
      }
    } else if (this.state === 'attack') {
      this.stateTimer -= dt;
      if (!isSlam) {
        // High-speed Melon Roll!
        this.position.addScaledVector(this.chargeDir, 15.5 * phaseBoost * dt);
        const body = this.mesh.getObjectByName('body');
        if (body) body.rotation.x += dt * 10;
        this.checkBodyHitPlayer(playerPos, 3.2, 26);

        // If she rolls over a deployed Snack Trap OR hits the arena rim, she crashes DAZED!
        if (trapPos && Math.hypot(trapPos.x - this.position.x, trapPos.z - this.position.z) < 3.8) {
          this.enterDazed();
          return;
        }
        if (Math.hypot(this.position.x, this.position.z) >= this.arenaRadius - 0.5) {
          this.cb.onSpawnParticles(this.position.clone().add(new THREE.Vector3(0, 2, 0)), 0x5be84c, 18);
          this.enterDazed();
          return;
        }
        if (this.stateTimer <= 0) {
          this.enterDazed();
        }
      } else {
        // Giant Jump & Slam spawning shockwave + rolling Melon Slices!
        const p = 1 - Math.max(0, this.stateTimer / 1.15);
        this.position.y = Math.sin(p * Math.PI) * 8.5;
        this.position.x = THREE.MathUtils.lerp(this.position.x, this.slamTarget.x, dt * 2.8);
        this.position.z = THREE.MathUtils.lerp(this.position.z, this.slamTarget.z, dt * 2.8);

        if (this.stateTimer <= 0) {
          this.position.y = 0;
          this.spawnShockwave(this.position, 22, 13.5 * phaseBoost, 24);
          this.cb.onSpawnParticles(this.position.clone().add(new THREE.Vector3(0, 1, 0)), 0xff2e88, 22);
          // Spawn 3 rolling Melon Slice minions!
          const slices = 2 + (this.maxHp - this.hp);
          for (let i = 0; i < slices; i++) {
            const a = (i / slices) * Math.PI * 2 + this.elapsed;
            const m = createMelonSliceMesh();
            const sp = this.position.clone().add(new THREE.Vector3(Math.cos(a) * 2.6, 0.7, Math.sin(a) * 2.6));
            m.position.copy(sp);
            this.hazardGroup.add(m);
            this.projectiles.push({
              mesh: m,
              pos: sp,
              vel: new THREE.Vector3(Math.cos(a) * 9.5, 0, Math.sin(a) * 9.5),
              radius: 1.25,
              damage: 16,
              life: 4.4,
              kind: 'melon_slice',
              gravity: 0,
            });
          }
          this.enterDazed();
        }
      }
    }
  }

  // ================================================================
  // BOSS 2: MEGA MAKI (Segmented Sushi Dragon Swoop & Split)
  // ================================================================
  private updateMakiSpline(dt: number): void {
    if (!this.makiRig) return;
    this.makiTrail.unshift(this.position.clone());
    if (this.makiTrail.length > 140) this.makiTrail.pop();

    this.makiRig.head.position.copy(this.position);
    for (let i = 0; i < this.makiRig.segments.length; i++) {
      const idx = Math.min(this.makiTrail.length - 1, (i + 1) * 9);
      const segPos = this.makiTrail[idx];
      const prevPos = this.makiTrail[Math.max(0, idx - 3)];
      const seg = this.makiRig.segments[i];
      seg.position.copy(segPos);
      seg.lookAt(prevPos);
      // Wiggle slightly when active
      seg.position.y += Math.sin(this.elapsed * 6 + i * 0.7) * 0.16;
    }
  }

  private updateMegaMaki(
    dt: number,
    playerPos: THREE.Vector3,
    trapPos: THREE.Vector3 | null,
    baitPos: THREE.Vector3 | null,
  ): void {
    const phaseBoost = 1 + (this.maxHp - this.hp) * 0.16;
    const isSwoop = this.attackCycle % 2 === 0;

    if (this.state === 'move') {
      this.stateTimer -= dt;
      // Graceful serpentine figure-8 orbit overhead
      const orbitA = this.elapsed * 1.25 * phaseBoost;
      const targetX = Math.cos(orbitA) * (this.arenaRadius * 0.65);
      const targetZ = Math.sin(orbitA * 1.5) * (this.arenaRadius * 0.55);
      const targetY = 4.6 + Math.sin(this.elapsed * 3.5) * 1.4;
      this.position.x = THREE.MathUtils.lerp(this.position.x, targetX, dt * 3.5);
      this.position.z = THREE.MathUtils.lerp(this.position.z, targetZ, dt * 3.5);
      this.position.y = THREE.MathUtils.lerp(this.position.y, targetY, dt * 3.5);
      this.facePoint(playerPos, dt * 5);
      this.prompt = 'Mega Maki weaves! Place Trap [E] or Bait [F] in its swoop!';
      if (this.stateTimer <= 0) {
        this.state = 'telegraph';
        this.stateTimer = 0.9;
        this.slamTarget.copy(playerPos);
        this.cb.onBossWarn();
        this.spawnTelegraph(playerPos, 4.8, 0.9);
      }
    } else if (this.state === 'telegraph') {
      this.stateTimer -= dt;
      this.position.y = THREE.MathUtils.lerp(this.position.y, 6.2, dt * 4);
      this.facePoint(this.slamTarget, dt * 8);
      this.prompt = isSwoop ? 'DODGE Mega Maki’s Sushi Swoop!' : 'WATCH OUT for Wasabi Splashes!';
      if (this.stateTimer <= 0) {
        this.state = 'attack';
        this.stateTimer = 2.0;
        this.chargeDir.set(this.slamTarget.x - this.position.x, 0, this.slamTarget.z - this.position.z).normalize();
        if (!isSwoop) {
          // Lob 3 Wasabi / Soy orbs around the player
          for (let i = -1; i <= 1; i++) {
            const g = new THREE.Group();
            const orb = new THREE.Mesh(
              new THREE.SphereGeometry(0.85, 12, 10),
              new THREE.MeshStandardMaterial({ color: 0x7dff4d, emissive: 0xff2e88, emissiveIntensity: 0.45 }),
            );
            g.add(orb);
            const sp = this.position.clone();
            g.position.copy(sp);
            this.hazardGroup.add(g);
            const angle = Math.atan2(this.chargeDir.z, this.chargeDir.x) + i * 0.45;
            this.projectiles.push({
              mesh: g,
              pos: sp,
              vel: new THREE.Vector3(Math.cos(angle) * 11, 5.5, Math.sin(angle) * 11),
              radius: 1.35,
              damage: 18,
              life: 3.4,
              kind: 'wasabi_orb',
              gravity: 12,
            });
          }
        }
      }
    } else if (this.state === 'attack') {
      this.stateTimer -= dt;
      // Low dragon swoop across the arena!
      this.position.addScaledVector(this.chargeDir, 15.5 * phaseBoost * dt);
      this.position.y = THREE.MathUtils.lerp(this.position.y, 1.5, dt * 6);
      this.facePoint(this.position.clone().add(this.chargeDir), dt * 10);
      this.checkBodyHitPlayer(playerPos, 3.0, 26);

      // Trap or Bait in its path crashes Mega Maki immediately into DAZED!
      if (
        (trapPos && Math.hypot(trapPos.x - this.position.x, trapPos.z - this.position.z) < 4.5) ||
        (baitPos && Math.hypot(baitPos.x - this.position.x, baitPos.z - this.position.z) < 4.5)
      ) {
        this.enterDazed();
      } else if (this.stateTimer <= 0 || Math.hypot(this.position.x, this.position.z) >= this.arenaRadius - 0.5) {
        this.enterDazed();
      }
    }

    this.updateMakiSpline(dt);
  }

  // ================================================================
  // BOSS 3: DADDY CAKELEGS (Candle Stomp Shockwaves & Frosting Lobs)
  // ================================================================
  private updateDaddyCakelegs(
    dt: number,
    playerPos: THREE.Vector3,
    trapPos: THREE.Vector3 | null,
    baitPos: THREE.Vector3 | null,
  ): void {
    const phaseBoost = 1 + (this.maxHp - this.hp) * 0.16;
    const cakeBody = this.mesh.getObjectByName('cakeBody');
    if (cakeBody) cakeBody.position.y = THREE.MathUtils.lerp(cakeBody.position.y, 3.2, dt * 5);

    const isStomp = this.attackCycle % 2 === 0;

    // Animate 4 tall candle legs marching
    for (let i = 0; i < 4; i++) {
      const leg = this.mesh.getObjectByName(`leg_${i}`);
      if (leg) {
        leg.position.y = 2.6 + Math.max(0, Math.sin(this.elapsed * 5.5 + i * Math.PI * 0.5)) * 0.8;
      }
    }

    if (this.state === 'move') {
      this.stateTimer -= dt;
      this.facePoint(playerPos, dt * 4);
      const toP = new THREE.Vector3(playerPos.x - this.position.x, 0, playerPos.z - this.position.z);
      if (toP.length() > 6.5) {
        toP.normalize();
        this.position.addScaledVector(toP, 4.4 * phaseBoost * dt);
      }
      this.checkBodyHitPlayer(playerPos, 3.3, 24);
      this.prompt = 'Place Trap [E] or Bait [F] under Daddy Cakelegs’ candle legs to trip him!';

      // Tripping a candle leg with deployed Trap or Bait!
      if (
        (trapPos && Math.hypot(trapPos.x - this.position.x, trapPos.z - this.position.z) < 4.3) ||
        (baitPos && Math.hypot(baitPos.x - this.position.x, baitPos.z - this.position.z) < 4.3)
      ) {
        this.enterDazed();
        return;
      }

      if (this.stateTimer <= 0) {
        this.state = 'telegraph';
        this.stateTimer = 1.0;
        this.slamTarget.copy(playerPos);
        this.cb.onBossWarn();
        this.spawnTelegraph(isStomp ? this.position : playerPos, isStomp ? 6.2 : 4.5, 1.0);
      }
    } else if (this.state === 'telegraph') {
      this.stateTimer -= dt;
      if (cakeBody) cakeBody.position.y = 3.9 + Math.sin(this.elapsed * 18) * 0.15;
      this.prompt = isStomp ? 'JUMP the Birthday Candle Stomp! [Space]' : 'DODGE the Frosting Spark Lobs!';
      if (this.stateTimer <= 0) {
        this.state = 'attack';
        this.stateTimer = 0.85;
        if (isStomp) {
          // Giant stomp shockwave ring!
          this.spawnShockwave(this.position, 24, 13.5 * phaseBoost, 28);
          this.cb.onSpawnParticles(this.position.clone().add(new THREE.Vector3(0, 1, 0)), 0xff6ea8, 22);
        } else {
          // Lob 4 arcing glowing pink frosting/spark blobs!
          for (let i = 0; i < 4; i++) {
            const g = new THREE.Group();
            const blob = new THREE.Mesh(
              new THREE.SphereGeometry(0.95, 12, 10),
              new THREE.MeshStandardMaterial({ color: 0xff4dc4, emissive: 0xaa005c, emissiveIntensity: 0.45 }),
            );
            const spark = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.7, 6), new THREE.MeshBasicMaterial({ color: 0xffe03d }));
            spark.position.y = 0.95;
            g.add(blob, spark);
            const sp = this.position.clone().add(new THREE.Vector3(0, 5.2, 0));
            g.position.copy(sp);
            this.hazardGroup.add(g);

            const spreadA = (i / 4) * Math.PI * 2 + this.elapsed;
            const aim = i === 0
              ? playerPos.clone()
              : playerPos.clone().add(new THREE.Vector3(Math.cos(spreadA) * 5.5, 0, Math.sin(spreadA) * 5.5));
            const marker = new THREE.Mesh(
              new THREE.RingGeometry(0.4, 2.2, 20),
              new THREE.MeshBasicMaterial({ color: 0xff2e88, transparent: true, opacity: 0.55, side: THREE.DoubleSide }),
            );
            marker.rotation.x = -Math.PI / 2;
            marker.position.set(aim.x, 0.13, aim.z);
            this.hazardGroup.add(marker);

            const flightT = 1.25;
            const vx = (aim.x - sp.x) / flightT;
            const vz = (aim.z - sp.z) / flightT;
            const vy = (0 - sp.y + 0.5 * 16 * flightT * flightT) / flightT;
            this.projectiles.push({
              mesh: g,
              pos: sp,
              vel: new THREE.Vector3(vx, vy, vz),
              radius: 1.8,
              damage: 22,
              life: flightT + 0.35,
              kind: 'frost_lob',
              targetMarker: marker,
              gravity: 16,
            });
          }
        }
      }
    } else if (this.state === 'attack') {
      this.stateTimer -= dt;
      if (this.stateTimer <= 0) {
        // After heavy stomp/lob burst, Daddy Cakelegs wobbles and topples into DAZED!
        this.enterDazed();
      }
    }
  }

  // ================================================================
  // BOSS 4: MOTHZA SUPREME (Flying Pizza Moth — Bombs, Gusts, Dive!)
  // ================================================================
  private animateMothWings(dt: number, speed: number): void {
    const wl = this.mesh.getObjectByName('wingL');
    const wr = this.mesh.getObjectByName('wingR');
    const flap = Math.sin(this.elapsed * speed) * 0.58;
    if (wl) wl.rotation.z = flap;
    if (wr) wr.rotation.z = -flap;
  }

  private updateMothzaSupreme(
    dt: number,
    playerPos: THREE.Vector3,
    trapPos: THREE.Vector3 | null,
    baitPos: THREE.Vector3 | null,
  ): void {
    const phaseBoost = 1 + (this.maxHp - this.hp) * 0.14;
    this.animateMothWings(dt, this.state === 'attack' ? 16 : 9);

    const mode = this.attackCycle % 3; // 0: Pizza Bombs, 1: Wind Gust, 2: Swoop Dive (groundable!)

    if (this.state === 'move') {
      this.stateTimer -= dt;
      const a = this.elapsed * 0.95 * phaseBoost;
      const r = this.arenaRadius * 0.44;
      this.position.x = THREE.MathUtils.lerp(this.position.x, Math.cos(a) * r, dt * 2.8);
      this.position.z = THREE.MathUtils.lerp(this.position.z, Math.sin(a) * r, dt * 2.8);
      this.position.y = THREE.MathUtils.lerp(this.position.y, 4.6 + Math.sin(this.elapsed * 3) * 0.7, dt * 3);
      this.facePoint(playerPos, dt * 4);
      this.prompt = 'Mothza Supreme circles overhead! Watch for her dive!';
      if (this.stateTimer <= 0) {
        this.state = 'telegraph';
        this.stateTimer = 1.0;
        this.slamTarget.copy(playerPos);
        this.cb.onBossWarn();
        this.spawnTelegraph(playerPos, mode === 2 ? 5.2 : 4.2, 1.0);
      }
    } else if (this.state === 'telegraph') {
      this.stateTimer -= dt;
      this.facePoint(this.slamTarget, dt * 8);
      if (mode === 0) this.prompt = 'INCOMING PEPPERONI & CHEESE BOMBS!';
      else if (mode === 1) this.prompt = 'PIZZA WING WIND GUST — HOLD YOUR GROUND!';
      else this.prompt = 'MOTHZA SWOOP DIVE! Bait [F] or Trap [E] to ground her!';

      if (this.stateTimer <= 0) {
        this.state = 'attack';
        this.stateTimer = mode === 2 ? 1.85 : 1.5;
        this.chargeDir.set(this.slamTarget.x - this.position.x, 0, this.slamTarget.z - this.position.z).normalize();

        if (mode === 0) {
          // Drop 4 sizzling Pepperoni & Cheese bombs!
          for (let i = 0; i < 4; i++) {
            const g = new THREE.Group();
            const cheese = new THREE.Mesh(
              new THREE.SphereGeometry(0.85, 12, 10),
              new THREE.MeshStandardMaterial({ color: 0xffd13b, emissive: 0xd9480f, emissiveIntensity: 0.35 }),
            );
            const pep = new THREE.Mesh(
              new THREE.CylinderGeometry(0.58, 0.58, 0.2, 10),
              new THREE.MeshStandardMaterial({ color: 0xc92a2a }),
            );
            pep.position.y = 0.65;
            g.add(cheese, pep);

            const offA = (i / 4) * Math.PI * 2 + this.elapsed;
            const drop = i === 0
              ? playerPos.clone()
              : playerPos.clone().add(new THREE.Vector3(Math.cos(offA) * 6.5, 0, Math.sin(offA) * 6.5));
            const sp = new THREE.Vector3(drop.x, 12.5 + i * 1.4, drop.z);
            g.position.copy(sp);
            this.hazardGroup.add(g);

            const marker = new THREE.Mesh(
              new THREE.RingGeometry(0.45, 2.5, 22),
              new THREE.MeshBasicMaterial({ color: 0xff2e88, transparent: true, opacity: 0.6, side: THREE.DoubleSide }),
            );
            marker.rotation.x = -Math.PI / 2;
            marker.position.set(drop.x, 0.13, drop.z);
            this.hazardGroup.add(marker);

            this.projectiles.push({
              mesh: g,
              pos: sp,
              vel: new THREE.Vector3(0, -2.5, 0),
              radius: 2.3,
              damage: 24,
              life: 2.5,
              kind: 'pizza_bomb',
              targetMarker: marker,
              gravity: 14,
            });
          }
        } else if (mode === 1) {
          this.spawnShockwave(new THREE.Vector3(this.position.x, 0, this.position.z), 26, 15, 16);
        }
      }
    } else if (this.state === 'attack') {
      this.stateTimer -= dt;
      if (mode === 1) {
        // Swirling wind gust pushing player outward!
        const push = new THREE.Vector3(playerPos.x - this.position.x, 0, playerPos.z - this.position.z);
        if (push.length() > 0.2) {
          push.normalize().multiplyScalar(8.5 * dt);
          this.cb.onWindPush(push);
        }
        this.position.y = THREE.MathUtils.lerp(this.position.y, 3.6, dt * 4);
      } else if (mode === 2) {
        // Dramatic Low Swoop Dive right across the arena!
        this.position.addScaledVector(this.chargeDir, 16.5 * phaseBoost * dt);
        this.position.y = THREE.MathUtils.lerp(this.position.y, 1.5, dt * 6);
        this.checkBodyHitPlayer(playerPos, 3.6, 28);

        if (
          (trapPos && Math.hypot(trapPos.x - this.position.x, trapPos.z - this.position.z) < 5.0) ||
          (baitPos && Math.hypot(baitPos.x - this.position.x, baitPos.z - this.position.z) < 5.0)
        ) {
          this.enterDazed();
          return;
        }
      }

      if (this.stateTimer <= 0) {
        if (mode === 2) {
          // Grounded during dive recovery!
          this.enterDazed();
        } else {
          this.attackCycle++;
          this.state = 'move';
          this.stateTimer = 1.4;
        }
      }
    }
  }

  private updateHazards(dt: number, playerPos: THREE.Vector3): void {
    // Shockwave rings (jumpable!)
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const s = this.shockwaves[i];
      s.radius += s.speed * dt;
      s.mesh.scale.set(s.radius, s.radius, 1);
      const mat = s.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.max(0, 1 - s.radius / s.maxRadius);

      if (!s.hitPlayer && playerPos.y < 1.15) {
        const dist = Math.hypot(playerPos.x - s.center.x, playerPos.z - s.center.z);
        if (Math.abs(dist - s.radius) < 1.1) {
          s.hitPlayer = true;
          const knock = new THREE.Vector3(playerPos.x - s.center.x, 0, playerPos.z - s.center.z).normalize();
          this.cb.onDamagePlayer(s.damage, knock);
        }
      }
      if (s.radius >= s.maxRadius) {
        this.hazardGroup.remove(s.mesh);
        this.shockwaves.splice(i, 1);
      }
    }

    // Telegraphs
    for (let i = this.telegraphs.length - 1; i >= 0; i--) {
      const t = this.telegraphs[i];
      t.life -= dt;
      const p = 1 - Math.max(0, t.life / t.maxLife);
      t.mesh.scale.setScalar(0.65 + p * 0.45);
      if (t.life <= 0) {
        this.hazardGroup.remove(t.mesh);
        this.telegraphs.splice(i, 1);
      }
    }

    // Projectiles & Melon Slices
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.vel.y -= p.gravity * dt;
      p.pos.addScaledVector(p.vel, dt);
      p.mesh.position.copy(p.pos);

      if (p.kind === 'melon_slice') {
        p.mesh.rotation.x += dt * 9;
      } else {
        p.mesh.rotation.y += dt * 5;
      }

      // Ground impact for airborne bombs/lobs
      if (p.gravity > 0 && p.pos.y <= 0.6) {
        this.cb.onSpawnParticles(new THREE.Vector3(p.pos.x, 0.8, p.pos.z), 0xff2e88, 12);
        const dist = Math.hypot(playerPos.x - p.pos.x, playerPos.z - p.pos.z);
        if (dist < p.radius + 0.9 && playerPos.y < 2.2) {
          const knock = new THREE.Vector3(playerPos.x - p.pos.x, 0, playerPos.z - p.pos.z).normalize();
          this.cb.onDamagePlayer(p.damage, knock);
        }
        this.removeProjectile(i);
        continue;
      }

      // Direct hit check for rolling slices
      if (p.kind === 'melon_slice') {
        const dist = Math.hypot(playerPos.x - p.pos.x, playerPos.z - p.pos.z);
        if (dist < p.radius + 0.55 && playerPos.y < 1.35) {
          const knock = new THREE.Vector3(playerPos.x - p.pos.x, 0, playerPos.z - p.pos.z).normalize();
          this.cb.onDamagePlayer(p.damage, knock);
          this.removeProjectile(i);
          continue;
        }
      }

      if (p.life <= 0) {
        this.removeProjectile(i);
      }
    }
  }

  public dispose(): void {
    this.clearHazards();
    this.scene.remove(this.root);
    this.scene.remove(this.hazardGroup);
  }
}
