import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Bot,
  ChevronDown,
  ChevronUp,
  Link2,
  Loader2,
  Pause,
  Play,
  Radio,
  Target,
  X,
} from 'lucide-react';
import { FormEvent, useState } from 'react';

export type BotCommandCode = '0' | '1' | '2' | '3' | '4';

export interface BotLogEntry {
  id: string;
  author: string;
  code: BotCommandCode;
  label: string;
  status: 'queued' | 'running' | 'done';
}

interface BotControlPanelProps {
  active: boolean;
  connected: boolean;
  connecting: boolean;
  editingLink: boolean;
  paused: boolean;
  streamTitle: string;
  streamUrl: string;
  connectionError: string | null;
  queueCount: number;
  executedCount: number;
  stepMs: number;
  logs: BotLogEntry[];
  onConnect: (url: string) => void;
  onTogglePause: () => void;
  onChangeStepMs: (ms: number) => void;
  onOpenLinkEditor: () => void;
  onCancelLinkEditor: () => void;
  onDisconnectAndExit: () => void;
}

const COMMAND_LEGEND: Array<{
  code: BotCommandCode;
  label: string;
  icon: typeof ArrowUp;
}> = [
  { code: '1', label: 'Forward', icon: ArrowUp },
  { code: '2', label: 'Backward', icon: ArrowDown },
  { code: '3', label: 'Right', icon: ArrowRight },
  { code: '4', label: 'Left', icon: ArrowLeft },
  { code: '0', label: 'Lower Claw', icon: Target },
];

export function BotControlPanel({
  active,
  connected,
  connecting,
  editingLink,
  paused,
  streamTitle,
  streamUrl,
  connectionError,
  queueCount,
  executedCount,
  stepMs,
  logs,
  onConnect,
  onTogglePause,
  onChangeStepMs,
  onOpenLinkEditor,
  onCancelLinkEditor,
  onDisconnectAndExit,
}: BotControlPanelProps) {
  const [urlInput, setUrlInput] = useState(streamUrl);
  const [panelCollapsed, setPanelCollapsed] = useState(false);

  if (!active) return null;

  const showModal = !connected || editingLink;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (connecting) return;
    onConnect(urlInput);
  };

  if (showModal) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="yt-bot-modal-title"
        className="fixed inset-0 z-40 flex items-center justify-center bg-[#0e1017]/85 p-4"
      >
        <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#141722] p-6 shadow-2xl">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-amber-400/30 bg-amber-400/10 text-amber-400">
              <Bot className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="yt-bot-modal-title"
                className="font-display text-lg font-bold text-white"
              >
                YouTube Live Chat Bot
              </h2>
              <p className="text-xs text-slate-400">
                Paste a YouTube live chat or stream link to let viewers control the claw.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="yt-live-chat-url-input"
                className="block text-xs font-medium text-slate-300"
              >
                YouTube Live Chat Link
              </label>
              <div className="relative mt-2">
                <input
                  id="yt-live-chat-url-input"
                  type="text"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  autoFocus
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="https://www.youtube.com/live_chat?v=..."
                  className="w-full rounded-xl border border-white/15 bg-[#0d1018] py-2.5 pl-3.5 pr-10 text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                />
                <Link2 className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              </div>
              {connectionError && (
                <p className="mt-2 text-xs font-medium text-rose-400">
                  {connectionError}
                </p>
              )}
            </div>

            <div className="rounded-xl border border-white/10 bg-[#0d1018] p-3">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Chat Commands
              </div>
              <div className="mt-2 grid grid-cols-2 gap-1.5 text-xs">
                {COMMAND_LEGEND.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.code}
                      className="flex items-center gap-2 rounded-lg border border-white/8 bg-white/[0.03] px-2.5 py-1.5 text-slate-200"
                    >
                      <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-amber-400/20 font-mono text-[11px] font-bold text-amber-300">
                        {item.code}
                      </span>
                      <Icon className="h-3.5 w-3.5 text-slate-400" />
                      <span>{item.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-2.5 pt-1">
              <button
                type="submit"
                disabled={connecting || !urlInput.trim()}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 cursor-pointer"
              >
                {connecting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Connecting to Live Chat...</span>
                  </>
                ) : (
                  <>
                    <Radio className="h-4 w-4" />
                    <span>Start Monitoring Chat</span>
                  </>
                )}
              </button>

              {connected && editingLink ? (
                <button
                  type="button"
                  onClick={onCancelLinkEditor}
                  className="inline-flex w-full items-center justify-center rounded-xl border border-white/12 bg-white/5 px-4 py-2 text-xs font-medium text-slate-300 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onDisconnectAndExit}
                  className="inline-flex w-full items-center justify-center rounded-xl border border-white/12 bg-white/5 px-4 py-2 text-xs font-medium text-slate-300 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
                >
                  Return to Standard Mode
                </button>
              )}
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <aside
      aria-label="YouTube Live Chat Bot Monitor"
      className="fixed right-4 top-20 z-20 w-[min(300px,88vw)] rounded-2xl border border-white/15 bg-black/50 p-3.5 text-xs text-slate-200 shadow-xl"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <Bot className="h-4 w-4 shrink-0 text-amber-400" />
            <span className="truncate font-semibold text-slate-100">
              {streamTitle || 'YouTube Live Chat'}
            </span>
          </div>
          <div className="mt-0.5 text-[11px] text-slate-400">
            {paused ? 'Paused' : 'Monitoring live chat'} · {executedCount} run
            {queueCount > 0 ? ` · ${queueCount} queued` : ''}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setPanelCollapsed((prev) => !prev)}
            aria-label={panelCollapsed ? 'Expand bot panel' : 'Collapse bot panel'}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/12 bg-white/5 text-slate-300 transition-colors hover:bg-white/15 hover:text-white cursor-pointer"
          >
            {panelCollapsed ? (
              <ChevronDown className="h-3.5 w-3.5" />
            ) : (
              <ChevronUp className="h-3.5 w-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={onDisconnectAndExit}
            aria-label="Stop bot and exit"
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/12 bg-white/5 text-slate-300 transition-colors hover:border-rose-400/40 hover:bg-rose-500/20 hover:text-rose-200 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {!panelCollapsed && (
        <>
          {connectionError && (
            <div className="mt-2.5 rounded-lg border border-rose-500/30 bg-rose-500/15 px-2.5 py-1.5 text-[11px] text-rose-200">
              {connectionError}
            </div>
          )}

          <div className="mt-2.5 flex items-center gap-1.5">
            <button
              type="button"
              onClick={onTogglePause}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-2.5 py-1.5 text-[11px] font-medium text-white transition-colors hover:bg-white/15 cursor-pointer"
            >
              {paused ? (
                <>
                  <Play className="h-3.5 w-3.5 text-emerald-400" />
                  <span>Resume</span>
                </>
              ) : (
                <>
                  <Pause className="h-3.5 w-3.5 text-amber-400" />
                  <span>Pause</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setUrlInput(streamUrl);
                onOpenLinkEditor();
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 transition-colors hover:bg-white/15 cursor-pointer"
            >
              <Link2 className="h-3.5 w-3.5 text-sky-400" />
              <span>Change Link</span>
            </button>
          </div>

          <div className="mt-2.5 flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-black/30 px-2.5 py-1.5 text-[11px]">
            <span className="text-slate-400">Move Step</span>
            <div className="flex items-center gap-1">
              {[
                { label: 'Short', ms: 250 },
                { label: 'Normal', ms: 400 },
                { label: 'Long', ms: 650 },
              ].map((opt) => (
                <button
                  key={opt.ms}
                  type="button"
                  onClick={() => onChangeStepMs(opt.ms)}
                  className={`rounded px-2 py-0.5 font-medium transition-colors cursor-pointer ${
                    stepMs === opt.ms
                      ? 'bg-amber-400 text-slate-950'
                      : 'text-slate-300 hover:bg-white/10'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-2.5 flex items-center justify-between rounded-lg border border-white/10 bg-black/30 px-2.5 py-1.5 font-mono text-[10px] text-slate-300">
            <span>1:Fwd</span>
            <span>2:Back</span>
            <span>3:Right</span>
            <span>4:Left</span>
            <span className="text-rose-300">0:Drop</span>
          </div>

          <div className="mt-2.5 max-h-40 space-y-1 overflow-y-auto pr-0.5">
            {logs.length === 0 ? (
              <div className="rounded-lg border border-white/8 bg-black/25 px-2.5 py-3 text-center text-[11px] text-slate-400">
                Waiting for 1, 2, 3, 4, or 0 in live chat...
              </div>
            ) : (
              logs.map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-white/8 bg-black/30 px-2.5 py-1.5 text-[11px]"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded font-mono text-[11px] font-bold ${
                        entry.code === '0'
                          ? 'bg-rose-500/25 text-rose-300'
                          : 'bg-amber-400/20 text-amber-300'
                      }`}
                    >
                      {entry.code}
                    </span>
                    <span className="truncate font-medium text-slate-200">
                      {entry.author}
                    </span>
                  </div>
                  <span
                    className={`shrink-0 text-[10px] font-medium ${
                      entry.status === 'running'
                        ? 'text-emerald-400'
                        : entry.status === 'queued'
                          ? 'text-sky-400'
                          : 'text-slate-400'
                    }`}
                  >
                    {entry.label}
                  </span>
                </div>
              ))
            )}
          </div>
        </>
      )}
    </aside>
  );
}
