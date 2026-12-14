import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Award,
  Calendar,
  Camera,
  ChevronDown,
  Clock,
  Download,
  LayoutDashboard,
  LogOut,
  Moon,
  Palette,
  Phone,
  PlusCircle,
  RefreshCw,
  RotateCcw,
  Shield,
  Sparkles,
  Sun,
  Trophy,
  Upload,
  User as UserIcon,
  X,
} from 'lucide-react';
import { api } from './api/client';
import { useI18n, type Lang } from './i18n';
import { AccountModal } from './components/AccountModal';
import { AdminTab } from './components/AdminTab';
import { AuthScreen } from './components/AuthScreen';
import { DrawTab } from './components/DrawTab';
import { MatchModal } from './components/MatchModal';
import { MatchesTab } from './components/MatchesTab';
import { OverviewTab } from './components/OverviewTab';
import { PitchBackdrop } from './components/PitchBackdrop';
import { StandingsTab } from './components/StandingsTab';
import { StatsTab } from './components/StatsTab';
import {
  createEmptyTournament,
  createSampleTournament,
} from './data/seedData';
import type {
  AuthUser,
  Match,
  Player,
  Team,
  TournamentState,
} from './types';
import {
  computePlayerStats,
  computeStandings,
  createTeamsForCount,
  drawTeamsBalanced,
  drawTeamsRandom,
  generateRoundRobinMatches,
  uid,
} from './utils/tournament';
import { normalizeMoroccanPhone } from './utils/phone';
import { resizeImageToDataUrl } from './utils/image';
import { PlayerAvatar } from './components/PlayerAvatar';

type TabId = 'overview' | 'standings' | 'matches' | 'draw' | 'stats' | 'admin';
type ThemeId = 'dark' | 'light';

export function App() {
  const { lang, setLang, t } = useI18n();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [state, setState] = useState<TournamentState | null>(null);
  const [joinedCount, setJoinedCount] = useState<number>(0);
  const [playerPhones, setPlayerPhones] = useState<Record<string, string>>({});
  const [playerAvatars, setPlayerAvatars] = useState<Record<string, string>>({});
  const [activeTab, setActiveTab] = useState<TabId>('overview');
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);
  const [accountOpen, setAccountOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [theme, setTheme] = useState<ThemeId>(() => {
    const saved = localStorage.getItem('pm_theme');
    return saved === 'dark' ? 'dark' : 'light';
  });
  const menuRef = useRef<HTMLDivElement>(null);
  const mobileSheetRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('pm_theme', theme);
  }, [theme]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3200);
  }, []);

  const loadTournament = useCallback(async () => {
    try {
      const res = await api.getTournament();
      setState(res.state);
      setJoinedCount(res.joinedCount ?? 0);
      setPlayerPhones(res.playerPhones ?? {});
      setPlayerAvatars(res.playerAvatars ?? {});
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to load tournament'
      );
    }
  }, [showToast]);

  const [phoneInput, setPhoneInput] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [onboardingAvatar, setOnboardingAvatar] = useState<string | null>(null);
  const [phoneSaving, setPhoneSaving] = useState(false);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [checkingApproval, setCheckingApproval] = useState(false);
  const [pendingUsersCount, setPendingUsersCount] = useState(0);

  useEffect(() => {
    if (user?.role !== 'admin' || user?.status !== 'approved') return;
    let active = true;
    const refreshPending = () => {
      api
        .listUsers()
        .then((res) => {
          if (!active) return;
          setPendingUsersCount(
            res.users.filter((u) => u.status === 'pending').length
          );
        })
        .catch(() => {});
    };
    refreshPending();
    const timer = setInterval(refreshPending, 30000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [user?.role, user?.status, activeTab]);

  useEffect(() => {
    api
      .me()
      .then(async (res) => {
        setUser(res.user);
        setNameInput(res.user.displayName);
        if (res.user.status === 'approved') {
          await loadTournament();
        }
      })
      .catch(() => {
        setUser(null);
      })
      .finally(() => {
        setAuthChecked(true);
      });
  }, [loadTournament]);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      const insideMenu = menuRef.current?.contains(target);
      const insideMobileSheet = mobileSheetRef.current?.contains(target);
      if (!insideMenu && !insideMobileSheet) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const isAdmin = user?.role === 'admin';

  const commitAdminState = useCallback(
    (updater: (prev: TournamentState) => TournamentState) => {
      if (!isAdmin) return;
      setState((prev) => {
        if (!prev) return prev;
        const next = updater(prev);
        api.saveTournament(next).catch((err) => {
          showToast(
            err instanceof Error ? err.message : 'Failed to save changes'
          );
        });
        return next;
      });
    },
    [isAdmin, showToast]
  );

  const standings = useMemo(
    () =>
      state
        ? computeStandings(state.teams, state.matches, state.settings)
        : [],
    [state]
  );

  const playerStats = useMemo(
    () =>
      state
        ? computePlayerStats(state.players, state.teams, state.matches)
        : [],
    [state]
  );

  const selectedMatch = useMemo(
    () => state?.matches.find((m) => m.id === selectedMatchId) ?? null,
    [state, selectedMatchId]
  );

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center text-xs font-semibold text-slate-400">
        {t('loadingApp')}
      </div>
    );
  }

  if (!user) {
    return (
      <AuthScreen
        onAuthenticated={async (authedUser) => {
          setUser(authedUser);
          setNameInput(authedUser.displayName);
          if (authedUser.status === 'approved') {
            await loadTournament();
          }
        }}
      />
    );
  }

  if (!user.phone) {
    const handleSavePhone = async (e: React.FormEvent) => {
      e.preventDefault();
      setPhoneError(null);
      const normalized = normalizeMoroccanPhone(phoneInput);
      if (!normalized) {
        setPhoneError(
          'Enter a valid Moroccan number (e.g. 06 12 34 56 78 or +212 6 12 34 56 78).'
        );
        return;
      }
      setPhoneSaving(true);
      try {
        const res = await api.savePhone(
          normalized,
          nameInput,
          onboardingAvatar ?? user.avatarUrl
        );
        setUser(res.user);
        if (res.user.status === 'approved') {
          await loadTournament();
        }
      } catch (err) {
        setPhoneError(
          err instanceof Error ? err.message : 'Failed to save phone number'
        );
      } finally {
        setPhoneSaving(false);
      }
    };

    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="w-full max-w-md sport-card rounded-[28px] p-6 shadow-2xl space-y-5">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]">
              <Phone className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold text-white">
                {t('addPhoneTitle')}
              </h1>
              <p className="text-xs text-slate-400">
                {t('signedInAs')} {user.email ?? user.displayName}
              </p>
            </div>
          </div>

          <form onSubmit={handleSavePhone} className="space-y-4">
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-black/30 p-3">
              <div className="flex items-center gap-3 min-w-0">
                <PlayerAvatar
                  name={nameInput || user.displayName}
                  avatarUrl={onboardingAvatar ?? user.avatarUrl}
                  size="lg"
                />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white">{t('profilePhoto')}</div>
                  <div className="text-[11px] text-slate-400">{t('optional')}</div>
                </div>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full sport-pill-active px-3 py-1.5 text-[11px] font-extrabold shrink-0">
                <Camera className="h-3.5 w-3.5" />
                {t('upload')}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      const url = await resizeImageToDataUrl(file, 256);
                      setOnboardingAvatar(url);
                    } catch {
                      // ignore
                    } finally {
                      e.target.value = '';
                    }
                  }}
                />
              </label>
            </div>

            <div>
              <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {t('yourName')}
              </label>
              <input
                type="text"
                required
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="Your full name"
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-black/40 px-3.5 py-2.5 text-sm text-white focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {t('moroccanPhone')}
              </label>
              <input
                type="tel"
                required
                autoComplete="tel"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="06 12 34 56 78 or +212 6 12 34 56 78"
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-black/40 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            {phoneError && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-300">
                {phoneError}
              </div>
            )}

            <button
              type="submit"
              disabled={phoneSaving}
              className="w-full rounded-full sport-pill-active py-3 text-sm font-extrabold disabled:opacity-50 transition"
            >
              {phoneSaving ? t('saving') : t('continueBtn')}
            </button>
          </form>

          <button
            type="button"
            onClick={async () => {
              await api.logout().catch(() => {});
              setUser(null);
            }}
            className="w-full text-center text-xs font-semibold text-slate-400 hover:text-white transition"
          >
            {t('signOutDiffGoogle')}
          </button>
        </div>
      </div>
    );
  }

  if (user.status === 'pending') {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="w-full max-w-md sport-card rounded-[28px] p-6 text-center shadow-2xl space-y-5">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-400/15 text-amber-300">
            <Clock className="h-7 w-7" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-lg font-extrabold text-white">
              {t('waitingApprovalTitle')}
            </h1>
            <p className="text-xs text-slate-400 leading-relaxed">
              <strong>{user.email}</strong> • {user.phone}
            </p>
          </div>
          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              disabled={checkingApproval}
              onClick={async () => {
                setCheckingApproval(true);
                try {
                  const res = await api.me();
                  setUser(res.user);
                  if (res.user.status === 'approved') {
                    await loadTournament();
                  } else {
                    showToast(t('stillWaiting'));
                  }
                } finally {
                  setCheckingApproval(false);
                }
              }}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full sport-pill-active py-3 text-xs font-extrabold disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${checkingApproval ? 'animate-spin' : ''}`}
              />
              {checkingApproval ? t('checking') : t('checkApprovalStatus')}
            </button>
            <button
              type="button"
              onClick={async () => {
                await api.logout().catch(() => {});
                setUser(null);
              }}
              className="rounded-full bg-white/[0.06] py-2.5 text-xs font-bold text-slate-300 hover:bg-white/[0.1] transition"
            >
              {t('signOut')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (user.status === 'rejected') {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="w-full max-w-md sport-card rounded-[28px] p-6 text-center shadow-2xl space-y-4">
          <h1 className="text-lg font-extrabold text-rose-400">
            Access Declined
          </h1>
          <p className="text-xs text-slate-400">
            Your access request for {user.email} was declined by a tournament admin.
          </p>
          <button
            type="button"
            onClick={async () => {
              await api.logout().catch(() => {});
              setUser(null);
            }}
            className="w-full rounded-full bg-white/[0.08] py-2.5 text-xs font-bold text-white hover:bg-white/[0.12] transition"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  if (!state) {
    return (
      <div className="min-h-screen flex items-center justify-center text-xs font-semibold text-slate-400">
        {t('loadingData')}
      </div>
    );
  }

  const handleUpdateMatch = (updated: Match) => {
    commitAdminState((prev) => ({
      ...prev,
      matches: prev.matches.map((m) => (m.id === updated.id ? updated : m)),
    }));
  };

  const handleDeleteMatch = (matchId: string) => {
    commitAdminState((prev) => ({
      ...prev,
      matches: prev.matches.filter((m) => m.id !== matchId),
    }));
    showToast('Match removed');
  };

  const handleGenerateSchedule = (
    doubleRR: boolean,
    scheduleConfig?: {
      dayLabel?: string;
      startTime?: string;
      intervalMinutes?: number;
    }
  ) => {
    const newMatches = generateRoundRobinMatches(
      state.teams,
      doubleRR,
      scheduleConfig
    );
    commitAdminState((prev) => ({
      ...prev,
      settings: { ...prev.settings, doubleRoundRobin: doubleRR },
      matches: newMatches,
    }));
    showToast(`Generated ${newMatches.length} round-robin matches`);
  };

  const handleAddCustomMatch = (match: Match) => {
    commitAdminState((prev) => ({
      ...prev,
      matches: [...prev.matches, match],
    }));
    showToast('Custom match added');
  };

  const handleGenerateKnockouts = (mode: 'top2' | 'top4') => {
    if (mode === 'top2' && standings.length >= 2) {
      const finalMatch: Match = {
        id: uid('match'),
        round: 99,
        stage: 'final',
        homeTeamId: standings[0].team.id,
        awayTeamId: standings[1].team.id,
        status: 'scheduled',
        events: [],
        pitch: 'Center Pitch',
      };
      commitAdminState((prev) => ({
        ...prev,
        matches: [...prev.matches, finalMatch],
      }));
      setActiveTab('matches');
      showToast(
        `Final created: ${standings[0].team.shortName} vs ${standings[1].team.shortName}`
      );
    } else if (mode === 'top4' && standings.length >= 4) {
      const semi1: Match = {
        id: uid('match'),
        round: 98,
        stage: 'semi',
        homeTeamId: standings[0].team.id,
        awayTeamId: standings[3].team.id,
        status: 'scheduled',
        events: [],
        pitch: 'Pitch 1',
      };
      const semi2: Match = {
        id: uid('match'),
        round: 98,
        stage: 'semi',
        homeTeamId: standings[1].team.id,
        awayTeamId: standings[2].team.id,
        status: 'scheduled',
        events: [],
        pitch: 'Pitch 2',
      };
      commitAdminState((prev) => ({
        ...prev,
        matches: [...prev.matches, semi1, semi2],
      }));
      setActiveTab('matches');
      showToast('Semifinals created from Top 4 standings');
    }
  };

  const handleChangeTeamCount = (count: number) => {
    commitAdminState((prev) => {
      const nextTeams = createTeamsForCount(count, prev.teams);
      const validIds = new Set(nextTeams.map((t) => t.id));
      const nextPlayers = prev.players.map((p) =>
        p.teamId && !validIds.has(p.teamId) ? { ...p, teamId: null } : p
      );
      return {
        ...prev,
        settings: { ...prev.settings, teamCount: count },
        teams: nextTeams,
        players: nextPlayers,
      };
    });
  };

  const handleRunDraw = (
    mode: 'balanced' | 'random',
    regenerateMatches: boolean
  ) => {
    commitAdminState((prev) => {
      const drawnPlayers =
        mode === 'balanced'
          ? drawTeamsBalanced(prev.players, prev.teams)
          : drawTeamsRandom(prev.players, prev.teams);
      const nextMatches = regenerateMatches
        ? generateRoundRobinMatches(prev.teams, prev.settings.doubleRoundRobin)
        : prev.matches;
      return {
        ...prev,
        players: drawnPlayers,
        matches: nextMatches,
      };
    });
    showToast(
      `Teams drawn (${mode === 'balanced' ? 'Balanced' : 'Random'})!`
    );
  };

  const handleResetDraw = () => {
    commitAdminState((prev) => ({
      ...prev,
      players: prev.players.map((p) => ({ ...p, teamId: null })),
      teams: prev.teams.map((t) => ({
        ...t,
        captainId: null,
        captainVotes: {},
      })),
      matches: [],
    }));
    showToast('Team draw and matches cleared');
  };

  const handleUpdatePlayer = (updated: Player) => {
    commitAdminState((prev) => ({
      ...prev,
      players: prev.players.map((p) => (p.id === updated.id ? updated : p)),
    }));
  };

  const handleUpdateTeam = (updated: Team) => {
    commitAdminState((prev) => ({
      ...prev,
      teams: prev.teams.map((t) => (t.id === updated.id ? updated : t)),
    }));
  };

  const handleBulkReplaceNames = (names: string[]) => {
    commitAdminState((prev) => ({
      ...prev,
      players: prev.players.map((p, idx) =>
        names[idx] ? { ...p, name: names[idx] } : p
      ),
    }));
    showToast(`Updated ${Math.min(names.length, 30)} player names`);
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${state.settings.name.toLowerCase().replace(/\s+/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setMenuOpen(false);
    showToast('Tournament exported to JSON');
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!isAdmin) return;
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as TournamentState;
        if (parsed.players && parsed.teams && parsed.matches) {
          commitAdminState(() => parsed);
          showToast('Tournament imported successfully');
        }
      } catch {
        showToast('Invalid JSON file');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
    setMenuOpen(false);
  };

  const handleLogout = async () => {
    await api.logout().catch(() => {});
    setUser(null);
    setState(null);
    setMenuOpen(false);
  };

  const tabs: Array<{
    id: TabId;
    label: string;
    shortLabel: string;
    icon: typeof Trophy;
  }> = [
    { id: 'overview', label: t('navOverview'), shortLabel: t('navHome'), icon: LayoutDashboard },
    { id: 'standings', label: t('navStandings'), shortLabel: t('navTable'), icon: Trophy },
    { id: 'matches', label: t('navMatches'), shortLabel: t('navMatches'), icon: Calendar },
    {
      id: 'draw',
      label: isAdmin ? t('navDrawAdmin') : t('navDrawPlayer'),
      shortLabel: isAdmin ? t('navDrawShortAdmin') : t('navDrawShortPlayer'),
      icon: Sparkles,
    },
    { id: 'stats', label: t('navStats'), shortLabel: t('navStatsShort'), icon: Award },
    ...(isAdmin
      ? [{ id: 'admin' as TabId, label: t('navAdmin'), shortLabel: t('navAdmin'), icon: Shield }]
      : []),
  ];

  const liveCount = state.matches.filter((m) => m.status === 'live').length;

  return (
    <div className="relative min-h-screen text-slate-100 flex flex-col">
      <PitchBackdrop />
      {/* Sports App Top Header */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-glass)] backdrop-blur-2xl">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex items-center justify-between gap-3 py-3">
            {/* Brand & Title */}
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent)] text-[var(--accent-ink)] shadow-lg"
                style={{ boxShadow: '0 8px 24px -6px var(--accent-glow)' }}
              >
                <Trophy className="h-5 w-5 stroke-[2.5]" />
              </div>
              <div className="min-w-0">
                {isAdmin ? (
                  <input
                    type="text"
                    value={state.settings.name}
                    onChange={(e) =>
                      commitAdminState((prev) => ({
                        ...prev,
                        settings: { ...prev.settings, name: e.target.value },
                      }))
                    }
                    className="w-full truncate bg-transparent text-sm sm:text-base font-extrabold tracking-tight text-white focus:outline-none focus:underline"
                    aria-label="Tournament Name"
                  />
                ) : (
                  <h1 className="truncate text-sm sm:text-base font-extrabold tracking-tight text-white">
                    {state.settings.name}
                  </h1>
                )}
                <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                  <span>
                    <strong className="text-[var(--accent)]">{joinedCount}</strong> / {state.players.length} {t('joined')}
                  </span>
                  <span className="text-slate-600">•</span>
                  <span>{state.teams.length} {t('teamsWord')}</span>
                  {liveCount > 0 && (
                    <>
                      <span className="text-slate-600">•</span>
                      <span className="inline-flex items-center gap-1 font-bold text-[var(--accent)]">
                        <span className="h-1.5 w-1.5 rounded-full bg-rose-500 animate-pulse" />
                        {liveCount} {t('live')}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Desktop Segmented Navigation */}
            <nav className="hidden lg:flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1">
              {tabs.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold tracking-wide transition ${
                      active
                        ? 'sport-pill-active'
                        : 'text-slate-400 hover:text-white hover:bg-white/[0.05]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {tab.label}
                    {tab.id === 'admin' && pendingUsersCount > 0 && (
                      <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-black text-white">
                        {pendingUsersCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Right Controls: Language + Theme Switcher + User Menu */}
            <div className="flex items-center gap-2 shrink-0">
              <div className="hidden sm:inline-flex items-center gap-0.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5">
                {(
                  [
                    { id: 'en', label: 'EN' },
                    { id: 'fr', label: 'FR' },
                    { id: 'ar', label: 'AR' },
                  ] as Array<{ id: Lang; label: string }>
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setLang(opt.id)}
                    className={`rounded-full px-2 py-1 text-[10px] font-bold transition ${
                      lang === opt.id
                        ? 'sport-pill-active'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setTheme((tMode) => (tMode === 'dark' ? 'light' : 'dark'))}
                title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} mode`}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-[11px] font-bold text-slate-200 hover:border-[var(--border-strong)] transition"
              >
                {theme === 'dark' ? (
                  <Moon className="h-3.5 w-3.5 text-[var(--accent)]" />
                ) : (
                  <Sun className="h-3.5 w-3.5 text-[var(--accent)]" />
                )}
                <span>{theme === 'dark' ? t('dark') : t('light')}</span>
              </button>

              <div className="relative" ref={menuRef}>
                <button
                  type="button"
                  onClick={() => setMenuOpen((v) => !v)}
                  className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1 sm:px-3.5 sm:py-1.5 text-xs font-semibold text-slate-200 hover:border-[var(--border-strong)] transition"
                  aria-label="Profile menu"
                >
                  {user.avatarUrl ? (
                    <img
                      src={user.avatarUrl}
                      alt={user.displayName}
                      className="h-7 w-7 sm:h-6 sm:w-6 rounded-full object-cover ring-1 ring-white/15"
                    />
                  ) : (
                    <span
                      className={`flex h-7 w-7 sm:h-6 sm:w-6 items-center justify-center rounded-full text-[11px] font-black ${
                        isAdmin
                          ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                          : 'bg-white/10 text-slate-200'
                      }`}
                    >
                      {isAdmin ? (
                        <Shield className="h-3.5 w-3.5" />
                      ) : (
                        <UserIcon className="h-3.5 w-3.5" />
                      )}
                    </span>
                  )}
                  <span className="hidden sm:inline max-w-[110px] truncate">
                    {user.displayName}
                  </span>
                  <ChevronDown className="hidden sm:inline h-3.5 w-3.5 text-slate-400" />
                </button>

                {/* Desktop Popover */}
                {menuOpen && (
                  <div className="hidden sm:block absolute right-0 mt-2 w-64 origin-top-right rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface-2)] p-1.5 shadow-2xl backdrop-blur-2xl z-50">
                    <div className="px-3 py-2.5 border-b border-[var(--border-subtle)] mb-1">
                      <div className="truncate text-xs font-bold text-white">
                        {user.displayName}
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-400 mt-0.5">
                        <span className="truncate max-w-[145px]">
                          {user.email ?? `@${user.username}`}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                            isAdmin
                              ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                              : 'bg-white/10 text-slate-300'
                          }`}
                        >
                          {isAdmin ? 'Admin' : 'Player'}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
                      className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-semibold text-slate-200 hover:bg-white/[0.06] transition"
                    >
                      <span className="flex items-center gap-2.5">
                        <Palette className="h-4 w-4 text-[var(--accent)]" />
                        Appearance
                      </span>
                      <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--accent)]">
                        {theme === 'dark' ? 'Dark' : 'Light'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setAccountOpen(true);
                        setMenuOpen(false);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-slate-200 hover:bg-white/[0.06] transition"
                    >
                      <UserIcon className="h-4 w-4 text-[var(--accent)]" />
                      Edit My Account
                    </button>

                    {isAdmin && (
                      <>
                        <div className="my-1 border-t border-[var(--border-subtle)]" />
                        <button
                          type="button"
                          onClick={() => {
                            commitAdminState(() =>
                              createEmptyTournament(state.settings.teamCount)
                            );
                            setActiveTab('draw');
                            setMenuOpen(false);
                            showToast('Fresh 30-player tournament created');
                          }}
                          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-[var(--accent)] hover:bg-[var(--accent-soft)] transition"
                        >
                          <PlusCircle className="h-4 w-4" />
                          New 30-Player Setup
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            commitAdminState(() => createSampleTournament());
                            setMenuOpen(false);
                            showToast('Sample 30-player tournament loaded');
                          }}
                          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-slate-200 hover:bg-white/[0.06] transition"
                        >
                          <RotateCcw className="h-4 w-4 text-slate-400" />
                          Load Sample Data
                        </button>

                        <label className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-slate-200 hover:bg-white/[0.06] transition">
                          <Upload className="h-4 w-4 text-slate-400" />
                          Import Backup (JSON)
                          <input
                            type="file"
                            accept="application/json"
                            onChange={handleImportJson}
                            className="hidden"
                          />
                        </label>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={handleExportJson}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-slate-200 hover:bg-white/[0.06] transition"
                    >
                      <Download className="h-4 w-4 text-slate-400" />
                      Export Backup (JSON)
                    </button>

                    <div className="my-1 border-t border-[var(--border-subtle)]" />

                    <button
                      type="button"
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-rose-400 hover:bg-rose-500/10 transition"
                    >
                      <LogOut className="h-4 w-4" />
                      Sign Out
                    </button>
                  </div>
                )}

                {/* Mobile Quick Profile Bottom Sheet */}
                {menuOpen &&
                  createPortal(
                    <div
                      className="sm:hidden fixed inset-0 z-[100] flex items-end justify-center bg-black/75 backdrop-blur-sm"
                      onClick={() => setMenuOpen(false)}
                    >
                      <div
                        ref={mobileSheetRef}
                        className="sport-card-elevated w-full rounded-t-[28px] p-5 pb-7 shadow-2xl space-y-4 max-h-[85vh] overflow-y-auto"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex justify-center">
                          <span className="h-1 w-10 rounded-full bg-white/20" />
                        </div>

                        {/* Profile Header */}
                        <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-black/35 p-3.5">
                          <div className="flex items-center gap-3 min-w-0">
                            <label
                              className="relative shrink-0 cursor-pointer"
                              title="Change profile photo"
                            >
                              <PlayerAvatar
                                name={user.displayName}
                                avatarUrl={user.avatarUrl}
                                size="lg"
                                previewable={false}
                              />
                              <span className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-ink)] shadow">
                                <Camera className="h-3 w-3" />
                              </span>
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={async (e) => {
                                  const file = e.target.files?.[0];
                                  if (!file) return;
                                  try {
                                    const url = await resizeImageToDataUrl(file, 256);
                                    const res = await api.updateAccount({ avatarUrl: url });
                                    setUser(res.user);
                                    await loadTournament();
                                    showToast('Profile photo updated');
                                  } catch (err) {
                                    showToast(
                                      err instanceof Error
                                        ? err.message
                                        : 'Failed to upload photo'
                                    );
                                  } finally {
                                    e.target.value = '';
                                  }
                                }}
                              />
                            </label>
                            <div className="min-w-0">
                              <div className="truncate text-sm font-extrabold text-white">
                                {user.displayName}
                              </div>
                              <div className="truncate text-xs text-slate-400">
                                {user.email ?? `@${user.username}`}
                              </div>
                              {user.phone && (
                                <div className="text-[11px] font-semibold text-slate-300 mt-0.5">
                                  {user.phone}
                                </div>
                              )}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setMenuOpen(false)}
                            className="rounded-full p-2 text-slate-400 hover:bg-white/[0.08] hover:text-white"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>

                        {/* Segmented Language Switcher */}
                        <div className="space-y-1.5">
                          <span className="block px-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            {t('language')}
                          </span>
                          <div className="grid grid-cols-3 gap-1 rounded-full bg-black/40 p-1 border border-[var(--border-subtle)]">
                            {(
                              [
                                { id: 'en', label: 'English' },
                                { id: 'fr', label: 'Français' },
                                { id: 'ar', label: 'الدارجة' },
                              ] as Array<{ id: Lang; label: string }>
                            ).map((opt) => (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => setLang(opt.id)}
                                className={`rounded-full py-2 text-xs font-bold transition ${
                                  lang === opt.id
                                    ? 'sport-pill-active'
                                    : 'text-slate-400'
                                }`}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Segmented Light / Dark Switcher */}
                        <div className="space-y-1.5">
                          <span className="block px-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            {t('appearance')}
                          </span>
                          <div className="grid grid-cols-2 gap-1.5 rounded-full bg-black/40 p-1 border border-[var(--border-subtle)]">
                            <button
                              type="button"
                              onClick={() => setTheme('dark')}
                              className={`flex items-center justify-center gap-2 rounded-full py-2 text-xs font-bold transition ${
                                theme === 'dark'
                                  ? 'sport-pill-active'
                                  : 'text-slate-400'
                              }`}
                            >
                              <Moon className="h-3.5 w-3.5" />
                              {t('dark')}
                            </button>
                            <button
                              type="button"
                              onClick={() => setTheme('light')}
                              className={`flex items-center justify-center gap-2 rounded-full py-2 text-xs font-bold transition ${
                                theme === 'light'
                                  ? 'sport-pill-active'
                                  : 'text-slate-400'
                              }`}
                            >
                              <Sun className="h-3.5 w-3.5" />
                              {t('light')}
                            </button>
                          </div>
                        </div>

                        {/* Actions */}
                        <div className="space-y-2">
                          <button
                            type="button"
                            onClick={() => {
                              setAccountOpen(true);
                              setMenuOpen(false);
                            }}
                            className="flex w-full items-center gap-3 rounded-2xl border border-[var(--border-subtle)] bg-black/30 px-4 py-3 text-left text-xs font-bold text-white active:scale-[0.99] transition"
                          >
                            <UserIcon className="h-4 w-4 text-[var(--accent)]" />
                            Edit My Account & Player Link
                          </button>

                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => {
                                setActiveTab('admin');
                                setMenuOpen(false);
                              }}
                              className="flex w-full items-center gap-3 rounded-2xl border border-[var(--accent-border)] bg-[var(--accent-soft)] px-4 py-3 text-left text-xs font-bold text-[var(--accent)] active:scale-[0.99] transition"
                            >
                              <Shield className="h-4 w-4" />
                              Open Admin Control Center
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={handleExportJson}
                            className="flex w-full items-center gap-3 rounded-2xl border border-[var(--border-subtle)] bg-black/30 px-4 py-3 text-left text-xs font-semibold text-slate-200 active:scale-[0.99] transition"
                          >
                            <Download className="h-4 w-4 text-slate-400" />
                            Export Backup (JSON)
                          </button>

                          <button
                            type="button"
                            onClick={handleLogout}
                            className="flex w-full items-center justify-center gap-2 rounded-full bg-rose-500/15 border border-rose-500/30 py-3 text-xs font-extrabold text-rose-400 active:scale-[0.99] transition"
                          >
                            <LogOut className="h-4 w-4" />
                            Sign Out
                          </button>
                        </div>
                      </div>
                    </div>,
                    document.body
                  )}
              </div>
            </div>
          </div>

          {/* Tablet (md to lg) horizontal uppercase sports tabs */}
          <nav className="hidden md:flex lg:hidden gap-1.5 pb-3 overflow-x-auto">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold transition ${
                    active
                      ? 'sport-pill-active'
                      : 'bg-[var(--bg-surface)] text-slate-400 hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 sm:px-6 py-5 sm:py-7 pb-28 md:pb-10">
        {!isAdmin && !user.playerId && (
          <div className="mb-5 flex items-center justify-between gap-3 rounded-2xl border border-[var(--accent-border)] bg-[var(--accent-soft)] px-4 py-2.5 text-xs text-slate-200">
            <span>{t('linkPlayerBanner')}</span>
            <button
              type="button"
              onClick={() => setAccountOpen(true)}
              className="shrink-0 rounded-full bg-[var(--accent)] px-3 py-1 text-[11px] font-bold text-[var(--accent-ink)] transition"
            >
              {t('linkPlayerBtn')}
            </button>
          </div>
        )}

        {activeTab === 'overview' && (
          <OverviewTab
            standings={standings}
            matches={state.matches}
            teams={state.teams}
            playerStats={playerStats}
            totalPlayers={state.players.length}
            joinedCount={joinedCount}
            playerAvatars={playerAvatars}
            isAdmin={isAdmin}
            onSelectMatch={(m) => setSelectedMatchId(m.id)}
            onNavigate={(tab) => setActiveTab(tab)}
          />
        )}

        {activeTab === 'standings' && (
          <StandingsTab
            standings={standings}
            isAdmin={isAdmin}
            onGenerateKnockouts={handleGenerateKnockouts}
          />
        )}

        {activeTab === 'matches' && (
          <MatchesTab
            matches={state.matches}
            teams={state.teams}
            players={state.players}
            doubleRoundRobin={state.settings.doubleRoundRobin}
            isAdmin={isAdmin}
            onSelectMatch={(m) => setSelectedMatchId(m.id)}
            onGenerateSchedule={handleGenerateSchedule}
            onAddCustomMatch={handleAddCustomMatch}
          />
        )}

        {activeTab === 'draw' && (
          <DrawTab
            players={state.players}
            teams={state.teams}
            teamCount={state.settings.teamCount}
            isAdmin={isAdmin}
            currentPlayerId={user.playerId}
            playerPhones={playerPhones}
            playerAvatars={playerAvatars}
            onChangeTeamCount={handleChangeTeamCount}
            onRunDraw={handleRunDraw}
            onResetDraw={handleResetDraw}
            onUpdatePlayer={handleUpdatePlayer}
            onUpdateTeam={handleUpdateTeam}
            onBulkReplaceNames={handleBulkReplaceNames}
            onVoteCaptain={async (candidatePlayerId) => {
              try {
                const res = await api.voteCaptain(candidatePlayerId);
                setState(res.state);
                showToast('Captain vote saved');
              } catch (err) {
                showToast(
                  err instanceof Error ? err.message : 'Failed to save vote'
                );
              }
            }}
            onCaptainRenameTeam={async (teamId, name, shortName) => {
              try {
                const res = await api.renameTeamAsCaptain(
                  teamId,
                  name,
                  shortName
                );
                setState(res.state);
                showToast('Team name updated');
              } catch (err) {
                showToast(
                  err instanceof Error ? err.message : 'Failed to rename team'
                );
              }
            }}
          />
        )}

        {activeTab === 'stats' && (
          <StatsTab
            playerStats={playerStats}
            teams={state.teams}
            playerAvatars={playerAvatars}
          />
        )}

        {activeTab === 'admin' && isAdmin && (
          <AdminTab
            currentUser={user}
            teams={state.teams}
            players={state.players}
            settings={state.settings}
            onUpdateSettings={(nextSettings) =>
              commitAdminState((prev) => ({
                ...prev,
                settings: nextSettings,
              }))
            }
            onAddTeam={(newTeam) =>
              commitAdminState((prev) => ({
                ...prev,
                teams: [...prev.teams, newTeam],
                settings: {
                  ...prev.settings,
                  teamCount: prev.teams.length + 1,
                },
              }))
            }
            onUpdateTeam={handleUpdateTeam}
            onDeleteTeam={(teamId) =>
              commitAdminState((prev) => ({
                ...prev,
                teams: prev.teams.filter((t) => t.id !== teamId),
                players: prev.players.map((p) =>
                  p.teamId === teamId ? { ...p, teamId: null } : p
                ),
                matches: prev.matches.filter(
                  (m) => m.homeTeamId !== teamId && m.awayTeamId !== teamId
                ),
              }))
            }
            onNewTournament={() => {
              commitAdminState(() =>
                createEmptyTournament(state.settings.teamCount)
              );
              setActiveTab('draw');
              showToast('Fresh 30-player tournament created');
            }}
            onLoadSample={() => {
              commitAdminState(() => createSampleTournament());
              showToast('Sample 30-player tournament loaded');
            }}
            onExportJson={handleExportJson}
            onImportJson={handleImportJson}
            onUsersChanged={loadTournament}
            onToast={showToast}
          />
        )}
      </main>

      {/* Mobile Floating Glassmorphic Dock */}
      <nav className="md:hidden fixed bottom-3 inset-x-3 z-40 rounded-[26px] border border-[var(--border-strong)] bg-[var(--bg-glass)] backdrop-blur-2xl shadow-2xl px-1.5 py-1.5">
        <div className={`grid gap-1 ${isAdmin ? 'grid-cols-6' : 'grid-cols-5'}`}>
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 text-[10px] font-bold transition ${
                  active
                    ? 'sport-pill-active'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{tab.shortLabel}</span>
                {tab.id === 'admin' && pendingUsersCount > 0 && (
                  <span className="absolute top-1 right-2 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-black text-white">
                    {pendingUsersCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Match Logger Modal */}
      {selectedMatch && (
        <MatchModal
          match={selectedMatch}
          teams={state.teams}
          players={state.players}
          isAdmin={isAdmin}
          onClose={() => setSelectedMatchId(null)}
          onUpdateMatch={handleUpdateMatch}
          onDeleteMatch={handleDeleteMatch}
        />
      )}

      {/* Account Modal */}
      {accountOpen && (
        <AccountModal
          user={user}
          players={state.players}
          onClose={() => setAccountOpen(false)}
          onUpdated={(updatedUser) => {
            setUser(updatedUser);
            loadTournament();
            showToast('Account updated');
          }}
        />
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-24 md:bottom-6 right-4 sm:right-6 z-50 rounded-full border border-[var(--accent-border)] bg-[var(--bg-surface-2)] px-4 py-2.5 text-xs font-bold text-[var(--accent)] shadow-2xl backdrop-blur-xl">
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
