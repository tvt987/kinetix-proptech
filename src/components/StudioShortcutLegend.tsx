import React from 'react';

export interface StudioShortcutItem {
  keys: string;
  labelEn: string;
  labelVi: string;
}

interface StudioShortcutLegendProps {
  lang: 'en' | 'vi';
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
  items: readonly StudioShortcutItem[];
}

export const StudioShortcutLegend: React.FC<StudioShortcutLegendProps> = ({
  lang,
  open,
  onToggle,
  onClose,
  items,
}) => {
  const isVi = lang === 'vi';

  return (
    <div className="no-print fixed bottom-3 left-3 z-40 flex max-w-[calc(100vw-24px)] flex-col items-start gap-2">
      {open && (
        <div
          role="dialog"
          aria-label={isVi ? 'Phím tắt điều khiển Studio' : 'Studio Keyboard Shortcuts'}
          data-testid="studio-shortcut-dialog"
          className="w-[280px] max-w-[calc(100vw-24px)] rounded-sm border p-3 backdrop-blur-md"
          style={{
            backgroundColor: 'var(--bg-glass)',
            borderColor: 'var(--border-strong)',
            boxShadow: 'var(--shadow-editorial)',
            color: 'var(--text-primary)',
          }}
        >
          <div
            className="mb-2 flex items-center justify-between gap-2 border-b pb-1.5"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <span
              className="font-mono-tabular text-[10px] font-bold tracking-[0.14em] uppercase"
              style={{ color: 'var(--accent)' }}
            >
              {isVi ? 'PHÍM TẮT STUDIO PRO' : 'STUDIO PRO SHORTCUTS'}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label={isVi ? 'Đóng bảng phím tắt' : 'Close shortcuts'}
              className="font-mono-tabular cursor-pointer rounded-sm border px-1.5 py-0.5 text-[9.5px] font-semibold transition-colors"
              style={{
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-muted)',
              }}
            >
              ESC
            </button>
          </div>

          <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
            {items.map((item) => (
              <li
                key={item.keys}
                className="flex items-center justify-between gap-2 text-[11px]"
              >
                <span style={{ color: 'var(--text-secondary)' }}>
                  {isVi ? item.labelVi : item.labelEn}
                </span>
                <kbd
                  className="font-mono-tabular shrink-0 rounded-sm border px-1.5 py-0.5 text-[10px] font-semibold"
                  style={{
                    borderColor: 'var(--border-strong)',
                    backgroundColor: 'var(--bg-elevated)',
                    color: 'var(--text-heading)',
                  }}
                >
                  {item.keys}
                </kbd>
              </li>
            ))}
          </ul>
        </div>
      )}

      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-label={isVi ? 'Mở bảng phím tắt Studio (?)' : 'Toggle Studio Shortcuts (?)'}
        data-testid="studio-shortcut-pill"
        className="font-mono-tabular inline-flex cursor-pointer items-center gap-1.5 rounded-sm border px-2.5 py-1.5 text-[10px] font-semibold tracking-[0.1em] uppercase backdrop-blur-md transition-all"
        style={{
          backgroundColor: 'var(--bg-glass)',
          borderColor: 'var(--border-strong)',
          boxShadow: 'var(--shadow-card)',
          color: 'var(--text-heading)',
        }}
      >
        <kbd
          className="rounded-sm px-1.5 py-0.5 text-[10px] font-bold"
          style={{
            backgroundColor: 'var(--cta-bg)',
            color: 'var(--cta-ink)',
          }}
        >
          ?
        </kbd>
        <span className="hidden sm:inline">
          {isVi ? 'PHÍM TẮT' : 'SHORTCUTS'}
        </span>
      </button>
    </div>
  );
};
