import { useState } from 'react';
import {
  Camera,
  Check,
  ClipboardList,
  Crown,
  Dices,
  RotateCcw,
  Scale,
  Sparkles,
  Users,
} from 'lucide-react';
import type { Player, Team } from '../types';
import { useI18n } from '../i18n';
import { resizeImageToDataUrl } from '../utils/image';
import { sortPlayersInOrder } from '../utils/tournament';
import { AppSelect } from './AppSelect';
import { PlayerAvatar } from './PlayerAvatar';
import { TeamBadge } from './TeamBadge';

interface DrawTabProps {
  players: Player[];
  teams: Team[];
  teamCount: number;
  isAdmin: boolean;
  currentPlayerId: string | null;
  playerPhones: Record<string, string>;
  playerAvatars: Record<string, string>;
  onChangeTeamCount: (count: number) => void;
  onRunDraw: (mode: 'balanced' | 'random', regenerateMatches: boolean) => void;
  onResetDraw: () => void;
  onUpdatePlayer: (player: Player) => void;
  onUpdateTeam: (team: Team) => void;
  onBulkReplaceNames: (names: string[]) => void;
  onVoteCaptain: (candidatePlayerId: string) => void;
  onCaptainRenameTeam: (teamId: string, name: string, shortName?: string) => void;
}

export function DrawTab({
  players,
  teams,
  teamCount,
  isAdmin,
  currentPlayerId,
  playerPhones,
  playerAvatars,
  onChangeTeamCount,
  onRunDraw,
  onResetDraw,
  onUpdatePlayer,
  onUpdateTeam,
  onBulkReplaceNames,
  onVoteCaptain,
  onCaptainRenameTeam,
}: DrawTabProps) {
  const { t } = useI18n();
  const [drawMode, setDrawMode] = useState<'balanced' | 'random'>('balanced');
  const [regenMatches, setRegenMatches] = useState(true);
  const [isDrawing, setIsDrawing] = useState(false);
  const [subView, setSubView] = useState<'squads' | 'roster'>('squads');
  const [showBulkPaste, setShowBulkPaste] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [captainDraftNames, setCaptainDraftNames] = useState<Record<string, string>>({});

  const handleDrawClick = () => {
    setIsDrawing(true);
    setTimeout(() => {
      onRunDraw(drawMode, regenMatches);
      setIsDrawing(false);
    }, 650);
  };

  const handleApplyBulk = () => {
    const lines = bulkText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return;
    onBulkReplaceNames(lines);
    setShowBulkPaste(false);
    setBulkText('');
  };

  const orderedPlayers = sortPlayersInOrder(players);
  const unassigned = orderedPlayers.filter(
    (p) => !p.teamId || !teams.some((t) => t.id === p.teamId)
  );

  return (
    <div className="space-y-6">
      {/* Draw Control Panel */}
      <div className="sport-card rounded-[26px] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-[var(--accent)]" />
              {isAdmin ? t('drawAndSquads') : t('teamsAndSquads')}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {isAdmin ? t('drawAdminDesc') : t('drawPlayerDesc')}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSubView('squads')}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition ${
                subView === 'squads'
                  ? 'sport-pill-active'
                  : 'bg-white/[0.06] text-slate-300 hover:bg-white/[0.1]'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              {isAdmin ? `${t('drawnTeamsTab')} (${teams.length})` : `${t('teamsTab')} (${teams.length})`}
            </button>
            <button
              type="button"
              onClick={() => setSubView('roster')}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition ${
                subView === 'roster'
                  ? 'sport-pill-active'
                  : 'bg-white/[0.06] text-slate-300 hover:bg-white/[0.1]'
              }`}
            >
              <ClipboardList className="h-3.5 w-3.5" />
              {isAdmin ? t('rosterTab') : `${t('playersTab')} (${players.length})`}
            </button>
          </div>
        </div>

        {isAdmin && (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end border-t border-[var(--border-subtle)] pt-4">
            <div className="md:col-span-3">
              <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Number of Teams
              </label>
              <AppSelect
                value={String(teamCount)}
                onChange={(val) => onChangeTeamCount(Number(val))}
                title="Number of Teams"
                className="w-full"
                options={[
                  { value: '6', label: '6 Teams', sublabel: '5 players each' },
                  { value: '5', label: '5 Teams', sublabel: '6 players each' },
                  { value: '4', label: '4 Teams', sublabel: '7–8 players each' },
                  { value: '3', label: '3 Teams', sublabel: '10 players each' },
                  { value: '2', label: '2 Teams', sublabel: '15 players each' },
                ]}
              />
            </div>

            <div className="md:col-span-4">
              <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Draw Algorithm
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setDrawMode('balanced')}
                  className={`flex items-center justify-center gap-1.5 rounded-full border px-3 py-2.5 text-xs font-bold transition ${
                    drawMode === 'balanced'
                      ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'border-[var(--border-subtle)] bg-black/30 text-slate-400 hover:text-white'
                  }`}
                >
                  <Scale className="h-3.5 w-3.5" />
                  Balanced
                </button>
                <button
                  type="button"
                  onClick={() => setDrawMode('random')}
                  className={`flex items-center justify-center gap-1.5 rounded-full border px-3 py-2.5 text-xs font-bold transition ${
                    drawMode === 'random'
                      ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'border-[var(--border-subtle)] bg-black/30 text-slate-400 hover:text-white'
                  }`}
                >
                  <Dices className="h-3.5 w-3.5" />
                  Pure Random
                </button>
              </div>
            </div>

            <div className="md:col-span-2 flex items-center h-10">
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={regenMatches}
                  onChange={(e) => setRegenMatches(e.target.checked)}
                  className="rounded border-white/20 bg-black/40 text-[var(--accent)]"
                />
                Reset schedule
              </label>
            </div>

            <div className="md:col-span-3 flex items-center gap-2">
              <button
                type="button"
                onClick={handleDrawClick}
                disabled={isDrawing}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-full sport-pill-active px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider disabled:opacity-60 transition"
              >
                <Dices className={`h-4 w-4 ${isDrawing ? 'animate-spin' : ''}`} />
                {isDrawing ? t('drawing') : t('drawTeams')}
              </button>
              <button
                type="button"
                onClick={onResetDraw}
                disabled={isDrawing}
                title="Reset / clear team draw"
                className="inline-flex items-center justify-center gap-1.5 rounded-full border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs font-bold text-rose-400 hover:bg-rose-500/20 disabled:opacity-50 transition"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {t('reset')}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Squads View */}
      {subView === 'squads' ? (
        <div className="space-y-6">
          {unassigned.length > 0 && (
            <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-200 flex items-center justify-between">
              {isAdmin ? (
                <span>
                  <strong>{unassigned.length}</strong> players are currently unassigned. Click{' '}
                  <strong>Draw Teams Now</strong> or assign them manually below.
                </span>
              ) : (
                <span>{t('squadsNotDrawn')}</span>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {teams.map((team) => {
              const squad = players.filter((p) => p.teamId === team.id);
              const isMyTeam = Boolean(
                currentPlayerId && squad.some((p) => p.id === currentPlayerId)
              );
              const isCaptain = Boolean(
                currentPlayerId && team.captainId === currentPlayerId
              );
              const myVote = currentPlayerId
                ? team.captainVotes?.[currentPlayerId]
                : undefined;

              const voteCounts = new Map<string, number>();
              if (team.captainVotes) {
                for (const candId of Object.values(team.captainVotes)) {
                  voteCounts.set(candId, (voteCounts.get(candId) ?? 0) + 1);
                }
              }

              return (
                <div
                  key={team.id}
                  className="sport-card rounded-[24px] overflow-hidden flex flex-col"
                >
                  <div
                    className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-4 py-3.5"
                    style={{
                      background: `linear-gradient(90deg, ${team.color}18 0%, transparent 100%)`,
                    }}
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <TeamBadge team={team} size="md" />
                      {isAdmin ? (
                        <input
                          type="text"
                          value={team.name}
                          onChange={(e) =>
                            onUpdateTeam({
                              ...team,
                              name: e.target.value,
                              shortName:
                                e.target.value
                                  .replace(/[^a-zA-Z0-9]/g, '')
                                  .slice(0, 3)
                                  .toUpperCase() || team.shortName,
                            })
                          }
                          className="w-full bg-transparent text-sm font-bold text-white focus:outline-none focus:underline"
                          title="Click to rename team"
                        />
                      ) : (
                        <span className="truncate text-sm font-bold text-white">
                          {team.name}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] shrink-0">
                      <span className="rounded-md bg-slate-800 px-2 py-0.5 font-semibold text-slate-300">
                        {squad.length}P
                      </span>
                    </div>
                  </div>

                  {/* Captain Rename Bar */}
                  {isCaptain && !isAdmin && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const nextName = (
                          captainDraftNames[team.id] ?? team.name
                        ).trim();
                        if (nextName) {
                          onCaptainRenameTeam(team.id, nextName);
                        }
                      }}
                      className="flex items-center gap-2 border-b border-[var(--border-subtle)] bg-[var(--accent-soft)] px-3.5 py-2"
                    >
                      <Crown className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                      <input
                        type="text"
                        value={captainDraftNames[team.id] ?? team.name}
                        onChange={(e) =>
                          setCaptainDraftNames((prev) => ({
                            ...prev,
                            [team.id]: e.target.value,
                          }))
                        }
                        placeholder={t('renameTeamPlaceholder')}
                        className="flex-1 min-w-0 rounded-full border border-[var(--accent-border)] bg-black/40 px-3 py-1 text-xs font-bold text-white focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="inline-flex items-center gap-1 rounded-full sport-pill-active px-3 py-1 text-[11px] font-extrabold shrink-0"
                      >
                        <Check className="h-3 w-3" />
                        {t('save')}
                      </button>
                    </form>
                  )}

                  {isMyTeam && (
                    <div className="border-b border-[var(--border-subtle)] bg-black/25 px-4 py-1.5 text-[10px] font-semibold text-slate-400">
                      {t('voteCaptainHint')}
                    </div>
                  )}

                  <div className="divide-y divide-[var(--border-subtle)] flex-1">
                    {squad.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-500">
                        {t('noPlayersAssigned')}
                      </div>
                    ) : (
                      squad.map((p) => {
                        const isTeamCaptain = team.captainId === p.id;
                        const votes = voteCounts.get(p.id) ?? 0;
                        const isMyVote = myVote === p.id;
                        return (
                          <div
                            key={p.id}
                            className="flex items-center justify-between gap-2 px-4 py-2 text-xs hover:bg-white/[0.02]"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <PlayerAvatar
                                name={p.name}
                                avatarUrl={playerAvatars[p.id] ?? p.avatarUrl}
                                size="sm"
                              />
                              <div className="min-w-0">
                                <div className="flex items-center gap-2 min-w-0">
                                  <span className="truncate font-medium text-white">
                                    {p.name}
                                  </span>
                                  {isTeamCaptain && (
                                    <span
                                      className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-2 py-0.5 text-[10px] font-extrabold text-amber-300 shrink-0"
                                      title="Elected Team Captain"
                                    >
                                      <Crown className="h-2.5 w-2.5" />
                                      C
                                    </span>
                                  )}
                                </div>
                                {playerPhones[p.id] && (
                                  <div className="truncate text-[10px] text-slate-400 mt-0.5">
                                    {playerPhones[p.id]}
                                  </div>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              {votes > 0 && (
                                <span className="text-[10px] font-bold text-slate-400">
                                  {votes}v
                                </span>
                              )}
                              {isMyTeam && (
                                <button
                                  type="button"
                                  onClick={() => onVoteCaptain(p.id)}
                                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold transition ${
                                    isMyVote
                                      ? 'sport-pill-active'
                                      : 'bg-white/[0.07] text-slate-300 hover:bg-white/[0.14]'
                                  }`}
                                >
                                  {isMyVote ? t('voted') : t('vote')}
                                </button>
                              )}
                              {isAdmin && (
                                <AppSelect
                                  value={p.teamId ?? ''}
                                  onChange={(val) =>
                                    onUpdatePlayer({
                                      ...p,
                                      teamId: val || null,
                                    })
                                  }
                                  title={`Move ${p.name} to Team`}
                                  pill
                                  size="sm"
                                  className="py-1 px-2 text-[10px]"
                                  options={teams.map((t) => ({
                                    value: t.id,
                                    label: t.shortName,
                                    sublabel: t.name,
                                    dotColor: t.color,
                                  }))}
                                />
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* 30-Player Roster Editor */
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-400">
              {isAdmin
                ? `Edit all ${players.length} players inline or paste a list of 30 names at once.`
                : `All ${players.length} registered tournament players.`}
            </p>
            {isAdmin && (
              <button
                type="button"
                onClick={() => setShowBulkPaste((v) => !v)}
                className="rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-700 transition"
              >
                {showBulkPaste ? 'Close Bulk Paste' : 'Bulk Paste 30 Names'}
              </button>
            )}
          </div>

          {showBulkPaste && (
            <div className="rounded-2xl border border-emerald-500/30 bg-slate-900 p-4 space-y-3">
              <label className="block text-xs font-bold text-white">
                Paste player names (one per line, up to 30):
              </label>
              <textarea
                rows={6}
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
                placeholder={'Ahmed\nYoussef\nKarim\n...'}
                className="w-full rounded-xl border border-slate-800 bg-slate-950 p-3 text-xs text-white placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleApplyBulk}
                className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
              >
                Apply Names
              </button>
            </div>
          )}

          {/* Mobile Unified Roster List */}
          <div className="md:hidden sport-card rounded-[26px] overflow-hidden divide-y divide-[var(--border-subtle)]">
            {orderedPlayers.map((p, idx) => {
              const assignedTeam = teams.find((t) => t.id === p.teamId);
              return (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-2.5 px-4 py-3"
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/[0.06] text-[10px] font-extrabold text-slate-400 tabular-nums">
                      {idx + 1}
                    </span>
                    <label
                      className={`relative shrink-0 ${isAdmin ? 'cursor-pointer' : ''}`}
                      title={isAdmin ? 'Upload player photo' : p.name}
                    >
                      <PlayerAvatar
                        name={p.name}
                        avatarUrl={playerAvatars[p.id] ?? p.avatarUrl}
                        size="md"
                        previewable={!isAdmin}
                      />
                      {isAdmin && (
                        <>
                          <span className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-ink)] shadow">
                            <Camera className="h-2.5 w-2.5" />
                          </span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              if (!file) return;
                              const url = await resizeImageToDataUrl(file, 256);
                              onUpdatePlayer({ ...p, avatarUrl: url });
                              e.target.value = '';
                            }}
                          />
                        </>
                      )}
                    </label>
                    <div className="min-w-0 flex-1">
                      {isAdmin ? (
                        <input
                          type="text"
                          value={p.name}
                          onChange={(e) =>
                            onUpdatePlayer({ ...p, name: e.target.value })
                          }
                          className="w-full rounded-lg border border-[var(--border-subtle)] bg-black/35 px-2.5 py-1 text-xs font-bold text-white focus:border-[var(--accent)] focus:outline-none"
                        />
                      ) : (
                        <div className="truncate text-xs font-bold text-white">
                          {p.name}
                        </div>
                      )}
                      {playerPhones[p.id] && (
                        <div className="truncate text-[10px] text-slate-400 mt-0.5">
                          {playerPhones[p.id]}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="shrink-0">
                    {isAdmin ? (
                      <AppSelect
                        value={p.teamId ?? ''}
                        onChange={(val) =>
                          onUpdatePlayer({
                            ...p,
                            teamId: val || null,
                          })
                        }
                        title={`Team for ${p.name}`}
                        pill
                        size="sm"
                        options={[
                          { value: '', label: 'Unassigned' },
                          ...teams.map((t) => ({
                            value: t.id,
                            label: t.shortName,
                            sublabel: t.name,
                            dotColor: t.color,
                          })),
                        ]}
                      />
                    ) : assignedTeam ? (
                      <div className="flex items-center gap-1.5">
                        <TeamBadge team={assignedTeam} size="sm" />
                      </div>
                    ) : (
                      <span className="text-[10px] font-semibold text-slate-500">
                        —
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table for 30-Player Roster */}
          <div className="hidden md:block sport-card rounded-[26px] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] bg-black/25 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    <th className="py-3.5 pl-5 pr-2 w-12">#</th>
                    <th className="py-3.5 px-3">{t('playerWord')}</th>
                    <th className="py-3.5 px-3">Phone</th>
                    <th className="py-3.5 pl-3 pr-5 text-right">{t('teamsTab')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {orderedPlayers.map((p, idx) => {
                    const assignedTeam = teams.find((t) => t.id === p.teamId);
                    return (
                      <tr key={p.id} className="hover:bg-white/[0.03] transition">
                        <td className="py-3 pl-5 pr-2">
                          <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-white/[0.06] text-[11px] font-extrabold text-slate-400 tabular-nums">
                            {idx + 1}
                          </span>
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-2.5">
                            <label
                              className={`relative shrink-0 ${isAdmin ? 'cursor-pointer' : ''}`}
                              title={isAdmin ? 'Upload player photo' : p.name}
                            >
                              <PlayerAvatar
                                name={p.name}
                                avatarUrl={playerAvatars[p.id] ?? p.avatarUrl}
                                size="sm"
                                previewable={!isAdmin}
                              />
                              {isAdmin && (
                                <input
                                  type="file"
                                  accept="image/*"
                                  className="hidden"
                                  onChange={async (e) => {
                                    const file = e.target.files?.[0];
                                    if (!file) return;
                                    const url = await resizeImageToDataUrl(file, 256);
                                    onUpdatePlayer({ ...p, avatarUrl: url });
                                    e.target.value = '';
                                  }}
                                />
                              )}
                            </label>
                            {isAdmin ? (
                              <input
                                type="text"
                                value={p.name}
                                onChange={(e) =>
                                  onUpdatePlayer({ ...p, name: e.target.value })
                                }
                                className="w-full max-w-[240px] rounded-xl border border-[var(--border-subtle)] bg-black/35 px-3 py-1.5 text-xs font-bold text-white focus:border-[var(--accent)] focus:outline-none"
                              />
                            ) : (
                              <span className="font-bold text-white">
                                {p.name}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-xs text-slate-400 tabular-nums">
                          {playerPhones[p.id] ?? '—'}
                        </td>
                        <td className="py-3 pl-3 pr-5 text-right">
                          {isAdmin ? (
                            <AppSelect
                              value={p.teamId ?? ''}
                              onChange={(val) =>
                                onUpdatePlayer({
                                  ...p,
                                  teamId: val || null,
                                })
                              }
                              title={`Team for ${p.name}`}
                              pill
                              size="sm"
                              options={[
                                { value: '', label: 'Unassigned' },
                                ...teams.map((t) => ({
                                  value: t.id,
                                  label: t.name,
                                  sublabel: t.shortName,
                                  dotColor: t.color,
                                })),
                              ]}
                            />
                          ) : assignedTeam ? (
                            <span className="inline-flex items-center gap-2 font-bold text-white text-xs">
                              <TeamBadge team={assignedTeam} size="sm" />
                              {assignedTeam.name}
                            </span>
                          ) : (
                            <span className="text-xs text-slate-500">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
