import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Download,
  Plus,
  PlusCircle,
  RefreshCw,
  RotateCcw,
  Settings,
  Shield,
  Trash2,
  Upload,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import { useI18n } from '../i18n';
import type {
  AdminUserRecord,
  AuthUser,
  Player,
  Team,
  TournamentSettings,
  UserRole,
  UserStatus,
} from '../types';
import { uid } from '../utils/tournament';
import { AppSelect } from './AppSelect';
import { TeamBadge } from './TeamBadge';

interface AdminTabProps {
  currentUser: AuthUser;
  teams: Team[];
  players: Player[];
  settings: TournamentSettings;
  onUpdateSettings: (settings: TournamentSettings) => void;
  onAddTeam: (team: Team) => void;
  onUpdateTeam: (team: Team) => void;
  onDeleteTeam: (teamId: string) => void;
  onNewTournament: () => void;
  onLoadSample: () => void;
  onExportJson: () => void;
  onImportJson: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onUsersChanged: () => void;
  onToast: (msg: string) => void;
}

export function AdminTab({
  currentUser,
  teams,
  players,
  settings,
  onUpdateSettings,
  onAddTeam,
  onUpdateTeam,
  onDeleteTeam,
  onNewTournament,
  onLoadSample,
  onExportJson,
  onImportJson,
  onUsersChanged,
  onToast,
}: AdminTabProps) {
  const { t } = useI18n();
  const [section, setSection] = useState<'users' | 'teams' | 'settings'>('users');
  const [users, setUsers] = useState<AdminUserRecord[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);

  // New team form
  const [newTeamName, setNewTeamName] = useState('');
  const [newTeamShort, setNewTeamShort] = useState('');
  const [newTeamColor, setNewTeamColor] = useState('#10b981');

  const fetchUsers = useCallback(async () => {
    setLoadingUsers(true);
    try {
      const res = await api.listUsers();
      setUsers(res.users);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to load users');
    } finally {
      setLoadingUsers(false);
    }
  }, [onToast]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleUpdateUser = async (
    id: string,
    payload: {
      status?: UserStatus;
      role?: UserRole;
      playerId?: string | null;
    },
    successMsg: string
  ) => {
    setBusyUserId(id);
    try {
      const res = await api.updateUser(id, payload);
      setUsers((prev) => prev.map((u) => (u.id === id ? res.user : u)));
      onUsersChanged();
      onToast(successMsg);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to update user');
    } finally {
      setBusyUserId(null);
    }
  };

  const handleDeleteUser = async (user: AdminUserRecord) => {
    setBusyUserId(user.id);
    try {
      await api.deleteUser(user.id);
      setUsers((prev) => prev.filter((u) => u.id !== user.id));
      onToast(`Removed @${user.username}`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to delete user');
    } finally {
      setBusyUserId(null);
    }
  };

  const handleCreateTeam = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newTeamName.trim();
    if (!cleanName) return;
    const shortName =
      newTeamShort.trim().toUpperCase().slice(0, 3) ||
      cleanName
        .replace(/[^a-zA-Z0-9]/g, '')
        .slice(0, 3)
        .toUpperCase() ||
      'TM';

    onAddTeam({
      id: uid('team'),
      name: cleanName,
      shortName,
      color: newTeamColor,
    });
    setNewTeamName('');
    setNewTeamShort('');
    onToast(`Team "${cleanName}" created`);
  };

  const pendingUsers = users.filter((u) => u.status === 'pending');

  return (
    <div className="space-y-6">
      {/* Admin Header & Sub-Navigation */}
      <div className="sport-card rounded-[26px] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
            <Shield className="h-5 w-5 text-[var(--accent)]" />
            {t('adminCenter')}
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            {t('adminSubtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSection('users')}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition ${
              section === 'users'
                ? 'sport-pill-active'
                : 'bg-white/[0.06] text-slate-300 hover:bg-white/[0.1]'
            }`}
          >
            <UserCheck className="h-3.5 w-3.5" />
            {t('usersApprovals')}
            {pendingUsers.length > 0 && (
              <span className="ml-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1.5 text-[10px] font-black text-white">
                {pendingUsers.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setSection('teams')}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition ${
              section === 'teams'
                ? 'sport-pill-active'
                : 'bg-white/[0.06] text-slate-300 hover:bg-white/[0.1]'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            {t('teamsTab')} ({teams.length})
          </button>

          <button
            type="button"
            onClick={() => setSection('settings')}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition ${
              section === 'settings'
                ? 'sport-pill-active'
                : 'bg-white/[0.06] text-slate-300 hover:bg-white/[0.1]'
            }`}
          >
            <Settings className="h-3.5 w-3.5" />
            {t('settingsTab')}
          </button>
        </div>
      </div>

      {/* SECTION 1: USERS & APPROVALS */}
      {section === 'users' && (
        <div className="space-y-5">
          {/* Pending Approvals Queue */}
          {pendingUsers.length > 0 && (
            <div className="rounded-[26px] border border-[var(--accent-border)] bg-[var(--accent-soft)] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-[var(--accent)] flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-rose-500 animate-pulse" />
                  Pending Account Approvals ({pendingUsers.length})
                </h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {pendingUsers.map((u) => (
                  <div
                    key={u.id}
                    className="sport-card rounded-2xl p-4 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold text-white">
                        {u.displayName}
                      </div>
                      <div className="truncate text-xs text-slate-300">
                        {u.phone ? u.phone : 'No phone added yet'}
                      </div>
                      <div className="truncate text-[11px] text-slate-400">
                        {u.email ?? `@${u.username}`} •{' '}
                        {new Date(u.createdAt).toLocaleDateString()}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={busyUserId === u.id}
                        onClick={() =>
                          handleUpdateUser(
                            u.id,
                            { status: 'approved' },
                            `Approved @${u.username}`
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-full sport-pill-active px-3 py-1.5 text-xs font-bold disabled:opacity-50"
                      >
                        <Check className="h-3.5 w-3.5" />
                        {t('approve')}
                      </button>
                      <button
                        type="button"
                        disabled={busyUserId === u.id}
                        onClick={() =>
                          handleUpdateUser(
                            u.id,
                            { status: 'rejected' },
                            `Declined @${u.username}`
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-full bg-rose-500/20 px-3 py-1.5 text-xs font-bold text-rose-300 hover:bg-rose-500/30 disabled:opacity-50"
                      >
                        <X className="h-3.5 w-3.5" />
                        {t('decline')}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* All Registered Users */}
          <div className="sport-card rounded-[26px] overflow-hidden">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-4">
              <div>
                <h3 className="text-sm font-bold text-white">
                  {t('allAccounts')} ({users.length})
                </h3>
                <p className="text-[11px] text-slate-400">
                  Manage access status, admin privileges, and player profile links.
                </p>
              </div>
              <button
                type="button"
                onClick={fetchUsers}
                disabled={loadingUsers}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.06] px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-white/[0.1] transition"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loadingUsers ? 'animate-spin' : ''}`}
                />
                {t('refresh')}
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] bg-black/25 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    <th className="py-3 pl-5 pr-2">User</th>
                    <th className="py-3 px-2">Status</th>
                    <th className="py-3 px-2">Role</th>
                    <th className="py-3 px-2">Linked Player</th>
                    <th className="py-3 pl-2 pr-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {users.map((u) => {
                    const isSelf = u.id === currentUser.id;
                    return (
                      <tr key={u.id} className="hover:bg-white/[0.02]">
                        <td className="py-3 pl-5 pr-2">
                          <div className="font-bold text-white">
                            {u.displayName}
                            {isSelf && (
                              <span className="ml-1.5 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] text-[var(--accent)]">
                                You
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {u.email ?? `@${u.username}`}
                            {u.phone && (
                              <span className="ml-1.5 text-slate-200 font-semibold">
                                • {u.phone}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-2">
                          <AppSelect
                            disabled={isSelf || busyUserId === u.id}
                            value={u.status}
                            onChange={(val) =>
                              handleUpdateUser(
                                u.id,
                                { status: val as UserStatus },
                                `Updated @${u.username} status`
                              )
                            }
                            title={`Status for ${u.displayName}`}
                            pill
                            size="sm"
                            options={[
                              { value: 'approved', label: 'Approved', dotColor: '#b8ff1a' },
                              { value: 'pending', label: 'Pending', dotColor: '#fbbf24' },
                              { value: 'rejected', label: 'Declined', dotColor: '#f43f5e' },
                            ]}
                          />
                        </td>
                        <td className="py-3 px-2">
                          <AppSelect
                            disabled={isSelf || busyUserId === u.id}
                            value={u.role}
                            onChange={(val) =>
                              handleUpdateUser(
                                u.id,
                                { role: val as UserRole },
                                `Updated @${u.username} role`
                              )
                            }
                            title={`Role for ${u.displayName}`}
                            pill
                            size="sm"
                            options={[
                              { value: 'player', label: 'Player' },
                              { value: 'admin', label: 'Admin' },
                            ]}
                          />
                        </td>
                        <td className="py-3 px-2">
                          <AppSelect
                            disabled={busyUserId === u.id}
                            value={u.playerId ?? ''}
                            onChange={(val) =>
                              handleUpdateUser(
                                u.id,
                                { playerId: val || null },
                                `Updated player link for @${u.username}`
                              )
                            }
                            title={`Link Player for ${u.displayName}`}
                            pill
                            size="sm"
                            className="max-w-[175px]"
                            options={[
                              { value: '', label: 'Not linked' },
                              ...players.map((p) => ({
                                value: p.id,
                                label: p.name,
                              })),
                            ]}
                          />
                        </td>
                        <td className="py-3 pl-2 pr-5 text-right">
                          {!isSelf && (
                            <button
                              type="button"
                              disabled={busyUserId === u.id}
                              onClick={() => handleDeleteUser(u)}
                              className="inline-flex items-center justify-center rounded-full p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-400 transition"
                              title="Delete account"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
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

      {/* SECTION 2: TEAMS MANAGER */}
      {section === 'teams' && (
        <div className="space-y-5">
          {/* Add Team Form */}
          <form
            onSubmit={handleCreateTeam}
            className="sport-card rounded-[26px] p-5 space-y-4"
          >
            <h3 className="text-sm font-bold text-white">Create New Team</h3>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div className="sm:col-span-5">
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Team Name
                </label>
                <input
                  type="text"
                  required
                  value={newTeamName}
                  onChange={(e) => setNewTeamName(e.target.value)}
                  placeholder="e.g. Atlas Lions"
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-black/40 px-3.5 py-2 text-xs text-white focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Code (3)
                </label>
                <input
                  type="text"
                  maxLength={3}
                  value={newTeamShort}
                  onChange={(e) => setNewTeamShort(e.target.value.toUpperCase())}
                  placeholder="ATL"
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-black/40 px-3.5 py-2 text-xs uppercase text-white focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Color
                </label>
                <input
                  type="color"
                  value={newTeamColor}
                  onChange={(e) => setNewTeamColor(e.target.value)}
                  className="h-9 w-full cursor-pointer rounded-xl border border-[var(--border-subtle)] bg-black/40 p-1"
                />
              </div>
              <div className="sm:col-span-3">
                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-full sport-pill-active px-4 py-2.5 text-xs font-bold"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Team
                </button>
              </div>
            </div>
          </form>

          {/* Existing Teams Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {teams.map((team) => {
              const squadCount = players.filter((p) => p.teamId === team.id).length;
              return (
                <div
                  key={team.id}
                  className="sport-card rounded-[24px] p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <TeamBadge team={team} size="md" />
                      <div>
                        <div className="text-xs font-bold text-white">
                          {team.name}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {squadCount} players assigned
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteTeam(team.id);
                        onToast(`Removed team "${team.name}"`);
                      }}
                      className="rounded-full p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-400 transition"
                      title="Delete team"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-[1fr_72px_44px] gap-2">
                    <input
                      type="text"
                      value={team.name}
                      onChange={(e) =>
                        onUpdateTeam({ ...team, name: e.target.value })
                      }
                      className="rounded-xl border border-[var(--border-subtle)] bg-black/40 px-3 py-1.5 text-xs text-white focus:border-[var(--accent)] focus:outline-none"
                    />
                    <input
                      type="text"
                      maxLength={3}
                      value={team.shortName}
                      onChange={(e) =>
                        onUpdateTeam({
                          ...team,
                          shortName: e.target.value.toUpperCase(),
                        })
                      }
                      className="rounded-xl border border-[var(--border-subtle)] bg-black/40 px-2.5 py-1.5 text-center text-xs font-bold uppercase text-white focus:border-[var(--accent)] focus:outline-none"
                    />
                    <input
                      type="color"
                      value={team.color}
                      onChange={(e) =>
                        onUpdateTeam({ ...team, color: e.target.value })
                      }
                      className="h-8 w-full cursor-pointer rounded-xl border border-[var(--border-subtle)] bg-black/40 p-0.5"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SECTION 3: APP & TOURNAMENT SETTINGS */}
      {section === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 sport-card rounded-[26px] p-5 space-y-4">
            <h3 className="text-sm font-bold text-white">
              Tournament Rules & Scoring
            </h3>

            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Tournament Name
              </label>
              <input
                type="text"
                value={settings.name}
                onChange={(e) =>
                  onUpdateSettings({ ...settings, name: e.target.value })
                }
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-black/40 px-3.5 py-2.5 text-sm text-white focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Win Pts
                </label>
                <input
                  type="number"
                  min={0}
                  max={10}
                  value={settings.pointsWin}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      pointsWin: Number(e.target.value) || 0,
                    })
                  }
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-black/40 px-3 py-2 text-sm font-bold text-white focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Draw Pts
                </label>
                <input
                  type="number"
                  min={0}
                  max={10}
                  value={settings.pointsDraw}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      pointsDraw: Number(e.target.value) || 0,
                    })
                  }
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-black/40 px-3 py-2 text-sm font-bold text-white focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Loss Pts
                </label>
                <input
                  type="number"
                  min={0}
                  max={10}
                  value={settings.pointsLoss}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      pointsLoss: Number(e.target.value) || 0,
                    })
                  }
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-black/40 px-3 py-2 text-sm font-bold text-white focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
            </div>

            <label className="flex items-center gap-2.5 text-xs text-slate-300 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={settings.doubleRoundRobin}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    doubleRoundRobin: e.target.checked,
                  })
                }
                className="rounded border-white/20 bg-black/40 text-[var(--accent)]"
              />
              Default to Double Round-Robin (home & away)
            </label>
          </div>

          <div className="lg:col-span-5 sport-card rounded-[26px] p-5 space-y-3">
            <h3 className="text-sm font-bold text-white">
              Database & Backup Actions
            </h3>
            <p className="text-xs text-slate-400">
              All changes are automatically persisted to the SQLite database (`server/data/tournament.db`).
            </p>

            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={onNewTournament}
                className="flex w-full items-center gap-2.5 rounded-2xl border border-[var(--accent-border)] bg-[var(--accent-soft)] px-4 py-3 text-xs font-bold text-[var(--accent)] hover:opacity-90 transition"
              >
                <PlusCircle className="h-4 w-4" />
                New 30-Player Tournament Setup
              </button>

              <button
                type="button"
                onClick={onLoadSample}
                className="flex w-full items-center gap-2.5 rounded-2xl border border-[var(--border-subtle)] bg-black/30 px-4 py-3 text-xs font-semibold text-slate-200 hover:bg-white/[0.06] transition"
              >
                <RotateCcw className="h-4 w-4 text-slate-400" />
                Load Sample 30-Player Data
              </button>

              <button
                type="button"
                onClick={onExportJson}
                className="flex w-full items-center gap-2.5 rounded-2xl border border-[var(--border-subtle)] bg-black/30 px-4 py-3 text-xs font-semibold text-slate-200 hover:bg-white/[0.06] transition"
              >
                <Download className="h-4 w-4 text-slate-400" />
                Export Full Backup (JSON)
              </button>

              <label className="flex w-full cursor-pointer items-center gap-2.5 rounded-2xl border border-[var(--border-subtle)] bg-black/30 px-4 py-3 text-xs font-semibold text-slate-200 hover:bg-white/[0.06] transition">
                <Upload className="h-4 w-4 text-slate-400" />
                Import Backup (JSON)
                <input
                  type="file"
                  accept="application/json"
                  onChange={onImportJson}
                  className="hidden"
                />
              </label>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
