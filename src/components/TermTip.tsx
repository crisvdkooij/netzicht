import { useId, useRef, useState } from 'react';
import { GLOSSARY_BY_KEY } from '../data/glossary';

interface TermTipProps {
  termKey: string;
  children?: React.ReactNode;
  darkMode?: boolean;
  onOpenGlossary?: (termKey: string) => void;
}

/**
 * Toegankelijke inline vakterm met subtiele gestippelde onderstreping.
 * Bereikbaar via muis én toetsenbord (Tab, Enter, Space, Escape).
 */
export function TermTip({
  termKey,
  children,
  darkMode = false,
  onOpenGlossary,
}: TermTipProps) {
  const entry = GLOSSARY_BY_KEY[termKey];
  const tooltipId = useId();
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number; below: boolean }>({
    top: 0,
    left: 0,
    below: false,
  });
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  if (!entry) return <>{children ?? termKey}</>;

  const updatePos = () => {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const popW = 268;
    const clampedLeft = Math.max(
      12,
      Math.min(window.innerWidth - popW - 12, rect.left + rect.width / 2 - popW / 2),
    );
    const below = rect.top < 175;
    setPos({
      top: below ? rect.bottom + 8 : rect.top - 8,
      left: clampedLeft,
      below,
    });
  };

  const handleOpen = () => {
    updatePos();
    setOpen(true);
  };

  return (
    <span className="inline">
      <button
        ref={triggerRef}
        type="button"
        aria-describedby={open ? tooltipId : undefined}
        onMouseEnter={handleOpen}
        onMouseLeave={() => setOpen(false)}
        onFocus={handleOpen}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.stopPropagation();
            setOpen(false);
          }
        }}
        onClick={(e) => {
          e.stopPropagation();
          if (onOpenGlossary) {
            setOpen(false);
            onOpenGlossary(termKey);
          } else {
            updatePos();
            setOpen((v) => !v);
          }
        }}
        className="inline rounded-xs underline decoration-dotted decoration-sky-600 dark:decoration-sky-400 underline-offset-2 cursor-help focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
        title={`${entry.term} (${entry.plain}): ${entry.desc}`}
      >
        {children ?? entry.term}
      </button>
      {open && (
        <span
          id={tooltipId}
          role="tooltip"
          style={{
            position: 'fixed',
            top: pos.top,
            left: pos.left,
            width: 268,
            transform: pos.below ? 'translateY(0)' : 'translateY(-100%)',
            zIndex: 9999,
          }}
          className={`pointer-events-none block rounded-xl border p-3 text-left shadow-2xl ${
            darkMode
              ? 'border-sky-500/40 bg-slate-950/98 text-slate-100'
              : 'border-sky-200 bg-white/98 text-slate-900'
          }`}
        >
          <span className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-sky-700 dark:text-sky-300">
              {entry.term} · {entry.plain}
            </span>
          </span>
          <span
            className={`mt-1 block text-xs font-normal leading-snug ${
              darkMode ? 'text-slate-200' : 'text-slate-700'
            }`}
          >
            {entry.desc}
          </span>
          <span
            className={`mt-1.5 block border-t pt-1.5 text-[11px] font-normal leading-snug ${
              darkMode ? 'border-slate-800 text-slate-300' : 'border-slate-200 text-slate-600'
            }`}
          >
            <strong>Voorbeeld:</strong> {entry.example}
          </span>
        </span>
      )}
    </span>
  );
}
