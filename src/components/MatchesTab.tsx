import { useState } from 'react';
import {
  Calendar,
  CircleDot,
  Clock,
  Plus,
  RefreshCw,
  Square,
} from 'lucide-react';
import type { Match, MatchStage, MatchStatus, Player, Team } from '../types';
import { getMatchScore, sortEventsByMinute, uid } from '../utils/tournament';
import { AppSelect } from './AppSelect';
import { TeamBadge } from './TeamBadge';

interface MatchesTabProps {
  matches: Match[];
  teams: Team[];
  players: Player[];
  doubleRoundRobin: boolean;
  isAdmin: boolean;
  onSelectMatch: (match: Match) => void;
  onGenerateSchedule: (
    doubleRoundRobin: boolean,
    scheduleConfig?: {
      dayLabel?: string;
      startTime?: string;
      intervalMinutes?: number;
    }
  ) => void;
  onAddCustomMatch: (match: Match) => void;
}

export function MatchesTab({
  matches,
  teams,
  players,
  doubleRoundRobin,
  isAdmin,
  onSelectMatch,
  onGenerateSchedule,
  onAddCustomMatch,
}: MatchesTabProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | MatchStatus>('all');
  const [showAddForm, setShowAddForm] = useState(false);
  const [showSchedulePanel, setShowSchedulePanel] = useState(false);
  const [homeId, setHomeId] = useState(teams[0]?.id ?? '');
  const [awayId, setAwayId] = useState(teams[1]?.id ?? '');
  const [stage, setStage] = useState<MatchStage>('friendly');
  const [customDay, setCustomDay] = useState('');
  const [customTime, setCustomTime] = useState('20:00');
  const [customPitch, setCustomPitch] = useState('Pitch 1');
  const [doubleRR, setDoubleRR] = useState(doubleRoundRobin);
  const [scheduleDay, setScheduleDay] = useState('Saturday');
  const [scheduleStartTime, setScheduleStartTime] = useState('19:00');
  const [scheduleInterval, setScheduleInterval] = useState(30);

  const getTeam = (id: string) => teams.find((t) => t.id === id);
  const getPlayer = (id: string) => players.find((p) => p.id === id);

  const filteredMatches = matches.filter((m) =>
    statusFilter === 'all' ? true : m.status === statusFilter
  );

  // Group matches by round / stage
  const grouped = new Map<string, Match[]>();
  for (const m of filteredMatches) {
    const key =
      m.stage === 'league'
        ? `Round ${m.round}`
        : m.stage === 'semi'
          ? 'Semifinals'
          : m.stage === 'final'
            ? 'Final'
            : m.stage === 'third_place'
              ? '3rd Place'
              : 'Friendly / Extra';
    const list = grouped.get(key) ?? [];
    list.push(m);
    grouped.set(key, list);
  }

  const handleCreateCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!homeId || !awayId || homeId === awayId) return;
    const maxRound = matches.reduce((max, m) => Math.max(max, m.round), 0);
    onAddCustomMatch({
      id: uid('match'),
      round: maxRound + 1,
      stage,
      homeTeamId: homeId,
      awayTeamId: awayId,
      status: 'scheduled',
      events: [],
      pitch: customPitch.trim() || 'Pitch 1',
      dayLabel: customDay.trim() || undefined,
      timeLabel: customTime.trim() || undefined,
    });
    setShowAddForm(false);
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="sport-card flex flex-col lg:flex-row lg:items-center justify-between gap-4 rounded-[26px] p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
          {(['all', 'live', 'scheduled', 'finished'] as const).map((st) => {
            const count =
              st === 'all'
                ? matches.length
                : matches.filter((m) => m.status === st).length;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-full px-4 py-1.5 text-xs font-bold capitalize transition ${
                  statusFilter === st
                    ? 'sport-pill-active'
                    : 'bg-white/[0.06] text-slate-300 hover:bg-white/[0.1]'
                }`}
              >
                {st} ({count})
              </button>
            );
          })}
        </div>

        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2.5">
            <label className="flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={doubleRR}
                onChange={(e) => setDoubleRR(e.target.checked)}
                className="rounded border-white/20 bg-black/40 text-[var(--accent)] focus:ring-[var(--accent)]"
              />
              Double Round-Robin
            </label>

            <button
              type="button"
              onClick={() => setShowSchedulePanel((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface-2)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--bg-elevated)] transition"
            >
              <RefreshCw className="h-3.5 w-3.5 text-[var(--accent)]" />
              {matches.length === 0 ? 'Generate Schedule' : 'Configure & Regenerate'}
            </button>

            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-full sport-pill-active px-4 py-2 text-xs font-bold transition"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Match
            </button>
          </div>
        )}
      </div>

      {/* Schedule Configurator */}
      {showSchedulePanel && isAdmin && (
        <div className="sport-card-elevated rounded-[26px] border-[var(--accent-border)] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Clock className="h-4 w-4 text-[var(--accent)]" />
              Schedule Day & Kickoff Times
            </h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Match Day
              </label>
              <input
                type="text"
                value={scheduleDay}
                onChange={(e) => setScheduleDay(e.target.value)}
                placeholder="e.g. Sat, Dec 19"
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-black/40 px-3 py-2.5 text-xs text-white focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                First Kickoff Time
              </label>
              <input
                type="time"
                value={scheduleStartTime}
                onChange={(e) => setScheduleStartTime(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-black/40 px-3 py-2.5 text-xs text-white focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Minutes Between Matches
              </label>
              <input
                type="number"
                min={5}
                max={180}
                value={scheduleInterval}
                onChange={(e) => setScheduleInterval(Number(e.target.value) || 30)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-black/40 px-3 py-2.5 text-xs text-white focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                onGenerateSchedule(doubleRR, {
                  dayLabel: scheduleDay,
                  startTime: scheduleStartTime,
                  intervalMinutes: scheduleInterval,
                });
                setShowSchedulePanel(false);
              }}
              className="w-full rounded-full sport-pill-active px-4 py-2.5 text-xs font-extrabold"
            >
              Generate Matches
            </button>
          </div>
        </div>
      )}

      {/* Add Custom Match Form */}
      {showAddForm && (
        <form
          onSubmit={handleCreateCustom}
          className="sport-card-elevated rounded-[26px] border-[var(--accent-border)] p-5 space-y-4"
        >
          <h3 className="text-sm font-bold text-white">Add Custom Match</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Home Team
              </label>
              <AppSelect
                value={homeId}
                onChange={setHomeId}
                title="Select Home Team"
                className="w-full"
                options={teams.map((t) => ({
                  value: t.id,
                  label: t.name,
                  sublabel: t.shortName,
                  dotColor: t.color,
                }))}
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Away Team
              </label>
              <AppSelect
                value={awayId}
                onChange={setAwayId}
                title="Select Away Team"
                className="w-full"
                options={teams.map((t) => ({
                  value: t.id,
                  label: t.name,
                  sublabel: t.shortName,
                  dotColor: t.color,
                }))}
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Stage
              </label>
              <AppSelect
                value={stage}
                onChange={(val) => setStage(val as MatchStage)}
                title="Select Match Stage"
                className="w-full"
                options={[
                  { value: 'league', label: 'League' },
                  { value: 'semi', label: 'Semifinal' },
                  { value: 'final', label: 'Final' },
                  { value: 'third_place', label: '3rd Place' },
                  { value: 'friendly', label: 'Friendly' },
                ]}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Day (optional)
              </label>
              <input
                type="text"
                value={customDay}
                onChange={(e) => setCustomDay(e.target.value)}
                placeholder="e.g. Sat, Dec 19"
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-black/40 px-3 py-2.5 text-xs text-white focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Kickoff Time
              </label>
              <input
                type="time"
                value={customTime}
                onChange={(e) => setCustomTime(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-black/40 px-3 py-2.5 text-xs text-white focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Pitch
              </label>
              <input
                type="text"
                value={customPitch}
                onChange={(e) => setCustomPitch(e.target.value)}
                placeholder="Pitch 1"
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-black/40 px-3 py-2.5 text-xs text-white focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={homeId === awayId}
              className="w-full rounded-full sport-pill-active px-4 py-2.5 text-xs font-bold disabled:opacity-40"
            >
              Create Match
            </button>
          </div>
          {homeId === awayId && (
            <p className="text-xs text-rose-400">
              Home and away teams must be different.
            </p>
          )}
        </form>
      )}

      {/* Match Groups */}
      {filteredMatches.length === 0 ? (
        <div className="sport-card rounded-[26px] border-dashed py-16 text-center space-y-3">
          <Calendar className="mx-auto h-8 w-8 text-slate-600" />
          <p className="text-sm font-semibold text-slate-300">
            No matches found
          </p>
          <p className="text-xs text-slate-500">
            {isAdmin
              ? `Click "Generate Schedule" to create all round-robin fixtures for your ${teams.length} teams.`
              : 'Fixtures will appear here once the schedule is published.'}
          </p>
        </div>
      ) : (
        Array.from(grouped.entries()).map(([groupTitle, groupMatches]) => (
          <div key={groupTitle} className="space-y-3">
            <h3 className="font-display text-sm font-bold uppercase tracking-widest text-slate-400 px-1">
              {groupTitle}
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {groupMatches.map((match) => {
                const home = getTeam(match.homeTeamId);
                const away = getTeam(match.awayTeamId);
                const { homeScore, awayScore } = getMatchScore(match);
                const events = sortEventsByMinute(match.events);
                const isLive = match.status === 'live';

                return (
                  <button
                    key={match.id}
                    type="button"
                    onClick={() => onSelectMatch(match)}
                    className={`group flex flex-col justify-between rounded-[24px] border p-4 text-left transition ${
                      isLive
                        ? 'border-[var(--accent-border)] bg-[var(--accent-soft)]'
                        : 'sport-card hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-2)]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between text-[11px] mb-3.5 gap-2">
                        <span className="truncate font-semibold text-slate-400">
                          {[match.dayLabel, match.timeLabel, match.pitch ?? 'Main Pitch']
                            .filter(Boolean)
                            .join(' • ')}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                            isLive
                              ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                              : match.status === 'finished'
                                ? 'bg-white/[0.08] text-slate-300'
                                : 'bg-white/[0.05] text-slate-400'
                          }`}
                        >
                          {isLive && (
                            <span className="h-1.5 w-1.5 rounded-full bg-rose-600 animate-pulse" />
                          )}
                          {isLive
                            ? 'Live'
                            : match.status === 'finished'
                              ? 'Full Time'
                              : 'Scheduled'}
                        </span>
                      </div>

                      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
                        <div className="flex flex-col items-center text-center gap-2">
                          <TeamBadge team={home} size="md" />
                          <span className="text-xs font-bold text-white line-clamp-1">
                            {home?.name ?? 'TBD'}
                          </span>
                        </div>

                        <div className="flex flex-col items-center">
                          {match.status === 'scheduled' ? (
                            <span className="rounded-full bg-white/[0.06] border border-[var(--border-subtle)] px-3.5 py-1.5 text-xs font-extrabold text-slate-300">
                              VS
                            </span>
                          ) : (
                            <span className="rounded-full bg-black/45 border border-white/10 px-4 py-1 font-display text-2xl font-extrabold text-white tabular-nums leading-none">
                              {homeScore} : {awayScore}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-col items-center text-center gap-2">
                          <TeamBadge team={away} size="md" />
                          <span className="text-xs font-bold text-white line-clamp-1">
                            {away?.name ?? 'TBD'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Event Summary */}
                    <div className="mt-4 border-t border-[var(--border-subtle)] pt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                      {events.length === 0 ? (
                        <span className="text-slate-500">
                          {isAdmin ? 'Click to log goals & cards' : 'No match events yet'}
                        </span>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {events.slice(0, 4).map((ev) => {
                            const p = getPlayer(ev.playerId);
                            return (
                              <span
                                key={ev.id}
                                className="inline-flex items-center gap-1 rounded-full bg-black/35 px-2 py-0.5 text-[10px]"
                              >
                                {ev.type === 'goal' || ev.type === 'own_goal' ? (
                                  <CircleDot className="h-2.5 w-2.5 text-[var(--accent)]" />
                                ) : (
                                  <Square
                                    className={`h-2.5 w-2.5 ${
                                      ev.type === 'yellow_card'
                                        ? 'fill-amber-400 text-amber-400'
                                        : 'fill-rose-500 text-rose-500'
                                    }`}
                                  />
                                )}
                                <span className="text-slate-200 font-medium">
                                  {p?.name.split(' ').slice(-1)[0] ?? 'Player'}
                                </span>
                                <span className="text-slate-500">
                                  {ev.minute}&apos;
                                </span>
                              </span>
                            );
                          })}
                          {events.length > 4 && (
                            <span className="text-[10px] text-slate-500">
                              +{events.length - 4} more
                            </span>
                          )}
                        </div>
                      )}
                      <span className="font-bold text-[var(--accent)] opacity-0 group-hover:opacity-100 transition">
                        {isAdmin ? 'Manage →' : 'View →'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ))
      )}
    </div>
  );
}
