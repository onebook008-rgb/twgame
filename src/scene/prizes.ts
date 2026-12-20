import * as THREE from 'three';
import { PrizeCatalogItem } from '../types/claw';
import {
  createDarumaFaceTexture,
  createRetroScreenTexture,
  createStarFaceTexture,
} from './textures';

export const PRIZE_CATALOG: PrizeCatalogItem[] = [
  {
    id: 'mochi-bear',
    name: 'Mochi Bear Plush',
    category: 'Plush',
    rarity: 'Common',
    points: 100,
    accentHex: '#f472b6',
    weight: 0.72,
    radius: 0.21,
    description: 'Velvet-soft pastel bear with satin ribbon bowtie.',
  },
  {
    id: 'gacha-orb',
    name: 'Starlight Gacha Orb',
    category: 'Capsule',
    rarity: 'Common',
    points: 120,
    accentHex: '#38bdf8',
    weight: 0.68,
    radius: 0.18,
    description: 'Two-tone capsule shell hiding a solid brass star core.',
  },
  {
    id: 'daruma-doll',
    name: 'Crimson Daruma',
    category: 'Collectible',
    rarity: 'Uncommon',
    points: 180,
    accentHex: '#ef4444',
    weight: 0.85,
    radius: 0.19,
    description: 'Lacquered lucky tumbling doll with hand-painted gold trim.',
  },
  {
    id: 'retro-handheld',
    name: 'Pocket Pixel 1UP',
    category: 'Retro',
    rarity: 'Rare',
    points: 260,
    accentHex: '#34d399',
    weight: 0.78,
    radius: 0.2,
    description: 'Backlit mint handheld console locked in demo mode.',
  },
  {
    id: 'boba-cup',
    name: 'Brown Sugar Boba',
    category: 'Collectible',
    rarity: 'Uncommon',
    points: 160,
    accentHex: '#d97706',
    weight: 0.76,
    radius: 0.19,
    description: 'Chilled milk tea collectible with pearls and wide straw.',
  },
  {
    id: 'crown-duck',
    name: 'Royal Crown Duck',
    category: 'Collectible',
    rarity: 'Rare',
    points: 240,
    accentHex: '#facc15',
    weight: 0.74,
    radius: 0.2,
    description: 'Squeaky golden-yellow bath duck wearing a royal coronet.',
  },
  {
    id: 'astro-cat',
    name: 'Cosmo Neko Plush',
    category: 'Plush',
    rarity: 'Super Rare',
    points: 400,
    accentHex: '#a78bfa',
    weight: 0.88,
    radius: 0.21,
    description: 'Space-suited kitty figurine inside a polished helmet visor.',
  },
  {
    id: 'star-cushion',
    name: 'Comet Star Pillow',
    category: 'Plush',
    rarity: 'Uncommon',
    points: 150,
    accentHex: '#fbbf24',
    weight: 0.65,
    radius: 0.21,
    description: 'Plush five-pointed star cushion with rosy embroidered cheeks.',
  },
];

export interface PrizeTexturePack {
  darumaFace: THREE.CanvasTexture;
  retroScreen: THREE.CanvasTexture;
  starFace: THREE.CanvasTexture;
}

export function createPrizeTexturePack(maxAnisotropy: number): PrizeTexturePack {
  return {
    darumaFace: createDarumaFaceTexture(maxAnisotropy),
    retroScreen: createRetroScreenTexture(maxAnisotropy),
    starFace: createStarFaceTexture(maxAnisotropy),
  };
}

function enableShadows(group: THREE.Group): void {
  group.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
}

function applyCustomAccentColor(group: THREE.Group, hex: string): void {
  const color = new THREE.Color(hex);
  const visited = new Set<THREE.Material>();
  group.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    mats.forEach((mat, idx) => {
      if (!mat || visited.has(mat)) return;
      if (mat instanceof THREE.MeshStandardMaterial) {
        // Tint primary body material (first opaque non-dark, non-textured accent)
        const lum = mat.color.r * 0.299 + mat.color.g * 0.587 + mat.color.b * 0.114;
        if (idx === 0 && !mat.map && !mat.transparent && lum > 0.12 && lum < 0.96) {
          mat.color.copy(color);
        }
      }
      visited.add(mat);
    });
  });
}

function buildMochiBear(variantIndex: number): THREE.Group {
  const group = new THREE.Group();
  const palette = [
    { body: 0xf9a8d4, snout: 0xfdf2f8, bow: 0xe11d48 },
    { body: 0x93c5fd, snout: 0xeff6ff, bow: 0x1d4ed8 },
    { body: 0xfcd34d, snout: 0xfefce8, bow: 0xb45309 },
  ][variantIndex % 3];

  const plushMat = new THREE.MeshStandardMaterial({
    color: palette.body,
    roughness: 0.88,
    metalness: 0.0,
  });
  const snoutMat = new THREE.MeshStandardMaterial({
    color: palette.snout,
    roughness: 0.82,
    metalness: 0.0,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.18,
    metalness: 0.1,
  });
  const bowMat = new THREE.MeshStandardMaterial({
    color: palette.bow,
    roughness: 0.35,
    metalness: 0.15,
  });

  // 1. Torso
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.145, 22, 18), plushMat);
  torso.scale.set(1.0, 1.08, 0.92);
  torso.position.y = -0.05;
  group.add(torso);

  // 2. Head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.125, 22, 18), plushMat);
  head.scale.set(1.08, 0.96, 1.0);
  head.position.y = 0.12;
  group.add(head);

  // 3. Ears (2 outer + 2 inner pads)
  [-1, 1].forEach((side) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.045, 14, 12), plushMat);
    ear.position.set(side * 0.095, 0.21, 0.0);
    group.add(ear);

    const innerEar = new THREE.Mesh(new THREE.SphereGeometry(0.025, 12, 10), snoutMat);
    innerEar.position.set(side * 0.095, 0.21, 0.028);
    group.add(innerEar);
  });

  // 4. Snout + nose + eyes
  const snout = new THREE.Mesh(new THREE.SphereGeometry(0.048, 14, 12), snoutMat);
  snout.scale.set(1.2, 0.9, 0.85);
  snout.position.set(0, 0.1, 0.105);
  group.add(snout);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.015, 10, 8), eyeMat);
  nose.position.set(0, 0.112, 0.145);
  group.add(nose);

  [-1, 1].forEach((side) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.015, 10, 8), eyeMat);
    eye.position.set(side * 0.048, 0.135, 0.11);
    group.add(eye);
  });

  // 5. Arms & legs
  [-1, 1].forEach((side) => {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.05, 6, 10), plushMat);
    arm.position.set(side * 0.135, -0.02, 0.02);
    arm.rotation.z = side * 0.55;
    group.add(arm);

    const leg = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 10), plushMat);
    leg.scale.set(0.95, 0.8, 1.25);
    leg.position.set(side * 0.072, -0.175, 0.055);
    group.add(leg);
  });

  // 6. Satin Bowtie
  const bowCenter = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 8), bowMat);
  bowCenter.position.set(0, 0.025, 0.13);
  group.add(bowCenter);
  [-1, 1].forEach((side) => {
    const wing = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.046, 8), bowMat);
    wing.rotation.z = side * (Math.PI / 2);
    wing.position.set(side * 0.028, 0.025, 0.13);
    group.add(wing);
  });

  enableShadows(group);
  return group;
}

function buildGachaOrb(variantIndex: number): THREE.Group {
  const group = new THREE.Group();
  const baseColors = [0x0284c7, 0xec4899, 0x10b981, 0xf97316];
  const lowerColor = baseColors[variantIndex % baseColors.length];

  const lowerMat = new THREE.MeshPhysicalMaterial({
    color: lowerColor,
    roughness: 0.22,
    metalness: 0.05,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
  });

  const upperGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.08,
    metalness: 0.0,
    transparent: true,
    opacity: 0.42,
    clearcoat: 1.0,
    depthWrite: false,
  });

  const ringMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.25,
    metalness: 0.85,
  });

  const starMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.2,
    metalness: 0.88,
    emissive: 0x78350f,
    emissiveIntensity: 0.25,
  });

  // 1. Lower opaque dome
  const lower = new THREE.Mesh(
    new THREE.SphereGeometry(0.17, 24, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
    lowerMat,
  );
  group.add(lower);

  // 2. Inner golden core toy (octahedron gem + mini ring)
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), starMat);
  core.position.y = 0.03;
  core.rotation.set(0.4, 0.6, 0.2);
  group.add(core);

  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.012, 10, 24), starMat);
  innerRing.position.y = 0.03;
  innerRing.rotation.x = Math.PI / 3;
  group.add(innerRing);

  // 3. Equator metallic seam band
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.172, 0.013, 10, 28), ringMat);
  band.rotation.x = Math.PI / 2;
  group.add(band);

  // 4. Upper translucent capsule dome
  const upper = new THREE.Mesh(
    new THREE.SphereGeometry(0.17, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2),
    upperGlassMat,
  );
  upper.renderOrder = 2;
  group.add(upper);

  // 5. Release button latch
  const latch = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.02, 14), ringMat);
  latch.rotation.x = Math.PI / 2;
  latch.position.set(0, 0, 0.172);
  group.add(latch);

  enableShadows(group);
  return group;
}

function buildDarumaDoll(textures: PrizeTexturePack): THREE.Group {
  const group = new THREE.Group();

  const lacquerMat = new THREE.MeshPhysicalMaterial({
    color: 0xdc2626,
    roughness: 0.18,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.1,
  });

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.24,
    metalness: 0.85,
  });

  const faceMat = new THREE.MeshStandardMaterial({
    map: textures.darumaFace,
    roughness: 0.45,
    metalness: 0.0,
  });

  // 1. Lathed egg-shaped Daruma body
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const y = -0.17 + t * 0.34;
    const r = Math.sin(t * Math.PI) * (0.165 - t * 0.025);
    pts.push(new THREE.Vector2(Math.max(0.001, r), y));
  }
  const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 24), lacquerMat);
  group.add(body);

  // 2. Painted face medallion
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.1, 18, 14), faceMat);
  face.scale.set(1.0, 0.86, 0.42);
  face.position.set(0, 0.035, 0.118);
  group.add(face);

  // 3. Gold brow collar frame
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.012, 10, 24), goldMat);
  collar.scale.set(1.02, 0.88, 1.0);
  collar.position.set(0, 0.035, 0.13);
  group.add(collar);

  // 4. Gold belly emblem & base ring
  const belly = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.016, 16), goldMat);
  belly.rotation.x = Math.PI / 2;
  belly.position.set(0, -0.085, 0.142);
  group.add(belly);

  const baseRing = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.014, 10, 24), goldMat);
  baseRing.rotation.x = Math.PI / 2;
  baseRing.position.y = -0.145;
  group.add(baseRing);

  enableShadows(group);
  return group;
}

function buildRetroHandheld(textures: PrizeTexturePack): THREE.Group {
  const group = new THREE.Group();

  const shellMat = new THREE.MeshStandardMaterial({
    color: 0x34d399,
    roughness: 0.38,
    metalness: 0.08,
  });
  const bezelMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.45,
    metalness: 0.15,
  });
  const screenMat = new THREE.MeshStandardMaterial({
    map: textures.retroScreen,
    roughness: 0.2,
    metalness: 0.05,
    emissive: 0x10b981,
    emissiveIntensity: 0.25,
    emissiveMap: textures.retroScreen,
  });
  const btnMat = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    roughness: 0.3,
    metalness: 0.1,
  });

  // 1. Beveled handheld casing
  const shape = new THREE.Shape();
  const w = 0.125;
  const h = 0.175;
  const r = 0.025;
  shape.moveTo(-w + r, -h);
  shape.lineTo(w - r, -h);
  shape.quadraticCurveTo(w, -h, w, -h + r);
  shape.lineTo(w, h - r);
  shape.quadraticCurveTo(w, h, w - r, h);
  shape.lineTo(-w + r, h);
  shape.quadraticCurveTo(-w, h, -w, h - r);
  shape.lineTo(-w, -h + r);
  shape.quadraticCurveTo(-w, -h, -w + r, -h);

  const bodyGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.075,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 2,
  });
  bodyGeo.center();
  const body = new THREE.Mesh(bodyGeo, shellMat);
  group.add(body);

  // 2. Dark bezel & pixel screen
  const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.195, 0.155, 0.014), bezelMat);
  bezel.position.set(0, 0.068, 0.048);
  group.add(bezel);

  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.155, 0.12), screenMat);
  screen.position.set(0, 0.068, 0.056);
  group.add(screen);

  // 3. D-pad cross
  const dpadH = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.022, 0.018), bezelMat);
  dpadH.position.set(-0.058, -0.078, 0.05);
  group.add(dpadH);
  const dpadV = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.064, 0.018), bezelMat);
  dpadV.position.set(-0.058, -0.078, 0.05);
  group.add(dpadV);

  // 4. A / B buttons
  const btnA = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.018, 12), btnMat);
  btnA.rotation.x = Math.PI / 2;
  btnA.position.set(0.072, -0.062, 0.05);
  group.add(btnA);

  const btnB = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.018, 12), btnMat);
  btnB.rotation.x = Math.PI / 2;
  btnB.position.set(0.036, -0.092, 0.05);
  group.add(btnB);

  // 5. Top cartridge slot ridge
  const cart = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, 0.036), bezelMat);
  cart.position.set(0, 0.175, -0.012);
  group.add(cart);

  enableShadows(group);
  return group;
}

function buildBobaCup(): THREE.Group {
  const group = new THREE.Group();

  const cupMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.1,
    metalness: 0.0,
    transparent: true,
    opacity: 0.36,
    clearcoat: 1.0,
    depthWrite: false,
  });
  const teaMat = new THREE.MeshStandardMaterial({
    color: 0xd99b66,
    roughness: 0.45,
    metalness: 0.0,
  });
  const pearlMat = new THREE.MeshStandardMaterial({
    color: 0x1c1917,
    roughness: 0.2,
    metalness: 0.05,
  });
  const lidMat = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    roughness: 0.32,
    metalness: 0.1,
  });
  const strawMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.25,
    metalness: 0.05,
  });

  // 1. Milk tea inner liquid core
  const tea = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.084, 0.22, 20), teaMat);
  tea.position.y = -0.03;
  group.add(tea);

  // 2. Tapioca pearls ring at bottom
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), pearlMat);
    pearl.position.set(Math.cos(ang) * 0.055, -0.115, Math.sin(ang) * 0.055);
    group.add(pearl);
  }

  // 3. Outer clear plastic cup
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.128, 0.092, 0.26, 22, 1, false), cupMat);
  cup.position.y = -0.02;
  cup.renderOrder = 2;
  group.add(cup);

  // 4. Lid rim & dome
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.128, 0.014, 10, 24), lidMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.11;
  group.add(rim);

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.124, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    cupMat,
  );
  dome.position.y = 0.11;
  dome.renderOrder = 2;
  group.add(dome);

  // 5. Wide boba straw
  const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.24, 12), strawMat);
  straw.position.set(0.03, 0.16, 0.0);
  straw.rotation.z = -0.22;
  group.add(straw);

  enableShadows(group);
  return group;
}

function buildCrownDuck(): THREE.Group {
  const group = new THREE.Group();

  const duckMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.28,
    metalness: 0.04,
  });
  const billMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    roughness: 0.35,
    metalness: 0.0,
  });
  const crownMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.18,
    metalness: 0.9,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.15,
    metalness: 0.1,
  });

  // 1. Body
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.135, 20, 16), duckMat);
  body.scale.set(1.0, 0.82, 1.28);
  body.position.set(0, -0.055, -0.01);
  group.add(body);

  // 2. Tail tip
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.09, 10), duckMat);
  tail.rotation.x = -Math.PI / 3;
  tail.position.set(0, -0.01, -0.16);
  group.add(tail);

  // 3. Head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.098, 20, 16), duckMat);
  head.position.set(0, 0.085, 0.055);
  group.add(head);

  // 4. Orange bill
  const bill = new THREE.Mesh(new THREE.SphereGeometry(0.048, 14, 12), billMat);
  bill.scale.set(1.25, 0.55, 1.35);
  bill.position.set(0, 0.068, 0.15);
  group.add(bill);

  // 5. Eyes
  [-1, 1].forEach((side) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 8), eyeMat);
    eye.position.set(side * 0.052, 0.11, 0.132);
    group.add(eye);
  });

  // 6. Royal Gold Crown
  const crownBand = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.038, 0.042, 6), crownMat);
  crownBand.position.set(0, 0.19, 0.05);
  group.add(crownBand);

  enableShadows(group);
  return group;
}

function buildAstroCat(): THREE.Group {
  const group = new THREE.Group();

  const suitMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.35,
    metalness: 0.15,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0x8b5cf6,
    roughness: 0.32,
    metalness: 0.45,
  });
  const furMat = new THREE.MeshStandardMaterial({
    color: 0xfdba74,
    roughness: 0.78,
    metalness: 0.0,
  });
  const visorMat = new THREE.MeshPhysicalMaterial({
    color: 0xe0f2fe,
    roughness: 0.06,
    metalness: 0.05,
    transparent: true,
    opacity: 0.38,
    clearcoat: 1.0,
    depthWrite: false,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.2,
    metalness: 0.1,
  });

  // 1. Space suit torso
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.08, 8, 16), suitMat);
  torso.position.y = -0.075;
  group.add(torso);

  // 2. Jetpack
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.13, 0.06), accentMat);
  pack.position.set(0, -0.065, -0.105);
  group.add(pack);

  // 3. Neck collar ring
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.018, 10, 22), accentMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.015;
  group.add(collar);

  // 4. Cat head inside helmet
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.085, 18, 14), furMat);
  head.position.y = 0.1;
  group.add(head);

  [-1, 1].forEach((side) => {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.048, 8), furMat);
    ear.position.set(side * 0.052, 0.175, 0);
    ear.rotation.z = -side * 0.25;
    group.add(ear);

    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 8), eyeMat);
    eye.position.set(side * 0.032, 0.105, 0.078);
    group.add(eye);
  });

  // 5. Glass Helmet Bubble
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.132, 22, 18), visorMat);
  helmet.position.y = 0.11;
  helmet.renderOrder = 2;
  group.add(helmet);

  enableShadows(group);
  return group;
}

function buildStarCushion(textures: PrizeTexturePack): THREE.Group {
  const group = new THREE.Group();

  const plushMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.85,
    metalness: 0.0,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.65,
    metalness: 0.1,
  });
  const faceMat = new THREE.MeshStandardMaterial({
    map: textures.starFace,
    roughness: 0.78,
    metalness: 0.0,
  });

  // 1. Extruded 5-point beveled star
  const starShape = new THREE.Shape();
  const points = 5;
  const outerR = 0.19;
  const innerR = 0.092;
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const ang = (i * Math.PI) / points + Math.PI / 2;
    const x = Math.cos(ang) * r;
    const y = Math.sin(ang) * r;
    if (i === 0) starShape.moveTo(x, y);
    else starShape.lineTo(x, y);
  }
  starShape.closePath();

  const starGeo = new THREE.ExtrudeGeometry(starShape, {
    depth: 0.075,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.025,
    bevelSegments: 4,
  });
  starGeo.center();
  const starMesh = new THREE.Mesh(starGeo, plushMat);
  group.add(starMesh);

  // 2. Front & back face medallion
  const facePlate = new THREE.Mesh(new THREE.CircleGeometry(0.088, 20), faceMat);
  facePlate.position.set(0, -0.005, 0.074);
  group.add(facePlate);

  // 3. Top loop ribbon
  const loop = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.007, 8, 16), trimMat);
  loop.position.set(0, 0.21, 0);
  group.add(loop);

  enableShadows(group);
  return group;
}

export function createPrizeMesh(
  item: PrizeCatalogItem,
  variantIndex: number,
  textures: PrizeTexturePack,
): THREE.Group {
  const shapeKey = item.shapeId ?? item.id;
  let mesh: THREE.Group;
  switch (shapeKey) {
    case 'mochi-bear':
      mesh = buildMochiBear(variantIndex);
      break;
    case 'gacha-orb':
      mesh = buildGachaOrb(variantIndex);
      break;
    case 'daruma-doll':
      mesh = buildDarumaDoll(textures);
      break;
    case 'retro-handheld':
      mesh = buildRetroHandheld(textures);
      break;
    case 'boba-cup':
      mesh = buildBobaCup();
      break;
    case 'crown-duck':
      mesh = buildCrownDuck();
      break;
    case 'astro-cat':
      mesh = buildAstroCat();
      break;
    case 'star-cushion':
    default:
      mesh = buildStarCushion(textures);
      break;
  }
  if (item.shapeId) {
    const base = PRIZE_CATALOG.find((c) => c.id === shapeKey);
    if (!base || base.accentHex.toLowerCase() !== item.accentHex.toLowerCase()) {
      applyCustomAccentColor(mesh, item.accentHex);
    }
  }
  return mesh;
}
