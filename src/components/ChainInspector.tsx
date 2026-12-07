import { AlertTriangle, ArrowDown, Layers } from 'lucide-react';
import { LEVEL_META, STATUS_META } from '../data/personas';
import type { EffectiveNodeState } from '../types/grid';

interface ChainInspectorProps {
  state: EffectiveNodeState;
  allStates: Record<string, EffectiveNodeState>;
  onSelectNode: (nodeId: string, flyTo?: boolean) => void;
  darkMode: boolean;
}

export function ChainInspector({
  state,
  allStates,
  onSelectNode,
  darkMode,
}: ChainInspectorProps) {
  const children = state.childrenIds
    .map((id) => allStates[id])
    .filter((item): item is EffectiveNodeState => Boolean(item));

  return (
    <div
      className={`rounded-xl border p-3 ${
        darkMode ? 'border-slate-800 bg-slate-900/70' : 'border-slate-200 bg-slate-50/70'
      }`}
    >
      <div className="mb-2.5 flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Layers className="h-3.5 w-3.5 text-sky-500" />
          <h4 className="text-xs font-semibold">Verticale Keten-inspectie (HS → LS)</h4>
        </div>
        <span className={`text-[10px] ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
          Klik laag om te inspecteren
        </span>
      </div>

      {/* Ancestor Chain from HS down to selected node */}
      <div className="space-y-1">
        {state.ancestorChain.map((link, idx) => {
          const isCurrent = link.node.id === state.node.id;
          const stMeta = STATUS_META[link.metrics.localStatus];
          const lvlMeta = LEVEL_META[link.node.level];
          const barPct = Math.min(100, link.metrics.peakLoadPct);

          return (
            <div key={link.node.id}>
              {idx > 0 && (
                <div className="flex justify-center py-0.5">
                  <ArrowDown className={`h-3 w-3 ${darkMode ? 'text-slate-600' : 'text-slate-400'}`} />
                </div>
              )}
              <button
                type="button"
                onClick={() => onSelectNode(link.node.id, true)}
                className={`w-full rounded-lg border p-2 text-left transition-all cursor-pointer ${
                  link.isBottleneck && stMeta.severity >= 2
                    ? darkMode
                      ? 'border-red-500/60 bg-red-950/30 hover:bg-red-950/45'
                      : 'border-red-300 bg-red-50/80 hover:bg-red-50'
                    : isCurrent
                      ? darkMode
                        ? 'border-sky-500/70 bg-sky-950/35'
                        : 'border-sky-400 bg-sky-50/80'
                      : darkMode
                        ? 'border-slate-800 bg-slate-900 hover:border-slate-700'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className="rounded px-1.5 py-0.5 text-[10px] font-bold text-white shrink-0"
                      style={{ backgroundColor: lvlMeta.color }}
                    >
                      {link.node.level} {link.node.voltageKv}kV
                    </span>
                    <span className="truncate text-xs font-medium">{link.node.name}</span>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {link.isBottleneck && stMeta.severity >= 2 && (
                      <span className="inline-flex items-center gap-0.5 rounded bg-red-600 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-white">
                        <AlertTriangle className="h-2.5 w-2.5" />
                        Bottleneck
                      </span>
                    )}
                    {isCurrent && (
                      <span className="rounded bg-sky-600/20 px-1.5 py-0.5 text-[9px] font-semibold text-sky-600 dark:text-sky-300">
                        Actief
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-1.5 flex items-center gap-2">
                  <div
                    className={`h-1.5 flex-1 overflow-hidden rounded-full ${
                      darkMode ? 'bg-slate-800' : 'bg-slate-200'
                    }`}
                  >
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${barPct}%`, backgroundColor: stMeta.color }}
                    />
                  </div>
                  <span
                    className="font-mono-num text-[11px] font-semibold shrink-0"
                    style={{ color: stMeta.color }}
                  >
                    {link.metrics.peakLoadPct}%
                  </span>
                  <span className={`text-[10px] shrink-0 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                    ({stMeta.shortLabel})
                  </span>
                </div>
              </button>
            </div>
          );
        })}
      </div>

      {/* Downstream Children (drill-down) */}
      {children.length > 0 && (
        <div className={`mt-3 border-t pt-2.5 ${darkMode ? 'border-slate-800' : 'border-slate-200'}`}>
          <div className={`mb-1.5 text-[10px] font-semibold uppercase tracking-wide ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
            Onderliggende voedingsgebieden / stations ({children.length})
          </div>
          <div className="flex flex-wrap gap-1.5">
            {children.map((child) => {
              const st = STATUS_META[child.effectiveStatus];
              return (
                <button
                  key={child.node.id}
                  type="button"
                  onClick={() => onSelectNode(child.node.id, true)}
                  className={`flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                    darkMode
                      ? 'border-slate-700 bg-slate-800/80 hover:bg-slate-800 text-slate-200'
                      : 'border-slate-200 bg-white hover:bg-slate-100 text-slate-700'
                  }`}
                >
                  <span
                    className="h-2 w-2 rounded-full shrink-0"
                    style={{ backgroundColor: st.color }}
                  />
                  <span className="truncate max-w-[140px]">{child.node.name}</span>
                  <span className="font-mono-num text-[10px] opacity-75">
                    {child.local.peakLoadPct}%
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
