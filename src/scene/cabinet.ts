import * as THREE from 'three';
import { CabinetShape, MachineDimensions } from '../types/claw';
import {
  createChuteRimTexture,
  createClawLogoTexture,
  createCubeFaceTexture,
  createFrontLowerPanelTexture,
  createInteriorBackpanelTexture,
  createMarqueeTexture,
  createPrizeOutDoorTexture,
  createSideLowerPanelTexture,
} from './textures';

export interface CabinetBounds {
  width: number;
  depth: number;
  showcaseHeight: number;
  pitFloorY: number;
  pitHalfX: number;
  pitHalfZ: number;
  gantryRailY: number;
  gantryMinX: number;
  gantryMaxX: number;
  gantryMinZ: number;
  gantryMaxZ: number;
  chuteCenterX: number;
  chuteCenterZ: number;
  chuteHalfSize: number;
  chuteWallHeight: number;
  maxCableLen: number;
}

export function computeCabinetBounds(
  dims: MachineDimensions = { width: 3.3, depth: 2.9, height: 2.7 },
  cabinetShape: CabinetShape = 'standard',
  chuteSizeCm?: number,
): CabinetBounds {
  if (cabinetShape === 'cube') {
    const side = THREE.MathUtils.clamp(dims.width, 2.5, 7.5);
    const width = side;
    const depth = side;
    const lowerH = Math.max(0.72, side * 0.27);
    const topBandH = 0.14;
    const pitFloorY = 0.04 + lowerH;
    const showcaseHeight = side - lowerH - topBandH;
    const pitHalfX = width / 2 - 0.14;
    const pitHalfZ = depth / 2 - 0.14;
    const gantryRailY = pitFloorY + showcaseHeight - 0.18;
    const gantryMinX = -(pitHalfX - 0.28);
    const gantryMaxX = pitHalfX - 0.28;
    const gantryMinZ = -(pitHalfZ - 0.26);
    const gantryMaxZ = pitHalfZ - 0.26;
    const defaultHalf = Math.min(0.36, Math.max(0.28, side * 0.118));
    const desiredHalf =
      typeof chuteSizeCm === 'number' && Number.isFinite(chuteSizeCm)
        ? (chuteSizeCm * 10) / 320 / 2
        : defaultHalf;
    const chuteHalfSize = THREE.MathUtils.clamp(
      desiredHalf,
      0.22,
      Math.min(pitHalfX, pitHalfZ) * 0.44,
    );
    const chuteCenterX = -pitHalfX + chuteHalfSize + 0.03;
    const chuteCenterZ = pitHalfZ - chuteHalfSize - 0.01;
    const chuteWallHeight = 0.28;
    const maxCableLen = Math.max(0.85, showcaseHeight - 0.62);

    return {
      width,
      depth,
      showcaseHeight,
      pitFloorY,
      pitHalfX,
      pitHalfZ,
      gantryRailY,
      gantryMinX,
      gantryMaxX,
      gantryMinZ,
      gantryMaxZ,
      chuteCenterX,
      chuteCenterZ,
      chuteHalfSize,
      chuteWallHeight,
      maxCableLen,
    };
  }

  const width = THREE.MathUtils.clamp(dims.width, 2.38, 7.5);
  const depth = THREE.MathUtils.clamp(dims.depth, 2.19, 7.5);
  const showcaseHeight = THREE.MathUtils.clamp(dims.height, 2.0, 9.5);

  const pitFloorY = 1.72;
  const pitHalfX = width / 2 - 0.16;
  const pitHalfZ = depth / 2 - 0.16;
  const gantryRailY = pitFloorY + showcaseHeight - 0.24;
  const gantryMinX = -(pitHalfX - 0.29);
  const gantryMaxX = pitHalfX - 0.29;
  const gantryMinZ = -(pitHalfZ - 0.27);
  const gantryMaxZ = pitHalfZ - 0.27;

  const defaultHalf = Math.min(
    0.38,
    Math.max(0.28, Math.min(width, depth) * 0.131),
  );
  const desiredHalf =
    typeof chuteSizeCm === 'number' && Number.isFinite(chuteSizeCm)
      ? (chuteSizeCm * 10) / 320 / 2
      : defaultHalf;
  const chuteHalfSize = THREE.MathUtils.clamp(
    desiredHalf,
    0.22,
    Math.min(pitHalfX, pitHalfZ) * 0.44,
  );
  const chuteCenterX = -pitHalfX + chuteHalfSize + 0.03;
  const chuteCenterZ = pitHalfZ - chuteHalfSize - 0.01;
  const chuteWallHeight = 0.3;
  const maxCableLen = Math.max(1.15, showcaseHeight - 0.72);

  return {
    width,
    depth,
    showcaseHeight,
    pitFloorY,
    pitHalfX,
    pitHalfZ,
    gantryRailY,
    gantryMinX,
    gantryMaxX,
    gantryMinZ,
    gantryMaxZ,
    chuteCenterX,
    chuteCenterZ,
    chuteHalfSize,
    chuteWallHeight,
    maxCableLen,
  };
}

export const CABINET_BOUNDS: CabinetBounds = computeCabinetBounds();

export const CLAW_ARM_ANGLES = [-Math.PI / 6, (-5 * Math.PI) / 6, Math.PI / 2];
export const CLAW_HUB_PIN_X = 0.034;
export const CLAW_TIP_X = 0.258;
export const CLAW_TIP_Y = -0.318;
export const PRONG_CONTROL_POINTS: [number, number, number][] = [
  [0.0, 0.0, 0],
  [0.102, 0.006, 0],
  [0.132, -0.006, 0],
  [0.212, -0.072, 0],
  [0.268, -0.172, 0],
  [0.274, -0.244, 0],
  [0.258, -0.288, 0],
];

export interface ClawArmRig {
  pivot: THREE.Group;
  upperLink: THREE.Mesh;
  baseLinkLen: number;
  collarPinX: number;
  collarPinY: number;
  hubPinX: number;
  midOffset: number;
}

export interface ClawAssembly {
  cabinetRoot: THREE.Group;
  cabinetShape: CabinetShape;
  bounds: CabinetBounds;
  bridgeGroup: THREE.Group;
  carriageGroup: THREE.Group;
  pendulumPivot: THREE.Group;
  cableMesh: THREE.Mesh;
  clawHeadGroup: THREE.Group;
  lowerHubGroup: THREE.Group;
  plungerShaft: THREE.Mesh;
  coilSpringMesh: THREE.Mesh;
  armRigs: ClawArmRig[];
  joystickPivot: THREE.Group;
  dropButtonCap: THREE.Mesh;
  dropButtonBaseY: number;
  marqueeLight: THREE.PointLight;
  chuteGlowMesh: THREE.Mesh;
  backWallMesh: THREE.Mesh;
  marqueePanelMesh: THREE.Mesh;
  sideMarqueeMeshes: THREE.Mesh[];
  cubeFaceMeshes: THREE.Mesh[];
}

function createCasterWheelAssembly(
  chromeMat: THREE.Material,
  darkChassisMat: THREE.Material,
  rubberMat: THREE.Material,
): THREE.Group {
  const caster = new THREE.Group();

  // Top silver mounting plate (flush against underside of cabinet at y = 0.22)
  const plate = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.022, 0.18),
    chromeMat,
  );
  plate.position.y = 0.209;
  caster.add(plate);

  // Swivel collar ring
  const swivel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.056, 0.056, 0.024, 16),
    darkChassisMat,
  );
  swivel.position.y = 0.188;
  caster.add(swivel);

  // Left and right steel fork brackets
  [-0.048, 0.048].forEach((fx) => {
    const fork = new THREE.Mesh(
      new THREE.BoxGeometry(0.016, 0.12, 0.082),
      chromeMat,
    );
    fork.position.set(fx, 0.126, 0.014);
    fork.rotation.x = 0.14;
    fork.castShadow = true;
    caster.add(fork);
  });

  // Black rubber wheel resting flush on ground (radius 0.075 -> center y = 0.075)
  const wheel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.075, 0.075, 0.068, 20),
    rubberMat,
  );
  wheel.rotation.z = Math.PI / 2;
  wheel.position.set(0, 0.075, 0.022);
  wheel.castShadow = true;
  wheel.receiveShadow = true;
  caster.add(wheel);

  // Steel axle hub cap
  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.022, 0.116, 12),
    chromeMat,
  );
  hub.rotation.z = Math.PI / 2;
  hub.position.set(0, 0.075, 0.022);
  caster.add(hub);

  return caster;
}

function createCoinAcceptorModule(
  brushedSteelMat: THREE.Material,
  darkChassisMat: THREE.Material,
  chromeMat: THREE.Material,
): THREE.Group {
  const group = new THREE.Group();

  // Outer silver mounting bezel
  const plate = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.34, 0.022),
    brushedSteelMat,
  );
  group.add(plate);

  // Black vertical coin insertion slot
  const slot = new THREE.Mesh(
    new THREE.BoxGeometry(0.022, 0.078, 0.028),
    darkChassisMat,
  );
  slot.position.set(0, 0.095, 0.004);
  group.add(slot);

  // Round coin return / reject lever bezel
  const dialRing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.056, 0.06, 0.018, 20),
    chromeMat,
  );
  dialRing.rotation.x = Math.PI / 2;
  dialRing.position.set(0, -0.015, 0.014);
  group.add(dialRing);

  const dialKnob = new THREE.Mesh(
    new THREE.BoxGeometry(0.02, 0.088, 0.024),
    brushedSteelMat,
  );
  dialKnob.rotation.z = 0.25;
  dialKnob.position.set(0, -0.015, 0.026);
  group.add(dialKnob);

  // Lower recessed coin return pocket
  const pocket = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 0.065, 0.02),
    darkChassisMat,
  );
  pocket.position.set(0, -0.115, 0.006);
  group.add(pocket);

  return group;
}

export function buildClawMachineCabinet(
  scene: THREE.Scene,
  maxAnisotropy: number,
  isSoftwareGl: boolean,
  bounds: CabinetBounds = CABINET_BOUNDS,
  cabinetShape: CabinetShape = 'standard',
): ClawAssembly {
  const cabinetRoot = new THREE.Group();
  scene.add(cabinetRoot);

  const halfW = bounds.width / 2;
  const halfD = bounds.depth / 2;

  // Calibrated PBR Materials matching the vivid yellow FEILOLI King Kong Jr. machine
  const yellowCabinetMat = new THREE.MeshPhysicalMaterial({
    color: 0xffd200,
    roughness: 0.22,
    metalness: 0.06,
    clearcoat: 0.88,
    clearcoatRoughness: 0.14,
  });

  const yellowTrimMat = new THREE.MeshStandardMaterial({
    color: 0xf4bc00,
    roughness: 0.3,
    metalness: 0.08,
  });

  const glossWhiteMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4f7fc,
    roughness: 0.2,
    metalness: 0.04,
    clearcoat: 0.65,
    clearcoatRoughness: 0.18,
  });

  const darkChassisMat = new THREE.MeshStandardMaterial({
    color: 0x1a1c22,
    roughness: 0.56,
    metalness: 0.38,
  });

  const brushedSteelMat = new THREE.MeshPhysicalMaterial({
    color: 0xdce1ea,
    roughness: 0.24,
    metalness: 0.88,
    anisotropy: 0.72,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xf5f8fc,
    roughness: 0.1,
    metalness: 0.96,
  });

  const goldAnodizedMat = new THREE.MeshPhysicalMaterial({
    color: 0xfacc15,
    roughness: 0.22,
    metalness: 0.82,
    clearcoat: 0.45,
    clearcoatRoughness: 0.15,
  });

  const rubberTipMat = new THREE.MeshStandardMaterial({
    color: 0x16171c,
    roughness: 0.88,
    metalness: 0.0,
  });

  const flexTubeMat = new THREE.MeshPhysicalMaterial({
    color: 0xdbeafe,
    roughness: 0.28,
    metalness: 0.0,
    transparent: true,
    opacity: 0.72,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xf0f7ff,
    roughness: 0.05,
    metalness: 0.06,
    transparent: true,
    opacity: isSoftwareGl ? 0.11 : 0.1,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    depthWrite: false,
  });

  // Steady non-flashing warm amber-orange corner LED strip diffuser
  const cornerAmberLedMat = new THREE.MeshStandardMaterial({
    color: 0xffb74d,
    emissive: 0xff8f00,
    emissiveIntensity: 0.95,
    roughness: 0.38,
    metalness: 0.0,
  });

  // Steady non-flashing bright white overhead showcase diffuser
  const whiteLedMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xf1f5f9,
    emissiveIntensity: 1.15,
    roughness: 0.25,
  });

  let joystickPivot: THREE.Group;
  let dropButtonCap: THREE.Mesh;
  let dropButtonBaseY: number;
  let chuteGlowMesh: THREE.Mesh;
  let backWall: THREE.Mesh;
  let marqueePanel: THREE.Mesh;
  let sideMarqueeMeshes: THREE.Mesh[] = [];
  let marqueeLight: THREE.PointLight;
  const cubeFaceMeshes: THREE.Mesh[] = [];

  if (cabinetShape === 'cube') {
    const side = bounds.width;
    const baseY = 0.04;
    const cubeCenterY = baseY + side / 2;
    const lowerH = bounds.pitFloorY - baseY;
    const topBandH = 0.14;
    const showcaseH = bounds.showcaseHeight;
    const showcaseCenterY = bounds.pitFloorY + showcaseH / 2;
    const pillarSize = 0.11;
    const pillarX = halfW - pillarSize / 2;
    const pillarZ = halfD - pillarSize / 2;

    // 4 low-profile rubber leveling feet so the cube sits cleanly flush at y = 0
    const padX = halfW - 0.18;
    const padZ = halfD - 0.18;
    [
      [-padX, -padZ],
      [padX, -padZ],
      [-padX, padZ],
      [padX, padZ],
    ].forEach(([fx, fz]) => {
      const foot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.1, 0.11, 0.04, 16),
        rubberTipMat,
      );
      foot.position.set(fx, 0.02, fz);
      cabinetRoot.add(foot);
    });

    // Shared Cube Exterior Image Material (updated live via cubeImageUrl in /admin)
    const cubeTex = createCubeFaceTexture(maxAnisotropy);
    const cubeFaceMat = new THREE.MeshStandardMaterial({
      map: cubeTex,
      roughness: 0.26,
      metalness: 0.06,
    });

    // Structural lower cube deck
    const lowerCubeBody = new THREE.Mesh(
      new THREE.BoxGeometry(side, lowerH, side),
      darkChassisMat,
    );
    lowerCubeBody.position.set(0, baseY + lowerH / 2, 0);
    lowerCubeBody.castShadow = true;
    lowerCubeBody.receiveShadow = true;
    cabinetRoot.add(lowerCubeBody);

    // Outer full-square cube panels (Left, Right, Back, Top) displaying the cube image
    const leftPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(side - 0.04, side - 0.04),
      cubeFaceMat,
    );
    leftPanel.rotation.y = -Math.PI / 2;
    leftPanel.position.set(-halfW - 0.008, cubeCenterY, 0);
    cabinetRoot.add(leftPanel);
    cubeFaceMeshes.push(leftPanel);

    const rightPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(side - 0.04, side - 0.04),
      cubeFaceMat,
    );
    rightPanel.rotation.y = Math.PI / 2;
    rightPanel.position.set(halfW + 0.008, cubeCenterY, 0);
    cabinetRoot.add(rightPanel);
    cubeFaceMeshes.push(rightPanel);

    const backOuterPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(side - 0.04, side - 0.04),
      cubeFaceMat,
    );
    backOuterPanel.rotation.y = Math.PI;
    backOuterPanel.position.set(0, cubeCenterY, -halfD - 0.008);
    cabinetRoot.add(backOuterPanel);
    cubeFaceMeshes.push(backOuterPanel);

    const topPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(side - 0.04, side - 0.04),
      cubeFaceMat,
    );
    topPanel.rotation.x = -Math.PI / 2;
    topPanel.position.set(0, baseY + side + 0.008, 0);
    cabinetRoot.add(topPanel);
    cubeFaceMeshes.push(topPanel);

    // Front lower strip displaying the cube image
    const frontLowerCube = new THREE.Mesh(
      new THREE.PlaneGeometry(side - 0.06, lowerH - 0.04),
      cubeFaceMat,
    );
    frontLowerCube.position.set(0, baseY + lowerH / 2, halfD + 0.009);
    cabinetRoot.add(frontLowerCube);
    cubeFaceMeshes.push(frontLowerCube);

    // Solid Cube structural back & top slab
    const topSlab = new THREE.Mesh(
      new THREE.BoxGeometry(side, topBandH, side),
      yellowCabinetMat,
    );
    topSlab.position.set(0, baseY + side - topBandH / 2, 0);
    topSlab.castShadow = true;
    topSlab.receiveShadow = true;
    cabinetRoot.add(topSlab);

    // Crisp Cube Side Wall Backing Thickness
    [-halfW + 0.04, halfW - 0.04].forEach((sx) => {
      const sideWall = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, showcaseH, side),
        yellowCabinetMat,
      );
      sideWall.position.set(sx, showcaseCenterY, 0);
      sideWall.castShadow = true;
      sideWall.receiveShadow = true;
      cabinetRoot.add(sideWall);
    });

    // Crisp outer cube edge frame bars along front opening
    [
      [-pillarX, pillarZ],
      [pillarX, pillarZ],
    ].forEach(([px, pz]) => {
      const pillar = new THREE.Mesh(
        new THREE.BoxGeometry(pillarSize, showcaseH, pillarSize),
        yellowCabinetMat,
      );
      pillar.position.set(px, showcaseCenterY, pz);
      pillar.castShadow = true;
      cabinetRoot.add(pillar);
    });

    // Clean glossy white interior prize pit deck & chute walls
    const pitDeck = new THREE.Mesh(
      new THREE.BoxGeometry(side - 0.18, 0.06, side - 0.18),
      glossWhiteMat,
    );
    pitDeck.position.set(0, bounds.pitFloorY - 0.03, 0);
    pitDeck.receiveShadow = true;
    cabinetRoot.add(pitDeck);

    const chuteHole = new THREE.Mesh(
      new THREE.BoxGeometry(
        bounds.chuteHalfSize * 2 - 0.04,
        0.08,
        bounds.chuteHalfSize * 2 - 0.04,
      ),
      new THREE.MeshStandardMaterial({ color: 0x0b0e16, roughness: 0.92 }),
    );
    chuteHole.position.set(
      bounds.chuteCenterX,
      bounds.pitFloorY - 0.015,
      bounds.chuteCenterZ,
    );
    cabinetRoot.add(chuteHole);

    const chuteRimTex = createChuteRimTexture(maxAnisotropy);
    const chuteWallMat = new THREE.MeshStandardMaterial({
      map: chuteRimTex,
      roughness: 0.34,
      metalness: 0.08,
    });

    const wallRight = new THREE.Mesh(
      new THREE.BoxGeometry(
        0.036,
        bounds.chuteWallHeight,
        bounds.chuteHalfSize * 2 + 0.036,
      ),
      chuteWallMat,
    );
    wallRight.position.set(
      bounds.chuteCenterX + bounds.chuteHalfSize,
      bounds.pitFloorY + bounds.chuteWallHeight / 2,
      bounds.chuteCenterZ,
    );
    wallRight.castShadow = true;
    wallRight.receiveShadow = true;
    cabinetRoot.add(wallRight);

    const wallBack = new THREE.Mesh(
      new THREE.BoxGeometry(
        bounds.chuteHalfSize * 2 + 0.036,
        bounds.chuteWallHeight,
        0.036,
      ),
      chuteWallMat,
    );
    wallBack.position.set(
      bounds.chuteCenterX,
      bounds.pitFloorY + bounds.chuteWallHeight / 2,
      bounds.chuteCenterZ - bounds.chuteHalfSize,
    );
    wallBack.castShadow = true;
    wallBack.receiveShadow = true;
    cabinetRoot.add(wallBack);

    // Compact Front-Left Prize Retrieval Bay on Cube Front Base
    const cubeChuteDoorW = Math.min(0.76, side * 0.25);
    const cubeChuteDoorH = Math.min(0.54, lowerH * 0.68);
    const cubeChuteFrame = new THREE.Mesh(
      new THREE.BoxGeometry(cubeChuteDoorW + 0.06, cubeChuteDoorH + 0.06, 0.026),
      darkChassisMat,
    );
    cubeChuteFrame.position.set(
      bounds.chuteCenterX,
      baseY + lowerH * 0.48,
      halfD + 0.018,
    );
    cabinetRoot.add(cubeChuteFrame);

    chuteGlowMesh = new THREE.Mesh(
      new THREE.BoxGeometry(cubeChuteDoorW - 0.04, 0.024, 0.012),
      new THREE.MeshStandardMaterial({
        color: 0xfde047,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.45,
        roughness: 0.45,
      }),
    );
    chuteGlowMesh.position.set(
      bounds.chuteCenterX,
      baseY + lowerH * 0.48 + cubeChuteDoorH / 2 - 0.016,
      halfD + 0.036,
    );
    cabinetRoot.add(chuteGlowMesh);

    const prizeOutTex = createPrizeOutDoorTexture(maxAnisotropy);
    const cubePrizeDoor = new THREE.Mesh(
      new THREE.PlaneGeometry(cubeChuteDoorW, cubeChuteDoorH - 0.04),
      new THREE.MeshStandardMaterial({
        map: prizeOutTex,
        roughness: 0.28,
      }),
    );
    cubePrizeDoor.position.set(
      bounds.chuteCenterX,
      baseY + lowerH * 0.48 - 0.018,
      halfD + 0.034,
    );
    cabinetRoot.add(cubePrizeDoor);

    // Compact Front Center Control Ledge on Cube Base (Joystick + Drop Button)
    const podD = 0.34;
    const podH = 0.14;
    const podTopY = bounds.pitFloorY - 0.02;
    const podCenterZ = halfD + podD / 2;
    const podLedge = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, podH, podD),
      yellowCabinetMat,
    );
    podLedge.position.set(0, podTopY - podH / 2, podCenterZ);
    podLedge.castShadow = true;
    cabinetRoot.add(podLedge);

    const joyWasher = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.086, 0.014, 20),
      glossWhiteMat,
    );
    joyWasher.position.set(-0.16, podTopY + 0.007, podCenterZ + 0.03);
    cabinetRoot.add(joyWasher);

    joystickPivot = new THREE.Group();
    joystickPivot.position.set(-0.16, podTopY + 0.012, podCenterZ + 0.03);
    cabinetRoot.add(joystickPivot);

    const joyShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.016, 0.14, 12),
      chromeMat,
    );
    joyShaft.position.y = 0.07;
    joystickPivot.add(joyShaft);

    const joyBall = new THREE.Mesh(
      new THREE.SphereGeometry(0.058, 20, 16),
      new THREE.MeshPhysicalMaterial({
        color: 0xfde047,
        roughness: 0.12,
        metalness: 0.05,
        clearcoat: 1.0,
      }),
    );
    joyBall.position.y = 0.155;
    joyBall.castShadow = true;
    joystickPivot.add(joyBall);

    dropButtonBaseY = podTopY + 0.032;
    const btnCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.086, 0.095, 0.024, 24),
      darkChassisMat,
    );
    btnCollar.position.set(0.18, podTopY + 0.012, podCenterZ + 0.03);
    cabinetRoot.add(btnCollar);

    dropButtonCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.072, 0.038, 24),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.4,
        roughness: 0.22,
      }),
    );
    dropButtonCap.position.set(0.18, dropButtonBaseY, podCenterZ + 0.03);
    dropButtonCap.castShadow = true;
    cabinetRoot.add(dropButtonCap);

    // Interior Back Wall (shows custom backgroundImageUrl or defaults cleanly)
    const backWallTex = createInteriorBackpanelTexture(maxAnisotropy);
    backWall = new THREE.Mesh(
      new THREE.BoxGeometry(side - 0.16, showcaseH, 0.08),
      new THREE.MeshStandardMaterial({
        map: backWallTex,
        roughness: 0.2,
        metalness: 0.1,
      }),
    );
    backWall.position.set(0, showcaseCenterY, -halfD + 0.06);
    backWall.receiveShadow = true;
    cabinetRoot.add(backWall);

    // Ceiling bright white liner
    const ceilingY = baseY + side - topBandH - 0.01;
    const ceilingPlate = new THREE.Mesh(
      new THREE.BoxGeometry(side - 0.16, 0.025, side - 0.16),
      glossWhiteMat,
    );
    ceilingPlate.position.set(0, ceilingY, 0);
    cabinetRoot.add(ceilingPlate);

    // Crystal-Clear Front Viewing Glass
    const frontGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(side - pillarSize * 2, showcaseH - 0.04),
      glassMat,
    );
    frontGlass.position.set(0, showcaseCenterY, pillarZ + 0.015);
    frontGlass.renderOrder = 3;
    cabinetRoot.add(frontGlass);

    // Front Top Band Marquee Strip (shows machine name cleanly inside the cube frame)
    const marqueeTex = createMarqueeTexture(maxAnisotropy);
    const marqueeMat = new THREE.MeshStandardMaterial({
      map: marqueeTex,
      emissive: 0xffffff,
      emissiveMap: marqueeTex,
      emissiveIntensity: 0.34,
      roughness: 0.24,
    });
    marqueePanel = new THREE.Mesh(
      new THREE.PlaneGeometry(side - 0.14, topBandH - 0.02),
      marqueeMat,
    );
    marqueePanel.position.set(0, baseY + side - topBandH / 2, halfD + 0.012);
    cabinetRoot.add(marqueePanel);

    marqueeLight = new THREE.PointLight(
      0xfffaf0,
      5.8,
      Math.max(7.2, side * 2.8),
      1.35,
    );
    marqueeLight.position.set(0, bounds.gantryRailY + 0.04, 0.22);
    cabinetRoot.add(marqueeLight);
  } else {
    // 1. Four Heavy-Duty Swivel Caster Wheels (grounded at y = 0.0)
    const casterX = halfW - 0.24;
    const casterZ = halfD - 0.24;
    [
      [-casterX, -casterZ],
      [casterX, -casterZ],
      [-casterX, casterZ],
      [casterX, casterZ],
    ].forEach(([cx, cz]) => {
      const caster = createCasterWheelAssembly(
        brushedSteelMat,
        darkChassisMat,
        rubberTipMat,
      );
      caster.position.set(cx, 0, cz);
      cabinetRoot.add(caster);
    });

    // Subtle steel underside frame rail above casters (y = 0.22..0.26)
    const bottomFrame = new THREE.Mesh(
      new THREE.BoxGeometry(bounds.width - 0.08, 0.05, bounds.depth - 0.08),
      yellowTrimMat,
    );
    bottomFrame.position.set(0, 0.235, 0);
    bottomFrame.castShadow = true;
    bottomFrame.receiveShadow = true;
    cabinetRoot.add(bottomFrame);

    // 2. Main Bright Yellow Lower Cabinet Body (y = 0.24 to y = 1.72, height = 1.48)
    const lowerH = 1.48;
    const lowerCenterY = 0.24 + lowerH / 2; // 0.98
    const lowerBody = new THREE.Mesh(
      new THREE.BoxGeometry(bounds.width, lowerH, bounds.depth),
      yellowCabinetMat,
    );
    lowerBody.position.set(0, lowerCenterY, 0);
    lowerBody.castShadow = true;
    lowerBody.receiveShadow = true;
    cabinetRoot.add(lowerBody);

    // Sunburst Front Lower Artwork Panel (cleanly separated from lowerBody front at halfD)
    const frontArtTex = createFrontLowerPanelTexture(maxAnisotropy);
    const frontArtPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(bounds.width - 0.14, lowerH - 0.12),
      new THREE.MeshStandardMaterial({
        map: frontArtTex,
        roughness: 0.28,
        metalness: 0.04,
      }),
    );
    frontArtPanel.position.set(0, lowerCenterY, halfD + 0.009);
    frontArtPanel.receiveShadow = true;
    cabinetRoot.add(frontArtPanel);

    // Sunburst Side Lower Artwork Panels (Left & Right)
    const sideArtTex = createSideLowerPanelTexture(maxAnisotropy);
    const sideArtMat = new THREE.MeshStandardMaterial({
      map: sideArtTex,
      roughness: 0.28,
      metalness: 0.04,
    });

    const leftArtPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(bounds.depth - 0.14, lowerH - 0.12),
      sideArtMat,
    );
    leftArtPanel.rotation.y = -Math.PI / 2;
    leftArtPanel.position.set(-halfW - 0.009, lowerCenterY, 0);
    cabinetRoot.add(leftArtPanel);

    const rightArtPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(bounds.depth - 0.14, lowerH - 0.12),
      sideArtMat,
    );
    rightArtPanel.rotation.y = Math.PI / 2;
    rightArtPanel.position.set(halfW + 0.009, lowerCenterY, 0);
    cabinetRoot.add(rightArtPanel);

    // Prize Out Door Bay (front-left on lower cabinet, matching photo)
    const prizeDoorW = Math.min(0.88, bounds.width * 0.27);
    const prizeDoorH = 0.86;
    const prizeDoorX = Math.max(
      -halfW + prizeDoorW / 2 + 0.14,
      bounds.chuteCenterX,
    );
    const prizeDoorY = 0.72;

    const prizeDoorFrame = new THREE.Mesh(
      new THREE.BoxGeometry(prizeDoorW + 0.08, prizeDoorH + 0.08, 0.032),
      yellowTrimMat,
    );
    prizeDoorFrame.position.set(prizeDoorX, prizeDoorY, halfD + 0.014);
    cabinetRoot.add(prizeDoorFrame);

    const prizeOutTex = createPrizeOutDoorTexture(maxAnisotropy);
    const prizeDoorPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(prizeDoorW, prizeDoorH - 0.05),
      new THREE.MeshStandardMaterial({
        map: prizeOutTex,
        roughness: 0.26,
        metalness: 0.04,
      }),
    );
    prizeDoorPanel.position.set(prizeDoorX, prizeDoorY - 0.02, halfD + 0.036);
    cabinetRoot.add(prizeDoorPanel);

    // Steady non-flashing warm amber inner trim strip along the top edge inside the chute frame
    chuteGlowMesh = new THREE.Mesh(
      new THREE.BoxGeometry(prizeDoorW - 0.04, 0.032, 0.012),
      new THREE.MeshStandardMaterial({
        color: 0xfde047,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.45,
        roughness: 0.45,
      }),
    );
    chuteGlowMesh.position.set(
      prizeDoorX,
      prizeDoorY + prizeDoorH / 2 - 0.016,
      halfD + 0.042,
    );
    cabinetRoot.add(chuteGlowMesh);

    // Bottom Center-Right Yellow Access Door with Silver Key Lock (placed cleanly right of the monkey badge)
    const serviceDoorX = Math.min(halfW - 0.56, 0.58);
    const serviceDoor = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.5, 0.028),
      yellowCabinetMat,
    );
    serviceDoor.position.set(serviceDoorX, 0.52, halfD + 0.026);
    cabinetRoot.add(serviceDoor);

    const serviceLock = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 0.018, 14),
      chromeMat,
    );
    serviceLock.rotation.x = Math.PI / 2;
    serviceLock.position.set(serviceDoorX + 0.06, 0.52, halfD + 0.046);
    cabinetRoot.add(serviceLock);

    const serviceHandle = new THREE.Mesh(
      new THREE.BoxGeometry(0.085, 0.02, 0.02),
      yellowTrimMat,
    );
    serviceHandle.position.set(serviceDoorX - 0.03, 0.7, halfD + 0.046);
    cabinetRoot.add(serviceHandle);

    // 3. Signature Protruding Center Yellow Coin Box / Control Pod
    const podW = Math.min(0.96, bounds.width * 0.3);
    const podH = 0.66;
    const podD = 0.54;
    const podCenterY = 1.24; // Top surface at y = 1.57, bottom at y = 0.91
    const podCenterZ = halfD + podD / 2;
    const podTopY = podCenterY + podH / 2; // 1.57
    const podFrontZ = halfD + podD;

    const controlPod = new THREE.Mesh(
      new THREE.BoxGeometry(podW, podH, podD),
      yellowCabinetMat,
    );
    controlPod.position.set(0, podCenterY, podCenterZ);
    controlPod.castShadow = true;
    controlPod.receiveShadow = true;
    cabinetRoot.add(controlPod);

    const podTopLip = new THREE.Mesh(
      new THREE.BoxGeometry(podW + 0.02, 0.028, podD + 0.02),
      yellowTrimMat,
    );
    podTopLip.position.set(0, podTopY - 0.014, podCenterZ);
    cabinetRoot.add(podTopLip);

    const podDoorFrame = new THREE.Mesh(
      new THREE.BoxGeometry(podW - 0.12, podH - 0.12, 0.018),
      yellowTrimMat,
    );
    podDoorFrame.position.set(0, podCenterY - 0.01, podFrontZ + 0.008);
    cabinetRoot.add(podDoorFrame);

    const coinLeft = createCoinAcceptorModule(
      brushedSteelMat,
      darkChassisMat,
      chromeMat,
    );
    coinLeft.position.set(-0.175, podCenterY + 0.055, podFrontZ + 0.028);
    cabinetRoot.add(coinLeft);

    const coinRight = createCoinAcceptorModule(
      brushedSteelMat,
      darkChassisMat,
      chromeMat,
    );
    coinRight.position.set(0.175, podCenterY + 0.055, podFrontZ + 0.028);
    cabinetRoot.add(coinRight);

    const podLock = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, 0.02, 14),
      chromeMat,
    );
    podLock.rotation.x = Math.PI / 2;
    podLock.position.set(podW / 2 - 0.14, podCenterY - 0.21, podFrontZ + 0.024);
    cabinetRoot.add(podLock);

    const joyX = 0.06;
    const joyZ = podCenterZ + 0.08;

    const joyWasher = new THREE.Mesh(
      new THREE.CylinderGeometry(0.088, 0.095, 0.014, 20),
      glossWhiteMat,
    );
    joyWasher.position.set(joyX, podTopY + 0.007, joyZ);
    cabinetRoot.add(joyWasher);

    joystickPivot = new THREE.Group();
    joystickPivot.position.set(joyX, podTopY + 0.012, joyZ);
    cabinetRoot.add(joystickPivot);

    const joyShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.016, 0.16, 12),
      chromeMat,
    );
    joyShaft.position.y = 0.08;
    joystickPivot.add(joyShaft);

    const joyBall = new THREE.Mesh(
      new THREE.SphereGeometry(0.064, 20, 16),
      new THREE.MeshPhysicalMaterial({
        color: 0xfde047,
        roughness: 0.1,
        metalness: 0.05,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.9,
      }),
    );
    joyBall.position.y = 0.175;
    joyBall.castShadow = true;
    joystickPivot.add(joyBall);

    const btnX = -0.22;
    const btnZ = podCenterZ + 0.06;
    dropButtonBaseY = podTopY + 0.036;

    const btnCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.095, 0.105, 0.026, 24),
      darkChassisMat,
    );
    btnCollar.position.set(btnX, podTopY + 0.013, btnZ);
    cabinetRoot.add(btnCollar);

    dropButtonCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.072, 0.076, 0.042, 24),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.4,
        roughness: 0.22,
        metalness: 0.12,
      }),
    );
    dropButtonCap.position.set(btnX, dropButtonBaseY, btnZ);
    dropButtonCap.castShadow = true;
    cabinetRoot.add(dropButtonCap);

    const topCoinRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.072, 0.072, 0.01, 20),
      yellowTrimMat,
    );
    topCoinRing.position.set(0.28, podTopY + 0.005, podCenterZ - 0.04);
    cabinetRoot.add(topCoinRing);

    // 4. Bright Glossy White Prize Pit Floor Deck & Chute Enclosure
    const pitDeck = new THREE.Mesh(
      new THREE.BoxGeometry(bounds.width - 0.18, 0.06, bounds.depth - 0.18),
      glossWhiteMat,
    );
    pitDeck.position.set(0, bounds.pitFloorY - 0.03, 0);
    pitDeck.receiveShadow = true;
    cabinetRoot.add(pitDeck);

    const chuteHole = new THREE.Mesh(
      new THREE.BoxGeometry(
        bounds.chuteHalfSize * 2 - 0.04,
        0.08,
        bounds.chuteHalfSize * 2 - 0.04,
      ),
      new THREE.MeshStandardMaterial({ color: 0x0b0e16, roughness: 0.92 }),
    );
    chuteHole.position.set(
      bounds.chuteCenterX,
      bounds.pitFloorY - 0.015,
      bounds.chuteCenterZ,
    );
    cabinetRoot.add(chuteHole);

    const chuteRimTex = createChuteRimTexture(maxAnisotropy);
    const chuteWallMat = new THREE.MeshStandardMaterial({
      map: chuteRimTex,
      roughness: 0.34,
      metalness: 0.08,
    });

    const wallRight = new THREE.Mesh(
      new THREE.BoxGeometry(
        0.036,
        bounds.chuteWallHeight,
        bounds.chuteHalfSize * 2 + 0.036,
      ),
      chuteWallMat,
    );
    wallRight.position.set(
      bounds.chuteCenterX + bounds.chuteHalfSize,
      bounds.pitFloorY + bounds.chuteWallHeight / 2,
      bounds.chuteCenterZ,
    );
    wallRight.castShadow = true;
    wallRight.receiveShadow = true;
    cabinetRoot.add(wallRight);

    const wallBack = new THREE.Mesh(
      new THREE.BoxGeometry(
        bounds.chuteHalfSize * 2 + 0.036,
        bounds.chuteWallHeight,
        0.036,
      ),
      chuteWallMat,
    );
    wallBack.position.set(
      bounds.chuteCenterX,
      bounds.pitFloorY + bounds.chuteWallHeight / 2,
      bounds.chuteCenterZ - bounds.chuteHalfSize,
    );
    wallBack.castShadow = true;
    wallBack.receiveShadow = true;
    cabinetRoot.add(wallBack);

    // 5. Slim Bright Yellow Showcase Pillars, Steady Amber LED Corner Strips, Glass & Bright Back Wall
    const showcaseH = bounds.showcaseHeight;
    const showcaseCenterY = bounds.pitFloorY + showcaseH / 2;
    const pillarSize = 0.135;
    const pillarX = halfW - pillarSize / 2;
    const pillarZ = halfD - pillarSize / 2;
    const pillarPositions: [number, number][] = [
      [-pillarX, -pillarZ],
      [pillarX, -pillarZ],
      [-pillarX, pillarZ],
      [pillarX, pillarZ],
    ];

    pillarPositions.forEach(([px, pz]) => {
      const pillar = new THREE.Mesh(
        new THREE.BoxGeometry(pillarSize, showcaseH, pillarSize),
        yellowCabinetMat,
      );
      pillar.position.set(px, showcaseCenterY, pz);
      pillar.castShadow = true;
      pillar.receiveShadow = true;
      cabinetRoot.add(pillar);

      if (pz > 0) {
        const sideSign = px > 0 ? 1 : -1;
        const stripH = showcaseH + 1.44;
        const ledStrip = new THREE.Mesh(
          new THREE.BoxGeometry(0.034, stripH, 0.02),
          cornerAmberLedMat,
        );
        ledStrip.position.set(
          px + sideSign * (pillarSize / 2 - 0.022),
          0.28 + stripH / 2,
          pz + pillarSize / 2 + 0.015,
        );
        cabinetRoot.add(ledStrip);
      }
    });

    const railThickness = 0.06;
    [bounds.pitFloorY + 0.02, bounds.pitFloorY + showcaseH - 0.03].forEach(
      (ry) => {
        const fRail = new THREE.Mesh(
          new THREE.BoxGeometry(
            bounds.width - pillarSize * 2,
            railThickness,
            0.07,
          ),
          yellowCabinetMat,
        );
        fRail.position.set(0, ry, pillarZ);
        cabinetRoot.add(fRail);

        [-pillarX, pillarX].forEach((sx) => {
          const sRail = new THREE.Mesh(
            new THREE.BoxGeometry(
              0.07,
              railThickness,
              bounds.depth - pillarSize * 2,
            ),
            yellowCabinetMat,
          );
          sRail.position.set(sx, ry, 0);
          cabinetRoot.add(sRail);
        });
      },
    );

    [
      bounds.pitFloorY + 0.34,
      bounds.pitFloorY + showcaseH * 0.5,
      bounds.pitFloorY + showcaseH - 0.34,
    ].forEach((hy) => {
      const latch = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.022, 0.03, 12),
        chromeMat,
      );
      latch.rotation.x = Math.PI / 2;
      latch.position.set(-pillarX + 0.04, hy, pillarZ + 0.075);
      cabinetRoot.add(latch);
    });

    const backWallTex = createInteriorBackpanelTexture(maxAnisotropy);
    backWall = new THREE.Mesh(
      new THREE.BoxGeometry(bounds.width - 0.16, showcaseH, 0.06),
      new THREE.MeshStandardMaterial({
        map: backWallTex,
        roughness: 0.16,
        metalness: 0.18,
      }),
    );
    backWall.position.set(0, showcaseCenterY, -pillarZ);
    backWall.receiveShadow = true;
    cabinetRoot.add(backWall);

    const ceilingY = bounds.pitFloorY + showcaseH - 0.02;
    const ceilingPlate = new THREE.Mesh(
      new THREE.BoxGeometry(bounds.width - 0.14, 0.04, bounds.depth - 0.14),
      glossWhiteMat,
    );
    ceilingPlate.position.set(0, ceilingY, 0);
    cabinetRoot.add(ceilingPlate);

    [-bounds.width * 0.24, bounds.width * 0.24].forEach((lx) => {
      const lightRing = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.18, 0.025, 24),
        whiteLedMat,
      );
      lightRing.position.set(lx, ceilingY - 0.025, 0.1);
      cabinetRoot.add(lightRing);
    });

    const domeCam = new THREE.Mesh(
      new THREE.SphereGeometry(
        0.055,
        16,
        12,
        0,
        Math.PI * 2,
        Math.PI / 2,
        Math.PI / 2,
      ),
      darkChassisMat,
    );
    domeCam.position.set(
      bounds.width * 0.16,
      ceilingY - 0.02,
      -bounds.depth * 0.28,
    );
    cabinetRoot.add(domeCam);

    const frontGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(bounds.width - pillarSize * 2, showcaseH - 0.08),
      glassMat,
    );
    frontGlass.position.set(0, showcaseCenterY, pillarZ + 0.01);
    frontGlass.renderOrder = 3;
    cabinetRoot.add(frontGlass);

    const leftGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(bounds.depth - pillarSize * 2, showcaseH - 0.08),
      glassMat,
    );
    leftGlass.position.set(-pillarX - 0.01, showcaseCenterY, 0);
    leftGlass.rotation.y = Math.PI / 2;
    leftGlass.renderOrder = 3;
    cabinetRoot.add(leftGlass);

    const rightGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(bounds.depth - pillarSize * 2, showcaseH - 0.08),
      glassMat,
    );
    rightGlass.position.set(pillarX + 0.01, showcaseCenterY, 0);
    rightGlass.rotation.y = -Math.PI / 2;
    rightGlass.renderOrder = 3;
    cabinetRoot.add(rightGlass);

    // 6. Top Yellow Canopy Header & Wrap-Around KING KONG Jr. Marquee Panels
    const crownTopBaseY = bounds.pitFloorY + showcaseH;
    const crownH = 0.66;
    const crownBody = new THREE.Mesh(
      new THREE.BoxGeometry(bounds.width + 0.02, crownH, bounds.depth + 0.02),
      yellowCabinetMat,
    );
    crownBody.position.set(0, crownTopBaseY + crownH / 2, 0);
    crownBody.castShadow = true;
    crownBody.receiveShadow = true;
    cabinetRoot.add(crownBody);

    const crownTrim = new THREE.Mesh(
      new THREE.BoxGeometry(bounds.width + 0.08, 0.055, bounds.depth + 0.08),
      yellowTrimMat,
    );
    crownTrim.position.set(0, crownTopBaseY + 0.01, 0);
    cabinetRoot.add(crownTrim);

    const marqueeTex = createMarqueeTexture(maxAnisotropy);
    const marqueeMat = new THREE.MeshStandardMaterial({
      map: marqueeTex,
      emissive: 0xffffff,
      emissiveMap: marqueeTex,
      emissiveIntensity: 0.36,
      roughness: 0.24,
      metalness: 0.02,
    });

    marqueePanel = new THREE.Mesh(
      new THREE.PlaneGeometry(bounds.width - 0.12, crownH - 0.1),
      marqueeMat,
    );
    marqueePanel.position.set(0, crownTopBaseY + crownH / 2, halfD + 0.018);
    cabinetRoot.add(marqueePanel);

    const leftMarquee = new THREE.Mesh(
      new THREE.PlaneGeometry(bounds.depth - 0.12, crownH - 0.1),
      marqueeMat,
    );
    leftMarquee.rotation.y = -Math.PI / 2;
    leftMarquee.position.set(-halfW - 0.018, crownTopBaseY + crownH / 2, 0);
    cabinetRoot.add(leftMarquee);

    const rightMarquee = new THREE.Mesh(
      new THREE.PlaneGeometry(bounds.depth - 0.12, crownH - 0.1),
      marqueeMat,
    );
    rightMarquee.rotation.y = Math.PI / 2;
    rightMarquee.position.set(halfW + 0.018, crownTopBaseY + crownH / 2, 0);
    cabinetRoot.add(rightMarquee);
    sideMarqueeMeshes = [leftMarquee, rightMarquee];

    marqueeLight = new THREE.PointLight(
      0xfffaf0,
      6.2,
      Math.max(8.5, showcaseH * 3.3),
      1.35,
    );
    marqueeLight.position.set(0, bounds.gantryRailY + 0.06, 0.25);
    cabinetRoot.add(marqueeLight);
  }

  // 7. 2-Axis Overhead Gantry System + Hanging Coiled Black Cord & Flex Tube
  const railX = halfW - 0.21;
  [-railX, railX].forEach((rx) => {
    const sideRail = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.024, bounds.depth - 0.34, 12),
      chromeMat,
    );
    sideRail.rotation.x = Math.PI / 2;
    sideRail.position.set(rx, bounds.gantryRailY, 0);
    cabinetRoot.add(sideRail);
  });

  const bridgeGroup = new THREE.Group();
  bridgeGroup.position.set(0, bounds.gantryRailY, 0);
  cabinetRoot.add(bridgeGroup);

  [-0.06, 0.06].forEach((bz) => {
    const bar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, bounds.width - 0.38, 12),
      chromeMat,
    );
    bar.rotation.z = Math.PI / 2;
    bar.position.z = bz;
    bridgeGroup.add(bar);
  });

  [-railX, railX].forEach((ex) => {
    const endTruck = new THREE.Mesh(
      new THREE.BoxGeometry(0.095, 0.095, 0.21),
      glossWhiteMat,
    );
    endTruck.position.x = ex;
    bridgeGroup.add(endTruck);
  });

  const carriageGroup = new THREE.Group();
  bridgeGroup.add(carriageGroup);

  const trolleyHousing = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.14, 0.24),
    brushedSteelMat,
  );
  trolleyHousing.castShadow = true;
  carriageGroup.add(trolleyHousing);

  const winchDrum = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.055, 0.14, 16),
    yellowTrimMat,
  );
  winchDrum.rotation.z = Math.PI / 2;
  winchDrum.position.y = 0.05;
  carriageGroup.add(winchDrum);

  // Translucent curved white flex harness loop hanging neatly off the carriage side (from photo)
  const flexLoopCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.09, -0.02, -0.04),
    new THREE.Vector3(0.28, -0.34, -0.14),
    new THREE.Vector3(0.56, -0.38, -0.18),
    new THREE.Vector3(0.76, -0.12, -0.22),
  ]);
  const flexLoopMesh = new THREE.Mesh(
    new THREE.TubeGeometry(flexLoopCurve, 22, 0.02, 8, false),
    flexTubeMat,
  );
  carriageGroup.add(flexLoopMesh);

  // Coiled black spiral power cord hanging down from carriage beside the cable (from photo)
  const coilPts: THREE.Vector3[] = [];
  const coilTurns = 11;
  const coilSamples = 88;
  for (let i = 0; i <= coilSamples; i++) {
    const t = i / coilSamples;
    const ang = t * Math.PI * 2 * coilTurns;
    const radius = 0.036;
    const sagX = -0.14 - Math.sin(t * Math.PI) * 0.05;
    const y = -0.05 - t * 0.42;
    coilPts.push(
      new THREE.Vector3(
        sagX + Math.cos(ang) * radius,
        y,
        Math.sin(ang) * radius,
      ),
    );
  }
  const coiledCord = new THREE.Mesh(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(coilPts),
      96,
      0.0085,
      6,
      false,
    ),
    rubberTipMat,
  );
  carriageGroup.add(coiledCord);

  // Pendulum Pivot centered at the trolley winch
  const pendulumPivot = new THREE.Group();
  carriageGroup.add(pendulumPivot);

  const cableMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.008, 0.008, 1, 8),
    chromeMat,
  );
  pendulumPivot.add(cableMesh);

  // 8. Reference-Accurate Anodized Gold Wide-Span 3-Prong Claw (RJ racing style)
  const clawHeadGroup = new THREE.Group();
  pendulumPivot.add(clawHeadGroup);

  const rjGoldMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4b91e,
    roughness: 0.22,
    metalness: 0.9,
    clearcoat: 0.42,
    clearcoatRoughness: 0.14,
  });

  const scallopedDiscMat = new THREE.MeshStandardMaterial({
    color: 0x3b4252,
    roughness: 0.28,
    metalness: 0.88,
  });

  const clawLogoTex = createClawLogoTexture(maxAnisotropy);
  const blackCollarMat = new THREE.MeshStandardMaterial({
    map: clawLogoTex,
    roughness: 0.24,
    metalness: 0.55,
  });

  // Top Silver/Chrome End Cap Ring
  const crownPts = [
    new THREE.Vector2(0.001, 0.165),
    new THREE.Vector2(0.064, 0.165),
    new THREE.Vector2(0.068, 0.158),
    new THREE.Vector2(0.068, 0.136),
    new THREE.Vector2(0.062, 0.132),
  ];
  const crownCap = new THREE.Mesh(
    new THREE.LatheGeometry(crownPts, 28),
    chromeMat,
  );
  crownCap.castShadow = true;
  clawHeadGroup.add(crownCap);

  // Subtle top cap hex screw heads
  [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5].forEach((a) => {
    const bolt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0055, 0.0055, 0.008, 6),
      darkChassisMat,
    );
    bolt.rotation.z = Math.PI / 2;
    bolt.rotation.y = a;
    bolt.position.set(Math.cos(a) * 0.068, 0.148, -Math.sin(a) * 0.068);
    clawHeadGroup.add(bolt);
  });

  // Upper Slotted Anodized Gold Coil Barrel
  const upperBarrel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.064, 0.064, 0.105, 28),
    rjGoldMat,
  );
  upperBarrel.position.y = 0.082;
  upperBarrel.castShadow = true;
  clawHeadGroup.add(upperBarrel);

  // Vertical recessed dark pill slots around upper gold barrel
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6;
    const slot = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.011, 0.056, 4, 8),
      darkChassisMat,
    );
    slot.position.set(Math.cos(a) * 0.058, 0.082, -Math.sin(a) * 0.058);
    slot.scale.set(0.6, 1, 1);
    slot.rotation.y = a;
    clawHeadGroup.add(slot);
  }

  // Black Anodized Middle Clamping Collar Band
  const midCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.071, 0.071, 0.054, 28),
    blackCollarMat,
  );
  midCollar.position.y = 0.012;
  midCollar.rotation.y = Math.PI;
  midCollar.castShadow = true;
  clawHeadGroup.add(midCollar);

  // Lower Gold Sleeve Cylinder
  const lowerBarrel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.062, 0.062, 0.08, 28),
    rjGoldMat,
  );
  lowerBarrel.position.y = -0.052;
  lowerBarrel.castShadow = true;
  clawHeadGroup.add(lowerBarrel);

  // Dark horizontal window slots on lower gold sleeve
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3 + Math.PI / 2;
    const windowSlot = new THREE.Mesh(
      new THREE.BoxGeometry(0.014, 0.018, 0.036),
      darkChassisMat,
    );
    windowSlot.position.set(Math.cos(a) * 0.058, -0.052, -Math.sin(a) * 0.058);
    windowSlot.rotation.y = a;
    clawHeadGroup.add(windowSlot);
  }

  const solenoidBottomRim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.063, 0.06, 0.012, 24),
    rjGoldMat,
  );
  solenoidBottomRim.position.y = -0.092;
  clawHeadGroup.add(solenoidBottomRim);

  // Central Polished Chrome Plunger Piston Shaft
  const plungerShaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.016, 0.016, 1, 14),
    chromeMat,
  );
  plungerShaft.castShadow = true;
  clawHeadGroup.add(plungerShaft);

  // Exposed Coiled Silver Compression Spring (unit height 1, scaled dynamically between barrel bottom and disc!)
  const springPts: THREE.Vector3[] = [];
  const springTurns = 5;
  const springSteps = 64;
  for (let s = 0; s <= springSteps; s++) {
    const t = s / springSteps;
    const ang = t * springTurns * Math.PI * 2;
    springPts.push(
      new THREE.Vector3(
        Math.cos(ang) * 0.029,
        t - 0.5,
        Math.sin(ang) * 0.029,
      ),
    );
  }
  const springCurve = new THREE.CatmullRomCurve3(springPts);
  const coilSpringMesh = new THREE.Mesh(
    new THREE.TubeGeometry(springCurve, 72, 0.0052, 8, false),
    chromeMat,
  );
  coilSpringMesh.position.y = -0.14;
  coilSpringMesh.scale.y = 0.08;
  clawHeadGroup.add(coilSpringMesh);

  // Lower 3-Way Gold Pivot Hub + Signature Scalloped Star Anti-Tangle Disc (菊花盤)
  const lowerHubGroup = new THREE.Group();
  lowerHubGroup.position.y = -0.195;
  clawHeadGroup.add(lowerHubGroup);

  const hubCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.036, 0.032, 18),
    rjGoldMat,
  );
  lowerHubGroup.add(hubCore);

  const hubTopPlate = new THREE.Mesh(
    new THREE.CylinderGeometry(0.044, 0.044, 0.012, 18),
    rjGoldMat,
  );
  hubTopPlate.position.y = 0.014;
  lowerHubGroup.add(hubTopPlate);

  // Scalloped 12-petal anti-tangle plate disc right on top of lower hub
  const discShape = new THREE.Shape();
  const teeth = 12;
  const outerR = 0.122;
  const innerR = 0.088;
  const discSamples = teeth * 8;
  for (let i = 0; i <= discSamples; i++) {
    const a = (i / discSamples) * Math.PI * 2;
    const wave = Math.cos(a * teeth);
    const r = wave > 0.15 ? outerR : innerR + (outerR - innerR) * Math.max(0, (wave + 0.35) / 0.5);
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) discShape.moveTo(x, y);
    else discShape.lineTo(x, y);
  }
  const discGeo = new THREE.ExtrudeGeometry(discShape, {
    depth: 0.006,
    bevelEnabled: false,
  });
  discGeo.rotateX(Math.PI / 2);
  const scallopedDisc = new THREE.Mesh(discGeo, scallopedDiscMat);
  scallopedDisc.position.y = 0.028;
  scallopedDisc.castShadow = true;
  lowerHubGroup.add(scallopedDisc);

  // Build Wide Sweeping Curved Anodized Gold Prong Tube Geometry once & share across 3 arms
  const prongCurve = new THREE.CatmullRomCurve3(
    PRONG_CONTROL_POINTS.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
  );
  const prongTubeGeo = new THREE.TubeGeometry(
    prongCurve,
    32,
    0.0108,
    10,
    false,
  );
  const shoulderBarGeo = new THREE.BoxGeometry(0.112, 0.019, 0.024);
  const baseLinkLen = 0.21;
  const upperLinkGeo = new THREE.BoxGeometry(0.015, baseLinkLen, 0.02);

  const armAngles = CLAW_ARM_ANGLES;
  const armRigs: ClawArmRig[] = [];

  armAngles.forEach((ang) => {
    const armWrapper = new THREE.Group();
    armWrapper.rotation.y = ang;
    clawHeadGroup.add(armWrapper);

    const collarPinX = 0.072;
    const collarPinY = 0.012;
    const hubPinX = CLAW_HUB_PIN_X;
    const midOffset = 0.102;

    const clevis = new THREE.Mesh(
      new THREE.BoxGeometry(0.02, 0.026, 0.024),
      rjGoldMat,
    );
    clevis.position.set(collarPinX - 0.004, collarPinY, 0);
    armWrapper.add(clevis);

    const collarPin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0055, 0.0055, 0.028, 10),
      chromeMat,
    );
    collarPin.rotation.x = Math.PI / 2;
    collarPin.position.set(collarPinX, collarPinY, 0);
    armWrapper.add(collarPin);

    // Sleek anodized gold diagonal upper link strut
    const upperLink = new THREE.Mesh(upperLinkGeo, rjGoldMat);
    upperLink.castShadow = true;
    armWrapper.add(upperLink);

    const pivot = new THREE.Group();
    pivot.position.set(hubPinX, -0.195, 0);
    armWrapper.add(pivot);

    // Flat horizontal gold shoulder bracket bar (matches photo!)
    const shoulderBar = new THREE.Mesh(shoulderBarGeo, rjGoldMat);
    shoulderBar.position.set(0.056, 0.003, 0);
    shoulderBar.castShadow = true;
    pivot.add(shoulderBar);

    const innerPin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0055, 0.0055, 0.028, 10),
      chromeMat,
    );
    innerPin.rotation.x = Math.PI / 2;
    pivot.add(innerPin);

    const midPin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0055, 0.0055, 0.028, 10),
      chromeMat,
    );
    midPin.rotation.x = Math.PI / 2;
    midPin.position.set(midOffset, 0.006, 0);
    pivot.add(midPin);

    // Wide sweeping anodized gold curved claw arm
    const prongTube = new THREE.Mesh(prongTubeGeo, rjGoldMat);
    prongTube.castShadow = true;
    pivot.add(prongTube);

    // Tapered flat gold paddle blade tip (no bulky black rubber tube!)
    const paddleTip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.006, 0.058, 8),
      rjGoldMat,
    );
    paddleTip.position.set(CLAW_TIP_X, -0.294, 0);
    paddleTip.rotation.z = -0.22;
    paddleTip.scale.set(0.55, 1.0, 1.55);
    paddleTip.castShadow = true;
    pivot.add(paddleTip);

    armRigs.push({
      pivot,
      upperLink,
      baseLinkLen,
      collarPinX,
      collarPinY,
      hubPinX,
      midOffset,
    });
  });

  return {
    cabinetRoot,
    cabinetShape,
    bounds,
    bridgeGroup,
    carriageGroup,
    pendulumPivot,
    cableMesh,
    clawHeadGroup,
    lowerHubGroup,
    plungerShaft,
    coilSpringMesh,
    armRigs,
    joystickPivot,
    dropButtonCap,
    dropButtonBaseY,
    marqueeLight,
    chuteGlowMesh,
    backWallMesh: backWall,
    marqueePanelMesh: marqueePanel,
    sideMarqueeMeshes,
    cubeFaceMeshes,
  };
}
