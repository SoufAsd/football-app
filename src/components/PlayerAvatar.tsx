interface PlayerAvatarProps {
  name: string;
  avatarUrl?: string | null;
  size?: 'sm' | 'md' | 'lg';
}

export function PlayerAvatar({
  name,
  avatarUrl,
  size = 'sm',
}: PlayerAvatarProps) {
  const sizeCls =
    size === 'lg'
      ? 'h-12 w-12 text-sm'
      : size === 'md'
        ? 'h-9 w-9 text-xs'
        : 'h-7 w-7 text-[10px]';

  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('') || '?';

  if (avatarUrl) {
    return (
      <img
        src={avatarUrl}
        alt={name}
        className={`${sizeCls} shrink-0 rounded-full object-cover ring-1 ring-[var(--border-strong)]`}
      />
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
