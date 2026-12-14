import { Trophy, Zap } from 'lucide-react';
import { useI18n } from '../i18n';
import type { TeamStanding } from '../types';
import { TeamBadge } from './TeamBadge';

interface StandingsTabProps {
  standings: TeamStanding[];
  isAdmin: boolean;
  onGenerateKnockouts: (mode: 'top2' | 'top4') => void;
}

export function StandingsTab({
  standings,
  isAdmin,
  onGenerateKnockouts,
}: StandingsTabProps) {
  const { t } = useI18n();
  return (
    <div className="space-y-6">
      <div className="sport-card flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-[26px] p-5">
        <div>
          <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
            <Trophy className="h-5 w-5 text-[var(--accent)]" />
            {t('tournamentStandings')}
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            {t('standingsSubtitle')}
          </p>
        </div>

        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2">
            {standings.length >= 4 && (
              <button
                type="button"
                onClick={() => onGenerateKnockouts('top4')}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--accent-border)] bg-[var(--accent-soft)] px-4 py-2 text-xs font-bold text-[var(--accent)] hover:opacity-90 transition"
              >
                <Zap className="h-3.5 w-3.5" />
                {t('createSemis')}
              </button>
            )}
            {standings.length >= 2 && (
              <button
                type="button"
                onClick={() => onGenerateKnockouts('top2')}
                className="inline-flex items-center gap-1.5 rounded-full sport-pill-active px-4 py-2 text-xs font-bold transition"
              >
                <Trophy className="h-3.5 w-3.5" />
                {t('createFinal')}
              </button>
            )}
          </div>
        )}
      </div>

      <div className="sport-card rounded-[26px] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] bg-black/25 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                <th className="py-3.5 pl-4 sm:pl-5 pr-2">#</th>
                <th className="py-3.5 px-2 sm:px-3">Team</th>
                <th className="py-3.5 px-1.5 sm:px-2 text-center">P</th>
                <th className="py-3.5 px-1.5 sm:px-2 text-center">W</th>
                <th className="py-3.5 px-1.5 sm:px-2 text-center hidden sm:table-cell">D</th>
                <th className="py-3.5 px-1.5 sm:px-2 text-center hidden sm:table-cell">L</th>
                <th className="py-3.5 px-2 text-center hidden md:table-cell">GF</th>
                <th className="py-3.5 px-2 text-center hidden md:table-cell">GA</th>
                <th className="py-3.5 px-1.5 sm:px-2 text-center">GD</th>
                <th className="py-3.5 px-2 text-center hidden sm:table-cell">Cards</th>
                <th className="py-3.5 px-3 text-center hidden lg:table-cell">
                  Form
                </th>
                <th className="py-3.5 pl-2 pr-4 sm:pr-5 text-right">Pts</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {standings.map((row, idx) => {
                const isTop = idx === 0;
                const isQualifying = idx < 4 && standings.length >= 4;
                return (
                  <tr
                    key={row.team.id}
                    className={`transition hover:bg-white/[0.03] ${
                      isTop ? 'bg-[var(--accent-soft)]' : ''
                    }`}
                  >
                    <td className="py-3.5 pl-4 sm:pl-5 pr-2">
                      <span
                        className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-black ${
                          isTop
                            ? 'sport-pill-active'
                            : isQualifying
                              ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                              : 'bg-white/[0.06] text-slate-400'
                        }`}
                      >
                        {idx + 1}
                      </span>
                    </td>
                    <td className="py-3.5 px-2 sm:px-3">
                      <div className="flex items-center gap-2.5 sm:gap-3">
                        <TeamBadge team={row.team} size="sm" />
                        <span className="font-bold text-white truncate max-w-[120px] sm:max-w-none">
                          {row.team.name}
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-1.5 sm:px-2 text-center tabular-nums text-slate-300 font-medium">
                      {row.played}
                    </td>
                    <td className="py-3.5 px-1.5 sm:px-2 text-center tabular-nums text-[var(--accent)] font-semibold">
                      {row.won}
                    </td>
                    <td className="py-3.5 px-1.5 sm:px-2 text-center tabular-nums text-slate-400 hidden sm:table-cell">
                      {row.drawn}
                    </td>
                    <td className="py-3.5 px-1.5 sm:px-2 text-center tabular-nums text-rose-400 hidden sm:table-cell">
                      {row.lost}
                    </td>
                    <td className="py-3.5 px-2 text-center tabular-nums text-slate-300 hidden md:table-cell">
                      {row.goalsFor}
                    </td>
                    <td className="py-3.5 px-2 text-center tabular-nums text-slate-300 hidden md:table-cell">
                      {row.goalsAgainst}
                    </td>
                    <td
                      className={`py-3.5 px-1.5 sm:px-2 text-center tabular-nums font-bold ${
                        row.goalDifference > 0
                          ? 'text-[var(--accent)]'
                          : row.goalDifference < 0
                            ? 'text-rose-400'
                            : 'text-slate-400'
                      }`}
                    >
                      {row.goalDifference > 0
                        ? `+${row.goalDifference}`
                        : row.goalDifference}
                    </td>
                    <td className="py-3.5 px-2 hidden sm:table-cell">
                      <div className="flex items-center justify-center gap-1.5 text-xs tabular-nums">
                        <span className="inline-flex items-center gap-1 text-amber-300 font-semibold">
                          <span className="h-2.5 w-2 rounded-[2px] bg-amber-400" />
                          {row.yellowCards}
                        </span>
                        <span className="inline-flex items-center gap-1 text-rose-400 font-semibold">
                          <span className="h-2.5 w-2 rounded-[2px] bg-rose-500" />
                          {row.redCards}
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-3 hidden lg:table-cell">
                      <div className="flex items-center justify-center gap-1">
                        {row.form.length === 0 ? (
                          <span className="text-xs text-slate-600">—</span>
                        ) : (
                          row.form.map((f, i) => (
                            <span
                              key={i}
                              className={`flex h-5 w-5 items-center justify-center rounded text-[10px] font-black ${
                                f === 'W'
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : f === 'D'
                                    ? 'bg-slate-700 text-slate-200'
                                    : 'bg-rose-500/20 text-rose-300'
                              }`}
                            >
                              {f}
                            </span>
                          ))
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 pl-2 pr-4 sm:pr-5 text-right font-display text-base sm:text-lg font-extrabold tabular-nums text-white">
                      {row.points}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
