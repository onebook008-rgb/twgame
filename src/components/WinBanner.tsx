import { Sparkles, X } from 'lucide-react';
import { ClawOutcome } from '../types/claw';

interface WinBannerProps {
  outcome: ClawOutcome | null;
  onDismiss: () => void;
}

export function WinBanner({ outcome, onDismiss }: WinBannerProps) {
  if (!outcome) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 top-16 z-30 flex justify-center px-4">
      <div
        className={`pointer-events-auto flex items-center gap-3 rounded-xl border px-4 py-2.5 text-sm shadow-xl ${
          outcome.won
            ? 'border-amber-400/50 bg-[#1b1914] text-amber-100'
            : 'border-white/12 bg-[#161925] text-slate-200'
        }`}
      >
        {outcome.won && outcome.prize ? (
          <>
            <Sparkles className="h-4 w-4 shrink-0 text-amber-400" />
            <span>
              Caught <strong>{outcome.prize.name}</strong> ·{' '}
              <span className="font-mono tabular-nums text-amber-300">
                +{outcome.prize.points}
              </span>{' '}
              pts
            </span>
          </>
        ) : outcome.slipped ? (
          <span>So close — the prize slipped off the prongs on lift.</span>
        ) : (
          <span>Missed the grab or chute — watch your aim and give the claw a swing.</span>
        )}
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss message"
          className="ml-1 rounded-lg p-1 text-slate-400 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
