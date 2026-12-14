import { useState } from 'react';
import { Award, Search, ShieldAlert } from 'lucide-react';
import type { PlayerStats, Team } from '../types';
import { useI18n } from '../i18n';
import { AppSelect } from './AppSelect';
import { PlayerAvatar } from './PlayerAvatar';
import { TeamBadge } from './TeamBadge';

interface StatsTabProps {
  playerStats: PlayerStats[];
  teams: Team[];
  playerAvatars: Record<string, string>;
}

export function StatsTab({ playerStats, teams, playerAvatars }: StatsTabProps) {
  const { t } = useI18n();
  const [search, setSearch] = useState('');
  const [teamFilter, setTeamFilter] = useState<string>('all');
  const [view, setView] = useState<'scorers' | 'cards'>('scorers');

  const filtered = playerStats.filter((st) => {
    const matchesSearch = st.player.name
      .toLowerCase()
      .includes(search.toLowerCase());
    const matchesTeam =
      teamFilter === 'all' ? true : st.player.teamId === teamFilter;
    return matchesSearch && matchesTeam;
  });

  const sortedScorers = [...filtered].sort(
    (a, b) =>
      b.goals - a.goals ||
      b.assists - a.assists ||
      a.matchesPlayed - b.matchesPlayed ||
      a.player.name.localeCompare(b.player.name)
  );

  const sortedCards = [...filtered].sort(
    (a, b) =>
      b.redCards - a.redCards ||
      b.yellowCards - a.yellowCards ||
      a.player.name.localeCompare(b.player.name)
  );

  return (
    <div className="space-y-6">
      {/* Controls */}
      <div className="sport-card flex flex-col md:flex-row md:items-center justify-between gap-4 rounded-[26px] p-4 sm:p-5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setView('scorers')}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition ${
              view === 'scorers'
                ? 'sport-pill-active'
                : 'bg-white/[0.06] text-slate-300 hover:bg-white/[0.1]'
            }`}
          >
            <Award className="h-4 w-4" />
            {t('goalScorersAssists')}
          </button>
          <button
            type="button"
            onClick={() => setView('cards')}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition ${
              view === 'cards'
                ? 'bg-amber-400 text-slate-950 shadow-lg shadow-amber-400/20'
                : 'bg-white/[0.06] text-slate-300 hover:bg-white/[0.1]'
            }`}
          >
            <ShieldAlert className="h-4 w-4" />
            {t('yellowRedCards')}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('searchPlayer')}
              className="rounded-full border border-[var(--border-subtle)] bg-black/40 pl-9 pr-4 py-2 text-xs text-white placeholder:text-slate-500 focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          <AppSelect
            value={teamFilter}
            onChange={setTeamFilter}
            title={t('allTeams')}
            pill
            size="sm"
            className="py-2 px-3.5 text-xs"
            options={[
              { value: 'all', label: t('allTeams') },
              ...teams.map((t) => ({
                value: t.id,
                label: t.name,
                sublabel: t.shortName,
                dotColor: t.color,
              })),
            ]}
          />
        </div>
      </div>

      {/* Table */}
      <div className="sport-card rounded-[26px] overflow-hidden">
        <div className="overflow-x-auto">
          {view === 'scorers' ? (
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-black/25 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="py-3.5 pl-4 sm:pl-5 pr-2">#</th>
                  <th className="py-3.5 px-2 sm:px-3">Player</th>
                  <th className="py-3.5 px-2 sm:px-3">Team</th>
                  <th className="py-3.5 px-2 text-center hidden sm:table-cell">MP</th>
                  <th className="py-3.5 px-2 text-center">Ast</th>
                  <th className="py-3.5 pl-2 pr-4 sm:pr-5 text-right">Goals</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {sortedScorers.map((st, idx) => (
                  <tr key={st.player.id} className="hover:bg-white/[0.03]">
                    <td className="py-3 pl-4 sm:pl-5 pr-2 font-bold text-slate-400">
                      {idx === 0 && st.goals > 0 ? (
                        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full sport-pill-active text-xs font-black">
                          1
                        </span>
                      ) : (
                        idx + 1
                      )}
                    </td>
                    <td className="py-3 px-2 sm:px-3 font-semibold text-white">
                      <div className="flex items-center gap-2.5">
                        <PlayerAvatar
                          name={st.player.name}
                          avatarUrl={playerAvatars[st.player.id] ?? st.player.avatarUrl}
                          size="sm"
                        />
                        <span>{st.player.name}</span>
                      </div>
                    </td>
                    <td className="py-3 px-2 sm:px-3">
                      <div className="flex items-center gap-2">
                        <TeamBadge team={st.team} size="sm" />
                        <span className="text-xs text-slate-300 hidden sm:inline">
                          {st.team?.name ?? 'Unassigned'}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-2 text-center tabular-nums text-slate-400 hidden sm:table-cell">
                      {st.matchesPlayed}
                    </td>
                    <td className="py-3 px-2 text-center tabular-nums font-semibold text-sky-400">
                      {st.assists}
                    </td>
                    <td className="py-3 pl-2 pr-4 sm:pr-5 text-right tabular-nums">
                      <span
                        className={`inline-block rounded-full px-3 py-0.5 font-extrabold ${
                          st.goals > 0
                            ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                            : 'text-slate-500'
                        }`}
                      >
                        {st.goals}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-black/25 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="py-3.5 pl-4 sm:pl-5 pr-2">#</th>
                  <th className="py-3.5 px-2 sm:px-3">Player</th>
                  <th className="py-3.5 px-2 sm:px-3">Team</th>
                  <th className="py-3.5 px-2 text-center hidden sm:table-cell">MP</th>
                  <th className="py-3.5 px-2 text-center">YC</th>
                  <th className="py-3.5 px-2 text-center">RC</th>
                  <th className="py-3.5 pl-2 pr-4 sm:pr-5 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {sortedCards.map((st, idx) => {
                  const hasRed = st.redCards > 0;
                  const caution = st.yellowCards >= 2;
                  return (
                    <tr key={st.player.id} className="hover:bg-white/[0.03]">
                      <td className="py-3 pl-4 sm:pl-5 pr-2 font-bold text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="py-3 px-2 sm:px-3 font-semibold text-white">
                        <div className="flex items-center gap-2.5">
                          <PlayerAvatar
                            name={st.player.name}
                            avatarUrl={playerAvatars[st.player.id] ?? st.player.avatarUrl}
                            size="sm"
                          />
                          <span>{st.player.name}</span>
                        </div>
                      </td>
                      <td className="py-3 px-2 sm:px-3">
                        <div className="flex items-center gap-2">
                          <TeamBadge team={st.team} size="sm" />
                          <span className="text-xs text-slate-300 hidden sm:inline">
                            {st.team?.name ?? 'Unassigned'}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-2 text-center tabular-nums text-slate-400 hidden sm:table-cell">
                        {st.matchesPlayed}
                      </td>
                      <td className="py-3 px-2 text-center tabular-nums">
                        <span
                          className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-bold ${
                            st.yellowCards > 0
                              ? 'bg-amber-400/15 text-amber-300'
                              : 'text-slate-600'
                          }`}
                        >
                          <span className="h-2.5 w-2 rounded-[2px] bg-amber-400" />
                          {st.yellowCards}
                        </span>
                      </td>
                      <td className="py-3 px-2 text-center tabular-nums">
                        <span
                          className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-bold ${
                            st.redCards > 0
                              ? 'bg-rose-500/15 text-rose-400'
                              : 'text-slate-600'
                          }`}
                        >
                          <span className="h-2.5 w-2 rounded-[2px] bg-rose-500" />
                          {st.redCards}
                        </span>
                      </td>
                      <td className="py-3 pl-2 pr-4 sm:pr-5 text-right">
                        {hasRed ? (
                          <span className="rounded-full bg-rose-500/20 px-2 py-0.5 text-[10px] sm:text-[11px] font-bold text-rose-300">
                            Ban
                          </span>
                        ) : caution ? (
                          <span className="rounded-full bg-amber-400/20 px-2 py-0.5 text-[10px] sm:text-[11px] font-bold text-amber-300">
                            2+ YC
                          </span>
                        ) : (
                          <span className="text-[11px] text-emerald-400/80">
                            OK
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
