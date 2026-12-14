import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

interface PlayerAvatarProps {
  name: string;
  avatarUrl?: string | null;
  size?: 'sm' | 'md' | 'lg';
  previewable?: boolean;
}

export function PlayerAvatar({
  name,
  avatarUrl,
  size = 'sm',
  previewable = true,
}: PlayerAvatarProps) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const sizeCls =
    size === 'lg'
      ? 'h-12 w-12 text-sm'
      : size === 'md'
        ? 'h-9 w-9 text-xs'
        : 'h-7 w-7 text-[10px]';

  const initials =
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || '?';

  if (avatarUrl) {
    return (
      <>
        <img
          src={avatarUrl}
          alt={name}
          onClick={(e) => {
            if (!previewable) return;
            e.preventDefault();
            e.stopPropagation();
            setOpen(true);
          }}
          className={`${sizeCls} shrink-0 rounded-full object-cover ring-1 ring-[var(--border-strong)] ${
            previewable ? 'cursor-zoom-in hover:ring-2 hover:ring-[var(--accent)] transition' : ''
          }`}
        />

        {open &&
          createPortal(
            <div
              className="fixed inset-0 z-[120] flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
              onClick={() => setOpen(false)}
            >
              <div
                className="relative flex flex-col items-center gap-3 max-w-xs w-full"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="self-end rounded-full bg-white/10 p-2 text-white hover:bg-white/20 transition"
                  aria-label="Close photo"
                >
                  <X className="h-5 w-5" />
                </button>
                <img
                  src={avatarUrl}
                  alt={name}
                  className="w-64 h-64 sm:w-72 sm:h-72 rounded-3xl object-cover shadow-2xl ring-2 ring-[var(--accent)]"
                />
                <div className="rounded-full bg-black/60 border border-white/15 px-4 py-1.5 text-sm font-bold text-white">
                  {name}
                </div>
              </div>
            </div>,
            document.body
          )}
      </>
    );
  }

  return (
    <span
      className={`${sizeCls} inline-flex shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] font-extrabold text-[var(--accent)]`}
    >
      {initials}
    </span>
  );
}
