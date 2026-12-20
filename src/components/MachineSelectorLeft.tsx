import { useState } from 'react';
import { ChevronDown, ChevronUp, Settings2 } from 'lucide-react';
import { getTotalItemCount } from '../storage/machineStore';
import { MachineConfig } from '../types/claw';

interface MachineSelectorLeftProps {
  machines: MachineConfig[];
  activeMachineId: string;
  onSelectMachine: (id: string) => void;
  onOpenAdmin: () => void;
}

export function MachineSelectorLeft({
  machines,
  activeMachineId,
  onSelectMachine,
  onOpenAdmin,
}: MachineSelectorLeftProps) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <aside
      aria-label="Machine selection"
      className="pointer-events-auto fixed left-4 top-20 z-20 w-52 rounded-xl border border-white/15 bg-black/30 text-slate-100 sm:left-6 sm:w-56"
    >
      <div className="flex items-center justify-between px-3 py-2.5">
        <button
          type="button"
          onClick={() => setCollapsed((prev) => !prev)}
          aria-expanded={!collapsed}
          className="flex flex-1 items-center justify-between text-left text-xs font-semibold tracking-wide text-slate-200 uppercase cursor-pointer"
        >
          <span>Machines ({machines.length})</span>
          {collapsed ? (
            <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
          ) : (
            <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
          )}
        </button>
      </div>

      {!collapsed && (
        <div className="border-t border-white/10 p-2">
          <div className="max-h-56 space-y-1.5 overflow-y-auto pr-0.5">
            {machines.map((machine) => {
              const selected = machine.id === activeMachineId;
              const itemCount = getTotalItemCount(machine);
              const dims = machine.dimensions;
              return (
                <button
                  key={machine.id}
                  type="button"
                  onClick={() => onSelectMachine(machine.id)}
                  aria-pressed={selected}
                  className={`w-full rounded-lg border px-2.5 py-2 text-left transition-colors cursor-pointer ${
                    selected
                      ? 'border-amber-400/60 bg-amber-400/12 text-white'
                      : 'border-white/10 bg-black/20 text-slate-300 hover:border-white/25 hover:bg-black/35 hover:text-white'
                  }`}
                >
                  <div className="truncate text-xs font-semibold">
                    {machine.name}
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] text-slate-400 tabular-nums">
                    {dims.width.toFixed(1)}×{dims.depth.toFixed(1)}×
                    {dims.height.toFixed(1)}m · {machine.clawMaxWidthCm}cm ·{' '}
                    {machine.allowSwing ? 'Swing' : 'Fixed'} · {itemCount}
                  </div>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onOpenAdmin}
            className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg border border-white/12 bg-black/25 px-2.5 py-1.5 text-[11px] font-medium text-slate-300 transition-colors hover:border-amber-400/45 hover:text-white cursor-pointer"
          >
            <Settings2 className="h-3 w-3 text-amber-400" />
            <span>Configure (/admin)</span>
          </button>
        </div>
      )}
    </aside>
  );
}
