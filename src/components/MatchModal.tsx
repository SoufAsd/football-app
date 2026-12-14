import { useState } from 'react';
import {
  Clock,
  Minus,
  Play,
  Plus,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import type {
  Match,
  MatchEvent,
  MatchEventType,
  MatchStatus,
  Player,
  Team,
} from '../types';
import { useI18n } from '../i18n';
import {
  getMatchScore,
  sortEventsByMinute,
  uid,
} from '../utils/tournament';
import { AppSelect } from './AppSelect';
import { TeamBadge } from './TeamBadge';

interface MatchModalProps {
  match: Match;
  teams: Team[];
  players: Player[];
  isAdmin: boolean;
  onClose: () => void;
  onUpdateMatch: (updated: Match) => void;
  onDeleteMatch?: (matchId: string) => void;
}

export function MatchModal({
  match,
  teams,
  players,
  isAdmin,
  onClose,
  onUpdateMatch,
  onDeleteMatch,
}: MatchModalProps) {
  const { t } = useI18n();
  const homeTeam = teams.find((t) => t.id === match.homeTeamId);
  const awayTeam = teams.find((t) => t.id === match.awayTeamId);
  const { homeScore, awayScore } = getMatchScore(match);

  const homePlayers = players.filter((p) => p.teamId === match.homeTeamId);
  const awayPlayers = players.filter((p) => p.teamId === match.awayTeamId);

  const [panel, setPanel] = useState<'home' | 'away' | 'timeline'>(
    isAdmin ? 'home' : 'timeline'
  );
  const [homePlayerId, setHomePlayerId] = useState<string>(
    homePlayers[0]?.id ?? ''
  );
  const [homeAssistId, setHomeAssistId] = useState<string>('');
  const [awayPlayerId, setAwayPlayerId] = useState<string>(
    awayPlayers[0]?.id ?? ''
  );
  const [awayAssistId, setAwayAssistId] = useState<string>('');
  const [minute, setMinute] = useState<number>(15);
  const [editingSchedule, setEditingSchedule] = useState(false);

  const activeHomePlayerId = homePlayers.some((p) => p.id === homePlayerId)
    ? homePlayerId
    : homePlayers[0]?.id ?? '';
  const activeAwayPlayerId = awayPlayers.some((p) => p.id === awayPlayerId)
    ? awayPlayerId
    : awayPlayers[0]?.id ?? '';

  const setStatus = (status: MatchStatus) => {
    onUpdateMatch({ ...match, status });
  };

  // Add an event WITHOUT changing match.status automatically (admin starts Live manually)
  const addTeamEvent = (
    teamId: string,
    type: MatchEventType,
    playerId: string,
    assistPlayerId?: string
  ) => {
    if (!playerId) return;
    const newEvent: MatchEvent = {
      id: uid('ev'),
      type,
      minute: Math.max(1, Math.min(130, Number(minute) || 1)),
      teamId,
      playerId,
      assistPlayerId:
        type === 'goal' && assistPlayerId && assistPlayerId !== playerId
          ? assistPlayerId
          : undefined,
    };
    onUpdateMatch({
      ...match,
      events: sortEventsByMinute([...match.events, newEvent]),
    });
    if (teamId === match.homeTeamId) setHomeAssistId('');
    if (teamId === match.awayTeamId) setAwayAssistId('');
  };

  // Remove the most recent event of a given type for a team
  const removeLastTeamEvent = (teamId: string, type: MatchEventType) => {
    const idx = [...match.events]
      .reverse()
      .findIndex((ev) => ev.teamId === teamId && ev.type === type);
    if (idx === -1) return;
    const actualIndex = match.events.length - 1 - idx;
    onUpdateMatch({
      ...match,
      events: match.events.filter((_, i) => i !== actualIndex),
    });
  };

  const handleDeleteEvent = (eventId: string) => {
    onUpdateMatch({
      ...match,
      events: match.events.filter((ev) => ev.id !== eventId),
    });
  };

  const countForTeam = (teamId: string, type: MatchEventType) =>
    match.events.filter((ev) => ev.teamId === teamId && ev.type === type).length;

  const sortedEvents = sortEventsByMinute(match.events);
  const getPlayerName = (id: string) =>
    players.find((p) => p.id === id)?.name ?? 'Unknown Player';

  const isHomePanel = panel === 'home';
  const activeTeam = isHomePanel ? homeTeam : awayTeam;
  const activeTeamId = isHomePanel ? match.homeTeamId : match.awayTeamId;
  const activeTeamPlayers = isHomePanel ? homePlayers : awayPlayers;
  const activePlayerId = isHomePanel ? activeHomePlayerId : activeAwayPlayerId;
  const setActivePlayerId = isHomePanel ? setHomePlayerId : setAwayPlayerId;
  const activeAssistId = isHomePanel ? homeAssistId : awayAssistId;
  const setActiveAssistId = isHomePanel ? setHomeAssistId : setAwayAssistId;

  const goalsCount = countForTeam(activeTeamId, 'goal');
  const yellowsCount = countForTeam(activeTeamId, 'yellow_card');
  const redsCount = countForTeam(activeTeamId, 'red_card');

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 sm:p-4 backdrop-blur-md">
      <div className="sport-card-elevated relative flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-[28px] sm:rounded-[28px] shadow-2xl">
        {/* Compact Header */}
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-black/35 px-4 py-3">
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400 min-w-0">
            <Trophy className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
            <span className="truncate">
              {match.stage === 'league'
                ? `Round ${match.round}`
                : match.stage.replace('_', ' ')}
              {match.dayLabel ? ` • ${match.dayLabel}` : ''}
              {match.timeLabel ? ` • ${match.timeLabel}` : ''}
              {match.pitch ? ` • ${match.pitch}` : ''}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {isAdmin && (
              <button
                type="button"
                onClick={() => setEditingSchedule((v) => !v)}
                className={`rounded-full px-2.5 py-1 text-[10px] font-bold transition ${
                  editingSchedule
                    ? 'sport-pill-active'
                    : 'bg-white/[0.06] text-slate-300 hover:bg-white/[0.12]'
                }`}
              >
                {t('dayTimeBtn')}
              </button>
            )}
            {isAdmin && onDeleteMatch && (
              <button
                type="button"
                onClick={() => {
                  onDeleteMatch(match.id);
                  onClose();
                }}
                className="rounded-full p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-400 transition"
                title="Delete match"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-full p-1.5 text-slate-400 hover:bg-white/[0.08] hover:text-white transition"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Optional Inline Schedule Editor */}
        {isAdmin && editingSchedule && (
          <div className="border-b border-[var(--border-subtle)] bg-black/30 px-4 py-3 grid grid-cols-3 gap-2">
            <input
              type="text"
              value={match.dayLabel ?? ''}
              onChange={(e) =>
                onUpdateMatch({
                  ...match,
                  dayLabel: e.target.value || undefined,
                })
              }
              placeholder="Day (e.g. Sat, Dec 19)"
              className="rounded-xl border border-[var(--border-subtle)] bg-black/40 px-2.5 py-1.5 text-xs text-white focus:border-[var(--accent)] focus:outline-none"
            />
            <input
              type="time"
              value={match.timeLabel ?? ''}
              onChange={(e) =>
                onUpdateMatch({
                  ...match,
                  timeLabel: e.target.value || undefined,
                })
              }
              className="rounded-xl border border-[var(--border-subtle)] bg-black/40 px-2.5 py-1.5 text-xs text-white focus:border-[var(--accent)] focus:outline-none"
            />
            <input
              type="text"
              value={match.pitch ?? ''}
              onChange={(e) =>
                onUpdateMatch({
                  ...match,
                  pitch: e.target.value || undefined,
                })
              }
              placeholder="Pitch"
              className="rounded-xl border border-[var(--border-subtle)] bg-black/40 px-2.5 py-1.5 text-xs text-white focus:border-[var(--accent)] focus:outline-none"
            />
          </div>
        )}

        {/* Compact Scoreboard + Status */}
        <div className="border-b border-[var(--border-subtle)] bg-black/25 px-4 py-3.5 space-y-3">
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
            <div className="flex items-center justify-end gap-2 min-w-0">
              <span className="truncate font-bold text-white text-xs sm:text-sm text-right">
                {homeTeam?.name ?? 'Home'}
              </span>
              <TeamBadge team={homeTeam} size="md" />
            </div>

            <div className="flex items-center gap-2.5 rounded-full border border-[var(--border-subtle)] bg-black/50 px-4 py-1.5 font-display text-2xl sm:text-3xl font-extrabold tabular-nums text-white leading-none">
              <span>{homeScore}</span>
              <span className="text-slate-600 text-lg">:</span>
              <span>{awayScore}</span>
            </div>

            <div className="flex items-center gap-2 min-w-0">
              <TeamBadge team={awayTeam} size="md" />
              <span className="truncate font-bold text-white text-xs sm:text-sm">
                {awayTeam?.name ?? 'Away'}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-1.5">
            {isAdmin ? (
              (['scheduled', 'live', 'finished'] as MatchStatus[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatus(st)}
                  className={`rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-wider transition ${
                    match.status === st
                      ? st === 'live'
                        ? 'sport-pill-active'
                        : st === 'finished'
                          ? 'bg-slate-200 text-slate-950'
                          : 'bg-sky-500 text-slate-950'
                      : 'bg-white/[0.06] text-slate-400 hover:bg-white/[0.1] hover:text-slate-200'
                  }`}
                >
                  {st === 'live' ? (
                    <span className="inline-flex items-center gap-1">
                      <Play className="h-2.5 w-2.5 fill-current" /> Live
                    </span>
                  ) : st === 'finished' ? (
                    'Full Time'
                  ) : (
                    'Scheduled'
                  )}
                </button>
              ))
            ) : (
              <span
                className={`rounded-full px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                  match.status === 'live'
                    ? 'sport-pill-active'
                    : match.status === 'finished'
                      ? 'bg-slate-200 text-slate-950'
                      : 'bg-sky-500 text-slate-950'
                }`}
              >
                {match.status === 'live'
                  ? '● Live'
                  : match.status === 'finished'
                    ? 'Full Time'
                    : 'Scheduled'}
              </span>
            )}
          </div>
        </div>

        {/* One-Screen Segmented Switcher */}
        {isAdmin && (
          <div className="px-4 pt-3">
            <div className="grid grid-cols-3 gap-1 rounded-full bg-black/40 p-1 border border-[var(--border-subtle)]">
              <button
                type="button"
                onClick={() => setPanel('home')}
                className={`truncate rounded-full py-1.5 px-2 text-xs font-bold transition ${
                  panel === 'home'
                    ? 'sport-pill-active'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {homeTeam?.shortName ?? 'Home'} ({homeScore})
              </button>
              <button
                type="button"
                onClick={() => setPanel('away')}
                className={`truncate rounded-full py-1.5 px-2 text-xs font-bold transition ${
                  panel === 'away'
                    ? 'sport-pill-active'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {awayTeam?.shortName ?? 'Away'} ({awayScore})
              </button>
              <button
                type="button"
                onClick={() => setPanel('timeline')}
                className={`truncate rounded-full py-1.5 px-2 text-xs font-bold transition ${
                  panel === 'timeline'
                    ? 'sport-pill-active'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {t('timeline')} ({sortedEvents.length})
              </button>
            </div>
          </div>
        )}

        {/* Single-Screen Body */}
        <div className="p-4 flex-1 overflow-y-auto">
          {panel !== 'timeline' && isAdmin ? (
            <div className="space-y-3">
              {/* Player + Assist + Minute Row */}
              <div className="grid grid-cols-12 gap-2">
                <div className="col-span-5">
                  <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {activeTeam?.shortName ?? t('playerWord')}
                  </label>
                  <AppSelect
                    value={activePlayerId}
                    onChange={setActivePlayerId}
                    title={`Select ${activeTeam?.name ?? 'Team'} Player`}
                    size="sm"
                    className="w-full py-2"
                    disabled={activeTeamPlayers.length === 0}
                    placeholder="No players"
                    options={activeTeamPlayers.map((p) => ({
                      value: p.id,
                      label: p.name,
                    }))}
                  />
                </div>

                <div className="col-span-5">
                  <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {t('assistOpt')}
                  </label>
                  <AppSelect
                    value={activeAssistId}
                    onChange={setActiveAssistId}
                    title="Select Assist Player"
                    size="sm"
                    className="w-full py-2"
                    disabled={activeTeamPlayers.length === 0}
                    options={[
                      { value: '', label: 'None' },
                      ...activeTeamPlayers
                        .filter((p) => p.id !== activePlayerId)
                        .map((p) => ({
                          value: p.id,
                          label: p.name,
                        })),
                    ]}
                  />
                </div>

                <div className="col-span-2">
                  <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {t('minShort')}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={130}
                    value={minute}
                    onChange={(e) => setMinute(Number(e.target.value))}
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-black/40 px-2 py-2 text-center text-xs font-bold text-white focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>
              </div>

              {/* 3 Compact - / + Action Rows */}
              <div className="space-y-2">
                <div className="flex items-center justify-between rounded-2xl bg-black/35 px-3.5 py-2.5 border border-[var(--border-subtle)]">
                  <span className="text-xs font-extrabold text-white">
                    Goals ({goalsCount})
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={goalsCount === 0}
                      onClick={() => removeLastTeamEvent(activeTeamId, 'goal')}
                      className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.08] text-slate-200 hover:bg-rose-500/25 hover:text-rose-300 disabled:opacity-30 transition"
                      title="Remove last goal"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={!activePlayerId}
                      onClick={() =>
                        addTeamEvent(
                          activeTeamId,
                          'goal',
                          activePlayerId,
                          activeAssistId
                        )
                      }
                      className="inline-flex h-9 items-center gap-1.5 rounded-full sport-pill-active px-4 text-xs font-extrabold disabled:opacity-40 transition"
                    >
                      <Plus className="h-4 w-4" />
                      {t('goalBtn')}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-2xl bg-black/35 px-3.5 py-2.5 border border-[var(--border-subtle)]">
                  <span className="inline-flex items-center gap-2 text-xs font-extrabold text-amber-300">
                    <span className="h-3.5 w-2.5 rounded-[2px] bg-amber-400" />
                    Yellow Cards ({yellowsCount})
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={yellowsCount === 0}
                      onClick={() =>
                        removeLastTeamEvent(activeTeamId, 'yellow_card')
                      }
                      className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.08] text-slate-200 hover:bg-rose-500/25 hover:text-rose-300 disabled:opacity-30 transition"
                      title="Remove last yellow card"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={!activePlayerId}
                      onClick={() =>
                        addTeamEvent(activeTeamId, 'yellow_card', activePlayerId)
                      }
                      className="inline-flex h-9 items-center gap-1.5 rounded-full bg-amber-400/20 border border-amber-400/40 px-4 text-xs font-extrabold text-amber-300 hover:bg-amber-400/30 disabled:opacity-40 transition"
                    >
                      <Plus className="h-4 w-4" />
                      {t('yellowBtn')}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-2xl bg-black/35 px-3.5 py-2.5 border border-[var(--border-subtle)]">
                  <span className="inline-flex items-center gap-2 text-xs font-extrabold text-rose-400">
                    <span className="h-3.5 w-2.5 rounded-[2px] bg-rose-500" />
                    Red Cards ({redsCount})
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={redsCount === 0}
                      onClick={() =>
                        removeLastTeamEvent(activeTeamId, 'red_card')
                      }
                      className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.08] text-slate-200 hover:bg-rose-500/25 hover:text-rose-300 disabled:opacity-30 transition"
                      title="Remove last red card"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={!activePlayerId}
                      onClick={() =>
                        addTeamEvent(activeTeamId, 'red_card', activePlayerId)
                      }
                      className="inline-flex h-9 items-center gap-1.5 rounded-full bg-rose-500/20 border border-rose-500/40 px-4 text-xs font-extrabold text-rose-300 hover:bg-rose-500/30 disabled:opacity-40 transition"
                    >
                      <Plus className="h-4 w-4" />
                      {t('redBtn')}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              {sortedEvents.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[var(--border-subtle)] py-10 text-center text-xs text-slate-500">
                  {t('noEventsLogged')}
                </div>
              ) : (
                <div className="divide-y divide-[var(--border-subtle)] rounded-2xl border border-[var(--border-subtle)] bg-black/30">
                  {sortedEvents.map((ev) => {
                    const isHome = ev.teamId === match.homeTeamId;
                    const evTeam = isHome ? homeTeam : awayTeam;
                    return (
                      <div
                        key={ev.id}
                        className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="inline-flex w-9 shrink-0 items-center justify-center gap-0.5 rounded-full bg-white/[0.06] px-1.5 py-1 font-mono text-[10px] font-bold text-slate-300">
                            <Clock className="h-2.5 w-2.5 text-slate-500" />
                            {ev.minute}&apos;
                          </span>
                          {ev.type === 'goal' && (
                            <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--accent)]">
                              GOAL
                            </span>
                          )}
                          {ev.type === 'own_goal' && (
                            <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold text-slate-300">
                              OG
                            </span>
                          )}
                          {ev.type === 'yellow_card' && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/15 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                              <span className="h-2 w-1.5 rounded-[2px] bg-amber-400" />
                              YC
                            </span>
                          )}
                          {ev.type === 'red_card' && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold text-rose-400">
                              <span className="h-2 w-1.5 rounded-[2px] bg-rose-500" />
                              RC
                            </span>
                          )}
                          <div className="min-w-0">
                            <div className="truncate font-semibold text-white">
                              {getPlayerName(ev.playerId)}{' '}
                              <span className="font-normal text-slate-400">
                                ({evTeam?.shortName})
                              </span>
                            </div>
                            {ev.assistPlayerId && (
                              <div className="truncate text-[10px] text-slate-400">
                                Assist: {getPlayerName(ev.assistPlayerId)}
                              </div>
                            )}
                          </div>
                        </div>

                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => handleDeleteEvent(ev.id)}
                            className="rounded-full p-1.5 text-slate-500 hover:bg-rose-500/15 hover:text-rose-400 transition"
                            title="Remove event"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
