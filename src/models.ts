import * as THREE from 'three';
import { BossId, BugsnakId, PetSpeciesId, SkinDefinition } from './types';
import {
  getCakeTexture,
  getCandleStripeTexture,
  getCinnamonTexture,
  getPizzaTexture,
  getStrawberryTexture,
  getSushiCapTexture,
  getSushiSideTexture,
  getWatermelonTexture,
} from './textures';

function makeGooglyEye(radius = 0.16): THREE.Group {
  const g = new THREE.Group();
  const white = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 12, 12),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25 }),
  );
  const pupil = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 0.54, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0x16161d, roughness: 0.15 }),
  );
  pupil.position.set(0, 0, radius * 0.65);
  const glint = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 0.2, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
  );
  glint.position.set(radius * 0.22, radius * 0.22, radius * 1.05);
  g.add(white, pupil, glint);
  return g;
}

export interface GrumpusRig {
  root: THREE.Group;
  body: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  heldTrap: THREE.Group;
  hatAnchor: THREE.Group;
  furMats: THREE.MeshStandardMaterial[];
  vestMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial;
}

export function createSnackTrapMesh(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const wireMat = new THREE.MeshStandardMaterial({ color: 0x566b7d, metalness: 0.45, roughness: 0.35 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xf7b731, roughness: 0.35, metalness: 0.2 });
  const netMat = new THREE.MeshStandardMaterial({
    color: 0xdff7ff,
    transparent: true,
    opacity: 0.42,
    roughness: 0.2,
    side: THREE.DoubleSide,
  });
  const plungerMat = new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.32 });

  // Circular base rim & dome net cage
  const baseRing = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.075, 10, 24), rimMat);
  baseRing.rotation.x = Math.PI / 2;
  baseRing.position.y = 0.08;
  g.add(baseRing);

  const midRing = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.045, 8, 20), wireMat);
  midRing.rotation.x = Math.PI / 2;
  midRing.position.y = 0.56;
  g.add(midRing);

  // Translucent cylindrical/dome net body
  const netDome = new THREE.Mesh(
    new THREE.CylinderGeometry(0.46, 0.66, 0.85, 14, 1, true),
    netMat,
  );
  netDome.position.y = 0.5;
  g.add(netDome);

  // Cage ribs
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 6), wireMat);
    rib.position.set(Math.cos(a) * 0.56, 0.5, Math.sin(a) * 0.56);
    rib.rotation.z = Math.cos(a) * 0.2;
    rib.rotation.x = -Math.sin(a) * 0.2;
    g.add(rib);
  }

  // Top cap + spring coil + bright red plunger (matches cover art!)
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.48, 0.12, 16), rimMat);
  cap.position.y = 0.94;
  g.add(cap);

  const plungerGroup = new THREE.Group();
  plungerGroup.name = 'plunger';
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.55, 8), wireMat);
  shaft.position.y = 1.2;
  plungerGroup.add(shaft);

  for (let i = 0; i < 3; i++) {
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.028, 6, 12), wireMat);
    coil.rotation.x = Math.PI / 2;
    coil.position.y = 1.05 + i * 0.12;
    plungerGroup.add(coil);
  }

  const cup = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),
    plungerMat,
  );
  cup.rotation.x = Math.PI;
  cup.position.y = 1.6;
  plungerGroup.add(cup);

  const cupRim = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.05, 8, 16), plungerMat);
  cupRim.rotation.x = Math.PI / 2;
  cupRim.position.y = 1.54;
  plungerGroup.add(cupRim);

  g.add(plungerGroup);
  g.scale.setScalar(scale);
  return g;
}

export function createGrumpus(skin: SkinDefinition): GrumpusRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const furMat = new THREE.MeshStandardMaterial({ color: skin.furColor, roughness: 0.72 });
  const snoutMat = new THREE.MeshStandardMaterial({ color: 0xffb259, roughness: 0.65 });
  const vestMat = new THREE.MeshStandardMaterial({ color: skin.vestColor, roughness: 0.75 });
  const accentMat = new THREE.MeshStandardMaterial({ color: skin.accentColor, roughness: 0.45 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x26242b, roughness: 0.5 });

  // Torso (fuzzy round cartoon Grumpus pear shape!)
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.56, 0.52, 10, 16), furMat);
  torso.position.y = 1.15;
  torso.castShadow = true;
  body.add(torso);

  // Explorer journalist vest
  const vest = new THREE.Mesh(new THREE.CylinderGeometry(0.57, 0.6, 0.68, 14), vestMat);
  vest.position.y = 1.08;
  vest.castShadow = true;
  body.add(vest);

  // Camera around neck
  const camBody = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.19, 0.16), darkMat);
  camBody.position.set(0, 1.18, 0.6);
  const camLens = new THREE.Mesh(
    new THREE.CylinderGeometry(0.065, 0.065, 0.1, 10),
    new THREE.MeshStandardMaterial({ color: 0x89d6ff, metalness: 0.7, roughness: 0.2 }),
  );
  camLens.rotation.x = Math.PI / 2;
  camLens.position.set(0, 1.18, 0.69);
  body.add(camBody, camLens);

  // Press badge on vest
  const badge = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.17, 0.04), accentMat);
  badge.position.set(0.26, 1.16, 0.57);
  body.add(badge);

  // Explorer backpack with bedroll on top
  const pack = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.72, 0.36),
    new THREE.MeshStandardMaterial({ color: 0x8f663c, roughness: 0.8 }),
  );
  pack.position.set(0, 1.16, -0.58);
  pack.castShadow = true;
  const bedroll = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.16, 0.74, 10),
    new THREE.MeshStandardMaterial({ color: 0xe8d9b8, roughness: 0.75 }),
  );
  bedroll.rotation.z = Math.PI / 2;
  bedroll.position.set(0, 1.56, -0.58);
  body.add(pack, bedroll);

  // Head + fuzzy tuft
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.54, 16, 14), furMat);
  head.position.set(0, 1.88, 0.04);
  head.scale.set(1.06, 0.96, 1.0);
  head.castShadow = true;
  body.add(head);

  // Cute fuzzy hair tufts
  for (let i = -1; i <= 1; i++) {
    const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.24, 6), furMat);
    tuft.position.set(i * 0.12, 2.4, 0.04);
    tuft.rotation.z = -i * 0.28;
    body.add(tuft);
  }

  // Big googly cartoon eyes
  const eyeL = makeGooglyEye(0.155);
  eyeL.position.set(-0.2, 2.02, 0.45);
  const eyeR = makeGooglyEye(0.155);
  eyeR.position.set(0.2, 2.02, 0.45);
  body.add(eyeL, eyeR);

  // Fuzzy nose & mustache + smiling mouth with tiny fangs
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), darkMat);
  nose.scale.set(1.3, 0.85, 1);
  nose.position.set(0, 1.88, 0.56);
  const stacheL = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), snoutMat);
  stacheL.scale.set(1.4, 0.65, 0.8);
  stacheL.position.set(-0.14, 1.8, 0.53);
  const stacheR = stacheL.clone();
  stacheR.position.x = 0.14;
  body.add(nose, stacheL, stacheR);

  const mouth = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0x8a1c2b, roughness: 0.6 }),
  );
  mouth.scale.set(1.4, 0.65, 0.5);
  mouth.position.set(0, 1.66, 0.5);
  body.add(mouth);

  const toothL = new THREE.Mesh(
    new THREE.ConeGeometry(0.045, 0.11, 6),
    new THREE.MeshStandardMaterial({ color: 0xffffff }),
  );
  toothL.position.set(-0.13, 1.67, 0.56);
  const toothR = toothL.clone();
  toothR.position.x = 0.13;
  body.add(toothL, toothR);

  // Legs
  const leftLeg = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.4, 8, 10), furMat);
  leftLeg.position.set(-0.25, 0.36, 0);
  leftLeg.castShadow = true;
  const rightLeg = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.4, 8, 10), furMat);
  rightLeg.position.set(0.25, 0.36, 0);
  rightLeg.castShadow = true;
  body.add(leftLeg, rightLeg);

  // Arms
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.62, 1.38, 0);
  const armMeshL = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.42, 8, 10), furMat);
  armMeshL.position.y = -0.22;
  armMeshL.rotation.z = 0.25;
  leftArm.add(armMeshL);
  body.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.62, 1.38, 0);
  const armMeshR = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.42, 8, 10), furMat);
  armMeshR.position.y = -0.22;
  armMeshR.rotation.z = -0.25;
  rightArm.add(armMeshR);

  // Held Snack Trap in right hand
  const heldTrap = createSnackTrapMesh(0.55);
  heldTrap.position.set(0.18, -0.35, 0.45);
  heldTrap.rotation.x = 0.65;
  rightArm.add(heldTrap);
  body.add(rightArm);

  // Hat anchor
  const hatAnchor = new THREE.Group();
  hatAnchor.position.set(0, 2.38, 0.04);
  body.add(hatAnchor);

  const rig: GrumpusRig = {
    root,
    body,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    heldTrap,
    hatAnchor,
    furMats: [furMat],
    vestMat,
    accentMat,
  };
  applyGrumpusSkin(rig, skin);
  return rig;
}

export function applyGrumpusSkin(rig: GrumpusRig, skin: SkinDefinition): void {
  for (const m of rig.furMats) m.color.setHex(skin.furColor);
  rig.vestMat.color.setHex(skin.vestColor);
  rig.accentMat.color.setHex(skin.accentColor);

  while (rig.hatAnchor.children.length > 0) {
    rig.hatAnchor.remove(rig.hatAnchor.children[0]);
  }

  const hatMat = new THREE.MeshStandardMaterial({ color: skin.accentColor, roughness: 0.45 });
  const trimMat = new THREE.MeshStandardMaterial({ color: skin.vestColor, roughness: 0.5 });

  if (skin.hat === 'cap') {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.45, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), trimMat);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.48, 0.06, 14), hatMat);
    brim.position.set(0, 0.03, 0.18);
    rig.hatAnchor.add(dome, brim);
  } else if (skin.hat === 'safari') {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.68, 0.07, 16), trimMat);
    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), trimMat);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.44, 0.12, 16), hatMat);
    band.position.y = 0.08;
    rig.hatAnchor.add(brim, crown, band);
  } else if (skin.hat === 'melon') {
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.48, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshStandardMaterial({ map: getWatermelonTexture(), roughness: 0.4 }),
    );
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.34, 6), new THREE.MeshStandardMaterial({ color: 0x3bb83b }));
    leaf.position.y = 0.52;
    rig.hatAnchor.add(dome, leaf);
  } else if (skin.hat === 'headband') {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.08, 8, 18), hatMat);
    band.rotation.x = Math.PI / 2;
    band.position.y = -0.18;
    const emblem = new THREE.Mesh(new THREE.CircleGeometry(0.14, 12), new THREE.MeshStandardMaterial({ color: 0xffffff }));
    emblem.position.set(0, -0.18, 0.54);
    rig.hatAnchor.add(band, emblem);
  } else if (skin.hat === 'chef') {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 }));
    puff.position.y = 0.32;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.42, 0.28, 14), new THREE.MeshStandardMaterial({ color: 0xffffff }));
    base.position.y = 0.1;
    const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.3, 8), hatMat);
    candle.position.y = 0.72;
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.18, 8), new THREE.MeshBasicMaterial({ color: 0xffe03d }));
    flame.position.y = 0.94;
    rig.hatAnchor.add(base, puff, candle, flame);
  } else if (skin.hat === 'crystal') {
    for (let i = 0; i < 4; i++) {
      const c = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.18, 0),
        new THREE.MeshStandardMaterial({ color: 0x6ef7ff, emissive: 0x1a90ff, emissiveIntensity: 0.45, roughness: 0.15 }),
      );
      const a = (i / 4) * Math.PI * 2;
      c.position.set(Math.cos(a) * 0.24, 0.16 + (i % 2) * 0.1, Math.sin(a) * 0.24);
      rig.hatAnchor.add(c);
    }
  } else if (skin.hat === 'crown') {
    const gold = new THREE.MeshStandardMaterial({ color: 0xffd700, metalness: 0.55, roughness: 0.25 });
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.36, 0.24, 12), gold);
    ring.position.y = 0.12;
    rig.hatAnchor.add(ring);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.26, 6), gold);
      spike.position.set(Math.cos(a) * 0.34, 0.34, Math.sin(a) * 0.34);
      rig.hatAnchor.add(spike);
    }
  }
}

export function createBugsnakMesh(speciesId: BugsnakId | BossId, miniScale = 1): THREE.Group {
  if (speciesId === 'mama_melon') return createMamaMelonMesh(miniScale * 0.22);
  if (speciesId === 'mega_maki') return createMegaMakiMini(miniScale);
  if (speciesId === 'daddy_cakelegs') return createDaddyCakelegsMesh(miniScale * 0.22);
  if (speciesId === 'mothza_supreme') return createMothzaSupremeMesh(miniScale * 0.22);

  const g = new THREE.Group();

  const addLegs = (count: number, radius: number, color: number, len = 0.28) => {
    const legMat = new THREE.MeshStandardMaterial({ color, roughness: 0.55 });
    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const row = Math.floor(i / 2) - (count / 4 - 0.5);
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, len, 4, 6), legMat);
      leg.position.set(side * radius, len * 0.65, row * 0.34);
      leg.rotation.z = side * 0.35;
      leg.name = `leg_${i}`;
      g.add(leg);
    }
  };

  if (speciesId === 'strabby' || speciesId === 'golden_strabby') {
    const isGold = speciesId === 'golden_strabby';
    const bodyMat = isGold
      ? new THREE.MeshStandardMaterial({ color: 0xffd700, emissive: 0xaa6c00, emissiveIntensity: 0.35, metalness: 0.5, roughness: 0.22 })
      : new THREE.MeshStandardMaterial({ map: getStrawberryTexture(), roughness: 0.45 });
    const berry = new THREE.Mesh(new THREE.ConeGeometry(0.52, 0.92, 14), bodyMat);
    berry.rotation.x = Math.PI;
    berry.position.y = 0.62;
    berry.castShadow = true;
    g.add(berry);

    const leafMat = new THREE.MeshStandardMaterial({ color: isGold ? 0x7dff4d : 0x3bc93b, roughness: 0.5 });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.36, 5), leafMat);
      leaf.position.set(Math.cos(a) * 0.2, 1.08, Math.sin(a) * 0.2);
      leaf.rotation.z = -Math.cos(a) * 1.1;
      leaf.rotation.x = Math.sin(a) * 1.1;
      g.add(leaf);
    }
    const eyeL = makeGooglyEye(0.13);
    eyeL.position.set(-0.18, 0.72, 0.42);
    const eyeR = makeGooglyEye(0.13);
    eyeR.position.set(0.18, 0.72, 0.42);
    g.add(eyeL, eyeR);
    addLegs(4, 0.35, 0x2e8b37, 0.22);
  } else if (speciesId === 'peelbug') {
    const mat = new THREE.MeshStandardMaterial({ color: 0xff9224, roughness: 0.4 });
    const inner = new THREE.MeshStandardMaterial({ color: 0xffe49c, roughness: 0.5 });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.62, 8, 12), mat);
    body.rotation.x = Math.PI / 2;
    body.position.y = 0.46;
    body.castShadow = true;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.85), inner);
    stripe.position.set(0, 0.64, 0);
    g.add(body, stripe);
    const eyeL = makeGooglyEye(0.12);
    eyeL.position.set(-0.16, 0.58, 0.55);
    const eyeR = makeGooglyEye(0.12);
    eyeR.position.set(0.16, 0.58, 0.55);
    g.add(eyeL, eyeR);
    addLegs(6, 0.38, 0xd46a18, 0.22);
  } else if (speciesId === 'applecrab') {
    const flesh = new THREE.MeshStandardMaterial({ color: 0xfff0c2, roughness: 0.45 });
    const skin = new THREE.MeshStandardMaterial({ color: 0xe63b3b, roughness: 0.35 });
    for (const s of [-1, 1]) {
      const slice = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.2, 12, 1, false, 0, Math.PI), flesh);
      slice.rotation.z = s * 0.4;
      slice.position.set(s * 0.25, 0.58, 0);
      slice.castShadow = true;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.39, 0.06, 6, 12, Math.PI), skin);
      rim.rotation.y = Math.PI / 2;
      rim.position.set(s * 0.28, 0.58, 0);
      g.add(slice, rim);
    }
    const eyeL = makeGooglyEye(0.12);
    eyeL.position.set(-0.15, 0.72, 0.25);
    const eyeR = makeGooglyEye(0.12);
    eyeR.position.set(0.15, 0.72, 0.25);
    g.add(eyeL, eyeR);
    addLegs(4, 0.44, 0x99582a, 0.26);
  } else if (speciesId === 'bunger' || speciesId === 'diamond_bunger') {
    const crystal = speciesId === 'diamond_bunger';
    const bunMat = crystal
      ? new THREE.MeshStandardMaterial({ color: 0x5cecff, emissive: 0x1680c4, emissiveIntensity: 0.4, metalness: 0.4, roughness: 0.15 })
      : new THREE.MeshStandardMaterial({ color: 0xe89b3c, roughness: 0.55 });
    const pattyMat = new THREE.MeshStandardMaterial({ color: crystal ? 0xff4dc4 : 0x6b361a, roughness: 0.7 });
    const cheeseMat = new THREE.MeshStandardMaterial({ color: 0xffd733, roughness: 0.4 });
    const lettuceMat = new THREE.MeshStandardMaterial({ color: 0x5be349, roughness: 0.5 });

    const botBun = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.52, 0.22, 14), bunMat);
    botBun.position.y = 0.42;
    const patty = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.2, 14), pattyMat);
    patty.position.y = 0.62;
    const cheese = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.08, 0.92), cheeseMat);
    cheese.rotation.y = Math.PI / 4;
    cheese.position.y = 0.74;
    const lettuce = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.12, 6, 12), lettuceMat);
    lettuce.rotation.x = Math.PI / 2;
    lettuce.position.y = 0.82;
    const topBun = new THREE.Mesh(new THREE.SphereGeometry(0.58, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), bunMat);
    topBun.position.y = 0.84;
    topBun.castShadow = true;
    g.add(botBun, patty, cheese, lettuce, topBun);

    const eyeL = makeGooglyEye(0.14);
    eyeL.position.set(-0.2, 1.06, 0.45);
    const eyeR = makeGooglyEye(0.14);
    eyeR.position.set(0.2, 1.06, 0.45);
    g.add(eyeL, eyeR);
    addLegs(4, 0.44, 0xffd94a, 0.34);
  } else if (speciesId === 'cinnasnail') {
    const shell = new THREE.Mesh(
      new THREE.CylinderGeometry(0.48, 0.48, 0.44, 16),
      new THREE.MeshStandardMaterial({ map: getCinnamonTexture(), roughness: 0.5 }),
    );
    shell.rotation.z = Math.PI / 2;
    shell.position.set(0, 0.62, -0.1);
    shell.castShadow = true;
    const foot = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.24, 0.65, 8, 10),
      new THREE.MeshStandardMaterial({ color: 0xfff1dc, roughness: 0.4 }),
    );
    foot.rotation.x = Math.PI / 2;
    foot.position.set(0, 0.25, 0.12);
    g.add(shell, foot);
    for (const s of [-1, 1]) {
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.32, 6), new THREE.MeshStandardMaterial({ color: 0xffe5c2 }));
      stalk.position.set(s * 0.15, 0.52, 0.5);
      const eye = makeGooglyEye(0.11);
      eye.position.set(s * 0.15, 0.72, 0.54);
      g.add(stalk, eye);
    }
  } else if (speciesId === 'fryder') {
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.52, 0.52),
      new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.4 }),
    );
    box.position.y = 0.64;
    box.castShadow = true;
    g.add(box);
    const fryMat = new THREE.MeshStandardMaterial({ color: 0xffd43b, roughness: 0.45 });
    for (let i = -2; i <= 2; i++) {
      const fry = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.45, 0.1), fryMat);
      fry.position.set(i * 0.12, 1.0, (i % 2) * 0.08);
      fry.rotation.z = i * 0.1;
      g.add(fry);
    }
    const eyeL = makeGooglyEye(0.13);
    eyeL.position.set(-0.18, 0.72, 0.3);
    const eyeR = makeGooglyEye(0.13);
    eyeR.position.set(0.18, 0.72, 0.3);
    g.add(eyeL, eyeR);
    addLegs(6, 0.52, 0xffcc29, 0.42);
  } else if (speciesId === 'shishkabug') {
    const stick = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.04, 1.85, 8),
      new THREE.MeshStandardMaterial({ color: 0xd9a76c }),
    );
    stick.rotation.x = Math.PI / 2;
    stick.position.y = 0.58;
    g.add(stick);
    const pieces = [
      { z: -0.5, c: 0x4cd94c, r: 0.32 },
      { z: -0.1, c: 0xc94f2c, r: 0.36 },
      { z: 0.28, c: 0xffe03d, r: 0.33 },
      { z: 0.62, c: 0xff3b4e, r: 0.34 },
    ];
    for (const p of pieces) {
      const chunk = new THREE.Mesh(
        new THREE.BoxGeometry(p.r * 1.6, p.r * 1.5, 0.34),
        new THREE.MeshStandardMaterial({ color: p.c, roughness: 0.45 }),
      );
      chunk.position.set(0, 0.58, p.z);
      chunk.castShadow = true;
      g.add(chunk);
    }
    const eyeL = makeGooglyEye(0.12);
    eyeL.position.set(-0.16, 0.72, 0.8);
    const eyeR = makeGooglyEye(0.12);
    eyeR.position.set(0.16, 0.72, 0.8);
    g.add(eyeL, eyeR);
    addLegs(6, 0.36, 0x6b3a1e, 0.28);
  } else if (speciesId === 'bopsicle') {
    const blue = new THREE.MeshStandardMaterial({ color: 0x3ec6ff, roughness: 0.25 });
    const pink = new THREE.MeshStandardMaterial({ color: 0xff4dc4, roughness: 0.25 });
    const stickMat = new THREE.MeshStandardMaterial({ color: 0xe3b978, roughness: 0.7 });
    for (const [idx, s] of [-1, 1].entries()) {
      const pop = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.65, 8, 10), idx === 0 ? blue : pink);
      pop.position.set(s * 0.25, 0.88, 0);
      pop.castShadow = true;
      const stick = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.44, 0.06), stickMat);
      stick.position.set(s * 0.25, 0.25, 0);
      stick.name = `leg_${idx}`;
      g.add(pop, stick);
    }
    const eyeL = makeGooglyEye(0.14);
    eyeL.position.set(-0.24, 1.06, 0.26);
    const eyeR = makeGooglyEye(0.14);
    eyeR.position.set(0.24, 1.06, 0.26);
    g.add(eyeL, eyeR);
  } else {
    // Preying Picantis (spicy taco mantis!)
    const shell = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 0.62, 0.38, 14, 1, false, 0, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0xf4bd2a, roughness: 0.5 }),
    );
    shell.rotation.z = Math.PI / 2;
    shell.position.y = 0.66;
    shell.castShadow = true;
    const salsa = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.42, 0.92),
      new THREE.MeshStandardMaterial({ color: 0xff285a, emissive: 0x6e001b, emissiveIntensity: 0.35 }),
    );
    salsa.position.y = 0.84;
    g.add(shell, salsa);
    const eyeL = makeGooglyEye(0.15);
    eyeL.position.set(-0.18, 1.02, 0.45);
    const eyeR = makeGooglyEye(0.15);
    eyeR.position.set(0.18, 1.02, 0.45);
    g.add(eyeL, eyeR);
    addLegs(4, 0.44, 0x4cd94c, 0.42);
  }

  g.scale.setScalar(miniScale);
  return g;
}

// ============================================================
// 4 ICONIC CARTOON BOSS MODELS (Matching Colby's Key Art!)
// ============================================================

export function createMamaMelonMesh(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const melonMat = new THREE.MeshStandardMaterial({ map: getWatermelonTexture(), roughness: 0.35 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(2.6, 22, 18), melonMat);
  body.position.y = 2.9;
  body.castShadow = true;
  body.name = 'body';
  g.add(body);

  // Leafy vine crown & curly tail
  const vineMat = new THREE.MeshStandardMaterial({ color: 0x2f8c32, roughness: 0.55 });
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 0.8, 8), vineMat);
  stem.position.set(0, 5.65, 0);
  stem.rotation.z = 0.25;
  g.add(stem);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.2, 6), vineMat);
    leaf.position.set(Math.cos(a) * 0.7, 5.45, Math.sin(a) * 0.7);
    leaf.rotation.z = -Math.cos(a) * 1.1;
    leaf.rotation.x = Math.sin(a) * 1.1;
    g.add(leaf);
  }

  // Expressive eyes & big smiling red mouth with white teeth
  const eyeL = makeGooglyEye(0.45);
  eyeL.position.set(-0.92, 3.6, 2.25);
  const eyeR = makeGooglyEye(0.45);
  eyeR.position.set(0.92, 3.6, 2.25);
  g.add(eyeL, eyeR);

  const mouth = new THREE.Mesh(
    new THREE.SphereGeometry(1.15, 14, 10),
    new THREE.MeshStandardMaterial({ color: 0xeb344c, roughness: 0.45 }),
  );
  mouth.scale.set(1.25, 0.62, 0.45);
  mouth.position.set(0, 2.45, 2.25);
  g.add(mouth);

  const toothMat = new THREE.MeshStandardMaterial({ color: 0xffffff });
  for (let i = -2; i <= 2; i++) {
    const t = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.36, 5), toothMat);
    t.rotation.x = Math.PI;
    t.position.set(i * 0.4, 2.82, 2.66);
    g.add(t);
  }

  // Vine legs
  for (let i = 0; i < 4; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const fb = i < 2 ? 0.9 : -0.9;
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 1.4, 6, 8), vineMat);
    leg.position.set(side * 2.2, 1.1, fb);
    leg.rotation.z = side * 0.55;
    leg.name = `leg_${i}`;
    leg.castShadow = true;
    g.add(leg);
  }

  g.scale.setScalar(scale);
  return g;
}

export function createMelonSliceMesh(): THREE.Group {
  const g = new THREE.Group();
  const rind = new THREE.Mesh(
    new THREE.CylinderGeometry(1.05, 1.05, 0.45, 14, 1, false, 0, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0x2d8a32, roughness: 0.45 }),
  );
  const flesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.92, 0.92, 0.48, 14, 1, false, 0, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0xff3b5c, roughness: 0.4 }),
  );
  rind.rotation.z = Math.PI / 2;
  flesh.rotation.z = Math.PI / 2;
  g.add(rind, flesh);
  const eye = makeGooglyEye(0.16);
  eye.position.set(0.28, 0.35, 0.35);
  g.add(eye);
  return g;
}

export interface MegaMakiRig {
  root: THREE.Group;
  head: THREE.Group;
  segments: THREE.Group[];
}

export function createMegaMakiRig(segmentCount = 7): MegaMakiRig {
  const root = new THREE.Group();
  const head = new THREE.Group();
  const greenDragon = new THREE.MeshStandardMaterial({ color: 0x2f8544, roughness: 0.4 });
  const redTrim = new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.4 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xffd23f, roughness: 0.3 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xfbfbf8, roughness: 0.5 });

  // Ornate sushi-dragon head (inspired by cover art!)
  const skull = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.6, 2.3), greenDragon);
  skull.castShadow = true;
  const snout = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.9, 1.3), redTrim);
  snout.position.set(0, -0.15, 1.45);
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.5, 1.3), whiteMat);
  jaw.position.set(0, -0.82, 1.15);
  head.add(skull, snout, jaw);

  // Horns & whiskers
  for (const s of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.25, 6), goldMat);
    horn.position.set(s * 0.72, 1.2, -0.3);
    horn.rotation.x = -0.5;
    horn.rotation.z = -s * 0.3;
    const eye = makeGooglyEye(0.32);
    eye.position.set(s * 0.78, 0.45, 0.85);
    const whisker = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.03, 1.5, 6), goldMat);
    whisker.rotation.z = s * 1.15;
    whisker.position.set(s * 1.15, -0.1, 1.85);
    head.add(horn, eye, whisker);
  }
  root.add(head);

  const sideMat = new THREE.MeshStandardMaterial({ map: getSushiSideTexture(), roughness: 0.55 });
  const capMat = new THREE.MeshStandardMaterial({ map: getSushiCapTexture(), roughness: 0.45 });
  const finMat = new THREE.MeshStandardMaterial({ color: 0xff7043, roughness: 0.45 });

  const segments: THREE.Group[] = [];
  for (let i = 0; i < segmentCount; i++) {
    const seg = new THREE.Group();
    const radius = Math.max(0.85, 1.45 - i * 0.08);
    const roll = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius, 1.65, 16),
      [sideMat, capMat, capMat],
    );
    roll.rotation.x = Math.PI / 2;
    roll.castShadow = true;
    const crest = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.7, 5), finMat);
    crest.position.set(0, radius + 0.25, 0);
    seg.add(roll, crest);
    root.add(seg);
    segments.push(seg);
  }

  return { root, head, segments };
}

function createMegaMakiMini(scale = 1): THREE.Group {
  const rig = createMegaMakiRig(3);
  rig.head.position.set(0, 1.0, 1.1);
  rig.segments.forEach((s, i) => s.position.set(0, 0.9, -0.7 - i * 1.5));
  rig.root.scale.setScalar(scale * 0.26);
  return rig.root;
}

export function createDaddyCakelegsMesh(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const cakeMat = new THREE.MeshStandardMaterial({ map: getCakeTexture(), roughness: 0.45 });
  const frostMat = new THREE.MeshStandardMaterial({ color: 0xfff3f8, roughness: 0.4 });
  const candleMat = new THREE.MeshStandardMaterial({ map: getCandleStripeTexture(), roughness: 0.4 });
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffe03d });
  const berryMat = new THREE.MeshStandardMaterial({ color: 0xff3355, roughness: 0.35 });

  const body = new THREE.Group();
  body.name = 'cakeBody';
  body.position.y = 3.2;

  // 3-tier birthday cake!
  const tier1 = new THREE.Mesh(new THREE.CylinderGeometry(2.55, 2.65, 1.5, 20), cakeMat);
  tier1.castShadow = true;
  const tier2 = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.0, 1.35, 18), cakeMat);
  tier2.position.y = 1.4;
  tier2.castShadow = true;
  const tier3 = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.35, 1.05, 16), cakeMat);
  tier3.position.y = 2.55;
  tier3.castShadow = true;
  body.add(tier1, tier2, tier3);

  // Whipped cream & strawberries around edges
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const swirl = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), frostMat);
    swirl.position.set(Math.cos(a) * 2.35, 0.8, Math.sin(a) * 2.35);
    const berry = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.36, 7), berryMat);
    berry.rotation.x = Math.PI;
    berry.position.set(Math.cos(a) * 1.72, 2.18, Math.sin(a) * 1.72);
    body.add(swirl, berry);
  }

  // Birthday candles on top
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.85, 8), candleMat);
    c.position.set(Math.cos(a) * 0.65, 3.45, Math.sin(a) * 0.65);
    const fl = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.34, 7), flameMat);
    fl.position.set(Math.cos(a) * 0.65, 4.02, Math.sin(a) * 0.65);
    body.add(c, fl);
  }

  // Big cartoon eyes on middle tier
  const eyeL = makeGooglyEye(0.4);
  eyeL.position.set(-0.7, 1.55, 1.92);
  const eyeR = makeGooglyEye(0.4);
  eyeR.position.set(0.7, 1.55, 1.92);
  body.add(eyeL, eyeR);
  g.add(body);

  // 4 Tall lit pink-striped candle legs!
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const legGroup = new THREE.Group();
    legGroup.name = `leg_${i}`;
    legGroup.position.set(Math.cos(a) * 2.4, 2.6, Math.sin(a) * 2.4);

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 2.6, 10), candleMat);
    upper.position.set(Math.cos(a) * 0.7, -1.15, Math.sin(a) * 0.7);
    upper.rotation.z = -Math.cos(a) * 0.32;
    upper.rotation.x = Math.sin(a) * 0.32;
    upper.castShadow = true;

    const kneeFlame = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.6, 8), flameMat);
    kneeFlame.position.set(Math.cos(a) * 0.38, 0.45, Math.sin(a) * 0.38);
    kneeFlame.name = `flame_${i}`;
    legGroup.add(upper, kneeFlame);
    g.add(legGroup);
  }

  g.scale.setScalar(scale);
  return g;
}

export function createMothzaSupremeMesh(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const fuzzMat = new THREE.MeshStandardMaterial({ color: 0xf4c44e, roughness: 0.7 });
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xce7632, roughness: 0.6 });
  const pizzaMat = new THREE.MeshStandardMaterial({
    map: getPizzaTexture(),
    roughness: 0.42,
    side: THREE.DoubleSide,
  });

  // Fuzzy moth body & head
  const abdomen = new THREE.Mesh(new THREE.CapsuleGeometry(0.85, 2.2, 10, 14), bodyMat);
  abdomen.rotation.x = Math.PI / 2;
  abdomen.castShadow = true;
  const collar = new THREE.Mesh(new THREE.SphereGeometry(1.1, 14, 12), fuzzMat);
  collar.position.set(0, 0.15, 1.3);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.85, 14, 12), fuzzMat);
  head.position.set(0, 0.25, 2.1);
  g.add(abdomen, collar, head);

  // Cute giant shiny eyes + feathery golden antennae
  const eyeL = makeGooglyEye(0.36);
  eyeL.position.set(-0.46, 0.38, 2.75);
  const eyeR = makeGooglyEye(0.36);
  eyeR.position.set(0.46, 0.38, 2.75);
  g.add(eyeL, eyeR);

  for (const s of [-1, 1]) {
    const ant = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.35, 7), fuzzMat);
    ant.position.set(s * 0.42, 1.3, 2.35);
    ant.rotation.z = -s * 0.45;
    ant.rotation.x = 0.25;
    g.add(ant);
  }

  // Huge articulated Pizza Slice Wings!
  const makeWing = (side: -1 | 1) => {
    const wingPivot = new THREE.Group();
    wingPivot.name = side === -1 ? 'wingL' : 'wingR';
    wingPivot.position.set(side * 0.75, 0.35, 0.4);

    // Big upper pizza triangle + lower pizza wing
    const upperShape = new THREE.Shape();
    upperShape.moveTo(0, 0);
    upperShape.lineTo(side * 4.9, 1.9);
    upperShape.lineTo(side * 4.1, -1.6);
    upperShape.closePath();

    const extrude = new THREE.ExtrudeGeometry(upperShape, { depth: 0.18, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08 });
    const upperMesh = new THREE.Mesh(extrude, pizzaMat);
    upperMesh.rotation.x = Math.PI / 2;
    upperMesh.castShadow = true;
    wingPivot.add(upperMesh);

    const lowerShape = new THREE.Shape();
    lowerShape.moveTo(0, -0.4);
    lowerShape.lineTo(side * 3.1, -1.3);
    lowerShape.lineTo(side * 1.9, -3.2);
    lowerShape.closePath();
    const lowerMesh = new THREE.Mesh(
      new THREE.ExtrudeGeometry(lowerShape, { depth: 0.14, bevelEnabled: false }),
      pizzaMat,
    );
    lowerMesh.rotation.x = Math.PI / 2;
    lowerMesh.position.y = -0.05;
    wingPivot.add(lowerMesh);

    return wingPivot;
  };

  g.add(makeWing(-1), makeWing(1));
  g.scale.setScalar(scale);
  return g;
}

export function createDizzyStars(): THREE.Group {
  const g = new THREE.Group();
  const starMat = new THREE.MeshBasicMaterial({ color: 0xffe03d });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), starMat);
    star.position.set(Math.cos(a) * 1.4, 0, Math.sin(a) * 1.4);
    g.add(star);
  }
  return g;
}

export function createCheckpointFlag(): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.75, 0.9, 0.25, 14),
    new THREE.MeshStandardMaterial({ color: 0xe6edf5, roughness: 0.4 }),
  );
  base.position.y = 0.12;
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.1, 4.2, 10),
    new THREE.MeshStandardMaterial({ color: 0xffd166, metalness: 0.4, roughness: 0.3 }),
  );
  pole.position.y = 2.1;
  pole.castShadow = true;
  const flag = new THREE.Mesh(
    new THREE.BoxGeometry(1.7, 1.0, 0.1),
    new THREE.MeshStandardMaterial({ color: 0xff2e88, emissive: 0x700034, emissiveIntensity: 0.35 }),
  );
  flag.position.set(0.88, 3.6, 0);
  flag.name = 'flagBanner';
  const orb = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0x7dff4d, emissive: 0x45d128, emissiveIntensity: 0.7 }),
  );
  orb.position.y = 4.35;
  orb.name = 'flagOrb';
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(1.15, 1.55, 24),
    new THREE.MeshBasicMaterial({ color: 0x7dff4d, transparent: true, opacity: 0.6, side: THREE.DoubleSide }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.06;
  ring.name = 'flagRing';
  g.add(base, pole, flag, orb, ring);
  return g;
}

export function createLostJournalistMesh(): THREE.Group {
  const skin: SkinDefinition = {
    id: 'journalist_npc',
    name: 'Long-Lost Journalist',
    furColor: 0x3ec6ff,
    vestColor: 0xf4c44e,
    accentColor: 0xff2e88,
    hat: 'safari',
    unlockDesc: '',
    unlockType: 'free',
  };
  const rig = createGrumpus(skin);
  rig.heldTrap.visible = false;
  // Golden beacon ring around them
  const beacon = new THREE.Mesh(
    new THREE.CylinderGeometry(1.5, 1.8, 16, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xffe03d,
      transparent: true,
      opacity: 0.25,
      side: THREE.DoubleSide,
    }),
  );
  beacon.position.y = 8;
  rig.root.add(beacon);
  return rig.root;
}
