import {
  ChevronDown,
  ChevronUp,
  Coins,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { ClawPhase } from '../types/claw';

interface ControlDockProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  phase: ClawPhase;
  tokens: number;
  unlimitedPlay?: boolean;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onDrop: () => void;
  onRefillTokens: () => void;
  onAnalogMove: (x: number, z: number) => void;
}

const JOYSTICK_MAX_RADIUS = 32;

export function ControlDock({
  collapsed,
  onToggleCollapse,
  phase,
  tokens,
  unlimitedPlay = false,
  soundEnabled,
  onToggleSound,
  onDrop,
  onRefillTokens,
  onAnalogMove,
}: ControlDockProps) {
  const isIdle = phase === 'IDLE';
  const isDescending = phase === 'DESCENDING';
  const canSteer =
    isIdle || phase === 'LIFTING' || phase === 'RETURNING';
  const canPressAction = isIdle || isDescending;

  const joystickRef = useRef<HTMLDivElement | null>(null);
  const activePointerRef = useRef<number | null>(null);
  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });

  useEffect(() => {
    if (!canSteer && activePointerRef.current === null) {
      setKnobOffset({ x: 0, y: 0 });
    }
  }, [canSteer]);

  const updateStickFromPointer = (clientX: number, clientY: number) => {
    const el = joystickRef.current;
    if (!el || !canSteer) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > JOYSTICK_MAX_RADIUS) {
      const scale = JOYSTICK_MAX_RADIUS / dist;
      dx *= scale;
      dy *= scale;
    }
    setKnobOffset({ x: dx, y: dy });
    onAnalogMove(dx / JOYSTICK_MAX_RADIUS, dy / JOYSTICK_MAX_RADIUS);
  };

  const resetStick = () => {
    activePointerRef.current = null;
    setKnobOffset({ x: 0, y: 0 });
    onAnalogMove(0, 0);
  };

  const phaseText =
    phase === 'IDLE'
      ? 'Ready · Aim & swing with joystick or WASD'
      : phase === 'DESCENDING'
        ? 'Lowering · Press Grab again to retract'
        : phase === 'GRABBING'
          ? 'Closing prongs'
          : phase === 'LIFTING'
            ? 'Lifting · Swing left or right'
            : phase === 'RETURNING'
              ? 'Returning · Swing left into chute'
              : 'Releasing prize';

  return (
    <div
      className={`pointer-events-none fixed bottom-4 left-1/2 z-20 w-[min(760px,95vw)] -translate-x-1/2 transition-transform duration-300 ease-out ${
        collapsed ? 'translate-y-[calc(100%-34px)]' : 'translate-y-0'
      }`}
    >
      <div className="flex justify-center">
        <button
          type="button"
          onClick={onToggleCollapse}
          className="pointer-events-auto inline-flex items-center gap-1.5 rounded-t-xl border border-b-0 border-white/20 bg-black/30 px-4 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-black/45 hover:text-white focus-visible:outline-2 focus-visible:outline-amber-400 whitespace-nowrap cursor-pointer"
          aria-expanded={!collapsed}
        >
          {collapsed ? (
            <>
              <ChevronUp className="h-3.5 w-3.5 text-amber-400" />
              <span>Show Controls</span>
            </>
          ) : (
            <>
              <ChevronDown className="h-3.5 w-3.5 text-slate-300" />
              <span>Hide Controls</span>
            </>
          )}
        </button>
      </div>

      <div className="pointer-events-auto rounded-2xl border border-white/20 bg-black/20 px-5 py-3 shadow-lg sm:px-7">
        <div className="flex flex-wrap items-center justify-between gap-4">
          {/* Left: Audio Toggle & Status */}
          <div className="flex flex-col items-start gap-2">
            <button
              type="button"
              onClick={onToggleSound}
              aria-label={soundEnabled ? 'Mute sound' : 'Enable sound'}
              className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl border border-white/15 bg-black/25 text-slate-100 transition-colors hover:border-white/30 hover:bg-white/15 cursor-pointer"
            >
              {soundEnabled ? (
                <Volume2 className="h-4 w-4 text-amber-400" />
              ) : (
                <VolumeX className="h-4 w-4 text-slate-400" />
              )}
            </button>
            <span className="text-[11px] font-medium text-slate-200 whitespace-nowrap">
              {phaseText}
            </span>
          </div>

          {/* Center: Circular Translucent Analog Joystick */}
          <div className="flex items-center justify-center">
            <div
              ref={joystickRef}
              role="slider"
              aria-label="Claw analog joystick"
              aria-valuetext={`${Math.round((knobOffset.x / JOYSTICK_MAX_RADIUS) * 100)}%, ${Math.round((knobOffset.y / JOYSTICK_MAX_RADIUS) * 100)}%`}
              tabIndex={0}
              onPointerDown={(e) => {
                if (!canSteer) return;
                e.preventDefault();
                activePointerRef.current = e.pointerId;
                e.currentTarget.setPointerCapture(e.pointerId);
                updateStickFromPointer(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (activePointerRef.current !== e.pointerId) return;
                updateStickFromPointer(e.clientX, e.clientY);
              }}
              onPointerUp={(e) => {
                if (activePointerRef.current !== e.pointerId) return;
                e.currentTarget.releasePointerCapture(e.pointerId);
                resetStick();
              }}
              onPointerCancel={resetStick}
              className={`relative flex h-28 w-28 touch-none select-none items-center justify-center rounded-full border border-white/40 bg-white/[0.06] transition-opacity ${
                canSteer ? 'cursor-grab active:cursor-grabbing opacity-100' : 'opacity-45 cursor-not-allowed'
              }`}
            >
              {/* Orthogonal 4-way guide ticks */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-2.5 h-6 w-[2px] rounded-full bg-white/22"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-2.5 h-6 w-[2px] rounded-full bg-white/22"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-2.5 h-[2px] w-6 rounded-full bg-white/22"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute right-2.5 h-[2px] w-6 rounded-full bg-white/22"
              />

              {/* 3D White Spherical Thumb Knob */}
              <span
                aria-hidden="true"
                style={{
                  transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
                  background:
                    'radial-gradient(circle at 38% 30%, #ffffff 0%, #f1f5f9 48%, #cbd5e1 84%, #94a3b8 100%)',
                  boxShadow: '0 4px 12px rgba(0, 0, 0, 0.45)',
                }}
                className="pointer-events-none h-11 w-11 rounded-full transition-transform duration-75 ease-out"
              />
            </div>
          </div>

          {/* Right: "Press down again to store" Hint + Glossy Red "Grab" Button */}
          <div className="flex flex-col items-end gap-2">
            <div className="pointer-events-none rounded-full border border-white/45 bg-black/55 px-3.5 py-1 text-xs font-medium text-white whitespace-nowrap">
              Press down again to store
            </div>

            {unlimitedPlay || tokens > 0 || !isIdle ? (
              <button
                type="button"
                onClick={onDrop}
                disabled={!canPressAction}
                aria-label={
                  isDescending
                    ? 'Grab — press again to retract early'
                    : 'Grab — drop claw'
                }
                style={{
                  background:
                    'radial-gradient(circle at 50% 24%, #ff8a80 0%, #f44336 44%, #e53935 76%, #b71c1c 100%)',
                  boxShadow:
                    '0 0 0 6px rgba(251, 113, 133, 0.42), 0 8px 20px rgba(0, 0, 0, 0.45), inset 0 2px 6px rgba(255, 255, 255, 0.45)',
                }}
                className="relative flex h-[92px] w-[92px] shrink-0 items-center justify-center rounded-full text-xl font-semibold tracking-tight text-white transition-transform duration-150 hover:brightness-105 active:scale-95 disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-rose-300 cursor-pointer"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1.5 h-6 w-14 rounded-full bg-gradient-to-b from-white/45 to-transparent"
                />
                <span className="relative drop-shadow-sm">Grab</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onRefillTokens}
                style={{
                  background:
                    'radial-gradient(circle at 50% 24%, #ff8a80 0%, #f44336 44%, #e53935 76%, #b71c1c 100%)',
                  boxShadow:
                    '0 0 0 6px rgba(251, 113, 133, 0.42), 0 8px 20px rgba(0, 0, 0, 0.45), inset 0 2px 6px rgba(255, 255, 255, 0.45)',
                }}
                className="relative flex h-[92px] w-[92px] shrink-0 flex-col items-center justify-center gap-0.5 rounded-full text-xs font-bold text-white transition-transform duration-150 hover:brightness-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-rose-300 cursor-pointer"
              >
                <Coins className="h-5 w-5" />
                <span>+10 Coins</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
