import * as THREE from 'three';
import { LevelDefinition, ZoneId } from './types';
import {
  getCliffTexture,
  getGrassRimTexture,
  getGrassTexture,
  getSkyWaterTexture,
  getWaterfallTexture,
} from './textures';

export interface PlatformCollider {
  x: number;
  z: number;
  topY: number;
  radius: number;
  isSecretLedge?: boolean;
}

export interface ObstacleCollider {
  x: number;
  z: number;
  radius: number;
  height: number;
}

export interface GeyserPad {
  x: number;
  y: number;
  z: number;
  radius: number;
  boostY: number;
  mesh: THREE.Group;
}

export interface SecretAreaMarker {
  id: 'waterfall_cave' | 'coral_ledge';
  label: string;
  position: THREE.Vector3;
  radius: number;
  discovered: boolean;
  chestMesh: THREE.Group;
}

export interface WorldInstance {
  group: THREE.Group;
  platforms: PlatformCollider[];
  obstacles: ObstacleCollider[];
  geysers: GeyserPad[];
  secrets: SecretAreaMarker[];
  checkpointPos: THREE.Vector3;
  spawnPos: THREE.Vector3;
  bossSpawnPos: THREE.Vector3;
  journalistPos: THREE.Vector3;
  mainRadius: number;
  update: (dt: number, elapsed: number) => void;
  getGroundHeight: (x: number, z: number, currentY: number) => number;
  dispose: () => void;
}

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const ZONE_GRASS: Record<ZoneId, string> = {
  coral_meadow: '#48c84b',
  kelp_cascades: '#36bd69',
  frosted_reef: '#52cf5b',
  pizza_atoll: '#5dc942',
};

const ZONE_SKY: Record<ZoneId, number> = {
  coral_meadow: 0x5cc9ff,
  kelp_cascades: 0x3fb8f5,
  frosted_reef: 0x6cd8ff,
  pizza_atoll: 0x45aef0,
};

function createCoralCluster(color: number, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.42 });
  for (let i = 0; i < 4; i++) {
    const branch = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.9 + (i % 2) * 0.5, 6, 8), mat);
    const a = (i / 4) * Math.PI * 2;
    branch.position.set(Math.cos(a) * 0.25, 0.55 + (i % 2) * 0.2, Math.sin(a) * 0.25);
    branch.rotation.z = -Math.cos(a) * 0.35;
    branch.rotation.x = Math.sin(a) * 0.35;
    branch.castShadow = true;
    g.add(branch);
  }
  g.scale.setScalar(scale);
  return g;
}

function createKelpStalk(height: number, color = 0x2fd46a): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.55 });
  const segs = 4;
  for (let i = 0; i < segs; i++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.38, height / segs, 0.14), mat);
    blade.position.set(Math.sin(i * 1.1) * 0.2, (i + 0.5) * (height / segs), 0);
    blade.rotation.z = Math.cos(i) * 0.2;
    g.add(blade);
  }
  return g;
}

function createCloudPuff(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 });
  const offsets = [
    [0, 0, 0, 2.2],
    [1.8, -0.2, 0.3, 1.65],
    [-1.7, -0.3, -0.2, 1.6],
    [0.5, 0.9, -0.4, 1.5],
  ];
  for (const [x, y, z, r] of offsets) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), mat);
    puff.position.set(x, y, z);
    g.add(puff);
  }
  g.scale.setScalar(scale);
  return g;
}

function createSecretChest(): THREE.Group {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0xf59f00, roughness: 0.35, metalness: 0.25 });
  const trim = new THREE.MeshStandardMaterial({ color: 0xff2e88, emissive: 0x99004d, emissiveIntensity: 0.45 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.85, 0.95), wood);
  base.position.y = 0.42;
  base.castShadow = true;
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), trim);
  gem.position.y = 1.25;
  gem.name = 'secretGem';
  g.add(base, gem);
  return g;
}

export function buildWorldForLevel(levelDef: LevelDefinition, scene: THREE.Scene): WorldInstance {
  const rand = seededRandom(levelDef.seed);
  const group = new THREE.Group();
  const platforms: PlatformCollider[] = [];
  const obstacles: ObstacleCollider[] = [];
  const geysers: GeyserPad[] = [];
  const secrets: SecretAreaMarker[] = [];

  // Dreamy blue Under-the-Sea-in-the-Sky background & fog
  const skyColor = ZONE_SKY[levelDef.zone];
  scene.background = new THREE.Color(skyColor);
  scene.fog = new THREE.FogExp2(skyColor, 0.0046);

  const grassMat = new THREE.MeshStandardMaterial({
    map: getGrassTexture(ZONE_GRASS[levelDef.zone]),
    roughness: 0.78,
  });
  const grassRimMat = new THREE.MeshStandardMaterial({
    map: getGrassRimTexture(ZONE_GRASS[levelDef.zone]),
    roughness: 0.8,
  });
  const cliffMat = new THREE.MeshStandardMaterial({
    map: getCliffTexture(),
    emissive: 0x452d1a,
    emissiveIntensity: 0.32,
    roughness: 0.85,
  });

  const mainR = levelDef.islandRadius;

  // Main floating green island with scalloped grass rim & warm tapering rocky underside
  const mainTop = new THREE.Mesh(
    new THREE.CylinderGeometry(mainR, mainR * 0.96, 1.8, 36),
    [grassRimMat, grassMat, cliffMat],
  );
  mainTop.position.y = -0.9;
  mainTop.receiveShadow = true;
  const mainCliff = new THREE.Mesh(new THREE.ConeGeometry(mainR * 0.95, 16, 24), cliffMat);
  mainCliff.rotation.x = Math.PI;
  mainCliff.position.y = -9.8;
  group.add(mainTop, mainCliff);
  platforms.push({ x: 0, z: 0, topY: 0, radius: mainR });

  // Glowing blue Sky-Sea ocean floor far beneath + floating sky-water ribbons!
  const skyWaterTex = getSkyWaterTexture();
  const skyOcean = new THREE.Mesh(
    new THREE.CircleGeometry(240, 40),
    new THREE.MeshStandardMaterial({
      map: skyWaterTex,
      emissive: 0x0b72cc,
      emissiveIntensity: 0.35,
      roughness: 0.25,
      transparent: true,
      opacity: 0.88,
    }),
  );
  skyOcean.rotation.x = -Math.PI / 2;
  skyOcean.position.y = -16;
  group.add(skyOcean);

  // Waterfall cliff + basin at north side of main island, WITH hidden Waterfall Cave behind!
  const wfZ = -mainR + 4.5;
  const cliffWallY = 12.5;
  const cliffLeft = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 5.8, cliffWallY, 12), cliffMat);
  cliffLeft.position.set(-6.6, cliffWallY / 2 - 0.5, wfZ - 2.2);
  cliffLeft.castShadow = true;
  cliffLeft.receiveShadow = true;
  const cliffRight = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 5.8, cliffWallY, 12), cliffMat);
  cliffRight.position.set(6.6, cliffWallY / 2 - 0.5, wfZ - 2.2);
  cliffRight.castShadow = true;
  cliffRight.receiveShadow = true;
  const cliffBridge = new THREE.Mesh(new THREE.BoxGeometry(19, 3.6, 7.6), cliffMat);
  cliffBridge.position.set(0, cliffWallY - 1.2, wfZ - 2.8);
  cliffBridge.castShadow = true;
  const cliffCapGrass = new THREE.Mesh(new THREE.BoxGeometry(19.6, 1.0, 8.2), grassMat);
  cliffCapGrass.position.set(0, cliffWallY + 0.7, wfZ - 2.8);
  cliffCapGrass.receiveShadow = true;
  group.add(cliffLeft, cliffRight, cliffBridge, cliffCapGrass);

  // Back wall of cave (leaves a wide 8-unit secret grotto BEHIND the waterfall curtain!)
  const caveBack = new THREE.Mesh(new THREE.BoxGeometry(16, 11, 2.4), cliffMat);
  caveBack.position.set(0, 5.2, wfZ - 8.2);
  const caveFloor = new THREE.Mesh(
    new THREE.CylinderGeometry(6.8, 6.4, 1.4, 18),
    new THREE.MeshStandardMaterial({ color: 0x3ab9ff, emissive: 0x105599, emissiveIntensity: 0.35, roughness: 0.3 }),
  );
  caveFloor.position.set(0, -0.7, wfZ - 4.2);
  caveFloor.receiveShadow = true;
  group.add(caveBack, caveFloor);
  platforms.push({ x: 0, z: wfZ - 4.2, topY: 0, radius: 6.8 });

  // Glowing crystals inside the Waterfall Cave so players see a hint of magic through the water!
  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0x7dffea,
    emissive: 0x26d9ff,
    emissiveIntensity: 0.65,
    roughness: 0.15,
  });
  for (const sx of [-3.4, 3.4]) {
    const crys = new THREE.Mesh(new THREE.OctahedronGeometry(1.1, 0), crystalMat);
    crys.position.set(sx, 1.4, wfZ - 5.2);
    group.add(crys);
  }

  // Animated Waterfall Curtain (walk-through!) & glowing Splash Basin
  const wfTex = getWaterfallTexture();
  const wfCurtain = new THREE.Mesh(
    new THREE.PlaneGeometry(7.2, 12.6),
    new THREE.MeshBasicMaterial({
      map: wfTex,
      transparent: true,
      opacity: 0.74,
      side: THREE.DoubleSide,
    }),
  );
  wfCurtain.position.set(0, 6.2, wfZ + 0.5);
  group.add(wfCurtain);

  const basin = new THREE.Mesh(
    new THREE.CylinderGeometry(6.2, 5.8, 0.22, 22),
    new THREE.MeshStandardMaterial({
      color: 0x4de2ff,
      emissive: 0x1aa4ff,
      emissiveIntensity: 0.4,
      transparent: true,
      opacity: 0.85,
      roughness: 0.15,
    }),
  );
  basin.position.set(0, 0.06, wfZ + 3.8);
  group.add(basin);

  // Waterfall Cave Secret Marker
  const caveChest = createSecretChest();
  caveChest.position.set(0, 0, wfZ - 5.0);
  group.add(caveChest);
  secrets.push({
    id: 'waterfall_cave',
    label: 'Hidden Waterfall Grotto',
    position: new THREE.Vector3(0, 0.5, wfZ - 4.8),
    radius: 4.5,
    discovered: false,
    chestMesh: caveChest,
  });

  // Elevated Terraces & Stepping Platforms around the island
  const addPlatform = (x: number, y: number, z: number, r: number, isSecretLedge = false) => {
    const top = new THREE.Mesh(
      new THREE.CylinderGeometry(r, r * 0.92, 1.35, 22),
      [grassRimMat, grassMat, cliffMat],
    );
    top.position.set(x, y - 0.675, z);
    top.receiveShadow = true;
    top.castShadow = true;
    const under = new THREE.Mesh(new THREE.ConeGeometry(r * 0.88, Math.max(2.6, r * 0.95), 14), cliffMat);
    under.rotation.x = Math.PI;
    under.position.set(x, y - 1.35 - Math.max(1.3, r * 0.475), z);
    group.add(top, under);
    platforms.push({ x, z, topY: y, radius: r, isSecretLedge });
  };

  // Bubble Geyser Launchers (super fun bouncy verticality!)
  const addGeyser = (x: number, y: number, z: number, boostY: number) => {
    const pad = new THREE.Group();
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.45, 0.22, 10, 20),
      new THREE.MeshStandardMaterial({ color: 0x5cecff, emissive: 0x1ab2ff, emissiveIntensity: 0.6 }),
    );
    ring.rotation.x = Math.PI / 2;
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(1.25, 1.25, 0.2, 16),
      new THREE.MeshBasicMaterial({ color: 0xb8f7ff, transparent: true, opacity: 0.78 }),
    );
    const bubble1 = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xd9fbff, transparent: true, opacity: 0.65, roughness: 0.1 }),
    );
    bubble1.position.y = 1.2;
    bubble1.name = 'geyserBubble';
    pad.add(ring, core, bubble1);
    pad.position.set(x, y + 0.12, z);
    group.add(pad);
    geysers.push({ x, y, z, radius: 1.9, boostY, mesh: pad });
  };

  // Place level-specific grassy platforms along east/west flanks (keeping spawn & waterfall sightline clear!)
  const pCount = levelDef.platformCount;
  for (let i = 0; i < pCount; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const angle = side === 1
      ? -0.25 + (Math.floor(i / 2) * 0.62)
      : Math.PI + 0.25 - (Math.floor(i / 2) * 0.62);
    const dist = mainR * (levelDef.bossId ? 0.78 : 0.64 + rand() * 0.16);
    const px = Math.cos(angle) * dist;
    const pz = Math.sin(angle) * dist;
    if (Math.hypot(px, pz - mainR * 0.62) < 9.5) continue;
    const py = 2.2 + (i % 3) * 1.25;
    const pr = levelDef.bossId ? 4.2 : 4.1 + rand() * 1.6;
    addPlatform(px, py, pz, pr);
    if (i === 0) {
      addGeyser(px * 0.66, 0, pz * 0.66, 15.5);
    }
  }

  // High Secret Floating Sky-Coral Island (east side, reached by Bubble Geyser!)
  const secretAngle = -0.38;
  const secretDist = mainR + 5.5;
  const secX = Math.cos(secretAngle) * secretDist;
  const secZ = Math.sin(secretAngle) * secretDist;
  const secY = 6.2;
  addPlatform(secX, secY, secZ, 6.4, true);
  // Stepping stone + geyser leading right up to the secret coral island!
  const geyserX = Math.cos(secretAngle) * (mainR - 4.2);
  const geyserZ = Math.sin(secretAngle) * (mainR - 4.2);
  addGeyser(geyserX, 0, geyserZ, 17.5);

  const ledgeCoral = createCoralCluster(0xff5ca8, 1.8);
  ledgeCoral.position.set(secX + 2.5, secY, secZ - 1.8);
  group.add(ledgeCoral);

  const coralChest = createSecretChest();
  coralChest.position.set(secX, secY, secZ);
  group.add(coralChest);
  secrets.push({
    id: 'coral_ledge',
    label: 'Floating Sky-Coral Ledge',
    position: new THREE.Vector3(secX, secY + 0.5, secZ),
    radius: 5.2,
    discovered: false,
    chestMesh: coralChest,
  });

  // Decorative perimeter coral, swaying kelp, rocks, camp tents & watchtower (matching key art!)
  const kelpList: THREE.Group[] = [];
  const coralPalette = [0xff5ca8, 0xff8c42, 0xffe03d, 0x5cecff, 0x7dff4d];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    if (Math.abs(Math.sin(a) + 1) < 0.25) continue; // Keep waterfall open
    const dist = mainR - 2.6 - rand() * 2.2;
    const x = Math.cos(a) * dist;
    const z = Math.sin(a) * dist;
    if (i % 2 === 0) {
      const coral = createCoralCluster(coralPalette[i % coralPalette.length], 0.9 + rand() * 0.7);
      coral.position.set(x, 0, z);
      group.add(coral);
    } else {
      const kelp = createKelpStalk(2.8 + rand() * 2.2, i % 3 === 0 ? 0x2fd46a : 0x45e891);
      kelp.position.set(x, 0, z);
      kelp.userData.phase = rand() * Math.PI * 2;
      group.add(kelp);
      kelpList.push(kelp);
    }
  }

  // Camp Tent & Journalist Watchtower on scenic background island (from cover art!)
  const towerX = -mainR - 14;
  const towerZ = -8;
  const bgIsle = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 6.5, 2.2, 16), grassMat);
  bgIsle.position.set(towerX, 3.5, towerZ);
  const bgUnder = new THREE.Mesh(new THREE.ConeGeometry(7, 11, 12), cliffMat);
  bgUnder.rotation.x = Math.PI;
  bgUnder.position.set(towerX, -3.1, towerZ);
  const towerLegs = new THREE.Mesh(
    new THREE.CylinderGeometry(1.1, 1.8, 7.5, 4),
    new THREE.MeshStandardMaterial({ color: 0x8c5a32, roughness: 0.85 }),
  );
  towerLegs.position.set(towerX, 8.2, towerZ);
  const towerCabin = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 2.2, 3.2),
    new THREE.MeshStandardMaterial({ color: 0xc28b52, roughness: 0.75 }),
  );
  towerCabin.position.set(towerX, 12.5, towerZ);
  const towerRoof = new THREE.Mesh(
    new THREE.ConeGeometry(2.8, 1.8, 4),
    new THREE.MeshStandardMaterial({ color: 0xd64545, roughness: 0.65 }),
  );
  towerRoof.rotation.y = Math.PI / 4;
  towerRoof.position.set(towerX, 14.5, towerZ);
  group.add(bgIsle, bgUnder, towerLegs, towerCabin, towerRoof);

  // Cute explorer camp tent near spawn on main island
  const tent = new THREE.Mesh(
    new THREE.ConeGeometry(2.2, 2.3, 4),
    new THREE.MeshStandardMaterial({ color: 0xf4c44e, roughness: 0.75 }),
  );
  tent.rotation.y = Math.PI / 4;
  tent.position.set(-mainR * 0.56, 1.1, mainR * 0.48);
  tent.castShadow = true;
  group.add(tent);
  obstacles.push({ x: -mainR * 0.56, z: mainR * 0.48, radius: 1.9, height: 2.3 });

  // A couple of smooth cartoon rocks on arena floor (useful cover / bonk pillars!)
  const rockCount = levelDef.bossId ? 3 : 4;
  for (let i = 0; i < rockCount; i++) {
    const a = (i / rockCount) * Math.PI * 2 + 0.7;
    const dist = mainR * (levelDef.bossId ? 0.55 : 0.42);
    const rx = Math.cos(a) * dist;
    const rz = Math.sin(a) * dist;
    const r = 1.45 + (i % 2) * 0.4;
    const rock = new THREE.Mesh(
      new THREE.DodecahedronGeometry(r, 0),
      new THREE.MeshStandardMaterial({ color: 0x8e9da8, roughness: 0.8 }),
    );
    rock.position.set(rx, r * 0.65, rz);
    rock.castShadow = true;
    rock.receiveShadow = true;
    group.add(rock);
    obstacles.push({ x: rx, z: rz, radius: r * 0.9, height: r * 1.3 });
  }

  // Drifting Sky-Ocean Clouds & Floating Sky-Water Ribbons + Distant Coral Islets!
  const clouds: THREE.Group[] = [];
  for (let i = 0; i < 14; i++) {
    const c = createCloudPuff(1.2 + rand() * 1.4);
    const a = (i / 14) * Math.PI * 2;
    const d = mainR + 22 + rand() * 48;
    c.position.set(Math.cos(a) * d, -4 + rand() * 34, Math.sin(a) * d);
    c.userData.baseAngle = a;
    c.userData.dist = d;
    c.userData.speed = 0.012 + rand() * 0.015;
    group.add(c);
    clouds.push(c);
  }

  // Dreamy glowing floating sky-water ribbon rings curving through the sky!
  const ribbons: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const ribbon = new THREE.Mesh(
      new THREE.TorusGeometry(mainR + 18 + i * 11, 0.75, 8, 48, Math.PI * 1.15),
      new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0x8beeff : 0x52c8ff,
        transparent: true,
        opacity: 0.45,
      }),
    );
    ribbon.rotation.x = Math.PI / 2 + (i - 1) * 0.16;
    ribbon.rotation.z = i * 2.1;
    ribbon.position.y = 7 + i * 6;
    group.add(ribbon);
    ribbons.push(ribbon);
  }

  // Distant floating coral islands for epic sense of depth
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.5;
    const d = mainR + 34 + (i % 2) * 18;
    const fx = Math.cos(a) * d;
    const fy = 4 + (i % 3) * 7;
    const fz = Math.sin(a) * d;
    const miniTop = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 4.2, 1.5, 12), grassMat);
    miniTop.position.set(fx, fy, fz);
    const miniBot = new THREE.Mesh(new THREE.ConeGeometry(4.2, 7.5, 10), cliffMat);
    miniBot.rotation.x = Math.PI;
    miniBot.position.set(fx, fy - 4.5, fz);
    const miniCoral = createCoralCluster(coralPalette[i % coralPalette.length], 1.6);
    miniCoral.position.set(fx, fy + 0.7, fz);
    group.add(miniTop, miniBot, miniCoral);
  }

  scene.add(group);

  const spawnPos = new THREE.Vector3(0, 0, mainR * 0.62);
  const checkpointPos = new THREE.Vector3(mainR * 0.45, 0, mainR * 0.18);
  const bossSpawnPos = new THREE.Vector3(0, 0, -4);
  const journalistPos = new THREE.Vector3(0, 0, wfZ + 8.5);

  const getGroundHeight = (x: number, z: number, currentY: number): number => {
    let best = -999;
    for (const p of platforms) {
      const dx = x - p.x;
      const dz = z - p.z;
      if (dx * dx + dz * dz <= p.radius * p.radius) {
        // Allow stepping onto platforms slightly above feet or falling onto them
        if (p.topY <= currentY + 1.35 && p.topY > best) {
          best = p.topY;
        }
      }
    }
    return best;
  };

  const update = (dt: number, elapsed: number) => {
    wfTex.offset.y += dt * 1.45;
    skyWaterTex.offset.x += dt * 0.03;
    skyWaterTex.offset.y += dt * 0.02;

    for (const k of kelpList) {
      k.rotation.z = Math.sin(elapsed * 2.0 + (k.userData.phase as number)) * 0.14;
    }
    for (const c of clouds) {
      const a = (c.userData.baseAngle as number) + elapsed * (c.userData.speed as number);
      const d = c.userData.dist as number;
      c.position.x = Math.cos(a) * d;
      c.position.z = Math.sin(a) * d;
    }
    ribbons.forEach((r, idx) => {
      r.rotation.z += dt * (idx % 2 === 0 ? 0.08 : -0.06);
    });
    for (const g of geysers) {
      const bub = g.mesh.getObjectByName('geyserBubble');
      if (bub) {
        bub.position.y = 0.6 + ((elapsed * 1.8) % 2.2);
        const s = 0.75 + Math.sin(elapsed * 4) * 0.2;
        bub.scale.setScalar(s);
      }
    }
    for (const s of secrets) {
      const gem = s.chestMesh.getObjectByName('secretGem');
      if (gem) {
        gem.rotation.y += dt * 2.4;
        gem.position.y = 1.25 + Math.sin(elapsed * 3.2) * 0.16;
      }
    }
  };

  const dispose = () => {
    scene.remove(group);
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
  };

  return {
    group,
    platforms,
    obstacles,
    geysers,
    secrets,
    checkpointPos,
    spawnPos,
    bossSpawnPos,
    journalistPos,
    mainRadius: mainR,
    update,
    getGroundHeight,
    dispose,
  };
}
