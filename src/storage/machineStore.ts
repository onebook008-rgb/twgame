import { PRIZE_CATALOG } from '../scene/prizes';
import {
  MachineConfig,
  MachineDimensions,
  MachineItemSlot,
} from '../types/claw';

export const MACHINES_STORAGE_KEY = 'starline_crane_machines_v1';
export const ACTIVE_MACHINE_STORAGE_KEY = 'starline_crane_active_machine_v1';

export const MM_PER_SCENE_UNIT = 320;
export const STANDARD_HEIGHT_OFFSET = 2.38; // pitFloorY (1.72) + marquee crownH (0.66)

export const MIN_CABINET_WIDTH_MM = 760;
export const MAX_CABINET_WIDTH_MM = 2400; // 240 cm
export const MIN_CABINET_DEPTH_MM = 700;
export const MAX_CABINET_DEPTH_MM = 2400; // 240 cm
export const MIN_CABINET_HEIGHT_MM = 1400;
export const MAX_CABINET_HEIGHT_MM = 3800; // 380 cm
export const MIN_CUBE_SIDE_MM = 800;
export const MAX_CUBE_SIDE_MM = 2400; // 240 cm

export function mmToScene(mm: number): number {
  return Math.round((mm / MM_PER_SCENE_UNIT) * 100) / 100;
}

export function sceneToMm(units: number): number {
  return Math.round(units * MM_PER_SCENE_UNIT);
}

export function cabinetHeightMmToShowcase(mm: number): number {
  return (
    Math.round((mm / MM_PER_SCENE_UNIT - STANDARD_HEIGHT_OFFSET) * 100) / 100
  );
}

export function showcaseToCabinetHeightMm(showcaseH: number): number {
  return Math.round((showcaseH + STANDARD_HEIGHT_OFFSET) * MM_PER_SCENE_UNIT);
}

export const DEFAULT_MACHINE_DIMENSIONS: MachineDimensions = {
  width: 3.3,
  depth: 2.9,
  height: 2.7,
};

export const MIN_CLAW_MAX_WIDTH_CM = 20;
export const MAX_CLAW_MAX_WIDTH_CM = 48.5; // 485 mm
export const DEFAULT_CLAW_MAX_WIDTH_CM = 42; // 420 mm

export const MIN_CHUTE_SIZE_CM = 15; // 150 mm
export const MAX_CHUTE_SIZE_CM = 60; // 600 mm
export const DEFAULT_CHUTE_SIZE_CM = 24; // 240 mm

export const MIN_PRIZE_SCALE = 0.5;
export const MAX_PRIZE_SCALE = 2.5;
export const DEFAULT_PRIZE_SCALE = 1.0;

// Equilateral tip-to-tip span (scene units) at max horizontal open angle (+0.11 rad)
const CLAW_OPEN_TIP_RADIUS_UNITS =
  0.034 + 0.258 * Math.cos(0.11) + 0.318 * Math.sin(0.11);
const CLAW_BASE_OPEN_TIP_SPAN_UNITS =
  CLAW_OPEN_TIP_RADIUS_UNITS * Math.sqrt(3);

export const MIN_CLAW_SCALE = 0.75;
export const MAX_CLAW_SCALE =
  Math.round(
    (MAX_CLAW_MAX_WIDTH_CM * 10) /
      (MM_PER_SCENE_UNIT * CLAW_BASE_OPEN_TIP_SPAN_UNITS) *
      100,
  ) / 100; // 2.69× => 48.5 cm (485 mm) physical span

export function clawScaleToCm(scale: number): number {
  const mm = scale * CLAW_BASE_OPEN_TIP_SPAN_UNITS * MM_PER_SCENE_UNIT;
  return Math.round(mm) / 10;
}

export interface BackgroundPreset {
  id: string;
  label: string;
  swatch: string;
}

export const BACKGROUND_PRESETS: BackgroundPreset[] = [
  { id: '', label: 'Classic Pegboard', swatch: '#252a42' },
  { id: 'preset:tokyo-neon', label: 'Tokyo Neon', swatch: '#be185d' },
  { id: 'preset:pastel-cloud', label: 'Pastel Dream', swatch: '#38bdf8' },
  { id: 'preset:starfield-gold', label: 'Starfield Gold', swatch: '#d97706' },
  { id: 'preset:sunset-synth', label: 'Sunset Grid', swatch: '#7c3aed' },
];

export function createDefaultMachineItems(): MachineItemSlot[] {
  return PRIZE_CATALOG.map((item) => ({
    slotId: item.id,
    catalogId: item.id,
    quantity: 3,
  }));
}

export function createDefaultMachine(
  id = 'starline-1',
  name = 'Starline Crane',
): MachineConfig {
  return {
    id,
    name,
    cabinetShape: 'standard',
    cubeImageUrl: '',
    clawScale: 1.0,
    clawMaxWidthCm: DEFAULT_CLAW_MAX_WIDTH_CM,
    allowSwing: true,
    inwardThrow: 0,
    gripStrength: 0.72,
    dimensions: { ...DEFAULT_MACHINE_DIMENSIONS },
    chuteSizeCm: DEFAULT_CHUTE_SIZE_CM,
    prizeScale: DEFAULT_PRIZE_SCALE,
    backgroundImageUrl: '',
    items: createDefaultMachineItems(),
    createdAt: Date.now(),
  };
}

function clampDim(val: unknown, min: number, max: number, fallback: number): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n * 100) / 100));
}

function normalizeDimensions(raw?: Partial<MachineDimensions>): MachineDimensions {
  return {
    width: clampDim(
      raw?.width,
      mmToScene(MIN_CABINET_WIDTH_MM),
      mmToScene(MAX_CABINET_WIDTH_MM),
      DEFAULT_MACHINE_DIMENSIONS.width,
    ),
    depth: clampDim(
      raw?.depth,
      mmToScene(MIN_CABINET_DEPTH_MM),
      mmToScene(MAX_CABINET_DEPTH_MM),
      DEFAULT_MACHINE_DIMENSIONS.depth,
    ),
    height: clampDim(
      raw?.height,
      cabinetHeightMmToShowcase(MIN_CABINET_HEIGHT_MM),
      cabinetHeightMmToShowcase(MAX_CABINET_HEIGHT_MM),
      DEFAULT_MACHINE_DIMENSIONS.height,
    ),
  };
}

function normalizeMachine(raw: Partial<MachineConfig>, fallbackIndex: number): MachineConfig {
  const validIds = new Set(PRIZE_CATALOG.map((p) => p.id));
  const rawItems = Array.isArray(raw.items) ? raw.items : createDefaultMachineItems();

  const baseSlotsByCatalog = new Map<string, MachineItemSlot>();
  const customSlots: MachineItemSlot[] = [];

  for (let i = 0; i < rawItems.length; i++) {
    const slot = rawItems[i];
    if (!slot || typeof slot.catalogId !== 'string' || !validIds.has(slot.catalogId)) {
      continue;
    }
    const qty = Math.max(0, Math.min(12, Math.round(Number(slot.quantity) || 0)));
    const customName =
      typeof slot.customName === 'string' && slot.customName.trim()
        ? slot.customName.trim().slice(0, 40)
        : undefined;
    const customPoints =
      typeof slot.customPoints === 'number' &&
      Number.isFinite(slot.customPoints) &&
      slot.customPoints > 0
        ? Math.round(slot.customPoints)
        : undefined;
    const customColorHex =
      typeof slot.customColorHex === 'string' &&
      /^#[0-9a-fA-F]{6}$/.test(slot.customColorHex.trim())
        ? slot.customColorHex.trim()
        : undefined;

    const slotId =
      typeof slot.slotId === 'string' && slot.slotId.trim()
        ? slot.slotId.trim()
        : slot.catalogId;

    const normalizedSlot: MachineItemSlot = {
      slotId,
      catalogId: slot.catalogId,
      quantity: qty,
      ...(customName ? { customName } : {}),
      ...(customPoints !== undefined ? { customPoints } : {}),
      ...(customColorHex ? { customColorHex } : {}),
    };

    if (slotId === slot.catalogId && !baseSlotsByCatalog.has(slot.catalogId)) {
      baseSlotsByCatalog.set(slot.catalogId, normalizedSlot);
    } else {
      customSlots.push(normalizedSlot);
    }
  }

  // Ensure every base catalog item has an editable row, then append any custom prize box items
  const normalizedItems: MachineItemSlot[] = [
    ...PRIZE_CATALOG.map((cat) => {
      return (
        baseSlotsByCatalog.get(cat.id) ?? {
          slotId: cat.id,
          catalogId: cat.id,
          quantity: 0,
        }
      );
    }),
    ...customSlots,
  ];

  const rawScale = Number(raw.clawScale);
  const clawScale = Number.isFinite(rawScale)
    ? Math.max(
        MIN_CLAW_SCALE,
        Math.min(MAX_CLAW_SCALE, Math.round(rawScale * 100) / 100),
      )
    : 1.0;

  const legacyOpen = (raw as { clawOpenWidth?: unknown }).clawOpenWidth;
  const rawWidthCm = Number(raw.clawMaxWidthCm);
  let clawMaxWidthCm = DEFAULT_CLAW_MAX_WIDTH_CM;
  if (Number.isFinite(rawWidthCm)) {
    clawMaxWidthCm = Math.max(
      MIN_CLAW_MAX_WIDTH_CM,
      Math.min(MAX_CLAW_MAX_WIDTH_CM, Math.round(rawWidthCm * 10) / 10),
    );
  } else if (typeof legacyOpen === 'number' && Number.isFinite(legacyOpen)) {
    clawMaxWidthCm = Math.max(
      MIN_CLAW_MAX_WIDTH_CM,
      Math.min(
        MAX_CLAW_MAX_WIDTH_CM,
        Math.round((24 + (legacyOpen - 0.5) * 26) * 10) / 10,
      ),
    );
  }

  const allowSwing =
    typeof raw.allowSwing === 'boolean' ? raw.allowSwing : true;

  const rawInwardThrow = Number(raw.inwardThrow);
  const inwardThrow = Number.isFinite(rawInwardThrow)
    ? Math.max(0, Math.min(100, Math.round(rawInwardThrow)))
    : 0;

  const cabinetShape = raw.cabinetShape === 'cube' ? 'cube' : 'standard';
  const cubeImageUrl =
    typeof raw.cubeImageUrl === 'string' ? raw.cubeImageUrl : '';

  const rawGrip = Number(raw.gripStrength);
  const gripStrength = Number.isFinite(rawGrip)
    ? Math.max(0.1, Math.min(1.0, Math.round(rawGrip * 100) / 100))
    : 0.72;

  const rawChuteCm = Number(raw.chuteSizeCm);
  const chuteSizeCm = Number.isFinite(rawChuteCm)
    ? Math.max(
        MIN_CHUTE_SIZE_CM,
        Math.min(MAX_CHUTE_SIZE_CM, Math.round(rawChuteCm * 10) / 10),
      )
    : DEFAULT_CHUTE_SIZE_CM;

  const rawPrizeScale = Number(raw.prizeScale);
  const prizeScale = Number.isFinite(rawPrizeScale)
    ? Math.max(
        MIN_PRIZE_SCALE,
        Math.min(MAX_PRIZE_SCALE, Math.round(rawPrizeScale * 100) / 100),
      )
    : DEFAULT_PRIZE_SCALE;

  return {
    id:
      typeof raw.id === 'string' && raw.id.trim()
        ? raw.id.trim()
        : `machine-${fallbackIndex + 1}`,
    name:
      typeof raw.name === 'string' && raw.name.trim()
        ? raw.name.trim().slice(0, 32)
        : `Starline Crane #${fallbackIndex + 1}`,
    cabinetShape,
    cubeImageUrl,
    clawScale,
    clawMaxWidthCm,
    allowSwing,
    inwardThrow,
    gripStrength,
    dimensions: normalizeDimensions(raw.dimensions),
    chuteSizeCm,
    prizeScale,
    backgroundImageUrl:
      typeof raw.backgroundImageUrl === 'string' ? raw.backgroundImageUrl : '',
    items: normalizedItems,
    createdAt:
      typeof raw.createdAt === 'number' && Number.isFinite(raw.createdAt)
        ? raw.createdAt
        : Date.now(),
  };
}

export function loadMachines(): MachineConfig[] {
  try {
    const raw = localStorage.getItem(MACHINES_STORAGE_KEY);
    if (!raw) {
      return [createDefaultMachine()];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return [createDefaultMachine()];
    }
    return parsed.map((entry, idx) => normalizeMachine(entry, idx));
  } catch {
    return [createDefaultMachine()];
  }
}

export function saveMachines(machines: MachineConfig[]): void {
  const safe = machines.length > 0 ? machines : [createDefaultMachine()];
  localStorage.setItem(MACHINES_STORAGE_KEY, JSON.stringify(safe));
}

export function loadActiveMachineId(machines: MachineConfig[]): string {
  try {
    const urlId = new URLSearchParams(window.location.search).get('machine');
    if (urlId && machines.some((m) => m.id === urlId)) {
      return urlId;
    }
    const stored = localStorage.getItem(ACTIVE_MACHINE_STORAGE_KEY);
    if (stored && machines.some((m) => m.id === stored)) {
      return stored;
    }
  } catch {
    // Ignore URL/storage read failures
  }
  return machines[0]?.id ?? 'starline-1';
}

export function saveActiveMachineId(id: string): void {
  try {
    localStorage.setItem(ACTIVE_MACHINE_STORAGE_KEY, id);
  } catch {
    // Ignore storage failures
  }
}

export function getTotalItemCount(config: MachineConfig): number {
  return config.items.reduce((sum, slot) => sum + Math.max(0, slot.quantity), 0);
}

export function resizeImageFileToDataUrl(
  file: File,
  maxDimension = 1024,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const src = typeof reader.result === 'string' ? reader.result : '';
      if (!src) {
        reject(new Error('Empty image data.'));
        return;
      }
      const img = new Image();
      img.onerror = () => reject(new Error('Unsupported or corrupted image.'));
      img.onload = () => {
        const ratio = Math.min(
          1,
          maxDimension / Math.max(img.width || 1, img.height || 1),
        );
        const w = Math.max(1, Math.round(img.width * ratio));
        const h = Math.max(1, Math.round(img.height * ratio));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        try {
          const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
          resolve(dataUrl);
        } catch (err) {
          reject(err instanceof Error ? err : new Error('Failed to encode image.'));
        }
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}
