import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { arcadeAudio } from '../audio/arcadeAudio';
import {
  createDefaultMachine,
  DEFAULT_CHUTE_SIZE_CM,
  DEFAULT_PRIZE_SCALE,
  MAX_CHUTE_SIZE_CM,
  MAX_CLAW_SCALE,
  MAX_PRIZE_SCALE,
  MIN_CHUTE_SIZE_CM,
  MIN_CLAW_SCALE,
  MIN_PRIZE_SCALE,
} from '../storage/machineStore';
import {
  CameraPreset,
  ClawOutcome,
  ClawPhase,
  MachineConfig,
  MoveInput,
  PrizeCatalogItem,
} from '../types/claw';
import {
  buildClawMachineCabinet,
  CabinetBounds,
  CLAW_HUB_PIN_X,
  CLAW_TIP_X,
  CLAW_TIP_Y,
  ClawAssembly,
  computeCabinetBounds,
} from './cabinet';
import {
  computeHubY,
  createClawContactEvaluation,
  evaluateClawPrizeContact,
} from './clawCollision';
import {
  createPrizeMesh,
  createPrizeTexturePack,
  PRIZE_CATALOG,
  PrizeTexturePack,
} from './prizes';
import {
  createArcadeFloorTexture,
  createContactShadowTexture,
  createCubeFaceTexture,
  createInteriorBackpanelTexture,
  createMarqueeTexture,
  createPresetBackpanelTexture,
} from './textures';

interface PrizeBody {
  id: string;
  catalogItem: PrizeCatalogItem;
  mesh: THREE.Group;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  spin: THREE.Vector3;
  radius: number;
  isGrabbed: boolean;
  isFallingInChute: boolean;
}

interface ConfettiParticle {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  spin: THREE.Vector3;
  life: number;
  maxLife: number;
}

export interface EngineCallbacks {
  onPhaseChange: (phase: ClawPhase) => void;
  onOutcome: (outcome: ClawOutcome) => void;
  onRemainingCountChange: (count: number) => void;
  onContextLostChange: (lost: boolean) => void;
}

// Pre-allocated math helpers (zero GC inside render loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _delta = new THREE.Vector3();
const _pendulumEuler = new THREE.Euler(0, 0, 0, 'XYZ');
const _clawHeadPos = new THREE.Vector3();
const _clawHeadQuat = new THREE.Quaternion();
const _invClawQuat = new THREE.Quaternion();
const _tipLocal = new THREE.Vector3();
const _contactEval = createClawContactEvaluation();

const CAMERA_PRESETS: Record<
  CameraPreset,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  front: { pos: [0, 2.78, 5.75], target: [0, 2.58, 0.1] },
  top: { pos: [0, 7.1, 1.5], target: [0, 2.4, 0.05] },
  side: { pos: [5.65, 2.85, 0.3], target: [0, 2.58, 0.05] },
  orbit: { pos: [3.95, 3.35, 4.75], target: [0, 2.58, 0.05] },
};

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class ClawMachineEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private clock = new THREE.Clock();
  private cabinet: ClawAssembly;
  private prizeTextures: PrizeTexturePack;

  private prizes: PrizeBody[] = [];
  private confetti: ConfettiParticle[] = [];
  private confettiGeo: THREE.PlaneGeometry;
  private confettiMats: THREE.MeshBasicMaterial[];

  private phase: ClawPhase = 'IDLE';
  private moveInput: MoveInput = { x: 0, z: 0 };
  private clawX = 0.25;
  private clawZ = 0.05;
  private gantryVelX = 0;
  private gantryVelZ = 0;
  private cableLen = 0.34;
  private targetProngAngle = 0.02;
  private currentProngAngle = 0.02;
  private swingX = 0.068;
  private swingZ = 0;
  private swingVelX = 0;
  private swingVelZ = 0;
  private buttonPressDepth = 0;

  private phaseTimer = 0;
  private chuteHoverTimer = 0;
  private candidatePrize: PrizeBody | null = null;
  private grabbedPrize: PrizeBody | null = null;
  private releasedPrizeChecking: PrizeBody | null = null;
  private grabbedLocalPos = new THREE.Vector3();
  private grabbedLocalQuat = new THREE.Quaternion();
  private clampedProngAngle = -0.2;
  private willSlip = false;
  private slipTriggerY = 0;
  private slippedThisAttempt = false;

  private camTransitionActive = false;
  private camTargetPos = new THREE.Vector3(...CAMERA_PRESETS.front.pos);
  private camTargetLook = new THREE.Vector3(...CAMERA_PRESETS.front.target);

  private frameId = 0;
  private disposed = false;
  private servoPlaying = false;
  private maxAnisotropy = 1;

  private machineConfig: MachineConfig;
  private bounds: CabinetBounds;
  private clawScale = 1.0;
  private prizeScale = DEFAULT_PRIZE_SCALE;
  private chuteSizeCm = DEFAULT_CHUTE_SIZE_CM;
  private prongLenScale = 1.0;
  private clawMaxWidthCm = 42;
  private allowSwing = true;
  private inwardThrow = 0;
  private descendOpenAngle = 0.14;
  private idleOpenAngle = 0.02;
  private gripStrength = 0.72;
  private contactShadow?: THREE.Mesh;
  private activeBackWallTex: THREE.Texture | null = null;
  private activeMarqueeTex: THREE.Texture | null = null;
  private activeCubeTex: THREE.Texture | null = null;
  private bgLoadNonce = 0;
  private cubeBgLoadNonce = 0;

  constructor(
    container: HTMLElement,
    callbacks: EngineCallbacks,
    initialConfig?: MachineConfig,
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.machineConfig = initialConfig ?? createDefaultMachine();
    const initialShape = this.machineConfig.cabinetShape ?? 'standard';
    this.chuteSizeCm = THREE.MathUtils.clamp(
      this.machineConfig.chuteSizeCm ?? DEFAULT_CHUTE_SIZE_CM,
      MIN_CHUTE_SIZE_CM,
      MAX_CHUTE_SIZE_CM,
    );
    this.prizeScale = THREE.MathUtils.clamp(
      this.machineConfig.prizeScale ?? DEFAULT_PRIZE_SCALE,
      MIN_PRIZE_SCALE,
      MAX_PRIZE_SCALE,
    );
    this.bounds = computeCabinetBounds(
      this.machineConfig.dimensions,
      initialShape,
      this.chuteSizeCm,
    );
    this.clawScale = THREE.MathUtils.clamp(
      this.machineConfig.clawScale,
      MIN_CLAW_SCALE,
      MAX_CLAW_SCALE,
    );
    this.gripStrength = THREE.MathUtils.clamp(
      this.machineConfig.gripStrength,
      0.1,
      1.0,
    );
    this.inwardThrow = THREE.MathUtils.clamp(
      this.machineConfig.inwardThrow ?? 0,
      0,
      100,
    );
    this.allowSwing = this.machineConfig.allowSwing !== false;
    const initInwardNorm = THREE.MathUtils.clamp(this.inwardThrow / 100, 0, 1);
    if (!this.allowSwing) {
      this.swingX = initInwardNorm * 0.24;
      this.swingZ = -initInwardNorm * 0.16;
      this.swingVelX = 0;
      this.swingVelZ = 0;
    } else if (initInwardNorm > 0) {
      this.swingX = 0.068 + initInwardNorm * 0.24;
      this.swingZ = -initInwardNorm * 0.16;
    }
    this.syncClawOpenAngles();
    this.targetProngAngle = this.idleOpenAngle;
    this.currentProngAngle = this.idleOpenAngle;
    this.isSoftwareGl = detectSoftwareWebGL();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
    );
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.maxAnisotropy = Math.min(
      8,
      this.renderer.capabilities.getMaxAnisotropy(),
    );

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x161b26);
    this.scene.fog = new THREE.FogExp2(0x161b26, 0.036);

    // Mandatory Studio Environment Reflection
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.scene.environment = pmremGenerator.fromScene(roomEnv, 0.04).texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    this.camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 120);
    const initFront = this.getFrontCameraPose(this.bounds);
    this.camera.position.set(...initFront.pos);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(...initFront.target);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.minDistance = 2.4;
    this.controls.maxDistance = 36;
    this.controls.maxPolarAngle = Math.PI * 0.49;
    this.controls.minPolarAngle = 0.12;
    this.controls.addEventListener('start', () => {
      this.camTransitionActive = false;
    });

    this.setupLighting();
    this.setupEnvironmentFloor();

    this.cabinet = buildClawMachineCabinet(
      this.scene,
      this.maxAnisotropy,
      this.isSoftwareGl,
      this.bounds,
      initialShape,
    );
    this.syncFloorScale();
    this.prizeTextures = createPrizeTexturePack(this.maxAnisotropy);

    this.confettiGeo = new THREE.PlaneGeometry(0.06, 0.04);
    this.confettiMats = [0xfbbf24, 0xf43f5e, 0x38bdf8, 0x34d399, 0xa78bfa].map(
      (c) =>
        new THREE.MeshBasicMaterial({
          color: c,
          side: THREE.DoubleSide,
        }),
    );

    this.applyMachineStyling(this.machineConfig);
    this.spawnInitialPrizes();
    this.updateGantryVisuals(0);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.tick();
  }

  private setupLighting(): void {
    // Cool hemisphere ambient fill (brighter sky to illuminate glossy yellow lacquer & white interior)
    const hemi = new THREE.HemisphereLight(0xf1f5f9, 0x334155, 1.08);
    this.scene.add(hemi);

    // Warm key directional light with tight shadow frustum
    const keyLight = new THREE.DirectionalLight(0xfff9eb, 2.0);
    keyLight.position.set(4.5, 8.2, 5.6);
    keyLight.castShadow = !this.isSoftwareGl;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 45;
    const d = 9.0;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    this.scene.add(keyLight);

    // Cool rim light from behind-left to carve cabinet silhouette
    const rimLight = new THREE.DirectionalLight(0xbae6fd, 0.9);
    rimLight.position.set(-4.5, 5.5, -4.5);
    this.scene.add(rimLight);

    // Studio softbox highlights on non-software WebGL
    if (!this.isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const leftSoftbox = new THREE.RectAreaLight(0xfff4e6, 2.2, 2.2, 3.6);
      leftSoftbox.position.set(-3.4, 3.2, 2.8);
      leftSoftbox.lookAt(0, 2.4, 0);
      this.scene.add(leftSoftbox);

      const rightSoftbox = new THREE.RectAreaLight(0xe0f2fe, 1.8, 2.2, 3.6);
      rightSoftbox.position.set(3.4, 3.2, 2.4);
      rightSoftbox.lookAt(0, 2.4, 0);
      this.scene.add(rightSoftbox);
    }
  }

  private setupEnvironmentFloor(): void {
    const floorTex = createArcadeFloorTexture(this.maxAnisotropy);
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.72,
      metalness: 0.14,
    });
    const floor = new THREE.Mesh(new THREE.CircleGeometry(24, 48), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Contact shadow plane directly beneath cabinet base
    const shadowTex = createContactShadowTexture();
    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(5.5, 5.1),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.set(0, 0.006, 0.08);
    this.scene.add(contactShadow);
    this.contactShadow = contactShadow;
  }

  private syncClawOpenAngles(): void {
    this.clawMaxWidthCm = THREE.MathUtils.clamp(
      this.machineConfig.clawMaxWidthCm ?? 42,
      20,
      48.5,
    );
    // Map configured opening width (200mm .. 485mm) directly to the visible jaw angle
    // so Jumbo / Super-Giant claws never get crushed shut when scaled up!
    const widthRatio = THREE.MathUtils.clamp(
      (this.clawMaxWidthCm - 20) / (48.5 - 20),
      0,
      1,
    );
    this.prongLenScale = 1.0;
    // 200mm -> -0.18 rad (narrower open), 420mm -> +0.04 rad (wide), 485mm -> +0.11 rad (max horizontal RJ pose)
    this.descendOpenAngle = THREE.MathUtils.lerp(-0.18, 0.11, widthRatio);
    // Keep claw clearly open at the top in IDLE, then flare slightly wider when dropping/releasing
    this.idleOpenAngle = Math.max(-0.22, this.descendOpenAngle - 0.08);
  }

  private getFrontCameraPose(bounds: CabinetBounds): {
    pos: [number, number, number];
    target: [number, number, number];
  } {
    const sizeRatio = Math.max(
      bounds.width / 3.3,
      bounds.depth / 2.9,
      bounds.showcaseHeight / 2.7,
    );
    const targetY = bounds.pitFloorY + bounds.showcaseHeight * 0.32;
    const dist = 5.75 * Math.max(0.86, sizeRatio);
    return {
      pos: [0, targetY + 0.2, dist],
      target: [0, targetY, 0.1],
    };
  }

  private syncFloorScale(): void {
    const sx = this.bounds.width / 3.3;
    const sz = this.bounds.depth / 2.9;
    this.contactShadow?.scale.set(sx, sz, 1);
  }

  private disposeCabinet(): void {
    this.scene.remove(this.cabinet.cabinetRoot);
    const disposedGeos = new Set<THREE.BufferGeometry>();
    const disposedMats = new Set<THREE.Material>();
    const disposedTexs = new Set<THREE.Texture>();
    this.cabinet.cabinetRoot.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        if (m.geometry && !disposedGeos.has(m.geometry)) {
          m.geometry.dispose();
          disposedGeos.add(m.geometry);
        }
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        for (const mat of mats) {
          if (!mat || disposedMats.has(mat)) continue;
          const std = mat as THREE.MeshStandardMaterial;
          if (std.map && !disposedTexs.has(std.map)) {
            std.map.dispose();
            disposedTexs.add(std.map);
          }
          if (std.emissiveMap && !disposedTexs.has(std.emissiveMap)) {
            std.emissiveMap.dispose();
            disposedTexs.add(std.emissiveMap);
          }
          mat.dispose();
          disposedMats.add(mat);
        }
      }
    });
    this.activeBackWallTex = null;
    this.activeMarqueeTex = null;
    this.activeCubeTex = null;
  }

  public applyMachineConfig(config: MachineConfig): void {
    this.machineConfig = config;
    this.clawScale = THREE.MathUtils.clamp(
      config.clawScale,
      MIN_CLAW_SCALE,
      MAX_CLAW_SCALE,
    );
    this.gripStrength = THREE.MathUtils.clamp(config.gripStrength, 0.1, 1.0);
    this.inwardThrow = THREE.MathUtils.clamp(config.inwardThrow ?? 0, 0, 100);
    this.allowSwing = config.allowSwing !== false;
    const cfgInwardNorm = THREE.MathUtils.clamp(this.inwardThrow / 100, 0, 1);
    if (!this.allowSwing) {
      this.swingX = cfgInwardNorm * 0.24;
      this.swingZ = -cfgInwardNorm * 0.16;
      this.swingVelX = 0;
      this.swingVelZ = 0;
    } else if (this.phase === 'IDLE') {
      this.swingX = Math.min(0.46, 0.068 + cfgInwardNorm * 0.24);
      this.swingZ = Math.max(-0.46, -cfgInwardNorm * 0.16);
    }
    this.syncClawOpenAngles();

    this.chuteSizeCm = THREE.MathUtils.clamp(
      config.chuteSizeCm ?? DEFAULT_CHUTE_SIZE_CM,
      MIN_CHUTE_SIZE_CM,
      MAX_CHUTE_SIZE_CM,
    );
    this.prizeScale = THREE.MathUtils.clamp(
      config.prizeScale ?? DEFAULT_PRIZE_SCALE,
      MIN_PRIZE_SCALE,
      MAX_PRIZE_SCALE,
    );
    const nextShape = config.cabinetShape ?? 'standard';
    const nextBounds = computeCabinetBounds(
      config.dimensions,
      nextShape,
      this.chuteSizeCm,
    );
    const shapeChanged = nextShape !== this.cabinet.cabinetShape;
    const dimensionsChanged =
      Math.abs(nextBounds.width - this.bounds.width) > 0.001 ||
      Math.abs(nextBounds.depth - this.bounds.depth) > 0.001 ||
      Math.abs(nextBounds.showcaseHeight - this.bounds.showcaseHeight) > 0.001 ||
      Math.abs(nextBounds.chuteHalfSize - this.bounds.chuteHalfSize) > 0.001;

    // Reset gantry if currently mid-grab when switching machines
    if (this.phase !== 'IDLE') {
      this.cableLen = 0.34;
      this.targetProngAngle = this.idleOpenAngle;
      this.currentProngAngle = this.idleOpenAngle;
      this.candidatePrize = null;
      this.grabbedPrize = null;
      this.releasedPrizeChecking = null;
      this.setPhase('IDLE');
    } else {
      this.targetProngAngle = this.idleOpenAngle;
      this.currentProngAngle = this.idleOpenAngle;
    }

    if (dimensionsChanged || shapeChanged) {
      this.disposeCabinet();
      this.bounds = nextBounds;
      this.cabinet = buildClawMachineCabinet(
        this.scene,
        this.maxAnisotropy,
        this.isSoftwareGl,
        this.bounds,
        nextShape,
      );
      this.syncFloorScale();
      this.clawX = THREE.MathUtils.clamp(
        this.clawX,
        this.bounds.gantryMinX,
        this.bounds.gantryMaxX,
      );
      this.clawZ = THREE.MathUtils.clamp(
        this.clawZ,
        this.bounds.gantryMinZ,
        this.bounds.gantryMaxZ,
      );
      const front = this.getFrontCameraPose(this.bounds);
      this.camTargetPos.set(...front.pos);
      this.camTargetLook.set(...front.target);
      this.camTransitionActive = true;
    }

    this.applyMachineStyling(config);
    this.restockPrizes();
    this.updateGantryVisuals(0);
  }

  private applyMachineStyling(config: MachineConfig): void {
    this.cabinet.clawHeadGroup.scale.setScalar(this.clawScale);

    // Update illuminated marquee title
    const marqueeMat = this.cabinet.marqueePanelMesh
      .material as THREE.MeshStandardMaterial;
    const prevMarqueeTex = marqueeMat.map;
    const nextMarqueeTex = createMarqueeTexture(
      this.maxAnisotropy,
      config.name || 'STARLINE CRANE',
    );
    marqueeMat.map = nextMarqueeTex;
    marqueeMat.emissiveMap = nextMarqueeTex;
    marqueeMat.needsUpdate = true;
    if (prevMarqueeTex && prevMarqueeTex !== nextMarqueeTex) {
      prevMarqueeTex.dispose();
    }
    this.activeMarqueeTex = nextMarqueeTex;

    // Update interior backwall texture
    this.setBackWallBackground(config.backgroundImageUrl || '');

    // Update cube exterior panel image when cabinet is in cube mode
    if (this.cabinet.cabinetShape === 'cube') {
      this.setCubeImage(config.cubeImageUrl || '');
    }
  }

  private setBackWallTexture(tex: THREE.Texture): void {
    const mat = this.cabinet.backWallMesh
      .material as THREE.MeshStandardMaterial;
    const prev = mat.map;
    mat.map = tex;
    mat.needsUpdate = true;
    if (prev && prev !== tex) {
      prev.dispose();
    }
    this.activeBackWallTex = tex;
  }

  private setBackWallBackground(bgUrl: string): void {
    const nonce = ++this.bgLoadNonce;
    const trimmed = bgUrl.trim();

    if (!trimmed) {
      this.setBackWallTexture(
        createInteriorBackpanelTexture(this.maxAnisotropy),
      );
      return;
    }

    if (trimmed.startsWith('preset:')) {
      this.setBackWallTexture(
        createPresetBackpanelTexture(this.maxAnisotropy, trimmed),
      );
      return;
    }

    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');
    loader.load(
      trimmed,
      (loaded) => {
        if (this.disposed || nonce !== this.bgLoadNonce) {
          loaded.dispose();
          return;
        }
        loaded.colorSpace = THREE.SRGBColorSpace;
        loaded.anisotropy = this.maxAnisotropy;
        loaded.needsUpdate = true;
        this.setBackWallTexture(loaded);
      },
      undefined,
      () => {
        if (this.disposed || nonce !== this.bgLoadNonce) return;
        this.setBackWallTexture(
          createInteriorBackpanelTexture(this.maxAnisotropy),
        );
      },
    );
  }

  private setCubeFaceTexture(tex: THREE.Texture): void {
    const first = this.cabinet.cubeFaceMeshes[0];
    if (!first) {
      tex.dispose();
      return;
    }
    const mat = first.material as THREE.MeshStandardMaterial;
    const prev = mat.map;
    mat.map = tex;
    mat.needsUpdate = true;
    for (let i = 1; i < this.cabinet.cubeFaceMeshes.length; i++) {
      const m = this.cabinet.cubeFaceMeshes[i]
        .material as THREE.MeshStandardMaterial;
      if (m !== mat) {
        m.map = tex;
        m.needsUpdate = true;
      }
    }
    if (prev && prev !== tex) {
      prev.dispose();
    }
    this.activeCubeTex = tex;
  }

  private setCubeImage(url: string): void {
    const nonce = ++this.cubeBgLoadNonce;
    const trimmed = url.trim();

    if (!trimmed) {
      this.setCubeFaceTexture(createCubeFaceTexture(this.maxAnisotropy));
      return;
    }

    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');
    loader.load(
      trimmed,
      (loaded) => {
        if (this.disposed || nonce !== this.cubeBgLoadNonce) {
          loaded.dispose();
          return;
        }
        loaded.colorSpace = THREE.SRGBColorSpace;
        loaded.anisotropy = this.maxAnisotropy;
        loaded.needsUpdate = true;
        this.setCubeFaceTexture(loaded);
      },
      undefined,
      () => {
        if (this.disposed || nonce !== this.cubeBgLoadNonce) return;
        this.setCubeFaceTexture(createCubeFaceTexture(this.maxAnisotropy));
      },
    );
  }

  public restockPrizes(): void {
    // Clear existing prizes cleanly
    for (const p of this.prizes) {
      this.scene.remove(p.mesh);
      p.mesh.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) {
            m.material.forEach((mat) => mat.dispose());
          } else {
            m.material.dispose();
          }
        }
      });
    }
    this.prizes = [];
    this.grabbedPrize = null;
    this.releasedPrizeChecking = null;
    this.spawnInitialPrizes();
  }

  private buildConfiguredPrizeList(): PrizeCatalogItem[] {
    const byId = new Map(PRIZE_CATALOG.map((c) => [c.id, c]));
    const list: PrizeCatalogItem[] = [];
    for (const slot of this.machineConfig.items) {
      const base = byId.get(slot.catalogId);
      if (!base) continue;
      const qty = Math.max(0, Math.min(12, Math.round(slot.quantity)));
      if (qty <= 0) continue;
      const hasCustomId = Boolean(slot.slotId && slot.slotId !== slot.catalogId);
      const hasOverrides =
        hasCustomId ||
        Boolean(slot.customName?.trim()) ||
        slot.customPoints !== undefined ||
        Boolean(slot.customColorHex);
      const item: PrizeCatalogItem = hasOverrides
        ? {
            ...base,
            id: slot.slotId ?? base.id,
            shapeId: base.id,
            name: slot.customName?.trim() || base.name,
            points:
              slot.customPoints !== undefined && slot.customPoints > 0
                ? slot.customPoints
                : base.points,
            accentHex: slot.customColorHex || base.accentHex,
          }
        : base;
      for (let q = 0; q < qty; q++) {
        list.push(item);
      }
    }
    // Shuffle deterministically-ish so different item types intermingle naturally in the pit
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = list[i];
      list[i] = list[j];
      list[j] = tmp;
    }
    return list;
  }

  private spawnInitialPrizes(): void {
    const configuredList = this.buildConfiguredPrizeList();
    const count = configuredList.length;
    const spawnHalfX = Math.max(0.3, this.bounds.pitHalfX - 0.26);
    const spawnHalfZ = Math.max(0.3, this.bounds.pitHalfZ - 0.26);
    for (let i = 0; i < count; i++) {
      const catalogItem = configuredList[i];
      const mesh = createPrizeMesh(catalogItem, i, this.prizeTextures);
      mesh.scale.setScalar(this.prizeScale);
      const scaledRadius = catalogItem.radius * this.prizeScale;

      // Distribute across pit avoiding the front-left chute corner
      let px = 0;
      let pz = 0;
      for (let attempt = 0; attempt < 24; attempt++) {
        px = THREE.MathUtils.randFloat(-spawnHalfX, spawnHalfX);
        pz = THREE.MathUtils.randFloat(-spawnHalfZ, spawnHalfZ);
        const inChuteZone =
          px <
            this.bounds.chuteCenterX +
              this.bounds.chuteHalfSize +
              scaledRadius +
              0.04 &&
          pz >
            this.bounds.chuteCenterZ -
              this.bounds.chuteHalfSize -
              scaledRadius -
              0.04;
        if (!inChuteZone) break;
      }

      const layer = Math.floor(i / 12);
      const py =
        this.bounds.pitFloorY + scaledRadius + layer * 0.34 * this.prizeScale;

      mesh.position.set(px, py, pz);
      mesh.rotation.set(
        THREE.MathUtils.randFloat(-0.28, 0.28),
        THREE.MathUtils.randFloat(0, Math.PI * 2),
        THREE.MathUtils.randFloat(-0.28, 0.28),
      );
      this.scene.add(mesh);

      this.prizes.push({
        id: `${catalogItem.id}-${i}-${Date.now()}`,
        catalogItem,
        mesh,
        position: new THREE.Vector3(px, py, pz),
        velocity: new THREE.Vector3(0, 0, 0),
        spin: new THREE.Vector3(0, 0, 0),
        radius: scaledRadius,
        isGrabbed: false,
        isFallingInChute: false,
      });
    }

    // Pre-settle physics pile before first frame renders
    for (let s = 0; s < 55; s++) {
      this.stepPrizePhysics(0.016);
    }
    this.callbacks.onRemainingCountChange(this.prizes.length);
  }

  public setMoveInput(input: MoveInput): void {
    this.moveInput.x = THREE.MathUtils.clamp(input.x, -1, 1);
    this.moveInput.z = THREE.MathUtils.clamp(input.z, -1, 1);
  }

  public setCameraPreset(preset: CameraPreset): void {
    const cfg = CAMERA_PRESETS[preset];
    this.camTargetPos.set(...cfg.pos);
    this.camTargetLook.set(...cfg.target);
    this.camTransitionActive = true;
  }

  public triggerDrop(): boolean {
    if (this.phase !== 'IDLE') return false;
    this.setPhase('DESCENDING');
    this.targetProngAngle = this.descendOpenAngle;
    this.candidatePrize = null;
    this.slippedThisAttempt = false;
    this.willSlip = false;
    this.buttonPressDepth = 0.025;
    arcadeAudio.stopServo();
    this.servoPlaying = false;
    arcadeAudio.playDropStart();
    return true;
  }

  public triggerEarlyRetract(): boolean {
    if (this.phase !== 'DESCENDING') return false;
    this.buttonPressDepth = 0.025;
    this.beginGrabbingPhase();
    return true;
  }

  private syncClawHeadWorldPose(): void {
    _pendulumEuler.set(-this.swingZ, 0, this.swingX, 'XYZ');
    _clawHeadQuat.setFromEuler(_pendulumEuler);
    _clawHeadPos
      .set(0, -(this.cableLen + 0.165 * this.clawScale), 0)
      .applyQuaternion(_clawHeadQuat);
    _clawHeadPos.x += this.clawX;
    _clawHeadPos.y += this.bounds.gantryRailY;
    _clawHeadPos.z += this.clawZ;
  }

  private getSwungClawTipPos(): { x: number; y: number; z: number } {
    this.syncClawHeadWorldPose();
    const hubY = computeHubY(this.currentProngAngle);
    const tipDistY = Math.abs(CLAW_TIP_Y);
    const tipLocalY =
      (hubY +
        (CLAW_TIP_X * Math.sin(this.currentProngAngle) -
          tipDistY * Math.cos(this.currentProngAngle)) *
          this.prongLenScale) *
      this.clawScale;
    _tipLocal.set(0, tipLocalY, 0).applyQuaternion(_clawHeadQuat).add(_clawHeadPos);
    return { x: _tipLocal.x, y: _tipLocal.y, z: _tipLocal.z };
  }

  private getLowestProngTipWorldY(prongAngle: number): number {
    this.syncClawHeadWorldPose();
    const hubY = computeHubY(prongAngle);
    const tipDistY = Math.abs(CLAW_TIP_Y);
    const cosA = Math.cos(prongAngle);
    const sinA = Math.sin(prongAngle);
    const radial =
      (CLAW_HUB_PIN_X +
        (CLAW_TIP_X * cosA + tipDistY * sinA) * this.prongLenScale) *
      this.clawScale;
    const localY =
      (hubY + (CLAW_TIP_X * sinA - tipDistY * cosA) * this.prongLenScale) *
      this.clawScale;
    const armAngles = [-Math.PI / 6, (-5 * Math.PI) / 6, Math.PI / 2];
    let minY = Infinity;
    for (let k = 0; k < 3; k++) {
      _tipLocal
        .set(
          Math.cos(armAngles[k]) * radial,
          localY,
          -Math.sin(armAngles[k]) * radial,
        )
        .applyQuaternion(_clawHeadQuat)
        .add(_clawHeadPos);
      if (_tipLocal.y < minY) minY = _tipLocal.y;
    }
    return minY;
  }

  private setPhase(next: ClawPhase): void {
    this.phase = next;
    this.phaseTimer = 0;
    if (next === 'RETURNING') {
      this.chuteHoverTimer = 0;
    }
    if (next === 'DESCENDING' || next === 'GRABBING') {
      arcadeAudio.setMusicMood('active');
    } else if (next === 'LIFTING' || next === 'RETURNING') {
      arcadeAudio.setMusicMood('lift');
    } else {
      arcadeAudio.setMusicMood('idle');
    }
    this.callbacks.onPhaseChange(next);
  }

  private spawnConfettiBurst(origin: THREE.Vector3): void {
    for (let i = 0; i < 42; i++) {
      const mat = this.confettiMats[i % this.confettiMats.length];
      const mesh = new THREE.Mesh(this.confettiGeo, mat);
      mesh.position.copy(origin);
      this.scene.add(mesh);

      this.confetti.push({
        mesh,
        velocity: new THREE.Vector3(
          THREE.MathUtils.randFloat(-1.4, 1.4),
          THREE.MathUtils.randFloat(1.4, 3.2),
          THREE.MathUtils.randFloat(-0.6, 1.8),
        ),
        spin: new THREE.Vector3(
          THREE.MathUtils.randFloat(-8, 8),
          THREE.MathUtils.randFloat(-8, 8),
          THREE.MathUtils.randFloat(-8, 8),
        ),
        life: 0,
        maxLife: THREE.MathUtils.randFloat(1.3, 2.2),
      });
    }
  }

  private findBestCandidateInBasket(): PrizeBody | null {
    this.syncClawHeadWorldPose();
    _invClawQuat.copy(_clawHeadQuat).invert();

    let best: PrizeBody | null = null;
    let bestScore = -1;
    const s = this.clawScale;

    for (const p of this.prizes) {
      if (p.isFallingInChute || p.isGrabbed) continue;
      _v1.copy(p.position).sub(_clawHeadPos).applyQuaternion(_invClawQuat);
      const distXZ = Math.hypot(_v1.x, _v1.z);
      const pLen = this.prongLenScale;
      const tipRadius =
        (CLAW_HUB_PIN_X +
          (CLAW_TIP_X * Math.cos(this.descendOpenAngle) +
            Math.abs(CLAW_TIP_Y) * Math.sin(this.descendOpenAngle)) *
            pLen) *
        s;
      const maxReach = p.radius + tipRadius * 0.52;
      if (
        distXZ <= maxReach &&
        _v1.y >= -0.58 * s * pLen &&
        _v1.y <= -0.14 * s
      ) {
        const align = 1 - THREE.MathUtils.clamp(distXZ / maxReach, 0, 1);
        const heightFit =
          1 - THREE.MathUtils.clamp(Math.abs(_v1.y + 0.37 * s) / (0.24 * s), 0, 1);
        const score = align * 0.75 + heightFit * 0.25;
        if (score > bestScore) {
          bestScore = score;
          best = p;
        }
      }
    }
    return best;
  }

  private beginGrabbingPhase(): void {
    this.candidatePrize = this.findBestCandidateInBasket();
    this.targetProngAngle = -0.52;
    this.setPhase('GRABBING');
  }

  private clampPrizeInsidePit(p: PrizeBody): void {
    const minY = this.bounds.pitFloorY + p.radius * 0.92;
    if (p.position.y < minY) p.position.y = minY;
    const minX = -this.bounds.pitHalfX + p.radius;
    const maxX = this.bounds.pitHalfX - p.radius;
    const minZ = -this.bounds.pitHalfZ + p.radius;
    const maxZ = this.bounds.pitHalfZ - p.radius;
    p.position.x = THREE.MathUtils.clamp(p.position.x, minX, maxX);
    p.position.z = THREE.MathUtils.clamp(p.position.z, minZ, maxZ);

    const chuteRightX = this.bounds.chuteCenterX + this.bounds.chuteHalfSize;
    const chuteBackZ = this.bounds.chuteCenterZ - this.bounds.chuteHalfSize;
    const wallTopY = this.bounds.pitFloorY + this.bounds.chuteWallHeight;
    if (
      p.position.y - p.radius < wallTopY &&
      p.position.z > chuteBackZ - p.radius &&
      p.position.x < chuteRightX + p.radius
    ) {
      const penX = chuteRightX + p.radius - p.position.x;
      const penZ = p.position.z - (chuteBackZ - p.radius);
      if (penX < penZ) {
        p.position.x = chuteRightX + p.radius;
      } else {
        p.position.z = chuteBackZ - p.radius;
      }
    }
    p.mesh.position.copy(p.position);
  }

  private resolveClawPitCollisions(
    prongAngle: number,
    excludePrize: PrizeBody | null,
  ): void {
    this.syncClawHeadWorldPose();
    const broadMargin = 0.56 * this.clawScale;
    for (const p of this.prizes) {
      if (p === excludePrize || p.isGrabbed || p.isFallingInChute) continue;
      if (p.position.distanceToSquared(_clawHeadPos) > (p.radius + broadMargin * this.prongLenScale) ** 2) {
        continue;
      }
      evaluateClawPrizeContact(
        p.catalogItem.shapeId ?? p.catalogItem.id,
        p.position,
        p.mesh.quaternion,
        _clawHeadPos,
        _clawHeadQuat,
        prongAngle,
        _contactEval,
        this.clawScale,
        this.prongLenScale,
        this.prizeScale,
      );
      if (_contactEval.maxPenetration > 0.0005) {
        p.position.addScaledVector(_contactEval.pushWorld, 0.85);
        this.clampPrizeInsidePit(p);
        // Gentle velocity kick so bumped prizes settle naturally
        p.velocity.addScaledVector(_contactEval.pushWorld, 2.5);
      }
    }
  }

  private solveGrabClosure(prevAngle: number, desiredAngle: number): number {
    const candidate = this.candidatePrize;
    if (!candidate || candidate.isFallingInChute) {
      return desiredAngle;
    }

    const shapeId = candidate.catalogItem.shapeId ?? candidate.catalogItem.id;
    this.syncClawHeadWorldPose();

    // 1. Gently corral/center the candidate prize inside the closing 3-prong basket
    for (let iter = 0; iter < 3; iter++) {
      evaluateClawPrizeContact(
        shapeId,
        candidate.position,
        candidate.mesh.quaternion,
        _clawHeadPos,
        _clawHeadQuat,
        desiredAngle,
        _contactEval,
        this.clawScale,
        this.prongLenScale,
        this.prizeScale,
      );
      if (_contactEval.maxPenetration <= 0.0005) break;
      candidate.position.addScaledVector(_contactEval.pushWorld, 0.62);
      this.clampPrizeInsidePit(candidate);
    }

    // 2. Check if the prize is now pinched/blocked from further closure
    evaluateClawPrizeContact(
      shapeId,
      candidate.position,
      candidate.mesh.quaternion,
      _clawHeadPos,
      _clawHeadQuat,
      desiredAngle,
      _contactEval,
      this.clawScale,
      this.prongLenScale,
      this.prizeScale,
    );

    if (_contactEval.maxPenetration <= 0.0012) {
      return desiredAngle;
    }

    // 3. Bisection search: find exact contact angle where prongs touch prize without passing through
    let lo = desiredAngle;
    let hi = Math.min(
      Math.max(0.14, this.descendOpenAngle),
      Math.max(prevAngle, desiredAngle) + 0.05,
    );
    for (let b = 0; b < 7; b++) {
      const mid = 0.5 * (lo + hi);
      evaluateClawPrizeContact(
        shapeId,
        candidate.position,
        candidate.mesh.quaternion,
        _clawHeadPos,
        _clawHeadQuat,
        mid,
        _contactEval,
        this.clawScale,
        this.prongLenScale,
        this.prizeScale,
      );
      if (_contactEval.maxPenetration > 0.001) {
        lo = mid;
      } else {
        hi = mid;
      }
    }
    return hi;
  }

  private finalizeGrabSelection(): void {
    const candidate = this.candidatePrize;
    this.candidatePrize = null;

    if (!candidate || candidate.isFallingInChute) {
      this.grabbedPrize = null;
      this.targetProngAngle = -0.52;
      arcadeAudio.playGrabClamp(false);
      return;
    }

    const shapeId = candidate.catalogItem.shapeId ?? candidate.catalogItem.id;
    this.syncClawHeadWorldPose();
    _invClawQuat.copy(_clawHeadQuat).invert();
    _v1.copy(candidate.position).sub(_clawHeadPos).applyQuaternion(_invClawQuat);
    const radialDist = Math.hypot(_v1.x, _v1.z);

    evaluateClawPrizeContact(
      shapeId,
      candidate.position,
      candidate.mesh.quaternion,
      _clawHeadPos,
      _clawHeadQuat,
      this.currentProngAngle,
      _contactEval,
      this.clawScale,
      this.prongLenScale,
      this.prizeScale,
    );

    // Ensure zero residual penetration at final lock angle
    if (_contactEval.maxPenetration > 0.001) {
      let openAngle = this.currentProngAngle;
      const maxRelease = Math.max(0.14, this.descendOpenAngle);
      for (let step = 0; step < 6; step++) {
        openAngle = Math.min(maxRelease, openAngle + 0.015);
        evaluateClawPrizeContact(
          shapeId,
          candidate.position,
          candidate.mesh.quaternion,
          _clawHeadPos,
          _clawHeadQuat,
          openAngle,
          _contactEval,
          this.clawScale,
          this.prongLenScale,
          this.prizeScale,
        );
        if (_contactEval.maxPenetration <= 0.001) break;
      }
      this.currentProngAngle = openAngle;
    }

    const s = this.clawScale;
    const pLen = this.prongLenScale;
    const insideBasket =
      radialDist <= candidate.radius * 0.85 + 0.045 * s * pLen &&
      _v1.y >= -0.56 * s * pLen &&
      _v1.y <= -0.2 * s;
    const clampedByProngs =
      (_contactEval.armsTouchingCount >= 2 || this.currentProngAngle > -0.41) &&
      _contactEval.minClearance <= 0.048 * s * pLen;

    if (insideBasket && clampedByProngs) {
      this.grabbedPrize = candidate;
      candidate.isGrabbed = true;
      candidate.velocity.set(0, 0, 0);

      this.clampedProngAngle = this.currentProngAngle;
      this.targetProngAngle = this.clampedProngAngle;

      // Save prize pose in clawHead local space so prongs hold it tightly without clipping
      this.grabbedLocalPos.copy(_v1);
      this.grabbedLocalQuat.copy(_invClawQuat).multiply(candidate.mesh.quaternion);

      if (this.allowSwing) {
        // Weighted rightward swing kick when picking up an item
        this.swingVelX += 1.05;
      }

      arcadeAudio.playGrabClamp(true);

      // Grip strength controls hold reliability during lifting
      const weakness = 1 - this.gripStrength;
      const offCenter =
        radialDist > 0.065 * s || _contactEval.armsTouchingCount < 3;
      let slipChance: number;
      if (this.gripStrength >= 0.96) {
        slipChance = offCenter ? 0.12 : 0;
      } else if (offCenter) {
        slipChance = THREE.MathUtils.clamp(0.28 + weakness * 0.68, 0.08, 0.96);
      } else {
        slipChance = THREE.MathUtils.clamp(
          (0.04 + weakness * 0.65) * candidate.catalogItem.weight,
          0,
          0.92,
        );
      }

      if (Math.random() < slipChance) {
        this.willSlip = true;
        this.slipTriggerY = THREE.MathUtils.randFloat(0.75, 1.35);
      } else {
        this.willSlip = false;
      }
    } else {
      this.grabbedPrize = null;
      this.targetProngAngle = -0.52;
      arcadeAudio.playGrabClamp(false);
    }
  }

  private stepClawStateMachine(dt: number): void {
    this.phaseTimer += dt;

    // Smooth button spring return
    this.buttonPressDepth = THREE.MathUtils.damp(
      this.buttonPressDepth,
      0,
      14,
      dt,
    );
    this.cabinet.dropButtonCap.position.y =
      this.cabinet.dropButtonBaseY - this.buttonPressDepth;

    // Smooth prong actuation (skip generic damp during GRABBING where contact bisection controls angle)
    const prevProngAngle = this.currentProngAngle;
    if (this.phase !== 'GRABBING') {
      const prongSpeed = this.slippedThisAttempt
        ? 18
        : this.phase === 'DESCENDING' || this.phase === 'RELEASING'
          ? 12
          : 10;
      this.currentProngAngle = THREE.MathUtils.damp(
        this.currentProngAngle,
        this.targetProngAngle,
        prongSpeed,
        dt,
      );
    }

    const prevVelX = this.gantryVelX;
    const prevVelZ = this.gantryVelZ;

    if (this.phase === 'IDLE') {
      const maxSpeed = 1.35;
      const targetVx = this.moveInput.x * maxSpeed;
      const targetVz = this.moveInput.z * maxSpeed;

      this.gantryVelX = THREE.MathUtils.damp(this.gantryVelX, targetVx, 11, dt);
      this.gantryVelZ = THREE.MathUtils.damp(this.gantryVelZ, targetVz, 11, dt);

      const moving =
        Math.abs(this.moveInput.x) > 0.05 ||
        Math.abs(this.moveInput.z) > 0.05 ||
        Math.hypot(this.gantryVelX, this.gantryVelZ) > 0.12;

      if (moving && !this.servoPlaying) {
        arcadeAudio.startServo();
        this.servoPlaying = true;
      } else if (!moving && this.servoPlaying) {
        arcadeAudio.stopServo();
        this.servoPlaying = false;
      }

      this.clawX += this.gantryVelX * dt;
      this.clawZ += this.gantryVelZ * dt;

      if (this.clawX <= this.bounds.gantryMinX) {
        this.clawX = this.bounds.gantryMinX;
        this.gantryVelX = Math.max(0, this.gantryVelX);
      } else if (this.clawX >= this.bounds.gantryMaxX) {
        this.clawX = this.bounds.gantryMaxX;
        this.gantryVelX = Math.min(0, this.gantryVelX);
      }

      if (this.clawZ <= this.bounds.gantryMinZ) {
        this.clawZ = this.bounds.gantryMinZ;
        this.gantryVelZ = Math.max(0, this.gantryVelZ);
      } else if (this.clawZ >= this.bounds.gantryMaxZ) {
        this.clawZ = this.bounds.gantryMaxZ;
        this.gantryVelZ = Math.min(0, this.gantryVelZ);
      }

      // Drive physical joystick tilt toward player input
      this.cabinet.joystickPivot.rotation.z = THREE.MathUtils.damp(
        this.cabinet.joystickPivot.rotation.z,
        -this.moveInput.x * 0.34,
        14,
        dt,
      );
      this.cabinet.joystickPivot.rotation.x = THREE.MathUtils.damp(
        this.cabinet.joystickPivot.rotation.x,
        this.moveInput.z * 0.34,
        14,
        dt,
      );

      this.targetProngAngle = this.idleOpenAngle;
    } else {
      const canPumpSwing =
        this.allowSwing &&
        (this.phase === 'LIFTING' || this.phase === 'RETURNING');
      this.cabinet.joystickPivot.rotation.z = THREE.MathUtils.damp(
        this.cabinet.joystickPivot.rotation.z,
        canPumpSwing ? -this.moveInput.x * 0.34 : 0,
        10,
        dt,
      );
      this.cabinet.joystickPivot.rotation.x = THREE.MathUtils.damp(
        this.cabinet.joystickPivot.rotation.x,
        canPumpSwing ? this.moveInput.z * 0.34 : 0,
        10,
        dt,
      );
      if (this.phase !== 'RETURNING') {
        this.gantryVelX = THREE.MathUtils.damp(this.gantryVelX, 0, 12, dt);
        this.gantryVelZ = THREE.MathUtils.damp(this.gantryVelZ, 0, 12, dt);
      }
      // Allow player to actively give the claw a swing during lifting/returning
      if (canPumpSwing) {
        this.swingVelX += this.moveInput.x * 2.9 * dt;
        this.swingVelZ += this.moveInput.z * 2.1 * dt;
      }
    }

    const effLen = this.cableLen + 0.34 * this.clawScale;
    const inwardNorm = THREE.MathUtils.clamp(this.inwardThrow / 100, 0, 1);
    const isDroppingOrGrabbing =
      this.phase === 'DESCENDING' || this.phase === 'GRABBING';
    // At the top (IDLE / LIFTING / RETURNING / RELEASING), claw tilts upper-right (+X, -Z).
    // When dropping down to grab (DESCENDING / GRABBING), claw straightens vertically to 0,0!
    const inwardTiltX = isDroppingOrGrabbing ? 0 : inwardNorm * 0.24;
    const inwardTiltZ = isDroppingOrGrabbing ? 0 : -inwardNorm * 0.16;

    if (!this.allowSwing) {
      const tiltSpeed = isDroppingOrGrabbing ? 14 : 10;
      this.swingX = THREE.MathUtils.damp(this.swingX, inwardTiltX, tiltSpeed, dt);
      this.swingZ = THREE.MathUtils.damp(this.swingZ, inwardTiltZ, tiltSpeed, dt);
      this.swingVelX = 0;
      this.swingVelZ = 0;
    } else if (isDroppingOrGrabbing) {
      // Straighten vertically smoothly and quickly as the claw descends over the prize
      this.swingX = THREE.MathUtils.damp(this.swingX, 0, 11, dt);
      this.swingZ = THREE.MathUtils.damp(this.swingZ, 0, 11, dt);
      this.swingVelX = THREE.MathUtils.damp(this.swingVelX, 0, 12, dt);
      this.swingVelZ = THREE.MathUtils.damp(this.swingVelZ, 0, 12, dt);
    } else {
      // 2-axis pendulum swing physics (rightward bias + upper-right diagonal slant at the top)
      const safeDt = Math.max(dt, 0.001);
      const accelX = THREE.MathUtils.clamp(
        (this.gantryVelX - prevVelX) / safeDt,
        -18,
        18,
      );
      const accelZ = THREE.MathUtils.clamp(
        (this.gantryVelZ - prevVelZ) / safeDt,
        -18,
        18,
      );

      const gravity = 15.0;
      const restSwingX = THREE.MathUtils.clamp(
        (this.grabbedPrize ? 0.175 : 0.068) + inwardTiltX,
        -0.46,
        0.46,
      );
      const restSwingZ = THREE.MathUtils.clamp(inwardTiltZ, -0.46, 0.46);
      const swingDamping =
        this.phase === 'IDLE'
          ? 0.52
          : this.phase === 'LIFTING' || this.phase === 'RETURNING'
            ? 0.72
            : 1.35;
      const accelCoupling = this.phase === 'IDLE' ? 0.92 : 0.72;

      const alphaX =
        -(gravity / effLen) * Math.sin(this.swingX - restSwingX) -
        swingDamping * this.swingVelX -
        (accelX / Math.max(0.65, effLen)) * accelCoupling * Math.cos(this.swingX);
      const alphaZ =
        -(gravity / effLen) * Math.sin(this.swingZ - restSwingZ) -
        swingDamping * this.swingVelZ -
        (accelZ / Math.max(0.65, effLen)) * accelCoupling * Math.cos(this.swingZ);

      this.swingVelX += alphaX * dt;
      this.swingVelZ += alphaZ * dt;
      this.swingX = THREE.MathUtils.clamp(
        this.swingX + this.swingVelX * dt,
        -0.46,
        0.46,
      );
      this.swingZ = THREE.MathUtils.clamp(
        this.swingZ + this.swingVelZ * dt,
        -0.46,
        0.46,
      );

      // Keep swung claw inside tempered glass enclosure with gentle rebound
      const tipDist = this.cableLen + 0.58 * this.clawScale;
      const wallLimitX = this.bounds.pitHalfX - 0.11;
      const wallLimitZ = this.bounds.pitHalfZ - 0.11;
      const maxAngleXPos = Math.asin(
        THREE.MathUtils.clamp((wallLimitX - this.clawX) / tipDist, -1, 1),
      );
      const maxAngleXNeg = Math.asin(
        THREE.MathUtils.clamp((-wallLimitX - this.clawX) / tipDist, -1, 1),
      );
      if (this.swingX > maxAngleXPos) {
        this.swingX = maxAngleXPos;
        this.swingVelX = -Math.abs(this.swingVelX) * 0.45;
      } else if (this.swingX < maxAngleXNeg) {
        this.swingX = maxAngleXNeg;
        this.swingVelX = Math.abs(this.swingVelX) * 0.45;
      }

      const maxAngleZPos = Math.asin(
        THREE.MathUtils.clamp((wallLimitZ - this.clawZ) / tipDist, -1, 1),
      );
      const maxAngleZNeg = Math.asin(
        THREE.MathUtils.clamp((-wallLimitZ - this.clawZ) / tipDist, -1, 1),
      );
      if (this.swingZ > maxAngleZPos) {
        this.swingZ = maxAngleZPos;
        this.swingVelZ = -Math.abs(this.swingVelZ) * 0.45;
      } else if (this.swingZ < maxAngleZNeg) {
        this.swingZ = maxAngleZNeg;
        this.swingVelZ = Math.abs(this.swingVelZ) * 0.45;
      }
    }

    if (this.phase === 'DESCENDING') {
      const dropSpeed = 1.42;
      this.cableLen += dropSpeed * dt;
      this.syncClawHeadWorldPose();

      const lowestTipY = this.getLowestProngTipWorldY(this.currentProngAngle);
      let hitTarget = lowestTipY <= this.bounds.pitFloorY + 0.025;
      if (hitTarget) {
        const overFloor = this.bounds.pitFloorY + 0.025 - lowestTipY;
        this.cableLen = Math.max(0.34, this.cableLen - overFloor);
      }

      // Prevent descending straight into the chute divider wall
      const tip = this.getSwungClawTipPos();
      const overChute =
        tip.x < this.bounds.chuteCenterX + this.bounds.chuteHalfSize + 0.06 &&
        tip.z > this.bounds.chuteCenterZ - this.bounds.chuteHalfSize - 0.06;
      if (overChute && lowestTipY <= this.bounds.pitFloorY + 0.32) {
        hitTarget = true;
      }

      // Full 3D claw-to-prize collision check during descent
      if (!hitTarget) {
        const broadMargin = 0.56 * this.clawScale * this.prongLenScale;
        for (const p of this.prizes) {
          if (p.isFallingInChute) continue;
          if (
            p.position.distanceToSquared(_clawHeadPos) >
            (p.radius + broadMargin) ** 2
          ) {
            continue;
          }
          evaluateClawPrizeContact(
            p.catalogItem.shapeId ?? p.catalogItem.id,
            p.position,
            p.mesh.quaternion,
            _clawHeadPos,
            _clawHeadQuat,
            this.currentProngAngle,
            _contactEval,
            this.clawScale,
            this.prongLenScale,
            this.prizeScale,
          );
          if (_contactEval.maxPenetration > 0.001) {
            if (_contactEval.coreHitTop || _contactEval.prongHitTop) {
              // Upper yoke or prong shoulder landed squarely on top of a prize
              this.cableLen = Math.max(
                0.34,
                this.cableLen - Math.min(0.03, _contactEval.maxPenetration),
              );
              hitTarget = true;
              break;
            }
            // Lower blade/tip grazed a prize: push prize out of prong path
            p.position.addScaledVector(_contactEval.pushWorld, 0.85);
            const floorY = this.bounds.pitFloorY + p.radius * 0.92;
            if (p.position.y <= floorY && _contactEval.pushWorld.y < -0.006) {
              // Tip hit a floor-supported prize vertically -> stop descent
              p.position.y = floorY;
              this.cableLen = Math.max(
                0.34,
                this.cableLen - Math.min(0.025, _contactEval.maxPenetration),
              );
              hitTarget = true;
              break;
            }
            this.clampPrizeInsidePit(p);
            p.velocity.addScaledVector(_contactEval.pushWorld, 2.2);
          }
        }
      }

      if (hitTarget || this.cableLen >= this.bounds.maxCableLen) {
        this.beginGrabbingPhase();
      }
    } else if (this.phase === 'GRABBING') {
      const desiredAngle = THREE.MathUtils.damp(
        prevProngAngle,
        this.targetProngAngle,
        10,
        dt,
      );
      this.currentProngAngle = this.solveGrabClosure(
        prevProngAngle,
        desiredAngle,
      );
      this.resolveClawPitCollisions(
        this.currentProngAngle,
        this.candidatePrize,
      );

      if (this.phaseTimer >= 0.46) {
        this.finalizeGrabSelection();
        this.setPhase('LIFTING');
      }
    } else if (this.phase === 'LIFTING') {
      const liftSpeed = 1.18;
      this.cableLen = Math.max(0.34, this.cableLen - liftSpeed * dt);

      if (
        this.grabbedPrize &&
        this.willSlip &&
        this.cableLen <= this.slipTriggerY
      ) {
        // Prize slips downward as the prongs release outward
        this.grabbedPrize.isGrabbed = false;
        this.grabbedPrize.velocity.set(
          THREE.MathUtils.randFloat(-0.22, 0.22),
          -0.55,
          THREE.MathUtils.randFloat(-0.22, 0.22),
        );
        this.grabbedPrize = null;
        this.willSlip = false;
        this.slippedThisAttempt = true;
        this.targetProngAngle = this.descendOpenAngle;
        arcadeAudio.playSlip();
      }

      if (this.cableLen <= 0.35) {
        this.cableLen = 0.34;
        this.setPhase('RETURNING');
      }
    } else if (this.phase === 'RETURNING') {
      const inwardNorm = THREE.MathUtils.clamp(this.inwardThrow / 100, 0, 1);
      const baseTargetX =
        this.grabbedPrize && this.allowSwing
          ? this.bounds.chuteCenterX + 0.24
          : this.bounds.chuteCenterX;
      const targetX = this.grabbedPrize
        ? THREE.MathUtils.clamp(
            baseTargetX + inwardNorm * (this.bounds.pitHalfX * 1.15),
            this.bounds.gantryMinX,
            this.bounds.gantryMaxX - 0.12,
          )
        : baseTargetX;
      const targetZ = this.grabbedPrize
        ? THREE.MathUtils.clamp(
            this.bounds.chuteCenterZ -
              inwardNorm * (this.bounds.pitHalfZ * 0.72),
            this.bounds.gantryMinZ,
            this.bounds.gantryMaxZ,
          )
        : this.bounds.chuteCenterZ;
      const dx = targetX - this.clawX;
      const dz = targetZ - this.clawZ;
      const dist = Math.hypot(dx, dz);

      if (dist < 0.03) {
        this.clawX = targetX;
        this.clawZ = targetZ;
        this.gantryVelX = 0;
        this.gantryVelZ = 0;

        if (this.grabbedPrize) {
          this.chuteHoverTimer += dt;
          const chuteRightX =
            this.bounds.chuteCenterX + this.bounds.chuteHalfSize;
          const clearedRim =
            inwardNorm === 0 &&
            this.grabbedPrize.position.x <= chuteRightX - 0.12;
          const hoverWait = inwardNorm > 0 ? 0.12 : 0.85;
          if (clearedRim || this.chuteHoverTimer >= hoverWait) {
            this.targetProngAngle = this.descendOpenAngle;
            this.grabbedPrize.isGrabbed = false;
            const throwVx = inwardNorm * 2.2;
            const throwVz = -inwardNorm * 1.05;
            const throwVy = inwardNorm > 0.05 ? 0.35 * inwardNorm : -0.5;
            this.grabbedPrize.velocity.set(
              Math.cos(this.swingX) * this.swingVelX * effLen * 0.9 + throwVx,
              throwVy,
              Math.cos(this.swingZ) * this.swingVelZ * effLen * 0.9 + throwVz,
            );
            this.releasedPrizeChecking = this.grabbedPrize;
            this.grabbedPrize = null;
            this.setPhase('RELEASING');
          }
        } else {
          this.targetProngAngle = this.descendOpenAngle;
          arcadeAudio.playMiss();
          this.callbacks.onOutcome({
            won: false,
            slipped: this.slippedThisAttempt,
            prize: null,
          });
          this.setPhase('RELEASING');
        }
      } else {
        const returnSpeed = 1.25;
        const step = Math.min(dist, returnSpeed * dt);
        const vx = (dx / dist) * returnSpeed;
        const vz = (dz / dist) * returnSpeed;
        this.gantryVelX = THREE.MathUtils.damp(this.gantryVelX, vx, 10, dt);
        this.gantryVelZ = THREE.MathUtils.damp(this.gantryVelZ, vz, 10, dt);
        this.clawX += (dx / dist) * step;
        this.clawZ += (dz / dist) * step;
      }
    } else if (this.phase === 'RELEASING') {
      if (this.releasedPrizeChecking) {
        const dropped = this.releasedPrizeChecking;
        const wonOrInChute =
          dropped.isFallingInChute || !this.prizes.includes(dropped);
        if (wonOrInChute && this.phaseTimer >= 0.68) {
          this.releasedPrizeChecking = null;
          this.targetProngAngle = this.idleOpenAngle;
          this.setPhase('IDLE');
        } else if (!wonOrInChute && this.phaseTimer >= 0.95) {
          // Item hit the chute rim / fell back into the pit instead of clearing the chute
          this.releasedPrizeChecking = null;
          arcadeAudio.playMiss();
          this.callbacks.onOutcome({
            won: false,
            slipped: false,
            prize: null,
          });
          this.targetProngAngle = this.idleOpenAngle;
          this.setPhase('IDLE');
        }
      } else if (this.phaseTimer >= 0.68) {
        this.targetProngAngle = this.idleOpenAngle;
        this.setPhase('IDLE');
      }
    }

    // Keep grabbed prize cradled rigidly in clawHead local pose (zero relative pass-through)
    if (this.grabbedPrize && this.grabbedPrize.isGrabbed) {
      this.syncClawHeadWorldPose();
      this.grabbedPrize.position
        .copy(this.grabbedLocalPos)
        .applyQuaternion(_clawHeadQuat)
        .add(_clawHeadPos);
      this.grabbedPrize.mesh.position.copy(this.grabbedPrize.position);
      this.grabbedPrize.mesh.quaternion
        .copy(_clawHeadQuat)
        .multiply(this.grabbedLocalQuat);
    }

    // Prevent any other prizes from passing through the claw prongs/head at any time
    if (this.phase !== 'GRABBING') {
      this.resolveClawPitCollisions(this.currentProngAngle, this.grabbedPrize);
    }

    this.updateGantryVisuals(dt);
  }

  private updateGantryVisuals(_dt: number): void {
    this.cabinet.bridgeGroup.position.z = this.clawZ;
    this.cabinet.carriageGroup.position.x = this.clawX;

    // Swing the entire pendulum (cable + claw head) on both X and Z axes
    this.cabinet.pendulumPivot.rotation.z = this.swingX;
    this.cabinet.pendulumPivot.rotation.x = -this.swingZ;

    // Cable stretches from carriage winch (y=0) down to top of chrome crown
    this.cabinet.cableMesh.scale.y = this.cableLen;
    this.cabinet.cableMesh.position.y = -this.cableLen / 2;

    // Claw top silver cap sits at +0.165 * clawScale in clawHead local coords
    this.cabinet.clawHeadGroup.position.y = -(
      this.cableLen +
      0.165 * this.clawScale
    );

    // Kinematic plunger hub + exposed silver coil spring + pinned diagonal gold link bars
    const closeAmount = THREE.MathUtils.clamp(
      (0.14 - this.currentProngAngle) / 0.6,
      -0.8,
      1,
    );
    const hubY = -0.195 + closeAmount * 0.048;
    const shaftTop = -0.092;
    const shaftLen = Math.max(0.02, shaftTop - hubY);
    this.cabinet.plungerShaft.scale.y = shaftLen;
    this.cabinet.plungerShaft.position.y = shaftTop - shaftLen / 2;

    const springBottom = hubY + 0.028;
    const springLen = Math.max(0.025, shaftTop - springBottom);
    this.cabinet.coilSpringMesh.scale.y = springLen;
    this.cabinet.coilSpringMesh.position.y = shaftTop - springLen / 2;

    this.cabinet.lowerHubGroup.position.y = hubY;

    const cosA = Math.cos(this.currentProngAngle);
    const sinA = Math.sin(this.currentProngAngle);
    for (const arm of this.cabinet.armRigs) {
      arm.pivot.position.y = hubY;
      arm.pivot.rotation.z = this.currentProngAngle;
      arm.pivot.scale.setScalar(this.prongLenScale);

      const cx =
        arm.hubPinX + (arm.midOffset * cosA - 0.006 * sinA) * this.prongLenScale;
      const cy =
        hubY + (arm.midOffset * sinA + 0.006 * cosA) * this.prongLenScale;
      const dx = cx - arm.collarPinX;
      const dy = cy - arm.collarPinY;
      const dist = Math.hypot(dx, dy);

      arm.upperLink.position.set(
        (arm.collarPinX + cx) * 0.5,
        (arm.collarPinY + cy) * 0.5,
        0,
      );
      arm.upperLink.rotation.z = Math.atan2(dy, dx) - Math.PI / 2;
      arm.upperLink.scale.y = dist / arm.baseLinkLen;
    }
  }

  private stepPrizePhysics(dt: number): void {
    const gravity = -9.2;
    const minX = -this.bounds.pitHalfX;
    const maxX = this.bounds.pitHalfX;
    const minZ = -this.bounds.pitHalfZ;
    const maxZ = this.bounds.pitHalfZ;
    const chuteRightX = this.bounds.chuteCenterX + this.bounds.chuteHalfSize;
    const chuteBackZ = this.bounds.chuteCenterZ - this.bounds.chuteHalfSize;

    for (let i = this.prizes.length - 1; i >= 0; i--) {
      const p = this.prizes[i];
      if (p.isGrabbed) continue;

      if (this.phase === 'GRABBING' && p === this.candidatePrize) {
        p.velocity.y = Math.max(0, p.velocity.y);
      } else {
        p.velocity.y += gravity * dt;
      }
      p.position.addScaledVector(p.velocity, dt);

      // Gentle damping
      p.velocity.x *= 0.96;
      p.velocity.z *= 0.96;

      if (p.isFallingInChute) {
        // Clamp inside chute shaft while dropping (safe even if prize exceeds chute half-width)
        const fallMargin = Math.min(p.radius, this.bounds.chuteHalfSize * 0.65);
        p.position.x = THREE.MathUtils.clamp(
          p.position.x,
          minX + fallMargin,
          chuteRightX - fallMargin,
        );
        p.position.z = THREE.MathUtils.clamp(
          p.position.z,
          chuteBackZ + fallMargin,
          maxZ - fallMargin,
        );
        p.mesh.position.copy(p.position);
        p.mesh.rotation.y += dt * 3.2;

        const retrievalY =
          this.bounds.pitFloorY - Math.min(1.0, this.bounds.pitFloorY * 0.58);
        if (p.position.y <= retrievalY) {
          // Prize reached retrieval bay!
          const wonItem = p.catalogItem;
          this.scene.remove(p.mesh);
          p.mesh.traverse((obj) => {
            if ((obj as THREE.Mesh).isMesh) {
              const m = obj as THREE.Mesh;
              m.geometry.dispose();
              if (Array.isArray(m.material)) {
                m.material.forEach((mat) => mat.dispose());
              } else {
                m.material.dispose();
              }
            }
          });
          this.prizes.splice(i, 1);
          this.spawnConfettiBurst(
            new THREE.Vector3(
              this.bounds.chuteCenterX,
              Math.max(0.45, retrievalY + 0.24),
              this.bounds.depth / 2 + 0.15,
            ),
          );
          arcadeAudio.playWinFanfare();
          this.callbacks.onRemainingCountChange(this.prizes.length);
          this.callbacks.onOutcome({
            won: true,
            slipped: false,
            prize: wonItem,
          });
          if (this.prizes.length === 0) {
            this.restockPrizes();
          }
        }
        continue;
      }

      // Floor collision (unless inside chute hole)
      const inChuteHole =
        p.position.x < chuteRightX - 0.04 && p.position.z > chuteBackZ + 0.04;
      if (inChuteHole && p.position.y < this.bounds.pitFloorY + 0.18) {
        p.isFallingInChute = true;
        continue;
      }

      const floorY = this.bounds.pitFloorY + p.radius;
      if (p.position.y < floorY) {
        p.position.y = floorY;
        if (p.velocity.y < -0.5) {
          p.velocity.y *= -0.22;
        } else {
          p.velocity.y = 0;
        }
        p.velocity.x *= 0.85;
        p.velocity.z *= 0.85;
      }

      // Outer showcase walls
      if (p.position.x < minX + p.radius) {
        p.position.x = minX + p.radius;
        p.velocity.x = Math.abs(p.velocity.x) * 0.3;
      } else if (p.position.x > maxX - p.radius) {
        p.position.x = maxX - p.radius;
        p.velocity.x = -Math.abs(p.velocity.x) * 0.3;
      }

      if (p.position.z < minZ + p.radius) {
        p.position.z = minZ + p.radius;
        p.velocity.z = Math.abs(p.velocity.z) * 0.3;
      } else if (p.position.z > maxZ - p.radius) {
        p.position.z = maxZ - p.radius;
        p.velocity.z = -Math.abs(p.velocity.z) * 0.3;
      }

      // Chute divider wall & top-rim bounce collision
      const wallTopY = this.bounds.pitFloorY + this.bounds.chuteWallHeight;
      if (
        p.position.y - p.radius < wallTopY + 0.02 &&
        p.position.y > wallTopY - 0.14 &&
        p.position.z > chuteBackZ - p.radius &&
        Math.abs(p.position.x - chuteRightX) < p.radius * 0.9
      ) {
        if (p.position.x >= chuteRightX - 0.055) {
          p.position.x = chuteRightX + p.radius * 0.85;
          p.velocity.x = Math.max(p.velocity.x, 0.72);
          p.velocity.y = Math.max(0.42, Math.abs(p.velocity.y) * 0.42);
        }
      } else if (p.position.y - p.radius < wallTopY) {
        if (
          p.position.z > chuteBackZ - p.radius &&
          p.position.x < chuteRightX + p.radius
        ) {
          const penX = chuteRightX + p.radius - p.position.x;
          const penZ = p.position.z - (chuteBackZ - p.radius);
          if (penX < penZ) {
            p.position.x = chuteRightX + p.radius;
            p.velocity.x = Math.max(0, p.velocity.x);
          } else {
            p.position.z = chuteBackZ - p.radius;
            p.velocity.z = Math.min(0, p.velocity.z);
          }
        }
      }
    }

    // Pairwise prize-to-prize separation impulses
    for (let i = 0; i < this.prizes.length; i++) {
      const a = this.prizes[i];
      if (a.isFallingInChute) continue;

      for (let j = i + 1; j < this.prizes.length; j++) {
        const b = this.prizes[j];
        if (b.isFallingInChute) continue;
        if (a.isGrabbed && b.isGrabbed) continue;

        _delta.subVectors(b.position, a.position);
        const distSq = _delta.lengthSq();
        const minDist = (a.radius + b.radius) * 0.94;
        if (distSq > 0.00001 && distSq < minDist * minDist) {
          const dist = Math.sqrt(distSq);
          const overlap = minDist - dist;
          _delta.divideScalar(dist);

          const aFixed =
            a.isGrabbed || (this.phase === 'GRABBING' && a === this.candidatePrize);
          const bFixed =
            b.isGrabbed || (this.phase === 'GRABBING' && b === this.candidatePrize);

          if (aFixed && !bFixed) {
            b.position.addScaledVector(_delta, overlap);
            b.mesh.position.copy(b.position);
          } else if (bFixed && !aFixed) {
            a.position.addScaledVector(_delta, -overlap);
            a.mesh.position.copy(a.position);
          } else if (!aFixed && !bFixed) {
            a.position.addScaledVector(_delta, -overlap * 0.5);
            b.position.addScaledVector(_delta, overlap * 0.5);

            // Relative velocity damping along normal
            _v1.subVectors(b.velocity, a.velocity);
            const relVel = _v1.dot(_delta);
            if (relVel < 0) {
              const impulse = -relVel * 0.35;
              a.velocity.addScaledVector(_delta, -impulse);
              b.velocity.addScaledVector(_delta, impulse);
            }
          }
        }
      }

      if (!a.isGrabbed) {
        a.mesh.position.copy(a.position);
      }
    }
  }

  private enforceClawNonPenetration(): void {
    const activePrize = this.grabbedPrize ?? this.candidatePrize;
    if (this.phase === 'GRABBING' && this.candidatePrize) {
      this.currentProngAngle = this.solveGrabClosure(
        this.currentProngAngle,
        this.currentProngAngle,
      );
    }
    this.resolveClawPitCollisions(this.currentProngAngle, activePrize);
    this.updateGantryVisuals(0);
  }

  private stepConfetti(dt: number): void {
    for (let i = this.confetti.length - 1; i >= 0; i--) {
      const c = this.confetti[i];
      c.life += dt;
      if (c.life >= c.maxLife) {
        this.scene.remove(c.mesh);
        this.confetti.splice(i, 1);
        continue;
      }
      c.velocity.y -= 4.8 * dt;
      c.mesh.position.addScaledVector(c.velocity, dt);
      c.mesh.rotation.x += c.spin.x * dt;
      c.mesh.rotation.y += c.spin.y * dt;
      c.mesh.rotation.z += c.spin.z * dt;
      const fade = 1 - c.life / c.maxLife;
      c.mesh.scale.setScalar(Math.max(0.01, fade));
    }
  }

  private stepCameraTransition(dt: number): void {
    if (!this.camTransitionActive) return;

    this.camera.position.x = THREE.MathUtils.damp(
      this.camera.position.x,
      this.camTargetPos.x,
      6.5,
      dt,
    );
    this.camera.position.y = THREE.MathUtils.damp(
      this.camera.position.y,
      this.camTargetPos.y,
      6.5,
      dt,
    );
    this.camera.position.z = THREE.MathUtils.damp(
      this.camera.position.z,
      this.camTargetPos.z,
      6.5,
      dt,
    );

    this.controls.target.x = THREE.MathUtils.damp(
      this.controls.target.x,
      this.camTargetLook.x,
      6.5,
      dt,
    );
    this.controls.target.y = THREE.MathUtils.damp(
      this.controls.target.y,
      this.camTargetLook.y,
      6.5,
      dt,
    );
    this.controls.target.z = THREE.MathUtils.damp(
      this.controls.target.z,
      this.camTargetLook.z,
      6.5,
      dt,
    );

    _v2.copy(this.camera.position).sub(this.camTargetPos);
    if (_v2.lengthSq() < 0.0008) {
      this.camTransitionActive = false;
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;
    const rawDelta = this.clock.getDelta();
    const dt = Math.min(rawDelta, 0.05);

    this.stepClawStateMachine(dt);
    this.stepPrizePhysics(dt);
    this.enforceClawNonPenetration();
    this.stepConfetti(dt);
    this.stepCameraTransition(dt);

    this.controls.update();
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private handleResize = (): void => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
    );
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.callbacks.onContextLostChange(true);
  };

  private handleContextRestored = (): void => {
    this.callbacks.onContextLostChange(false);
    this.tick();
  };

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    this.renderer.domElement.addEventListener(
      'webglcontextlost',
      this.handleContextLost,
    );
    this.renderer.domElement.addEventListener(
      'webglcontextrestored',
      this.handleContextRestored,
    );
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    arcadeAudio.stopServo();

    window.removeEventListener('resize', this.handleResize);
    this.renderer.domElement.removeEventListener(
      'webglcontextlost',
      this.handleContextLost,
    );
    this.renderer.domElement.removeEventListener(
      'webglcontextrestored',
      this.handleContextRestored,
    );

    this.controls.dispose();

    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry.dispose();
        if (Array.isArray(m.material)) {
          m.material.forEach((mat) => mat.dispose());
        } else {
          m.material.dispose();
        }
      }
    });

    this.prizeTextures.darumaFace.dispose();
    this.prizeTextures.retroScreen.dispose();
    this.prizeTextures.starFace.dispose();
    this.activeBackWallTex?.dispose();
    this.activeMarqueeTex?.dispose();
    this.activeCubeTex?.dispose();
    this.confettiGeo.dispose();
    this.confettiMats.forEach((m) => m.dispose());

    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
