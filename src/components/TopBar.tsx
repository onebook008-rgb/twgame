import { Gift } from 'lucide-react';
import { CollectionRecord, MachineConfig } from '../types/claw';

interface TopBarProps {
  tokens: number;
  unlimitedPlay?: boolean;
  unlimitedLabel?: string;
  collection: CollectionRecord;
  remainingInPit: number;
  activeMachine: MachineConfig;
  onOpenCollection: () => void;
}

export function TopBar({
  tokens,
  unlimitedPlay = false,
  unlimitedLabel = '∞ Free Play',
  collection,
  remainingInPit,
  activeMachine,
  onOpenCollection,
}: TopBarProps) {
  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-20 flex items-center justify-between gap-6 px-5 py-4 sm:px-8">
      <div className="pointer-events-auto flex items-center gap-3">
        <h1 className="font-display text-lg font-bold tracking-tight text-slate-50 whitespace-nowrap shrink-0 sm:text-xl">
          {activeMachine.name || 'Starline Crane'}
        </h1>
      </div>

      <div className="pointer-events-auto flex items-center gap-2.5 rounded-xl border border-white/15 bg-black/25 px-3 py-2 text-xs text-slate-200 sm:gap-3 sm:px-4">
        <span className="whitespace-nowrap">
          Tokens{' '}
          {unlimitedPlay ? (
            <strong className="font-mono font-semibold text-emerald-400">
              {unlimitedLabel}
            </strong>
          ) : (
            <strong className="font-mono font-semibold tabular-nums text-amber-400">
              {tokens}
            </strong>
          )}
        </span>
        <span className="text-slate-500" aria-hidden="true">
          ·
        </span>
        <span className="whitespace-nowrap">
          Won{' '}
          <strong className="font-mono font-semibold tabular-nums text-slate-50">
            {collection.totalWon}
          </strong>
        </span>
        <span className="hidden text-slate-500 md:inline" aria-hidden="true">
          ·
        </span>
        <span className="hidden whitespace-nowrap md:inline">
          Score{' '}
          <strong className="font-mono font-semibold tabular-nums text-slate-50">
            {collection.score}
          </strong>
        </span>
        <span className="hidden text-slate-500 md:inline" aria-hidden="true">
          ·
        </span>
        <span className="hidden whitespace-nowrap md:inline">
          Pit{' '}
          <strong className="font-mono font-semibold tabular-nums text-slate-200">
            {remainingInPit}
          </strong>
        </span>
      </div>

      <div className="pointer-events-auto flex items-center gap-2.5 shrink-0">
        <button
          type="button"
          onClick={onOpenCollection}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-white/18 bg-black/25 px-4 py-2 text-xs font-semibold text-slate-100 transition-colors hover:border-amber-400/50 hover:bg-black/45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Gift className="h-4 w-4 text-amber-400" />
          <span>My Prizes</span>
          <span className="font-mono tabular-nums text-amber-300">
            ({collection.totalWon})
          </span>
        </button>
      </div>
    </header>
  );
}
