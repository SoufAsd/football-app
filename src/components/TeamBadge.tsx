import type { Team } from '../types';

interface TeamBadgeProps {
  team?: Team | null;
  size?: 'sm' | 'md' | 'lg';
}

export function TeamBadge({ team, size = 'md' }: TeamBadgeProps) {
  if (!team) {
    return (
      <span className="inline-flex items-center justify-center rounded-lg bg-slate-800 text-slate-400 font-bold text-xs px-2 py-1">
        TBD
      </span>
    );
  }

  const sizeClasses =
    size === 'sm'
      ? 'w-6 h-6 text-[10px] rounded-md'
      : size === 'lg'
        ? 'w-10 h-10 text-xs rounded-xl'
        : 'w-8 h-8 text-[11px] rounded-lg';

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center font-extrabold tracking-tight text-white shadow-sm ${sizeClasses}`}
      style={{
        backgroundColor: team.color,
        boxShadow: `0 2px 10px -2px ${team.color}66`,
      }}
      title={team.name}
    >
      {team.shortName}
    </span>
  );
}
