import {
  Award,
  Calendar,
  ChevronRight,
  Flame,
  ShieldAlert,
  TrendingUp,
  Users,
} from 'lucide-react';
import type { Match, PlayerStats, Team, TeamStanding } from '../types';
import { useI18n } from '../i18n';
import { getMatchScore } from '../utils/tournament';
import { PlayerAvatar } from './PlayerAvatar';
import { TeamBadge } from './TeamBadge';

interface OverviewTabProps {
  standings: TeamStanding[];
  matches: Match[];
  teams: Team[];
  playerStats: PlayerStats[];
  totalPlayers: number;
  joinedCount: number;
  playerAvatars: Record<string, string>;
  isAdmin: boolean;
  onSelectMatch: (match: Match) => void;
  onNavigate: (tab: 'standings' | 'matches' | 'draw' | 'stats') => void;
}

export function OverviewTab({
  standings,
  matches,
  teams,
  playerStats,
  totalPlayers,
  joinedCount,
  playerAvatars,
  isAdmin,
  onSelectMatch,
  onNavigate,
}: OverviewTabProps) {
  const { t } = useI18n();
  const finishedCount = matches.filter((m) => m.status === 'finished').length;
  const liveMatches = matches.filter((m) => m.status === 'live');
  const totalGoals = playerStats.reduce((acc, s) => acc + s.goals + s.ownGoals, 0);
  const totalYellows = playerStats.reduce((acc, s) => acc + s.yellowCards, 0);
  const totalReds = playerStats.reduce((acc, s) => acc + s.redCards, 0);

  const featuredMatch =
    liveMatches[0] ??
    matches.find((m) => m.status === 'scheduled') ??
    matches[matches.length - 1] ??
    null;

  const topScorers = [...playerStats]
    .filter((s) => s.goals > 0)
    .sort((a, b) => b.goals - a.goals || b.assists - a.assists)
    .slice(0, 5);

  const cardLeaders = [...playerStats]
    .filter((s) => s.yellowCards > 0 || s.redCards > 0)
    .sort(
      (a, b) =>
        b.redCards * 3 + b.yellowCards - (a.redCards * 3 + a.yellowCards)
    )
    .slice(0, 5);

  const recentAndUpcoming = [
    ...liveMatches,
    ...matches.filter((m) => m.status === 'scheduled').slice(0, 3),
    ...matches.filter((m) => m.status === 'finished').slice(-2).reverse(),
  ].slice(0, 5);

  const getTeam = (id: string) => teams.find((t) => t.id === id);

  const stageLabel = (m: Match) =>
    m.stage === 'league'
      ? `Match Day ${m.round}`
      : m.stage === 'semi'
        ? 'Semifinal'
        : m.stage === 'final'
          ? 'Championship Final'
          : m.stage === 'third_place'
            ? '3rd Place Playoff'
            : 'Friendly Match';

  return (
    <div className="space-y-6">
      {/* Top Hero + KPI Bento */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
        {/* Featured Match Hero Card (Volt Lime / Electric Blue gradient) */}
        <div className="lg:col-span-7">
          {featuredMatch ? (
            (() => {
              const home = getTeam(featuredMatch.homeTeamId);
              const away = getTeam(featuredMatch.awayTeamId);
              const { homeScore, awayScore } = getMatchScore(featuredMatch);
              const isLive = featuredMatch.status === 'live';
              const isFinished = featuredMatch.status === 'finished';

              return (
                <button
                  type="button"
                  onClick={() => onSelectMatch(featuredMatch)}
                  className="group relative w-full overflow-hidden rounded-[28px] p-5 sm:p-6 text-left transition-transform duration-200 hover:-translate-y-0.5 shadow-2xl"
                  style={{
                    background: 'var(--hero-bg)',
                    color: 'var(--hero-ink)',
                    boxShadow: '0 20px 45px -15px var(--accent-glow)',
                  }}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <span
                        className="text-[11px] font-bold uppercase tracking-widest opacity-80"
                        style={{ color: 'var(--hero-muted)' }}
                      >
                        {t('topEvent')} • {featuredMatch.pitch ?? 'Pitch 1'}
                      </span>
                      <h2 className="font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-tight leading-none mt-0.5">
                        {stageLabel(featuredMatch)}
                      </h2>
                    </div>

                    <span
                      className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[11px] font-extrabold uppercase tracking-wider shadow-sm"
                      style={{
                        background: 'var(--hero-pill-bg)',
                        color: 'var(--hero-pill-ink)',
                      }}
                    >
                      {isLive && (
                        <span className="h-2 w-2 rounded-full bg-rose-500 animate-pulse" />
                      )}
                      {isLive ? t('ongoing') : isFinished ? t('fullTime') : t('upcoming')}
                    </span>
                  </div>

                  {/* Teams & Score */}
                  <div className="mt-6 grid grid-cols-3 items-center gap-2 sm:gap-4">
                    <div className="flex flex-col items-center text-center gap-2">
                      <div className="rounded-2xl bg-black/15 p-2 backdrop-blur-sm">
                        <TeamBadge team={home} size="lg" />
                      </div>
                      <span className="text-xs sm:text-sm font-extrabold tracking-tight line-clamp-1">
                        {home?.name ?? 'TBD'}
                      </span>
                    </div>

                    <div className="flex flex-col items-center justify-center text-center">
                      <span
                        className="text-[11px] font-bold uppercase tracking-wider mb-1"
                        style={{ color: 'var(--hero-muted)' }}
                      >
                        {isLive ? t('liveScore') : isFinished ? t('finalScore') : t('kickoff')}
                      </span>
                      <div className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight tabular-nums leading-none">
                        {featuredMatch.status === 'scheduled'
                          ? 'VS'
                          : `${homeScore} : ${awayScore}`}
                      </div>
                      <span
                        className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold opacity-80 group-hover:translate-x-0.5 transition-transform"
                        style={{ color: 'var(--hero-muted)' }}
                      >
                        {isLive ? t('tapLogEvents') : t('tapViewMatch')}
                        <ChevronRight className="h-3.5 w-3.5" />
                      </span>
                    </div>

                    <div className="flex flex-col items-center text-center gap-2">
                      <div className="rounded-2xl bg-black/15 p-2 backdrop-blur-sm">
                        <TeamBadge team={away} size="lg" />
                      </div>
                      <span className="text-xs sm:text-sm font-extrabold tracking-tight line-clamp-1">
                        {away?.name ?? 'TBD'}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })()
          ) : (
            <div className="sport-card rounded-[28px] p-6 flex flex-col items-center justify-center text-center min-h-[210px]">
              <Calendar className="h-8 w-8 text-[var(--accent)] mb-2" />
              <p className="text-sm font-bold text-white">{t('noMatchesYet')}</p>
              {isAdmin ? (
                <button
                  type="button"
                  onClick={() => onNavigate('matches')}
                  className="mt-3 rounded-full sport-pill-active px-4 py-2 text-xs font-bold"
                >
                  {t('generateSchedule')}
                </button>
              ) : (
                <p className="mt-1 text-xs text-slate-400">
                  {t('fixturesSoon')}
                </p>
              )}
            </div>
          )}
        </div>

        {/* 2x2 KPI Bento */}
        <div className="lg:col-span-5 grid grid-cols-2 gap-3 sm:gap-4">
          <div className="sport-card rounded-[22px] p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between text-slate-400">
              <span className="text-[11px] font-bold uppercase tracking-wider">{t('playersIn')}</span>
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent)]">
                <Users className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-3">
              <div className="flex items-baseline gap-1.5">
                <span className="font-display text-3xl font-extrabold text-white tabular-nums leading-none">
                  {joinedCount}
                </span>
                <span className="text-xs font-semibold text-slate-400">
                  / {totalPlayers}
                </span>
              </div>
              <div className="mt-1 text-[11px] text-slate-400">
                {t('acrossTeams')} {teams.length} {t('teamsWord')}
              </div>
            </div>
          </div>

          <div className="sport-card rounded-[22px] p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between text-slate-400">
              <span className="text-[11px] font-bold uppercase tracking-wider">{t('played')}</span>
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent)]">
                <Calendar className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-3">
              <div className="flex items-baseline gap-1.5">
                <span className="font-display text-3xl font-extrabold text-white tabular-nums leading-none">
                  {finishedCount}
                </span>
                <span className="text-xs font-semibold text-slate-400">
                  / {matches.length}
                </span>
              </div>
              <div className="mt-1 text-[11px] text-slate-400">
                {liveMatches.length > 0 ? (
                  <span className="font-bold text-[var(--accent)]">
                    ● {liveMatches.length} {t('liveNow')}
                  </span>
                ) : (
                  t('totalFixtures')
                )}
              </div>
            </div>
          </div>

          <div className="sport-card rounded-[22px] p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between text-slate-400">
              <span className="text-[11px] font-bold uppercase tracking-wider">{t('goals')}</span>
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-500/15 text-amber-400">
                <Flame className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-3">
              <div className="font-display text-3xl font-extrabold text-white tabular-nums leading-none">
                {totalGoals}
              </div>
              <div className="mt-1 text-[11px] text-slate-400">
                {finishedCount > 0
                  ? `${(totalGoals / finishedCount).toFixed(1)} ${t('perMatch')}`
                  : t('noFinishedYet')}
              </div>
            </div>
          </div>

          <div className="sport-card rounded-[22px] p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between text-slate-400">
              <span className="text-[11px] font-bold uppercase tracking-wider">{t('cards')}</span>
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-rose-500/15 text-rose-400">
                <ShieldAlert className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-3 flex items-center gap-3">
              <span className="inline-flex items-center gap-1.5 font-display text-2xl font-extrabold text-amber-300 tabular-nums">
                <span className="h-4 w-2.5 rounded-[2px] bg-amber-400" />
                {totalYellows}
              </span>
              <span className="inline-flex items-center gap-1.5 font-display text-2xl font-extrabold text-rose-400 tabular-nums">
                <span className="h-4 w-2.5 rounded-[2px] bg-rose-500" />
                {totalReds}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Standings Preview */}
        <div className="lg:col-span-7 sport-card rounded-[26px] overflow-hidden">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-4">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-[var(--accent)]" />
              <h2 className="font-bold text-white text-sm">{t('leagueStandings')}</h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('standings')}
              className="rounded-full bg-white/[0.06] px-3 py-1 text-[11px] font-bold text-[var(--accent)] hover:bg-white/[0.1] transition"
            >
              {t('viewAll')} →
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3 pl-5 pr-2">#</th>
                  <th className="py-3 px-2">Team</th>
                  <th className="py-3 px-2 text-center">P</th>
                  <th className="py-3 px-2 text-center">W</th>
                  <th className="py-3 px-2 text-center">D</th>
                  <th className="py-3 px-2 text-center">L</th>
                  <th className="py-3 px-2 text-center">GD</th>
                  <th className="py-3 pl-2 pr-5 text-right">Pts</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {standings.map((row, idx) => (
                  <tr key={row.team.id} className="hover:bg-white/[0.03] transition">
                    <td className="py-3 pl-5 pr-2">
                      <span
                        className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-black ${
                          idx === 0
                            ? 'sport-pill-active'
                            : 'bg-white/[0.06] text-slate-400'
                        }`}
                      >
                        {idx + 1}
                      </span>
                    </td>
                    <td className="py-3 px-2">
                      <div className="flex items-center gap-2.5">
                        <TeamBadge team={row.team} size="sm" />
                        <span className="font-bold text-white">
                          {row.team.name}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-2 text-center tabular-nums text-slate-300">
                      {row.played}
                    </td>
                    <td className="py-3 px-2 text-center tabular-nums text-slate-300">
                      {row.won}
                    </td>
                    <td className="py-3 px-2 text-center tabular-nums text-slate-400">
                      {row.drawn}
                    </td>
                    <td className="py-3 px-2 text-center tabular-nums text-slate-400">
                      {row.lost}
                    </td>
                    <td
                      className={`py-3 px-2 text-center tabular-nums font-bold ${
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
                    <td className="py-3 pl-2 pr-5 text-right font-display text-base font-extrabold text-white tabular-nums">
                      {row.points}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Live & Upcoming Match Cards */}
        <div className="lg:col-span-5 sport-card rounded-[26px] overflow-hidden flex flex-col">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-4">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-[var(--accent)]" />
              <h2 className="font-bold text-white text-sm">{t('matchCenter')}</h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('matches')}
              className="rounded-full bg-white/[0.06] px-3 py-1 text-[11px] font-bold text-[var(--accent)] hover:bg-white/[0.1] transition"
            >
              {t('allMatches')} →
            </button>
          </div>

          <div className="p-3.5 space-y-2.5 flex-1">
            {recentAndUpcoming.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                {t('noMatchesYet')}.
                {isAdmin && (
                  <>
                    {' '}
                    <button
                      type="button"
                      onClick={() => onNavigate('matches')}
                      className="text-[var(--accent)] underline font-semibold"
                    >
                      {t('generateSchedule')}
                    </button>
                  </>
                )}
              </div>
            ) : (
              recentAndUpcoming.map((m) => {
                const home = getTeam(m.homeTeamId);
                const away = getTeam(m.awayTeamId);
                const { homeScore, awayScore } = getMatchScore(m);
                const isLive = m.status === 'live';

                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onSelectMatch(m)}
                    className={`w-full rounded-2xl border p-3.5 text-left transition hover:border-[var(--border-strong)] ${
                      isLive
                        ? 'border-[var(--accent-border)] bg-[var(--accent-soft)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface-2)] hover:bg-[var(--bg-elevated)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex flex-1 items-center justify-end gap-2.5 min-w-0">
                        <span className="truncate text-xs font-bold text-white">
                          {home?.shortName ?? 'TBD'}
                        </span>
                        <TeamBadge team={home} size="sm" />
                      </div>

                      <div className="flex flex-col items-center shrink-0 w-20">
                        {m.status === 'scheduled' ? (
                          <span className="rounded-full bg-white/[0.08] px-3 py-1 text-[11px] font-extrabold text-slate-300">
                            VS
                          </span>
                        ) : (
                          <span className="rounded-full bg-black/40 border border-white/10 px-3 py-0.5 font-display text-lg font-extrabold text-white tabular-nums leading-tight">
                            {homeScore} : {awayScore}
                          </span>
                        )}
                        <span
                          className={`mt-1 inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider ${
                            isLive
                              ? 'text-[var(--accent)]'
                              : m.status === 'finished'
                                ? 'text-slate-500'
                                : 'text-slate-400'
                          }`}
                        >
                          {isLive && (
                            <span className="h-1.5 w-1.5 rounded-full bg-rose-500 animate-pulse" />
                          )}
                          {isLive ? 'Live' : m.status === 'finished' ? 'FT' : `R${m.round}`}
                        </span>
                      </div>

                      <div className="flex flex-1 items-center gap-2.5 min-w-0">
                        <TeamBadge team={away} size="sm" />
                        <span className="truncate text-xs font-bold text-white">
                          {away?.shortName ?? 'TBD'}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Bottom Row: Top Scorers & Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="sport-card rounded-[26px] overflow-hidden">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-4">
            <div className="flex items-center gap-2">
              <Award className="h-4 w-4 text-[var(--accent)]" />
              <h2 className="font-bold text-white text-sm">{t('topGoalScorers')}</h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('stats')}
              className="rounded-full bg-white/[0.06] px-3 py-1 text-[11px] font-bold text-[var(--accent)] hover:bg-white/[0.1] transition"
            >
              {t('leaderboard')} →
            </button>
          </div>
          <div className="divide-y divide-[var(--border-subtle)]">
            {topScorers.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                {t('noGoalsYet')}
              </div>
            ) : (
              topScorers.map((st, idx) => (
                <div
                  key={st.player.id}
                  className="flex items-center justify-between px-5 py-3 text-xs hover:bg-white/[0.02]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-black ${
                        idx === 0
                          ? 'sport-pill-active'
                          : 'bg-white/[0.07] text-slate-400'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <PlayerAvatar
                      name={st.player.name}
                      avatarUrl={playerAvatars[st.player.id] ?? st.player.avatarUrl}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <div className="truncate font-bold text-white">
                        {st.player.name}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {st.team?.name ?? 'Unassigned'} • {st.assists} assists
                      </div>
                    </div>
                  </div>
                  <span className="rounded-full bg-[var(--accent-soft)] px-3 py-1 font-extrabold text-[var(--accent)] tabular-nums">
                    {st.goals} {st.goals === 1 ? 'goal' : 'goals'}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="sport-card rounded-[26px] overflow-hidden">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-4">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-rose-400" />
              <h2 className="font-bold text-white text-sm">{t('yellowRedCards')}</h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('stats')}
              className="rounded-full bg-white/[0.06] px-3 py-1 text-[11px] font-bold text-[var(--accent)] hover:bg-white/[0.1] transition"
            >
              {t('allDiscipline')} →
            </button>
          </div>
          <div className="divide-y divide-[var(--border-subtle)]">
            {cardLeaders.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                {t('noCardsYet')}
              </div>
            ) : (
              cardLeaders.map((st) => (
                <div
                  key={st.player.id}
                  className="flex items-center justify-between px-5 py-3 text-xs hover:bg-white/[0.02]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <PlayerAvatar
                      name={st.player.name}
                      avatarUrl={playerAvatars[st.player.id] ?? st.player.avatarUrl}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <div className="truncate font-bold text-white">
                        {st.player.name}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {st.team?.name ?? 'Unassigned'}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {st.yellowCards > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/15 px-2.5 py-0.5 font-bold text-amber-300">
                        <span className="h-2.5 w-2 rounded-[2px] bg-amber-400" />
                        {st.yellowCards}
                      </span>
                    )}
                    {st.redCards > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2.5 py-0.5 font-bold text-rose-400">
                        <span className="h-2.5 w-2 rounded-[2px] bg-rose-500" />
                        {st.redCards}
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
