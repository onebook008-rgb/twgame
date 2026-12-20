import { Eye, EyeOff, Infinity as InfinityIcon, KeyRound } from 'lucide-react';
import { FormEvent, useState } from 'react';

interface LiveKeyModalProps {
  open: boolean;
  onUnlock: () => void;
  onExitToStandard: () => void;
}

const EXPECTED_KEY_LENGTH = 44;
const EXPECTED_H1 = 0x9cb77cb4;
const EXPECTED_H2 = 0x03f545a0;

function verifyLiveKey(candidate: string): boolean {
  const trimmed = candidate.trim();
  if (trimmed.length !== EXPECTED_KEY_LENGTH) return false;
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < trimmed.length; i++) {
    const c = trimmed.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = (Math.imul(h2, 31) ^ (c + i * 17)) >>> 0;
  }
  return h1 === EXPECTED_H1 && h2 === EXPECTED_H2;
}

export function LiveKeyModal({
  open,
  onUnlock,
  onExitToStandard,
}: LiveKeyModalProps) {
  const [keyValue, setKeyValue] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (verifyLiveKey(keyValue)) {
      setError(null);
      onUnlock();
      return;
    }
    setError('Invalid key. Please check the key and try again.');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="live-key-modal-title"
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#0e1017]/85 p-4"
    >
      <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#141722] p-6 shadow-2xl">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-amber-400/30 bg-amber-400/10 text-amber-400">
            <KeyRound className="h-5 w-5" />
          </div>
          <div>
            <h2
              id="live-key-modal-title"
              className="font-display text-lg font-bold text-white"
            >
              Live Unlimited Mode
            </h2>
            <p className="text-xs text-slate-400">
              Enter your access key to play without limits—no tokens required.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="live-access-key-input"
              className="block text-xs font-medium text-slate-300"
            >
              Access Key
            </label>
            <div className="relative mt-2">
              <input
                id="live-access-key-input"
                type={showKey ? 'text' : 'password'}
                value={keyValue}
                onChange={(e) => {
                  setKeyValue(e.target.value);
                  if (error) setError(null);
                }}
                autoFocus
                autoComplete="off"
                spellCheck={false}
                placeholder="Paste your live access key..."
                className="w-full rounded-xl border border-white/15 bg-[#0d1018] py-2.5 pl-3.5 pr-10 font-mono text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowKey((prev) => !prev)}
                aria-label={showKey ? 'Hide key' : 'Show key'}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 transition-colors hover:text-slate-200 cursor-pointer"
              >
                {showKey ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
            {error && (
              <p className="mt-2 text-xs font-medium text-rose-400">{error}</p>
            )}
          </div>

          <div className="flex flex-col gap-2.5 pt-1">
            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 cursor-pointer"
            >
              <InfinityIcon className="h-4 w-4" />
              <span>Unlock Unlimited Play</span>
            </button>
            <button
              type="button"
              onClick={onExitToStandard}
              className="inline-flex w-full items-center justify-center rounded-xl border border-white/12 bg-white/5 px-4 py-2 text-xs font-medium text-slate-300 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
            >
              Return to Standard Mode
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
