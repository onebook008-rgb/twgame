import { ChangeEvent, useMemo, useRef, useState } from 'react';
import {
  Box,
  Copy,
  ImagePlus,
  Minus,
  Play,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import { PRIZE_CATALOG } from '../scene/prizes';
import { renderPresetBackpanelToDataUrl } from '../scene/textures';
import {
  BACKGROUND_PRESETS,
  cabinetHeightMmToShowcase,
  clawScaleToCm,
  createDefaultMachine,
  createDefaultMachineItems,
  DEFAULT_CHUTE_SIZE_CM,
  DEFAULT_CLAW_MAX_WIDTH_CM,
  DEFAULT_MACHINE_DIMENSIONS,
  DEFAULT_PRIZE_SCALE,
  getTotalItemCount,
  MAX_CABINET_DEPTH_MM,
  MAX_CABINET_HEIGHT_MM,
  MAX_CABINET_WIDTH_MM,
  MAX_CHUTE_SIZE_CM,
  MAX_CLAW_MAX_WIDTH_CM,
  MAX_CLAW_SCALE,
  MAX_CUBE_SIDE_MM,
  MAX_PRIZE_SCALE,
  MIN_CABINET_DEPTH_MM,
  MIN_CABINET_HEIGHT_MM,
  MIN_CABINET_WIDTH_MM,
  MIN_CHUTE_SIZE_CM,
  MIN_CLAW_MAX_WIDTH_CM,
  MIN_CLAW_SCALE,
  MIN_CUBE_SIDE_MM,
  MIN_PRIZE_SCALE,
  mmToScene,
  resizeImageFileToDataUrl,
  sceneToMm,
  showcaseToCabinetHeightMm,
} from '../storage/machineStore';
import {
  CabinetShape,
  MachineConfig,
  MachineDimensions,
  MachineItemSlot,
} from '../types/claw';

const PRIZE_COLOR_SWATCHES = [
  '#f472b6',
  '#38bdf8',
  '#ef4444',
  '#a78bfa',
  '#c084fc',
  '#facc15',
  '#34d399',
  '#fbbf24',
];

interface AdminPageProps {
  machines: MachineConfig[];
  selectedMachineId: string;
  onSelectMachine: (id: string) => void;
  onCreateMachine: (machine: MachineConfig) => void;
  onUpdateMachine: (machine: MachineConfig) => void;
  onDeleteMachine: (id: string) => void;
  onPlayMachine: (id: string) => void;
}

const BACKGROUND_PRESET_LABELS: Record<string, string> = {
  '': '經典洞洞板',
  'preset:tokyo-neon': '東京霓虹',
  'preset:pastel-cloud': '夢幻粉彩',
  'preset:starfield-gold': '璀璨星空',
  'preset:sunset-synth': '日落網格',
};

const PRIZE_NAME_LABELS: Record<string, string> = {
  'mochi-bear': '麻糬熊玩偶',
  'gacha-orb': '星光扭蛋球',
  'daruma-doll': '赤紅達摩',
  'retro-handheld': '復古掌機',
  'boba-cup': '黑糖珍奶',
  'crown-duck': '皇冠小鴨',
  'astro-cat': '太空貓玩偶',
  'star-cushion': '彗星抱枕',
};

const CATEGORY_LABELS: Record<string, string> = {
  Plush: '絨毛玩偶',
  Capsule: '扭蛋',
  Collectible: '公仔收藏',
  Retro: '復古電玩',
};

const RARITY_LABELS: Record<string, string> = {
  Common: '普通',
  Uncommon: '罕見',
  Rare: '稀有',
  'Super Rare': '超稀有',
};

function getGripLabel(strength: number): string {
  if (strength >= 0.95) return '鐵爪強力';
  if (strength >= 0.72) return '強力';
  if (strength >= 0.45) return '標準';
  return '微弱';
}

function getClawSizeLabel(scale: number): string {
  if (scale >= 2.35) return '巨無霸';
  if (scale >= 1.6) return '特大巨爪';
  if (scale >= 1.2) return '大號';
  if (scale >= 0.9) return '標準';
  return '迷你';
}

function getInwardThrowLabel(pct: number): string {
  if (pct <= 0) return '關閉';
  if (pct < 35) return '輕微';
  if (pct < 70) return '強力';
  return '最大拋投';
}

export function AdminPage({
  machines,
  selectedMachineId,
  onSelectMachine,
  onCreateMachine,
  onUpdateMachine,
  onDeleteMachine,
  onPlayMachine,
}: AdminPageProps) {
  const active =
    machines.find((m) => m.id === selectedMachineId) ?? machines[0];

  const [urlDraft, setUrlDraft] = useState<string>(() =>
    active && !active.backgroundImageUrl.startsWith('preset:') && !active.backgroundImageUrl.startsWith('data:')
      ? active.backgroundImageUrl
      : '',
  );
  const [uploadError, setUploadError] = useState<string>('');
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [cubeUrlDraft, setCubeUrlDraft] = useState<string>(() =>
    active && active.cubeImageUrl && !active.cubeImageUrl.startsWith('data:')
      ? active.cubeImageUrl
      : '',
  );
  const [cubeUploadError, setCubeUploadError] = useState<string>('');
  const [isCubeUploading, setIsCubeUploading] = useState<boolean>(false);
  const cubeFileInputRef = useRef<HTMLInputElement | null>(null);

  const [newShapeId, setNewShapeId] = useState<string>(
    PRIZE_CATALOG[0]?.id ?? 'mochi-bear',
  );
  const [newName, setNewName] = useState<string>('');
  const [newColorHex, setNewColorHex] = useState<string>(
    PRIZE_CATALOG[0]?.accentHex ?? '#f472b6',
  );
  const [newPoints, setNewPoints] = useState<number>(
    PRIZE_CATALOG[0]?.points ?? 150,
  );
  const [newQty, setNewQty] = useState<number>(2);

  const presetThumbnails = useMemo(() => {
    const map: Record<string, string> = {};
    for (const preset of BACKGROUND_PRESETS) {
      map[preset.id] = renderPresetBackpanelToDataUrl(preset.id);
    }
    return map;
  }, []);

  if (!active) return null;

  const previewSrc =
    !active.backgroundImageUrl || active.backgroundImageUrl.startsWith('preset:')
      ? presetThumbnails[active.backgroundImageUrl] ?? presetThumbnails['']
      : active.backgroundImageUrl;

  const totalItems = getTotalItemCount(active);

  const handleSelectMachine = (id: string) => {
    onSelectMachine(id);
    const next = machines.find((m) => m.id === id);
    setUrlDraft(
      next &&
        !next.backgroundImageUrl.startsWith('preset:') &&
        !next.backgroundImageUrl.startsWith('data:')
        ? next.backgroundImageUrl
        : '',
    );
    setCubeUrlDraft(
      next && next.cubeImageUrl && !next.cubeImageUrl.startsWith('data:')
        ? next.cubeImageUrl
        : '',
    );
    setUploadError('');
    setCubeUploadError('');
  };

  const handleAddNew = () => {
    const num = machines.length + 1;
    const next = createDefaultMachine(
      `machine-${Date.now()}`,
      `星際娃娃機 #${num}`,
    );
    onCreateMachine(next);
    setUrlDraft('');
    setCubeUrlDraft('');
    setUploadError('');
    setCubeUploadError('');
  };

  const handleDuplicate = (source: MachineConfig) => {
    const copy: MachineConfig = {
      ...source,
      id: `machine-${Date.now()}`,
      name: `${source.name} 複製`.slice(0, 32),
      items: source.items.map((slot) => ({ ...slot })),
      createdAt: Date.now(),
    };
    onCreateMachine(copy);
    setUploadError('');
  };

  const handleUploadImage = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadError('');
    setIsUploading(true);
    try {
      const dataUrl = await resizeImageFileToDataUrl(file, 1024);
      onUpdateMachine({
        ...active,
        backgroundImageUrl: dataUrl,
      });
      setUrlDraft('');
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : '無法載入圖片檔案。',
      );
    } finally {
      setIsUploading(false);
    }
  };

  const handleApplyUrl = () => {
    const cleaned = urlDraft.trim();
    setUploadError('');
    onUpdateMachine({
      ...active,
      backgroundImageUrl: cleaned,
    });
  };

  const handleUploadCubeImage = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setCubeUploadError('');
    setIsCubeUploading(true);
    try {
      const dataUrl = await resizeImageFileToDataUrl(file, 1024);
      onUpdateMachine({
        ...active,
        cubeImageUrl: dataUrl,
      });
      setCubeUrlDraft('');
    } catch (err) {
      setCubeUploadError(
        err instanceof Error ? err.message : '無法載入正方體圖片檔案。',
      );
    } finally {
      setIsCubeUploading(false);
    }
  };

  const handleApplyCubeUrl = () => {
    const cleaned = cubeUrlDraft.trim();
    setCubeUploadError('');
    onUpdateMachine({
      ...active,
      cubeImageUrl: cleaned,
    });
  };

  const handleSetCabinetShape = (shape: CabinetShape) => {
    if (shape === 'cube') {
      const sideMm = Math.min(
        MAX_CUBE_SIDE_MM,
        Math.max(MIN_CUBE_SIDE_MM, sceneToMm(active.dimensions.width)),
      );
      const side = mmToScene(sideMm);
      onUpdateMachine({
        ...active,
        cabinetShape: 'cube',
        dimensions: { width: side, depth: side, height: side },
      });
    } else {
      onUpdateMachine({
        ...active,
        cabinetShape: 'standard',
      });
    }
  };

  const handleUpdateSlot = (
    targetSlotKey: string,
    patch: Partial<MachineItemSlot>,
  ) => {
    const nextItems = active.items.map((slot) => {
      const key = slot.slotId ?? slot.catalogId;
      if (key !== targetSlotKey) return slot;
      return {
        ...slot,
        ...patch,
      };
    });
    onUpdateMachine({
      ...active,
      items: nextItems,
    });
  };

  const handleRemoveSlot = (targetSlotKey: string) => {
    const nextItems = active.items.filter(
      (slot) => (slot.slotId ?? slot.catalogId) !== targetSlotKey,
    );
    onUpdateMachine({
      ...active,
      items: nextItems,
    });
  };

  const handleAddPrizeBoxItem = () => {
    const base =
      PRIZE_CATALOG.find((c) => c.id === newShapeId) ?? PRIZE_CATALOG[0];
    if (!base) return;
    const baseDisplayName = PRIZE_NAME_LABELS[base.id] ?? base.name;
    const cleanName = newName.trim().slice(0, 40) || `${baseDisplayName} 特別版`;
    const cleanPoints = Math.max(10, Math.min(5000, Math.round(newPoints || base.points)));
    const cleanQty = Math.max(1, Math.min(12, Math.round(newQty || 1)));
    const cleanColor = /^#[0-9a-fA-F]{6}$/.test(newColorHex)
      ? newColorHex
      : base.accentHex;

    const newSlot: MachineItemSlot = {
      slotId: `custom-${Date.now()}`,
      catalogId: base.id,
      quantity: cleanQty,
      customName: cleanName,
      customPoints: cleanPoints,
      customColorHex: cleanColor,
    };

    onUpdateMachine({
      ...active,
      items: [...active.items, newSlot],
    });
    setNewName('');
  };

  const handleDimensionChange = (patch: Partial<MachineDimensions>) => {
    onUpdateMachine({
      ...active,
      dimensions: {
        ...active.dimensions,
        ...patch,
      },
    });
  };

  return (
    <div className="min-h-screen w-full overflow-y-auto bg-[#0d1018] text-slate-100 select-text">
      <div className="mx-auto flex min-h-screen max-w-7xl flex-col lg:flex-row">
        {/* Left Sidebar: Machine Directory */}
        <aside className="w-full shrink-0 border-b border-white/10 bg-[#111520] p-5 lg:sticky lg:top-0 lg:h-screen lg:w-72 lg:overflow-y-auto lg:border-r lg:border-b-0">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold tracking-wider text-amber-400">
                機台後台管理
              </p>
              <h1 className="font-display mt-0.5 text-lg font-bold text-white">
                機台清單
              </h1>
            </div>
            <button
              type="button"
              onClick={handleAddNew}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-300 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>新增機台</span>
            </button>
          </div>

          <nav aria-label="已設定的娃娃機清單" className="mt-5 space-y-1.5">
            {machines.map((m) => {
              const selected = m.id === active.id;
              const count = getTotalItemCount(m);
              return (
                <div
                  key={m.id}
                  className={`group flex items-center justify-between gap-2 rounded-lg border px-3 py-2.5 transition-colors ${
                    selected
                      ? 'border-amber-400/50 bg-[#1a2032] text-white'
                      : 'border-white/8 bg-transparent text-slate-300 hover:border-white/15 hover:bg-white/[0.03]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleSelectMachine(m.id)}
                    className="min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <div className="truncate text-sm font-semibold">
                      {m.name}
                    </div>
                    <div className="mt-0.5 font-mono text-[11px] text-slate-400 tabular-nums">
                      {m.cabinetShape === 'cube' ? '正方體 · ' : ''}
                      {Math.round(m.clawMaxWidthCm * 10)}mm · {m.allowSwing ? '允許甩爪' : '禁止甩爪'} · {count} 件商品
                    </div>
                  </button>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleDuplicate(m)}
                      title="複製機台"
                      aria-label={`複製 ${m.name}`}
                      className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    {machines.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onDeleteMachine(m.id)}
                        title="刪除機台"
                        aria-label={`刪除 ${m.name}`}
                        className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-rose-500/15 hover:text-rose-300 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </nav>
        </aside>

        {/* Main Configuration Workspace */}
        <main className="min-w-0 flex-1">
          {/* Top Breadcrumb Bar */}
          <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 bg-[#111520] px-6 py-4 sm:px-8">
            <div className="min-w-0">
              <p className="text-xs text-slate-400">
                機台列表 / <span className="text-slate-200">{active.name}</span>
              </p>
              <h2 className="font-display mt-0.5 truncate text-xl font-bold text-white">
                {active.name}
              </h2>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  const fresh = createDefaultMachine(active.id, active.name);
                  onUpdateMachine(fresh);
                  setUrlDraft('');
                  setCubeUrlDraft('');
                  setUploadError('');
                  setCubeUploadError('');
                }}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/12 bg-transparent px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-white/25 hover:text-white cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>重設機台</span>
              </button>

              <button
                type="button"
                onClick={() => onPlayMachine(active.id)}
                className="inline-flex min-h-[38px] items-center gap-2 rounded-lg bg-emerald-400 px-4 py-1.5 text-xs font-bold text-slate-950 transition-colors hover:bg-emerald-300 cursor-pointer"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>開始遊玩</span>
              </button>
            </div>
          </header>

          <div className="space-y-6 p-6 sm:p-8">
            {/* Section 1: Machine Identity & Claw Mechanics */}
            <section className="rounded-xl border border-white/10 bg-[#141722] p-5 sm:p-6">
              <h3 className="text-sm font-semibold text-white">
                機台與爪子設定
              </h3>
              <p className="mt-0.5 text-xs text-slate-400">
                自訂機台燈箱名稱、爪子大小、最大開爪爪距（最大 485mm）、甩爪開關、抓力與往內丟程度。
              </p>

              <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
                {/* Machine Name */}
                <div>
                  <label
                    htmlFor="machine-name-input"
                    className="block text-xs font-medium text-slate-300"
                  >
                    機台名稱
                  </label>
                  <input
                    id="machine-name-input"
                    type="text"
                    maxLength={32}
                    value={active.name}
                    onChange={(e) =>
                      onUpdateMachine({
                        ...active,
                        name: e.target.value,
                      })
                    }
                    placeholder="星際娃娃機"
                    className="mt-2 w-full rounded-lg border border-white/12 bg-[#0d1018] px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                  />
                </div>

                {/* Claw Size (physical span up to 48.5 cm / 485 mm) */}
                <div>
                  <div className="flex items-center justify-between text-xs">
                    <label
                      htmlFor="claw-size-slider"
                      className="font-medium text-slate-300"
                    >
                      爪子尺寸
                    </label>
                    <span className="font-mono font-semibold tabular-nums text-amber-400">
                      {clawScaleToCm(active.clawScale).toFixed(1)} cm (
                      {Math.round(clawScaleToCm(active.clawScale) * 10)} mm) ·{' '}
                      {active.clawScale.toFixed(2)}× ·{' '}
                      {getClawSizeLabel(active.clawScale)}
                    </span>
                  </div>
                  <input
                    id="claw-size-slider"
                    type="range"
                    min={MIN_CLAW_SCALE}
                    max={MAX_CLAW_SCALE}
                    step={0.01}
                    value={active.clawScale}
                    onChange={(e) =>
                      onUpdateMachine({
                        ...active,
                        clawScale: Number(e.target.value),
                      })
                    }
                    className="mt-3 w-full accent-amber-400 cursor-pointer"
                  />
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-1 text-[11px] text-slate-400">
                    {[
                      { label: '迷你 0.8×', val: 0.8 },
                      { label: '標準 1.0×', val: 1.0 },
                      { label: '大號 1.35×', val: 1.35 },
                      { label: '特大 1.75×', val: 1.75 },
                      { label: '最大 48.5 cm', val: MAX_CLAW_SCALE },
                    ].map((opt) => (
                      <button
                        key={opt.val}
                        type="button"
                        onClick={() =>
                          onUpdateMachine({ ...active, clawScale: opt.val })
                        }
                        className="rounded px-1.5 py-0.5 transition-colors hover:bg-white/10 hover:text-slate-200 cursor-pointer"
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Max Claw Opening Span (up to 485 mm) */}
                <div>
                  <div className="flex items-center justify-between text-xs">
                    <label
                      htmlFor="claw-max-width-slider"
                      className="font-medium text-slate-300"
                    >
                      爪子最大開爪爪距
                    </label>
                    <span className="font-mono font-semibold tabular-nums text-sky-400">
                      {Math.round(
                        (active.clawMaxWidthCm ?? DEFAULT_CLAW_MAX_WIDTH_CM) *
                          10,
                      )}{' '}
                      mm
                    </span>
                  </div>
                  <input
                    id="claw-max-width-slider"
                    type="range"
                    min={Math.round(MIN_CLAW_MAX_WIDTH_CM * 10)}
                    max={Math.round(MAX_CLAW_MAX_WIDTH_CM * 10)}
                    step={5}
                    value={Math.round(
                      (active.clawMaxWidthCm ?? DEFAULT_CLAW_MAX_WIDTH_CM) * 10,
                    )}
                    onChange={(e) =>
                      onUpdateMachine({
                        ...active,
                        clawMaxWidthCm: Number(e.target.value) / 10,
                      })
                    }
                    className="mt-3 w-full accent-sky-400 cursor-pointer"
                  />
                  <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-slate-400">
                    {[
                      { label: '窄口 250 mm', val: 25 },
                      { label: '標準 420 mm', val: 42 },
                      { label: '最大 485 mm', val: 48.5 },
                    ].map((opt) => (
                      <button
                        key={opt.val}
                        type="button"
                        onClick={() =>
                          onUpdateMachine({
                            ...active,
                            clawMaxWidthCm: opt.val,
                          })
                        }
                        className="rounded px-1.5 py-0.5 transition-colors hover:bg-white/10 hover:text-slate-200 cursor-pointer"
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Grip Strength */}
                <div>
                  <div className="flex items-center justify-between text-xs">
                    <label
                      htmlFor="grip-strength-slider"
                      className="font-medium text-slate-300"
                    >
                      爪子抓力
                    </label>
                    <span className="font-mono font-semibold tabular-nums text-emerald-400">
                      {Math.round(active.gripStrength * 100)}% · {getGripLabel(active.gripStrength)}
                    </span>
                  </div>
                  <input
                    id="grip-strength-slider"
                    type="range"
                    min={0.1}
                    max={1.0}
                    step={0.02}
                    value={active.gripStrength}
                    onChange={(e) =>
                      onUpdateMachine({
                        ...active,
                        gripStrength: Number(e.target.value),
                      })
                    }
                    className="mt-3 w-full accent-emerald-400 cursor-pointer"
                  />
                  <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-slate-400">
                    {[
                      { label: '微弱 30%', val: 0.3 },
                      { label: '適中 72%', val: 0.72 },
                      { label: '鐵爪 100%', val: 1.0 },
                    ].map((opt) => (
                      <button
                        key={opt.val}
                        type="button"
                        onClick={() =>
                          onUpdateMachine({ ...active, gripStrength: opt.val })
                        }
                        className="rounded px-1.5 py-0.5 transition-colors hover:bg-white/10 hover:text-slate-200 cursor-pointer"
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Gripper Swing Toggle */}
                <div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-300">
                      甩爪開關
                    </span>
                    <span
                      className={`font-mono font-semibold ${
                        active.allowSwing ? 'text-amber-400' : 'text-slate-400'
                      }`}
                    >
                      {active.allowSwing ? '允許' : '禁止'}
                    </span>
                  </div>
                  <div className="mt-2.5 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      aria-pressed={active.allowSwing}
                      onClick={() =>
                        onUpdateMachine({ ...active, allowSwing: true })
                      }
                      className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                        active.allowSwing
                          ? 'border-amber-400/60 bg-amber-400/15 text-amber-300'
                          : 'border-white/12 bg-[#0d1018] text-slate-400 hover:border-white/25 hover:text-slate-200'
                      }`}
                    >
                      允許甩爪
                    </button>
                    <button
                      type="button"
                      aria-pressed={!active.allowSwing}
                      onClick={() =>
                        onUpdateMachine({ ...active, allowSwing: false })
                      }
                      className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                        !active.allowSwing
                          ? 'border-sky-400/60 bg-sky-400/15 text-sky-300'
                          : 'border-white/12 bg-[#0d1018] text-slate-400 hover:border-white/25 hover:text-slate-200'
                      }`}
                    >
                      禁止甩爪
                    </button>
                  </div>
                  <p className="mt-2 text-[11px] text-slate-400">
                    {active.allowSwing
                      ? '移動與夾取時爪子會自然晃動並向右擺盪。'
                      : '爪子保持完全垂直，不會產生任何晃動。'}
                  </p>
                </div>

                {/* Claw Inward Throw (往內丟) */}
                <div>
                  <div className="flex items-center justify-between text-xs">
                    <label
                      htmlFor="inward-throw-slider"
                      className="font-medium text-slate-300"
                    >
                      爪子往內丟程度
                    </label>
                    <span className="font-mono font-semibold tabular-nums text-rose-400">
                      {Math.round(active.inwardThrow ?? 0)}% · {getInwardThrowLabel(active.inwardThrow ?? 0)}
                    </span>
                  </div>
                  <input
                    id="inward-throw-slider"
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={active.inwardThrow ?? 0}
                    onChange={(e) =>
                      onUpdateMachine({
                        ...active,
                        inwardThrow: Number(e.target.value),
                      })
                    }
                    className="mt-3 w-full accent-rose-400 cursor-pointer"
                  />
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-1 text-[11px] text-slate-400">
                    {[
                      { label: '關閉 0%', val: 0 },
                      { label: '輕微 30%', val: 30 },
                      { label: '強力 65%', val: 65 },
                      { label: '最大 100%', val: 100 },
                    ].map((opt) => (
                      <button
                        key={opt.val}
                        type="button"
                        onClick={() =>
                          onUpdateMachine({ ...active, inwardThrow: opt.val })
                        }
                        className="rounded px-1.5 py-0.5 transition-colors hover:bg-white/10 hover:text-slate-200 cursor-pointer"
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <p className="mt-1.5 text-[11px] text-slate-400">
                    設定後爪子會往右上斜傾，並在返回釋放時將獎品往機台內側拋回。
                  </p>
                </div>

                {/* Prize / Plush Size (娃娃大小) */}
                <div>
                  <div className="flex items-center justify-between text-xs">
                    <label
                      htmlFor="prize-size-slider"
                      className="font-medium text-slate-300"
                    >
                      娃娃大小
                    </label>
                    <span className="font-mono font-semibold tabular-nums text-violet-400">
                      {(active.prizeScale ?? DEFAULT_PRIZE_SCALE).toFixed(2)}×
                    </span>
                  </div>
                  <input
                    id="prize-size-slider"
                    type="range"
                    min={MIN_PRIZE_SCALE}
                    max={MAX_PRIZE_SCALE}
                    step={0.05}
                    value={active.prizeScale ?? DEFAULT_PRIZE_SCALE}
                    onChange={(e) =>
                      onUpdateMachine({
                        ...active,
                        prizeScale: Number(e.target.value),
                      })
                    }
                    className="mt-3 w-full accent-violet-400 cursor-pointer"
                  />
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-1 text-[11px] text-slate-400">
                    {[
                      { label: '迷你 0.6×', val: 0.6 },
                      { label: '標準 1.0×', val: 1.0 },
                      { label: '大娃 1.4×', val: 1.4 },
                      { label: '巨娃 1.9×', val: 1.9 },
                      { label: '超大 2.5×', val: 2.5 },
                    ].map((opt) => (
                      <button
                        key={opt.val}
                        type="button"
                        onClick={() =>
                          onUpdateMachine({ ...active, prizeScale: opt.val })
                        }
                        className="rounded px-1.5 py-0.5 transition-colors hover:bg-white/10 hover:text-slate-200 cursor-pointer"
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <p className="mt-1.5 text-[11px] text-slate-400">
                    等比例調整機台內所有娃娃與獎品的視覺大小及物理碰撞體積。
                  </p>
                </div>
              </div>

              {/* Cabinet Shape & Dimensions */}
              <div className="mt-6 border-t border-white/10 pt-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h4 className="text-xs font-semibold text-slate-200">
                      機台外型與尺寸
                    </h4>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      切換經典直立式機台或 1:1:1 正方體機台。
                    </p>
                  </div>

                  {/* Standard vs Cube Toggle */}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-pressed={(active.cabinetShape ?? 'standard') === 'standard'}
                      onClick={() => handleSetCabinetShape('standard')}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                        (active.cabinetShape ?? 'standard') === 'standard'
                          ? 'border-amber-400/60 bg-amber-400/15 text-amber-300'
                          : 'border-white/12 bg-[#0d1018] text-slate-400 hover:border-white/25 hover:text-slate-200'
                      }`}
                    >
                      <span>標準直立機台</span>
                    </button>
                    <button
                      type="button"
                      aria-pressed={active.cabinetShape === 'cube'}
                      onClick={() => handleSetCabinetShape('cube')}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                        active.cabinetShape === 'cube'
                          ? 'border-sky-400/60 bg-sky-400/15 text-sky-300'
                          : 'border-white/12 bg-[#0d1018] text-slate-400 hover:border-white/25 hover:text-slate-200'
                      }`}
                    >
                      <Box className="h-3.5 w-3.5" />
                      <span>正方體機台</span>
                    </button>
                  </div>
                </div>

                {active.cabinetShape === 'cube' ? (
                  <div className="mt-4 max-w-md">
                    <div className="flex items-center justify-between text-xs">
                      <label
                        htmlFor="cube-size-slider"
                        className="font-medium text-slate-300"
                      >
                        正方體邊長
                      </label>
                      <span className="font-mono font-semibold tabular-nums text-sky-400">
                        {(
                          Math.min(
                            MAX_CUBE_SIDE_MM,
                            Math.max(
                              MIN_CUBE_SIDE_MM,
                              sceneToMm(active.dimensions.width),
                            ),
                          ) / 10
                        ).toFixed(0)}{' '}
                        cm (
                        {Math.min(
                          MAX_CUBE_SIDE_MM,
                          Math.max(
                            MIN_CUBE_SIDE_MM,
                            sceneToMm(active.dimensions.width),
                          ),
                        )}{' '}
                        mm) 立方
                      </span>
                    </div>
                    <input
                      id="cube-size-slider"
                      type="range"
                      min={MIN_CUBE_SIDE_MM}
                      max={MAX_CUBE_SIDE_MM}
                      step={10}
                      value={Math.min(
                        MAX_CUBE_SIDE_MM,
                        Math.max(
                          MIN_CUBE_SIDE_MM,
                          sceneToMm(active.dimensions.width),
                        ),
                      )}
                      onChange={(e) => {
                        const s = mmToScene(Number(e.target.value));
                        handleDimensionChange({ width: s, depth: s, height: s });
                      }}
                      className="mt-2.5 w-full accent-sky-400 cursor-pointer"
                    />
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-slate-300">
                      {[
                        { label: '精巧 90 cm', mm: 900 },
                        { label: '標準 105 cm', mm: 1050 },
                        { label: '大型 150 cm', mm: 1500 },
                        { label: '最大 240 cm', mm: MAX_CUBE_SIDE_MM },
                      ].map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => {
                            const s = mmToScene(preset.mm);
                            handleDimensionChange({
                              width: s,
                              depth: s,
                              height: s,
                            });
                          }}
                          className="rounded-md border border-white/12 bg-[#0d1018] px-2.5 py-1 transition-colors hover:border-sky-400/50 hover:text-white cursor-pointer"
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="mt-4 flex flex-wrap items-center justify-end gap-2 text-[11px] text-slate-300">
                      {[
                        {
                          label: '精巧型',
                          dims: {
                            width: mmToScene(860),
                            depth: mmToScene(770),
                            height: cabinetHeightMmToShowcase(1480),
                          },
                        },
                        {
                          label: '標準型',
                          dims: { ...DEFAULT_MACHINE_DIMENSIONS },
                        },
                        {
                          label: '超大型 (150×150×375cm)',
                          dims: {
                            width: mmToScene(1500),
                            depth: mmToScene(1500),
                            height: cabinetHeightMmToShowcase(3750),
                          },
                        },
                        {
                          label: '最大型 (240×240×380cm)',
                          dims: {
                            width: mmToScene(MAX_CABINET_WIDTH_MM),
                            depth: mmToScene(MAX_CABINET_DEPTH_MM),
                            height: cabinetHeightMmToShowcase(
                              MAX_CABINET_HEIGHT_MM,
                            ),
                          },
                        },
                      ].map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => handleDimensionChange(preset.dims)}
                          className="rounded-md border border-white/12 bg-[#0d1018] px-2.5 py-1 transition-colors hover:border-amber-400/50 hover:text-white cursor-pointer"
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>

                    <div className="mt-3 grid grid-cols-1 gap-6 sm:grid-cols-3">
                      <div>
                        <div className="flex items-center justify-between text-xs">
                          <label
                            htmlFor="machine-width-slider"
                            className="font-medium text-slate-300"
                          >
                            機台寬度 (W)
                          </label>
                          <span className="font-mono font-semibold tabular-nums text-amber-400">
                            {(
                              Math.min(
                                MAX_CABINET_WIDTH_MM,
                                Math.max(
                                  MIN_CABINET_WIDTH_MM,
                                  sceneToMm(active.dimensions.width),
                                ),
                              ) / 10
                            ).toFixed(0)}{' '}
                            cm (
                            {Math.min(
                              MAX_CABINET_WIDTH_MM,
                              Math.max(
                                MIN_CABINET_WIDTH_MM,
                                sceneToMm(active.dimensions.width),
                              ),
                            )}{' '}
                            mm)
                          </span>
                        </div>
                        <input
                          id="machine-width-slider"
                          type="range"
                          min={MIN_CABINET_WIDTH_MM}
                          max={MAX_CABINET_WIDTH_MM}
                          step={10}
                          value={Math.min(
                            MAX_CABINET_WIDTH_MM,
                            Math.max(
                              MIN_CABINET_WIDTH_MM,
                              sceneToMm(active.dimensions.width),
                            ),
                          )}
                          onChange={(e) =>
                            handleDimensionChange({
                              width: mmToScene(Number(e.target.value)),
                            })
                          }
                          className="mt-2.5 w-full accent-amber-400 cursor-pointer"
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between text-xs">
                          <label
                            htmlFor="machine-depth-slider"
                            className="font-medium text-slate-300"
                          >
                            機台深度 (D)
                          </label>
                          <span className="font-mono font-semibold tabular-nums text-amber-400">
                            {(
                              Math.min(
                                MAX_CABINET_DEPTH_MM,
                                Math.max(
                                  MIN_CABINET_DEPTH_MM,
                                  sceneToMm(active.dimensions.depth),
                                ),
                              ) / 10
                            ).toFixed(0)}{' '}
                            cm (
                            {Math.min(
                              MAX_CABINET_DEPTH_MM,
                              Math.max(
                                MIN_CABINET_DEPTH_MM,
                                sceneToMm(active.dimensions.depth),
                              ),
                            )}{' '}
                            mm)
                          </span>
                        </div>
                        <input
                          id="machine-depth-slider"
                          type="range"
                          min={MIN_CABINET_DEPTH_MM}
                          max={MAX_CABINET_DEPTH_MM}
                          step={10}
                          value={Math.min(
                            MAX_CABINET_DEPTH_MM,
                            Math.max(
                              MIN_CABINET_DEPTH_MM,
                              sceneToMm(active.dimensions.depth),
                            ),
                          )}
                          onChange={(e) =>
                            handleDimensionChange({
                              depth: mmToScene(Number(e.target.value)),
                            })
                          }
                          className="mt-2.5 w-full accent-amber-400 cursor-pointer"
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between text-xs">
                          <label
                            htmlFor="machine-height-slider"
                            className="font-medium text-slate-300"
                          >
                            機台高度 (H)
                          </label>
                          <span className="font-mono font-semibold tabular-nums text-amber-400">
                            {(
                              Math.min(
                                MAX_CABINET_HEIGHT_MM,
                                Math.max(
                                  MIN_CABINET_HEIGHT_MM,
                                  showcaseToCabinetHeightMm(
                                    active.dimensions.height,
                                  ),
                                ),
                              ) / 10
                            ).toFixed(0)}{' '}
                            cm (
                            {Math.min(
                              MAX_CABINET_HEIGHT_MM,
                              Math.max(
                                MIN_CABINET_HEIGHT_MM,
                                showcaseToCabinetHeightMm(
                                  active.dimensions.height,
                                ),
                              ),
                            )}{' '}
                            mm)
                          </span>
                        </div>
                        <input
                          id="machine-height-slider"
                          type="range"
                          min={MIN_CABINET_HEIGHT_MM}
                          max={MAX_CABINET_HEIGHT_MM}
                          step={10}
                          value={Math.min(
                            MAX_CABINET_HEIGHT_MM,
                            Math.max(
                              MIN_CABINET_HEIGHT_MM,
                              showcaseToCabinetHeightMm(
                                active.dimensions.height,
                              ),
                            ),
                          )}
                          onChange={(e) =>
                            handleDimensionChange({
                              height: cabinetHeightMmToShowcase(
                                Number(e.target.value),
                              ),
                            })
                          }
                          className="mt-2.5 w-full accent-amber-400 cursor-pointer"
                        />
                      </div>
                    </div>
                  </>
                )}

                {/* Prize Drop Chute Opening Size (洞口大小) */}
                <div className="mt-5 border-t border-white/10 pt-4 max-w-lg">
                  <div className="flex items-center justify-between text-xs">
                    <label
                      htmlFor="chute-size-slider"
                      className="font-medium text-slate-300"
                    >
                      洞口大小（出貨口寬度）
                    </label>
                    <span className="font-mono font-semibold tabular-nums text-cyan-400">
                      {(active.chuteSizeCm ?? DEFAULT_CHUTE_SIZE_CM).toFixed(0)} cm (
                      {Math.round((active.chuteSizeCm ?? DEFAULT_CHUTE_SIZE_CM) * 10)} mm)
                    </span>
                  </div>
                  <input
                    id="chute-size-slider"
                    type="range"
                    min={MIN_CHUTE_SIZE_CM}
                    max={MAX_CHUTE_SIZE_CM}
                    step={1}
                    value={active.chuteSizeCm ?? DEFAULT_CHUTE_SIZE_CM}
                    onChange={(e) =>
                      onUpdateMachine({
                        ...active,
                        chuteSizeCm: Number(e.target.value),
                      })
                    }
                    className="mt-2.5 w-full accent-cyan-400 cursor-pointer"
                  />
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-slate-300">
                    {[
                      { label: '小 18 cm', val: 18 },
                      { label: '標準 24 cm', val: 24 },
                      { label: '大 36 cm', val: 36 },
                      { label: '超大 50 cm', val: 50 },
                      { label: '最大 60 cm', val: MAX_CHUTE_SIZE_CM },
                    ].map((opt) => (
                      <button
                        key={opt.val}
                        type="button"
                        onClick={() =>
                          onUpdateMachine({ ...active, chuteSizeCm: opt.val })
                        }
                        className="rounded-md border border-white/12 bg-[#0d1018] px-2.5 py-1 transition-colors hover:border-cyan-400/50 hover:text-white cursor-pointer"
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <p className="mt-1.5 text-[11px] text-slate-400">
                    調整左前方出貨洞口與擋板尺寸（會自動限制在機台寬深的安全比例內）。
                  </p>
                </div>
              </div>
            </section>

            {/* Cube Exterior Image (shown when Cabinet Shape is Cube) */}
            {active.cabinetShape === 'cube' && (
              <section className="rounded-xl border border-sky-400/25 bg-[#141722] p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-white">
                      正方體外觀圖片
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-400">
                      會包覆套用在正方體機台的左、右、後、頂部以及正面下方面板。
                    </p>
                  </div>
                  {active.cubeImageUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateMachine({ ...active, cubeImageUrl: '' });
                        setCubeUrlDraft('');
                        setCubeUploadError('');
                      }}
                      className="text-xs font-medium text-slate-400 transition-colors hover:text-rose-300 cursor-pointer"
                    >
                      清除圖片
                    </button>
                  )}
                </div>

                <div className="mt-5 flex flex-col gap-6 md:flex-row">
                  <div className="w-full shrink-0 md:w-40">
                    <div className="flex aspect-square w-full items-center justify-center overflow-hidden rounded-lg border border-white/12 bg-[#0d1018]">
                      {active.cubeImageUrl ? (
                        <img
                          src={active.cubeImageUrl}
                          alt="正方體外觀圖片預覽"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex flex-col items-center gap-1.5 text-center text-slate-400">
                          <Box className="h-8 w-8 text-amber-400/80" />
                          <span className="px-2 text-[11px]">預設方塊圖案</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="min-w-0 flex-1 space-y-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <input
                        ref={cubeFileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleUploadCubeImage}
                        className="hidden"
                      />
                      <button
                        type="button"
                        disabled={isCubeUploading}
                        onClick={() => cubeFileInputRef.current?.click()}
                        className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-white/15 bg-[#1b2030] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:border-sky-400/50 hover:bg-[#22283c] disabled:opacity-50 cursor-pointer"
                      >
                        <Upload className="h-3.5 w-3.5 text-sky-400" />
                        <span>
                          {isCubeUploading ? '處理中...' : '上傳正方體圖片'}
                        </span>
                      </button>

                      <div className="flex min-w-[220px] flex-1 items-center gap-2">
                        <input
                          type="url"
                          value={cubeUrlDraft}
                          onChange={(e) => setCubeUrlDraft(e.target.value)}
                          placeholder="https://example.com/cube-panel.jpg"
                          className="w-full rounded-lg border border-white/12 bg-[#0d1018] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={handleApplyCubeUrl}
                          className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-lg bg-sky-400 px-3 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-300 cursor-pointer"
                        >
                          <ImagePlus className="h-3.5 w-3.5" />
                          <span>套用網址</span>
                        </button>
                      </div>
                    </div>

                    {cubeUploadError && (
                      <p className="text-xs text-rose-400">{cubeUploadError}</p>
                    )}

                    <p className="text-[11px] text-slate-400">
                      留空時將使用內建黃色幾何方塊圖案；建議使用正方形（1:1）圖片以獲得最佳顯示效果。
                    </p>
                  </div>
                </div>
              </section>
            )}

            {/* Section 2: Machine Background Image */}
            <section className="rounded-xl border border-white/10 bg-[#141722] p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-white">
                    機台內部背景圖片
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-400">
                    顯示在展示櫃內部的後方背板上（獎品後方）。
                  </p>
                </div>
                {active.backgroundImageUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateMachine({ ...active, backgroundImageUrl: '' });
                      setUrlDraft('');
                      setUploadError('');
                    }}
                    className="text-xs font-medium text-slate-400 transition-colors hover:text-rose-300 cursor-pointer"
                  >
                    清除圖片
                  </button>
                )}
              </div>

              <div className="mt-5 flex flex-col gap-6 md:flex-row">
                {/* Preview */}
                <div className="w-full shrink-0 md:w-48">
                  <div className="aspect-square w-full overflow-hidden rounded-lg border border-white/12 bg-[#0d1018]">
                    <img
                      src={previewSrc}
                      alt="機台背景預覽"
                      className="h-full w-full object-cover"
                    />
                  </div>
                </div>

                {/* Upload, URL, and Presets */}
                <div className="min-w-0 flex-1 space-y-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleUploadImage}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={isUploading}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-white/15 bg-[#1b2030] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:border-amber-400/50 hover:bg-[#22283c] disabled:opacity-50 cursor-pointer"
                    >
                      <Upload className="h-3.5 w-3.5 text-amber-400" />
                      <span>{isUploading ? '處理中...' : '上傳圖片檔案'}</span>
                    </button>

                    <div className="flex min-w-[220px] flex-1 items-center gap-2">
                      <input
                        type="url"
                        value={urlDraft}
                        onChange={(e) => setUrlDraft(e.target.value)}
                        placeholder="https://example.com/backdrop.jpg"
                        className="w-full rounded-lg border border-white/12 bg-[#0d1018] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleApplyUrl}
                        className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-white cursor-pointer"
                      >
                        <ImagePlus className="h-3.5 w-3.5" />
                        <span>套用網址</span>
                      </button>
                    </div>
                  </div>

                  {uploadError && (
                    <p className="text-xs text-rose-400">{uploadError}</p>
                  )}

                  <div>
                    <p className="text-xs font-medium text-slate-400">
                      內建快速背景範本
                    </p>
                    <div className="mt-2 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                      {BACKGROUND_PRESETS.map((preset) => {
                        const selected = active.backgroundImageUrl === preset.id;
                        const label = BACKGROUND_PRESET_LABELS[preset.id] ?? preset.label;
                        return (
                          <button
                            key={preset.id || 'default'}
                            type="button"
                            onClick={() => {
                              onUpdateMachine({
                                ...active,
                                backgroundImageUrl: preset.id,
                              });
                              setUrlDraft('');
                              setUploadError('');
                            }}
                            className={`overflow-hidden rounded-lg border text-left transition-colors cursor-pointer ${
                              selected
                                ? 'border-amber-400 bg-[#1c2235]'
                                : 'border-white/10 bg-[#0d1018] hover:border-white/25'
                            }`}
                          >
                            <img
                              src={presetThumbnails[preset.id]}
                              alt={label}
                              className="h-14 w-full object-cover"
                            />
                            <div className="truncate px-2 py-1.5 text-[11px] font-medium text-slate-200">
                              {label}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Section 3: Prize Box Inventory */}
            <section className="rounded-xl border border-white/10 bg-[#141722] p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-white">
                    機台獎品箱與商品設定
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-400">
                    目前獎品箱總數量：{' '}
                    <strong className="font-mono tabular-nums text-amber-400">
                      {totalItems}
                    </strong>{' '}
                    件
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateMachine({
                        ...active,
                        items: createDefaultMachineItems(),
                      })
                    }
                    className="rounded-lg border border-white/12 px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-white/25 hover:text-white cursor-pointer"
                  >
                    預設組合 (24件)
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateMachine({
                        ...active,
                        items: active.items.map((slot) => ({
                          ...slot,
                          quantity: 0,
                        })),
                      })
                    }
                    className="rounded-lg border border-white/12 px-3 py-1.5 text-xs font-medium text-slate-400 transition-colors hover:border-rose-400/40 hover:text-rose-300 cursor-pointer"
                  >
                    全部清空
                  </button>
                </div>
              </div>

              {/* Add Custom Item to Prize Box */}
              <div className="mt-4 rounded-lg border border-white/10 bg-[#0d1018] p-4">
                <p className="text-xs font-semibold text-slate-200">
                  新增商品至獎品箱
                </p>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
                  <div className="lg:col-span-3">
                    <label
                      htmlFor="new-prize-shape"
                      className="block text-[11px] text-slate-400"
                    >
                      3D 模型樣式
                    </label>
                    <select
                      id="new-prize-shape"
                      value={newShapeId}
                      onChange={(e) => {
                        const nextId = e.target.value;
                        setNewShapeId(nextId);
                        const match = PRIZE_CATALOG.find((c) => c.id === nextId);
                        if (match) {
                          setNewColorHex(match.accentHex);
                          setNewPoints(match.points);
                        }
                      }}
                      className="mt-1 w-full rounded-md border border-white/12 bg-[#141722] px-2.5 py-1.5 text-xs text-white focus:border-amber-400 focus:outline-none cursor-pointer"
                    >
                      {PRIZE_CATALOG.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {PRIZE_NAME_LABELS[cat.id] ?? cat.name}（{CATEGORY_LABELS[cat.category] ?? cat.category}）
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="lg:col-span-3">
                    <label
                      htmlFor="new-prize-name"
                      className="block text-[11px] text-slate-400"
                    >
                      商品名稱
                    </label>
                    <input
                      id="new-prize-name"
                      type="text"
                      maxLength={40}
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      placeholder="例如：黃金麻糬熊"
                      className="mt-1 w-full rounded-md border border-white/12 bg-[#141722] px-2.5 py-1.5 text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                    />
                  </div>

                  <div className="lg:col-span-2">
                    <span className="block text-[11px] text-slate-400">
                      主題配色
                    </span>
                    <div className="mt-1 flex items-center gap-1.5">
                      <input
                        aria-label="新商品顏色"
                        type="color"
                        value={newColorHex}
                        onChange={(e) => setNewColorHex(e.target.value)}
                        className="h-7 w-8 shrink-0 rounded border border-white/15 bg-transparent p-0.5 cursor-pointer"
                      />
                      <div className="flex flex-wrap gap-1">
                        {PRIZE_COLOR_SWATCHES.slice(0, 4).map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            aria-label={`選擇顏色 ${hex}`}
                            onClick={() => setNewColorHex(hex)}
                            className={`h-4 w-4 rounded-full border cursor-pointer ${
                              newColorHex.toLowerCase() === hex
                                ? 'border-white scale-110'
                                : 'border-white/20'
                            }`}
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="lg:col-span-1">
                    <label
                      htmlFor="new-prize-points"
                      className="block text-[11px] text-slate-400"
                    >
                      分數
                    </label>
                    <input
                      id="new-prize-points"
                      type="number"
                      min={10}
                      max={5000}
                      step={10}
                      value={newPoints}
                      onChange={(e) => setNewPoints(Number(e.target.value) || 100)}
                      className="mt-1 w-full rounded-md border border-white/12 bg-[#141722] px-2 py-1.5 font-mono text-xs text-white tabular-nums focus:border-amber-400 focus:outline-none"
                    />
                  </div>

                  <div className="lg:col-span-1">
                    <label
                      htmlFor="new-prize-qty"
                      className="block text-[11px] text-slate-400"
                    >
                      數量
                    </label>
                    <input
                      id="new-prize-qty"
                      type="number"
                      min={1}
                      max={12}
                      value={newQty}
                      onChange={(e) =>
                        setNewQty(
                          Math.max(1, Math.min(12, Number(e.target.value) || 1)),
                        )
                      }
                      className="mt-1 w-full rounded-md border border-white/12 bg-[#141722] px-2 py-1.5 font-mono text-xs text-white tabular-nums focus:border-amber-400 focus:outline-none"
                    />
                  </div>

                  <div className="flex items-end lg:col-span-2">
                    <button
                      type="button"
                      onClick={handleAddPrizeBoxItem}
                      className="inline-flex h-[30px] w-full items-center justify-center gap-1.5 rounded-md bg-amber-400 px-3 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-300 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>新增商品</span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[660px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-white/10 text-slate-400">
                      <th className="py-2.5 pr-3 font-medium">3D 模型與顏色</th>
                      <th className="py-2.5 px-3 font-medium">顯示名稱</th>
                      <th className="py-2.5 px-3 font-medium">分類 / 稀有度</th>
                      <th className="py-2.5 px-3 font-medium">分數</th>
                      <th className="py-2.5 pl-3 text-right font-medium">數量</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/8">
                    {active.items.map((slot) => {
                      const catalog = PRIZE_CATALOG.find(
                        (c) => c.id === slot.catalogId,
                      );
                      if (!catalog) return null;
                      const slotKey = slot.slotId ?? slot.catalogId;
                      const isCustom = Boolean(
                        slot.slotId && slot.slotId !== slot.catalogId,
                      );
                      const swatchColor =
                        slot.customColorHex ?? catalog.accentHex;
                      const zhCatalogName =
                        PRIZE_NAME_LABELS[catalog.id] ?? catalog.name;
                      const zhCategory =
                        CATEGORY_LABELS[catalog.category] ?? catalog.category;
                      const zhRarity =
                        RARITY_LABELS[catalog.rarity] ?? catalog.rarity;

                      return (
                        <tr key={slotKey} className="hover:bg-white/[0.02]">
                          <td className="py-3 pr-3">
                            <div className="flex items-center gap-2.5">
                              <input
                                type="color"
                                aria-label={`${slot.customName || zhCatalogName} 的顏色`}
                                value={swatchColor}
                                onChange={(e) =>
                                  handleUpdateSlot(slotKey, {
                                    customColorHex: e.target.value,
                                  })
                                }
                                className="h-5 w-5 shrink-0 rounded border border-white/15 bg-transparent p-0 cursor-pointer"
                              />
                              <span className="font-medium text-slate-200">
                                {zhCatalogName}
                              </span>
                            </div>
                          </td>
                          <td className="py-3 px-3">
                            <input
                              type="text"
                              maxLength={40}
                              value={slot.customName ?? ''}
                              placeholder={zhCatalogName}
                              onChange={(e) =>
                                handleUpdateSlot(slotKey, {
                                  customName: e.target.value,
                                })
                              }
                              className="w-full max-w-[190px] rounded-md border border-white/10 bg-[#0d1018] px-2.5 py-1.5 text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                            />
                          </td>
                          <td className="py-3 px-3 text-slate-400">
                            {zhCategory} · {zhRarity}
                          </td>
                          <td className="py-3 px-3">
                            <input
                              type="number"
                              min={10}
                              max={5000}
                              step={10}
                              value={slot.customPoints ?? catalog.points}
                              onChange={(e) => {
                                const val = Math.max(
                                  10,
                                  Math.min(5000, Number(e.target.value) || catalog.points),
                                );
                                handleUpdateSlot(slotKey, {
                                  customPoints:
                                    val === catalog.points ? undefined : val,
                                });
                              }}
                              className="w-20 rounded-md border border-white/10 bg-[#0d1018] px-2 py-1.5 font-mono text-xs text-white tabular-nums focus:border-amber-400 focus:outline-none"
                            />
                          </td>
                          <td className="py-3 pl-3">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                aria-label={`減少 ${slot.customName || zhCatalogName} 數量`}
                                onClick={() =>
                                  handleUpdateSlot(slotKey, {
                                    quantity: Math.max(0, slot.quantity - 1),
                                  })
                                }
                                className="flex h-7 w-7 items-center justify-center rounded-md border border-white/12 bg-[#0d1018] text-slate-300 transition-colors hover:border-white/30 hover:text-white cursor-pointer"
                              >
                                <Minus className="h-3.5 w-3.5" />
                              </button>
                              <span className="w-7 text-center font-mono text-xs font-semibold tabular-nums text-white">
                                {slot.quantity}
                              </span>
                              <button
                                type="button"
                                aria-label={`增加 ${slot.customName || zhCatalogName} 數量`}
                                onClick={() =>
                                  handleUpdateSlot(slotKey, {
                                    quantity: Math.min(12, slot.quantity + 1),
                                  })
                                }
                                className="flex h-7 w-7 items-center justify-center rounded-md border border-white/12 bg-[#0d1018] text-slate-300 transition-colors hover:border-white/30 hover:text-white cursor-pointer"
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                              {isCustom && (
                                <button
                                  type="button"
                                  title="移除自訂商品"
                                  aria-label={`移除 ${slot.customName || zhCatalogName}`}
                                  onClick={() => handleRemoveSlot(slotKey)}
                                  className="ml-1 flex h-7 w-7 items-center justify-center rounded-md border border-white/10 bg-[#0d1018] text-slate-400 transition-colors hover:border-rose-400/40 hover:text-rose-300 cursor-pointer"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </main>
      </div>
    </div>
  );
}
