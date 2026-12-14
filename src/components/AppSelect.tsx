import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Search, X } from 'lucide-react';

export interface SelectOption {
  value: string;
  label: string;
  sublabel?: string;
  dotColor?: string;
}

interface AppSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  title?: string;
  disabled?: boolean;
  searchable?: boolean;
  size?: 'sm' | 'md';
  pill?: boolean;
  className?: string;
}

export function AppSelect({
  value,
  onChange,
  options,
  placeholder = 'Select...',
  title,
  disabled = false,
  searchable,
  size = 'md',
  pill = false,
  className = '',
}: AppSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const selected = useMemo(
    () => options.find((o) => o.value === value) ?? null,
    [options, value]
  );

  const showSearch = searchable ?? options.length >= 8;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        (o.sublabel && o.sublabel.toLowerCase().includes(q))
    );
  }, [options, query]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const handleOpen = () => {
    if (disabled) return;
    setQuery('');
    setOpen(true);
  };

  const sizeCls =
    size === 'sm'
      ? 'px-3 py-1.5 text-[11px] gap-1.5'
      : 'px-3.5 py-2.5 text-xs gap-2';

  const radiusCls = pill ? 'rounded-full' : 'rounded-xl';

  return (
    <>
      <button
        type="button"
        disabled={disabled}
        onClick={handleOpen}
        className={`inline-flex items-center justify-between border border-[var(--border-subtle)] bg-black/40 font-semibold text-white transition hover:border-[var(--border-strong)] focus:border-[var(--accent)] focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed ${sizeCls} ${radiusCls} ${className}`}
      >
        <span className="flex items-center gap-2 min-w-0 truncate">
          {selected?.dotColor && (
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: selected.dotColor }}
            />
          )}
          <span className={`truncate ${selected ? 'text-white' : 'text-slate-400'}`}>
            {selected ? selected.label : placeholder}
          </span>
        </span>
        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
      </button>

      {open &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm sm:p-4"
            onClick={() => setOpen(false)}
          >
            <div
              className="sport-card-elevated w-full max-w-md rounded-t-[28px] sm:rounded-[28px] shadow-2xl overflow-hidden flex flex-col max-h-[80vh]"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Mobile drag handle */}
              <div className="flex justify-center pt-2.5 sm:hidden">
                <span className="h-1 w-10 rounded-full bg-white/20" />
              </div>

              {/* Header */}
              <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-3.5">
                <span className="text-sm font-extrabold text-white">
                  {title || placeholder}
                </span>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded-full p-1.5 text-slate-400 hover:bg-white/[0.08] hover:text-white transition"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Optional Search */}
              {showSearch && (
                <div className="border-b border-[var(--border-subtle)] px-4 py-3">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                    <input
                      type="text"
                      autoFocus
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Search..."
                      className="w-full rounded-full border border-[var(--border-subtle)] bg-black/40 pl-10 pr-4 py-2 text-xs text-white placeholder:text-slate-500 focus:border-[var(--accent)] focus:outline-none"
                    />
                  </div>
                </div>
              )}

              {/* Options List */}
              <div className="overflow-y-auto p-2.5 space-y-1">
                {filtered.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-500">
                    No matching options
                  </div>
                ) : (
                  filtered.map((opt) => {
                    const isSelected = opt.value === value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => {
                          onChange(opt.value);
                          setOpen(false);
                        }}
                        className={`flex w-full items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left transition ${
                          isSelected
                            ? 'bg-[var(--accent-soft)] border border-[var(--accent-border)] text-white'
                            : 'hover:bg-white/[0.06] text-slate-200 border border-transparent'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {opt.dotColor && (
                            <span
                              className="h-3 w-3 shrink-0 rounded-full"
                              style={{ backgroundColor: opt.dotColor }}
                            />
                          )}
                          <div className="min-w-0">
                            <div
                              className={`truncate text-sm font-bold ${
                                isSelected ? 'text-[var(--accent)]' : 'text-white'
                              }`}
                            >
                              {opt.label}
                            </div>
                            {opt.sublabel && (
                              <div className="truncate text-[11px] text-slate-400">
                                {opt.sublabel}
                              </div>
                            )}
                          </div>
                        </div>

                        {isSelected && (
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-ink)]">
                            <Check className="h-3.5 w-3.5 stroke-[3]" />
                          </span>
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
