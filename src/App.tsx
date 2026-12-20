/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { arcadeAudio } from './audio/arcadeAudio';
import { AdminPage } from './components/AdminPage';
import {
  BotCommandCode,
  BotControlPanel,
  BotLogEntry,
} from './components/BotControlPanel';
import { ControlDock } from './components/ControlDock';
import { LiveKeyModal } from './components/LiveKeyModal';
import { MachineSelectorLeft } from './components/MachineSelectorLeft';
import { PrizeCollectionModal } from './components/PrizeCollectionModal';
import { TopBar } from './components/TopBar';
import { WinBanner } from './components/WinBanner';
import { ClawMachineEngine } from './scene/ClawMachineEngine';
import {
  ACTIVE_MACHINE_STORAGE_KEY,
  createDefaultMachine,
  loadActiveMachineId,
  loadMachines,
  MACHINES_STORAGE_KEY,
  saveActiveMachineId,
  saveMachines,
} from './storage/machineStore';
import {
  ClawOutcome,
  ClawPhase,
  CollectionRecord,
  MachineConfig,
  MoveInput,
} from './types/claw';

const STORAGE_KEY = 'starline_crane_collection_v1';
const TOKENS_KEY = 'starline_crane_tokens_v1';
const LIVE_UNLOCKED_KEY = 'starline_crane_live_unlocked_v1';

const DEFAULT_COLLECTION: CollectionRecord = {
  counts: {},
  customWonItems: {},
  totalWon: 0,
  attempts: 0,
  streak: 0,
  bestStreak: 0,
  score: 0,
};

function isAdminPath(): boolean {
  const path = window.location.pathname.replace(/\/+$/, '');
  return path.endsWith('/admin');
}

function isLivePath(): boolean {
  const path = window.location.pathname.replace(/\/+$/, '');
  return path.endsWith('/live');
}

function isBotPath(): boolean {
  const path = window.location.pathname.replace(/\/+$/, '');
  return path.endsWith('/bot');
}

function getBasePath(): string {
  const path = window.location.pathname.replace(/\/+$/, '');
  if (path.endsWith('/admin')) {
    const stripped = path.slice(0, -'/admin'.length);
    return stripped || '/';
  }
  if (path.endsWith('/live')) {
    const stripped = path.slice(0, -'/live'.length);
    return stripped || '/';
  }
  if (path.endsWith('/bot')) {
    const stripped = path.slice(0, -'/bot'.length);
    return stripped || '/';
  }
  return path || '/';
}

interface QueuedBotCommand {
  id: string;
  code: BotCommandCode;
  author: string;
  label: string;
  x: number;
  z: number;
  drop: boolean;
}

function parseBotChatCommand(
  rawText: string,
): Omit<QueuedBotCommand, 'id' | 'author'> | null {
  const normalized = rawText
    .replace(/[０-９]/g, (ch) =>
      String.fromCharCode(ch.charCodeAt(0) - 0xfee0),
    )
    .trim();

  if (normalized === '1') {
    return { code: '1', label: 'Forward', x: 0, z: -1, drop: false };
  }
  if (normalized === '2') {
    return { code: '2', label: 'Backward', x: 0, z: 1, drop: false };
  }
  if (normalized === '3') {
    return { code: '3', label: 'Right', x: 1, z: 0, drop: false };
  }
  if (normalized === '4') {
    return { code: '4', label: 'Left', x: -1, z: 0, drop: false };
  }
  if (normalized === '0') {
    return { code: '0', label: 'Lower Claw', x: 0, z: 0, drop: true };
  }
  return null;
}

function loadLiveUnlocked(): boolean {
  try {
    return localStorage.getItem(LIVE_UNLOCKED_KEY) === '1';
  } catch {
    return false;
  }
}

function loadCollection(): CollectionRecord {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_COLLECTION;
    const parsed = JSON.parse(raw) as Partial<CollectionRecord>;
    return {
      counts: parsed.counts ?? {},
      customWonItems: parsed.customWonItems ?? {},
      totalWon: parsed.totalWon ?? 0,
      attempts: parsed.attempts ?? 0,
      streak: parsed.streak ?? 0,
      bestStreak: parsed.bestStreak ?? 0,
      score: parsed.score ?? 0,
    };
  } catch {
    return DEFAULT_COLLECTION;
  }
}

function loadTokens(): number {
  try {
    const raw = localStorage.getItem(TOKENS_KEY);
    if (raw === null) return 10;
    const n = Number(raw);
    return Number.isFinite(n) && n >= 0 ? n : 10;
  } catch {
    return 10;
  }
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ClawMachineEngine | null>(null);

  const [isAdmin, setIsAdmin] = useState<boolean>(() => isAdminPath());
  const [isLive, setIsLive] = useState<boolean>(() => isLivePath());
  const [isBot, setIsBot] = useState<boolean>(() => isBotPath());
  const [liveUnlocked, setLiveUnlocked] = useState<boolean>(() =>
    loadLiveUnlocked(),
  );
  const [botConnected, setBotConnected] = useState<boolean>(false);
  const [botConnecting, setBotConnecting] = useState<boolean>(false);
  const [botEditingLink, setBotEditingLink] = useState<boolean>(false);
  const [botPaused, setBotPaused] = useState<boolean>(false);
  const [botStreamUrl, setBotStreamUrl] = useState<string>('');
  const [botStreamTitle, setBotStreamTitle] = useState<string>('');
  const [botError, setBotError] = useState<string | null>(null);
  const [botStepMs, setBotStepMs] = useState<number>(400);
  const [botQueueCount, setBotQueueCount] = useState<number>(0);
  const [botExecutedCount, setBotExecutedCount] = useState<number>(0);
  const [botLogs, setBotLogs] = useState<BotLogEntry[]>([]);

  const [machines, setMachines] = useState<MachineConfig[]>(() => loadMachines());
  const [activeMachineId, setActiveMachineId] = useState<string>(() =>
    loadActiveMachineId(loadMachines()),
  );

  const activeMachine = useMemo(
    () =>
      machines.find((m) => m.id === activeMachineId) ??
      machines[0] ??
      createDefaultMachine(),
    [machines, activeMachineId],
  );
  const activeMachineRef = useRef<MachineConfig>(activeMachine);
  activeMachineRef.current = activeMachine;

  const [phase, setPhase] = useState<ClawPhase>('IDLE');
  const [tokens, setTokens] = useState<number>(() => loadTokens());
  const [collection, setCollection] = useState<CollectionRecord>(() =>
    loadCollection(),
  );
  const [remainingInPit, setRemainingInPit] = useState<number>(24);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);
  const [collectionOpen, setCollectionOpen] = useState<boolean>(false);
  const [lastOutcome, setLastOutcome] = useState<ClawOutcome | null>(null);
  const [contextLost, setContextLost] = useState<boolean>(false);

  const unlimitedPlay = (isLive && liveUnlocked) || isBot;
  const showLiveKeyPrompt = isLive && !liveUnlocked;
  const showBotModal = isBot && (!botConnected || botEditingLink);

  const tokensRef = useRef(tokens);
  tokensRef.current = tokens;
  const unlimitedPlayRef = useRef(unlimitedPlay);
  unlimitedPlayRef.current = unlimitedPlay;
  const modalBlockingInputRef = useRef(false);
  modalBlockingInputRef.current = showLiveKeyPrompt || showBotModal;
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const keysPressedRef = useRef<Set<string>>(new Set());
  const dpadInputRef = useRef<MoveInput>({ x: 0, z: 0 });
  const botInputRef = useRef<MoveInput>({ x: 0, z: 0 });
  const outcomeTimerRef = useRef<number>(0);

  const botSessionRef = useRef<{
    apiKey: string;
    clientVersion: string;
    continuation: string;
  } | null>(null);
  const botSeenIdsRef = useRef<Set<string>>(new Set());
  const botQueueRef = useRef<QueuedBotCommand[]>([]);
  const botBusyRef = useRef<boolean>(false);
  const botStepTimerRef = useRef<number>(0);
  const botPausedRef = useRef(botPaused);
  botPausedRef.current = botPaused;
  const botStepMsRef = useRef(botStepMs);
  botStepMsRef.current = botStepMs;

  useEffect(() => {
    try {
      saveMachines(machines);
    } catch {
      // Ignore storage quota issues
    }
  }, [machines]);

  useEffect(() => {
    saveActiveMachineId(activeMachine.id);
  }, [activeMachine.id]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(collection));
    } catch {
      // Ignore storage quota issues
    }
  }, [collection]);

  useEffect(() => {
    try {
      localStorage.setItem(TOKENS_KEY, String(tokens));
    } catch {
      // Ignore storage quota issues
    }
  }, [tokens]);

  // Listen to browser navigation (/admin <-> /) and cross-tab localStorage updates
  useEffect(() => {
    const onPopState = () => {
      setIsAdmin(isAdminPath());
      setIsLive(isLivePath());
      setIsBot(isBotPath());
      const nextMachines = loadMachines();
      setMachines(nextMachines);
      setActiveMachineId(loadActiveMachineId(nextMachines));
    };

    const onStorage = (e: StorageEvent) => {
      if (
        e.key === MACHINES_STORAGE_KEY ||
        e.key === ACTIVE_MACHINE_STORAGE_KEY
      ) {
        const nextMachines = loadMachines();
        setMachines(nextMachines);
        setActiveMachineId(loadActiveMachineId(nextMachines));
      }
    };

    window.addEventListener('popstate', onPopState);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const syncCombinedMoveInput = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const keys = keysPressedRef.current;
    let kx = 0;
    let kz = 0;
    if (keys.has('ArrowLeft') || keys.has('KeyA')) kx -= 1;
    if (keys.has('ArrowRight') || keys.has('KeyD')) kx += 1;
    if (keys.has('ArrowUp') || keys.has('KeyW')) kz -= 1;
    if (keys.has('ArrowDown') || keys.has('KeyS')) kz += 1;

    const x =
      kx !== 0
        ? kx
        : dpadInputRef.current.x !== 0
          ? dpadInputRef.current.x
          : botInputRef.current.x;
    const z =
      kz !== 0
        ? kz
        : dpadInputRef.current.z !== 0
          ? dpadInputRef.current.z
          : botInputRef.current.z;
    engine.setMoveInput({ x, z });
  }, []);

  const handleDrop = useCallback(() => {
    if (modalBlockingInputRef.current) return;
    const engine = engineRef.current;
    if (!engine) return;

    if (phaseRef.current === 'DESCENDING') {
      engine.triggerEarlyRetract();
      return;
    }

    if (phaseRef.current !== 'IDLE') return;
    if (!unlimitedPlayRef.current && tokensRef.current <= 0) return;

    const started = engine.triggerDrop();
    if (started) {
      if (!unlimitedPlayRef.current) {
        setTokens((prev) => Math.max(0, prev - 1));
      }
      setLastOutcome(null);
    }
  }, []);

  // Mount Three.js engine when on player viewport
  useEffect(() => {
    if (isAdmin) return;
    const container = canvasMountRef.current;
    if (!container) return;

    const engine = new ClawMachineEngine(
      container,
      {
        onPhaseChange: (nextPhase) => {
          setPhase(nextPhase);
        },
        onRemainingCountChange: (count) => {
          setRemainingInPit(count);
        },
        onContextLostChange: (lost) => {
          setContextLost(lost);
        },
        onOutcome: (outcome) => {
          setLastOutcome(outcome);
          window.clearTimeout(outcomeTimerRef.current);
          outcomeTimerRef.current = window.setTimeout(() => {
            setLastOutcome(null);
          }, 4200);

          setCollection((prev) => {
            const attempts = prev.attempts + 1;
            if (outcome.won && outcome.prize) {
              const prizeId = outcome.prize.id;
              const nextStreak = prev.streak + 1;
              const nextCustomWon = outcome.prize.shapeId
                ? {
                    ...(prev.customWonItems ?? {}),
                    [prizeId]: outcome.prize,
                  }
                : prev.customWonItems ?? {};
              return {
                counts: {
                  ...prev.counts,
                  [prizeId]: (prev.counts[prizeId] ?? 0) + 1,
                },
                customWonItems: nextCustomWon,
                totalWon: prev.totalWon + 1,
                attempts,
                streak: nextStreak,
                bestStreak: Math.max(prev.bestStreak, nextStreak),
                score: prev.score + outcome.prize.points,
              };
            }
            return {
              ...prev,
              attempts,
              streak: 0,
            };
          });
        },
      },
      activeMachineRef.current,
    );

    engineRef.current = engine;

    return () => {
      window.clearTimeout(outcomeTimerRef.current);
      arcadeAudio.dispose();
      engine.dispose();
      engineRef.current = null;
    };
  }, [isAdmin]);

  // Apply machine config changes live onto mounted 3D engine
  const isFirstConfigApplyRef = useRef(true);
  useEffect(() => {
    if (isAdmin) {
      isFirstConfigApplyRef.current = true;
      return;
    }
    if (isFirstConfigApplyRef.current) {
      isFirstConfigApplyRef.current = false;
      return;
    }
    engineRef.current?.applyMachineConfig(activeMachine);
  }, [isAdmin, activeMachine]);

  // Start looping background music immediately (retries on first gesture if browser blocks autoplay)
  useEffect(() => {
    if (isAdmin) return;
    arcadeAudio.startMusic();
  }, [isAdmin]);

  // YouTube Live Chat Bot polling + sequential command executor
  const pumpBotQueue = useCallback(() => {
    if (
      !isBot ||
      !botConnected ||
      botPausedRef.current ||
      botBusyRef.current ||
      phaseRef.current !== 'IDLE'
    ) {
      return;
    }

    const nextCmd = botQueueRef.current.shift();
    if (!nextCmd) return;

    setBotQueueCount(botQueueRef.current.length);
    botBusyRef.current = true;

    setBotLogs((prev) =>
      prev.map((item) =>
        item.id === nextCmd.id ? { ...item, status: 'running' } : item,
      ),
    );

    if (nextCmd.drop) {
      const engine = engineRef.current;
      const started = engine ? engine.triggerDrop() : false;
      if (started) {
        setLastOutcome(null);
      }
      setBotExecutedCount((prev) => prev + 1);
      setBotLogs((prev) =>
        prev.map((item) =>
          item.id === nextCmd.id ? { ...item, status: 'done' } : item,
        ),
      );
      window.clearTimeout(botStepTimerRef.current);
      botStepTimerRef.current = window.setTimeout(() => {
        botBusyRef.current = false;
      }, 150);
      return;
    }

    botInputRef.current = { x: nextCmd.x, z: nextCmd.z };
    syncCombinedMoveInput();

    window.clearTimeout(botStepTimerRef.current);
    botStepTimerRef.current = window.setTimeout(() => {
      botInputRef.current = { x: 0, z: 0 };
      syncCombinedMoveInput();
      setBotExecutedCount((prev) => prev + 1);
      setBotLogs((prev) =>
        prev.map((item) =>
          item.id === nextCmd.id ? { ...item, status: 'done' } : item,
        ),
      );
      window.setTimeout(() => {
        botBusyRef.current = false;
      }, 60);
    }, botStepMsRef.current);
  }, [isBot, botConnected, syncCombinedMoveInput]);

  useEffect(() => {
    if (!isBot || !botConnected) return;

    const queuePumpInterval = window.setInterval(() => {
      pumpBotQueue();
    }, 50);

    let cancelled = false;
    let pollTimer = 0;

    const runPoll = async () => {
      if (cancelled) return;
      const session = botSessionRef.current;
      if (!session) return;

      if (botPausedRef.current) {
        pollTimer = window.setTimeout(runPoll, 800);
        return;
      }

      try {
        const res = await fetch('/api/yt-chat/poll', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(session),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          continuation?: string | null;
          chatEnded?: boolean;
          error?: string;
          messages?: Array<{
            id: string;
            author: string;
            text: string;
          }>;
        };

        if (cancelled) return;

        if (!res.ok || !data.ok) {
          setBotError(data.error || 'Reconnecting to YouTube chat...');
          pollTimer = window.setTimeout(runPoll, 2500);
          return;
        }

        setBotError(null);
        if (data.continuation) {
          botSessionRef.current = {
            ...session,
            continuation: data.continuation,
          };
        }

        const newMessages = data.messages ?? [];
        const addedCommands: QueuedBotCommand[] = [];
        for (const msg of newMessages) {
          if (botSeenIdsRef.current.has(msg.id)) continue;
          botSeenIdsRef.current.add(msg.id);
          if (botSeenIdsRef.current.size > 4000) {
            const firstKey = botSeenIdsRef.current.values().next().value;
            if (firstKey) botSeenIdsRef.current.delete(firstKey);
          }

          const parsed = parseBotChatCommand(msg.text);
          if (!parsed) continue;
          addedCommands.push({
            id: msg.id,
            author: msg.author,
            ...parsed,
          });
        }

        if (addedCommands.length > 0) {
          const combined = [...botQueueRef.current, ...addedCommands];
          botQueueRef.current =
            combined.length > 25 ? combined.slice(-25) : combined;
          setBotQueueCount(botQueueRef.current.length);
          setBotLogs((prev) => {
            const nextEntries: BotLogEntry[] = addedCommands
              .slice()
              .reverse()
              .map((cmd) => ({
                id: cmd.id,
                author: cmd.author,
                code: cmd.code,
                label: cmd.label,
                status: 'queued',
              }));
            return [...nextEntries, ...prev].slice(0, 24);
          });
        }

        if (data.chatEnded) {
          setBotError('Live chat stream ended.');
          return;
        }
      } catch {
        if (!cancelled) {
          setBotError('Network hiccup while polling chat. Retrying...');
        }
      }

      if (!cancelled) {
        pollTimer = window.setTimeout(runPoll, 1400);
      }
    };

    pollTimer = window.setTimeout(runPoll, 600);

    return () => {
      cancelled = true;
      window.clearInterval(queuePumpInterval);
      window.clearTimeout(pollTimer);
      window.clearTimeout(botStepTimerRef.current);
      botBusyRef.current = false;
      botInputRef.current = { x: 0, z: 0 };
      syncCombinedMoveInput();
    };
  }, [isBot, botConnected, pumpBotQueue, syncCombinedMoveInput]);

  // Keyboard controls (player mode only)
  useEffect(() => {
    if (isAdmin) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (modalBlockingInputRef.current) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }

      if (collectionOpen) {
        if (e.code === 'Escape') setCollectionOpen(false);
        return;
      }

      if (
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(
          e.code,
        )
      ) {
        e.preventDefault();
      }

      if (e.code === 'KeyH') {
        setDockCollapsed((prev) => !prev);
        return;
      }

      if (e.code === 'Space' || e.code === 'Enter') {
        handleDrop();
        return;
      }

      keysPressedRef.current.add(e.code);
      syncCombinedMoveInput();
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysPressedRef.current.delete(e.code);
      syncCombinedMoveInput();
    };

    const onBlur = () => {
      keysPressedRef.current.clear();
      dpadInputRef.current = { x: 0, z: 0 };
      syncCombinedMoveInput();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [isAdmin, collectionOpen, handleDrop, syncCombinedMoveInput]);

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    arcadeAudio.setEnabled(next);
  };

  const handleRefillTokens = () => {
    setTokens(10);
    arcadeAudio.playCoin();
  };

  const handleAnalogMove = useCallback(
    (x: number, z: number) => {
      dpadInputRef.current = { x, z };
      syncCombinedMoveInput();
    },
    [syncCombinedMoveInput],
  );

  const handleResetCollection = () => {
    setCollection(DEFAULT_COLLECTION);
  };

  const handleSelectMachineOnPlay = (id: string) => {
    setActiveMachineId(id);
    const url = new URL(window.location.href);
    url.searchParams.set('machine', id);
    window.history.replaceState({}, '', url.toString());
  };

  const handleCreateMachine = (machine: MachineConfig) => {
    setMachines((prev) => [...prev, machine]);
    setActiveMachineId(machine.id);
  };

  const handleUpdateMachine = (updated: MachineConfig) => {
    setMachines((prev) =>
      prev.map((m) => (m.id === updated.id ? updated : m)),
    );
  };

  const handleDeleteMachine = (id: string) => {
    setMachines((prev) => {
      if (prev.length <= 1) return prev;
      const filtered = prev.filter((m) => m.id !== id);
      if (activeMachineId === id && filtered[0]) {
        setActiveMachineId(filtered[0].id);
      }
      return filtered;
    });
  };

  const handlePlayMachineFromAdmin = (id: string) => {
    setActiveMachineId(id);
    saveActiveMachineId(id);
    const base = getBasePath();
    const targetUrl = `${base}?machine=${encodeURIComponent(id)}`;
    window.history.pushState({}, '', targetUrl);
    setIsAdmin(false);
  };

  const handleOpenAdmin = () => {
    const base = getBasePath();
    const normalizedBase = base === '/' ? '' : base.replace(/\/+$/, '');
    window.history.pushState({}, '', `${normalizedBase}/admin`);
    setIsLive(false);
    setIsBot(false);
    setIsAdmin(true);
  };

  const handleUnlockLive = () => {
    setLiveUnlocked(true);
    try {
      localStorage.setItem(LIVE_UNLOCKED_KEY, '1');
    } catch {
      // Ignore storage quota issues
    }
    arcadeAudio.playCoin();
  };

  const handleExitLiveToStandard = () => {
    const base = getBasePath();
    const url = new URL(window.location.href);
    url.pathname = base;
    window.history.pushState({}, '', url.toString());
    setIsLive(false);
  };

  const handleConnectBot = async (urlInput: string) => {
    setBotConnecting(true);
    setBotError(null);
    try {
      const res = await fetch('/api/yt-chat/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: urlInput }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        apiKey?: string;
        clientVersion?: string;
        continuation?: string;
        title?: string;
        initialSeenIds?: string[];
      };

      if (!res.ok || !data.ok || !data.apiKey || !data.continuation) {
        setBotError(
          data.error || 'Could not connect to this YouTube live chat.',
        );
        return;
      }

      botSeenIdsRef.current = new Set(data.initialSeenIds ?? []);
      botQueueRef.current = [];
      botBusyRef.current = false;
      setBotQueueCount(0);
      setBotExecutedCount(0);
      setBotLogs([]);
      botSessionRef.current = {
        apiKey: data.apiKey,
        clientVersion: data.clientVersion || '2.20261203.03.00',
        continuation: data.continuation,
      };
      setBotStreamUrl(urlInput.trim());
      setBotStreamTitle(data.title || 'YouTube Live Chat');
      setBotPaused(false);
      setBotEditingLink(false);
      setBotConnected(true);
      arcadeAudio.playCoin();
    } catch {
      setBotError('Failed to reach live chat monitor service.');
    } finally {
      setBotConnecting(false);
    }
  };

  const handleExitBotToStandard = () => {
    botSessionRef.current = null;
    botQueueRef.current = [];
    botBusyRef.current = false;
    botInputRef.current = { x: 0, z: 0 };
    syncCombinedMoveInput();
    setBotConnected(false);
    setBotEditingLink(false);
    setBotError(null);
    setBotQueueCount(0);
    const base = getBasePath();
    const url = new URL(window.location.href);
    url.pathname = base;
    window.history.pushState({}, '', url.toString());
    setIsBot(false);
  };

  if (isAdmin) {
    return (
      <AdminPage
        machines={machines}
        selectedMachineId={activeMachine.id}
        onSelectMachine={setActiveMachineId}
        onCreateMachine={handleCreateMachine}
        onUpdateMachine={handleUpdateMachine}
        onDeleteMachine={handleDeleteMachine}
        onPlayMachine={handlePlayMachineFromAdmin}
      />
    );
  }

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#0e1017]">
      {/* Dedicated isolated WebGL canvas container */}
      <div
        ref={canvasMountRef}
        className="absolute inset-0 h-full w-full"
        aria-label="3D Claw Machine Viewport"
      />

      {contextLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0e1017]/95 p-6 text-center">
          <div className="max-w-sm rounded-2xl border border-white/12 bg-[#141722] p-6">
            <h2 className="font-display text-lg font-bold text-white">
              3D Graphics Paused
            </h2>
            <p className="mt-2 text-sm text-slate-300">
              Your browser temporarily paused the WebGL context. Reload or wait a
              moment to resume playing.
            </p>
          </div>
        </div>
      )}

      <TopBar
        tokens={tokens}
        unlimitedPlay={unlimitedPlay}
        unlimitedLabel={isBot ? '∞ Bot Mode' : '∞ Free Play'}
        collection={collection}
        remainingInPit={remainingInPit}
        activeMachine={activeMachine}
        onOpenCollection={() => setCollectionOpen(true)}
      />

      <MachineSelectorLeft
        machines={machines}
        activeMachineId={activeMachine.id}
        onSelectMachine={handleSelectMachineOnPlay}
        onOpenAdmin={handleOpenAdmin}
      />

      <WinBanner
        outcome={lastOutcome}
        onDismiss={() => setLastOutcome(null)}
      />

      <ControlDock
        collapsed={dockCollapsed}
        onToggleCollapse={() => setDockCollapsed((prev) => !prev)}
        phase={phase}
        tokens={tokens}
        unlimitedPlay={unlimitedPlay}
        soundEnabled={soundEnabled}
        onToggleSound={handleToggleSound}
        onDrop={handleDrop}
        onRefillTokens={handleRefillTokens}
        onAnalogMove={handleAnalogMove}
      />

      <PrizeCollectionModal
        open={collectionOpen}
        collection={collection}
        onClose={() => setCollectionOpen(false)}
        onResetCollection={handleResetCollection}
      />

      <LiveKeyModal
        open={showLiveKeyPrompt}
        onUnlock={handleUnlockLive}
        onExitToStandard={handleExitLiveToStandard}
      />

      <BotControlPanel
        active={isBot}
        connected={botConnected}
        connecting={botConnecting}
        editingLink={botEditingLink}
        paused={botPaused}
        streamTitle={botStreamTitle}
        streamUrl={botStreamUrl}
        connectionError={botError}
        queueCount={botQueueCount}
        executedCount={botExecutedCount}
        stepMs={botStepMs}
        logs={botLogs}
        onConnect={handleConnectBot}
        onTogglePause={() => setBotPaused((prev) => !prev)}
        onChangeStepMs={setBotStepMs}
        onOpenLinkEditor={() => {
          setBotError(null);
          setBotEditingLink(true);
        }}
        onCancelLinkEditor={() => {
          setBotError(null);
          setBotEditingLink(false);
        }}
        onDisconnectAndExit={handleExitBotToStandard}
      />
    </main>
  );
}
