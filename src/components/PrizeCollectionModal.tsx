import { Trophy, X } from 'lucide-react';
import { PRIZE_CATALOG } from '../scene/prizes';
import { CollectionRecord } from '../types/claw';

interface PrizeCollectionModalProps {
  open: boolean;
  collection: CollectionRecord;
  onClose: () => void;
  onResetCollection: () => void;
}

function PrizeEmblem({ id, accentHex }: { id: string; accentHex: string }) {
  return (
    <div
      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-[#0d1018]"
      style={{ color: accentHex }}
    >
      <svg
        viewBox="0 0 36 36"
        className="h-7 w-7"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {id === 'mochi-bear' && (
          <>
            <circle cx="11" cy="11" r="3.5" />
            <circle cx="25" cy="11" r="3.5" />
            <circle cx="18" cy="19" r="9" />
            <circle cx="15" cy="18" r="1" fill="currentColor" />
            <circle cx="21" cy="18" r="1" fill="currentColor" />
            <path d="M16 22c1 1 3 1 4 0" />
          </>
        )}
        {id === 'gacha-orb' && (
          <>
            <circle cx="18" cy="18" r="11" />
            <path d="M7 18h22" />
            <circle cx="18" cy="18" r="3" />
          </>
        )}
        {id === 'daruma-doll' && (
          <>
            <ellipse cx="18" cy="19" rx="9.5" ry="10.5" />
            <ellipse cx="18" cy="16" rx="5.5" ry="4" />
            <circle cx="15.5" cy="16" r="1" fill="currentColor" />
            <circle cx="20.5" cy="16" r="1" fill="currentColor" />
          </>
        )}
        {id === 'retro-handheld' && (
          <>
            <rect x="10" y="6" width="16" height="24" rx="2.5" />
            <rect x="13" y="9" width="10" height="8" rx="1" />
            <path d="M13 22h4M15 20v4" />
            <circle cx="21.5" cy="21" r="1" fill="currentColor" />
          </>
        )}
        {id === 'boba-cup' && (
          <>
            <path d="M11 13h14l-1.8 16H12.8L11 13z" />
            <path d="M10 13c0-3 3.5-5 8-5s8 2 8 5" />
            <path d="M19 6l-1.5 14" />
            <circle cx="15.5" cy="25" r="1.2" fill="currentColor" />
            <circle cx="20" cy="25" r="1.2" fill="currentColor" />
          </>
        )}
        {id === 'crown-duck' && (
          <>
            <path d="M11 22c0-4 3-7 7-7s6 2 6 5-2 6-7 6h-5c-2 0-3-1.5-3-4z" />
            <path d="M24 18l4 1-4 2" />
            <path d="M14 13l1.5-4 2.5 2.5L20.5 9 22 13z" />
          </>
        )}
        {id === 'astro-cat' && (
          <>
            <circle cx="18" cy="17" r="9.5" />
            <path d="M13 15l2-3 2 2M23 15l-2-3-2 2" />
            <path d="M12 27h12" />
          </>
        )}
        {id === 'star-cushion' && (
          <path d="M18 6l3.5 7.2 8 1.1-5.8 5.6 1.4 8-7.1-3.8-7.1 3.8 1.4-8-5.8-5.6 8-1.1z" />
        )}
      </svg>
    </div>
  );
}

export function PrizeCollectionModal({
  open,
  collection,
  onClose,
  onResetCollection,
}: PrizeCollectionModalProps) {
  if (!open) return null;

  const customItems = Object.values(collection.customWonItems ?? {});
  const baseIds = new Set(PRIZE_CATALOG.map((i) => i.id));
  const extraCustomItems = customItems.filter((c) => !baseIds.has(c.id));
  const displayItems = [...PRIZE_CATALOG, ...extraCustomItems];

  const uniqueOwned = displayItems.filter(
    (item) => (collection.counts[item.id] ?? 0) > 0,
  ).length;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="prize-collection-heading"
    >
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-white/12 bg-[#141722] text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div className="flex items-center gap-3">
            <Trophy className="h-5 w-5 text-amber-400" />
            <div>
              <h2
                id="prize-collection-heading"
                className="font-display text-lg font-bold text-white"
              >
                Prize Shelf
              </h2>
              <p className="text-xs text-slate-400">
                {uniqueOwned} / {displayItems.length} unique models ·{' '}
                <span className="font-mono tabular-nums">{collection.totalWon}</span>{' '}
                won ·{' '}
                <span className="font-mono tabular-nums">{collection.attempts}</span>{' '}
                drops
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close prize shelf"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-[#1c2030] text-slate-300 transition-colors hover:bg-[#252b40] hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 overflow-y-auto p-6 sm:grid-cols-2">
          {displayItems.map((item) => {
            const count = collection.counts[item.id] ?? 0;
            const unlocked = count > 0;
            return (
              <div
                key={item.id}
                className={`flex items-start gap-3.5 rounded-xl border p-3.5 transition-colors ${
                  unlocked
                    ? 'border-white/15 bg-[#1a1f2e]'
                    : 'border-white/6 bg-[#10131d] opacity-70'
                }`}
              >
                <PrizeEmblem
                  id={item.shapeId ?? item.id}
                  accentHex={item.accentHex}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="truncate text-sm font-semibold text-slate-100">
                      {item.name}
                    </h3>
                    <span className="font-mono text-xs font-semibold tabular-nums text-amber-400 shrink-0">
                      ×{count}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-400">
                    {item.category} · {item.rarity} ·{' '}
                    <span className="font-mono tabular-nums">{item.points}</span> pts
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                    {item.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-between border-t border-white/10 px-6 py-3.5 text-xs text-slate-400">
          <span>
            Best streak:{' '}
            <strong className="font-mono tabular-nums text-slate-200">
              {collection.bestStreak}
            </strong>
          </span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onResetCollection}
              className="rounded-lg px-3 py-1.5 font-medium text-slate-400 transition-colors hover:bg-white/5 hover:text-rose-300 cursor-pointer"
            >
              Reset Shelf
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[38px] rounded-xl bg-slate-100 px-4 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-white cursor-pointer"
            >
              Back to Machine
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
