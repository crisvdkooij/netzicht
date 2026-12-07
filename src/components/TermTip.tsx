import { useRef, useState } from 'react';
import { GLOSSARY_BY_KEY } from '../data/glossary';

interface TermTipProps {
  termKey: string;
  children?: React.ReactNode;
  darkMode?: boolean;
  onOpenGlossary?: (termKey: string) => void;
}

/**
 * Inline vakterm met subtiele gestippelde onderstreping.
 * Toont bij hover of klik direct een compacte uitleg-popover met praktijkvoorbeeld.
 */
export function TermTip({
  termKey,
  children,
  darkMode = false,
  onOpenGlossary,
}: TermTipProps) {
  const entry = GLOSSARY_BY_KEY[termKey];
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number; below: boolean }>({
    top: 0,
    left: 0,
    below: false,
  });
  const triggerRef = useRef<HTMLSpanElement | null>(null);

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

  const handleEnter = () => {
    updatePos();
    setOpen(true);
  };

  return (
    <span
      ref={triggerRef}
      onMouseEnter={handleEnter}
      onMouseLeave={() => setOpen(false)}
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
      className="inline underline decoration-dotted decoration-sky-500/80 underline-offset-2 cursor-help"
      title={`${entry.term} (${entry.plain}): ${entry.desc}`}
    >
      {children ?? entry.term}
      {open && (
        <span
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
            <span className="text-xs font-bold text-sky-600 dark:text-sky-400">
              {entry.term} · {entry.plain}
            </span>
          </span>
          <span
            className={`mt-1 block text-[11px] font-normal leading-snug ${
              darkMode ? 'text-slate-300' : 'text-slate-700'
            }`}
          >
            {entry.desc}
          </span>
          <span
            className={`mt-1.5 block border-t pt-1.5 text-[10px] font-normal leading-snug ${
              darkMode ? 'border-slate-800 text-slate-400' : 'border-slate-200 text-slate-500'
            }`}
          >
            <strong>Voorbeeld:</strong> {entry.example}
          </span>
        </span>
      )}
    </span>
  );
}
