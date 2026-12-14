import type {
  Match,
  MatchEvent,
  Player,
  PlayerStats,
  Team,
  TeamStanding,
  TournamentSettings,
} from '../types';

export const TEAM_PRESETS: Array<{ name: string; shortName: string; color: string }> = [
  { name: 'Team A', shortName: 'TA', color: '#10b981' },
  { name: 'Team B', shortName: 'TB', color: '#3b82f6' },
  { name: 'Team C', shortName: 'TC', color: '#ef4444' },
  { name: 'Team D', shortName: 'TD', color: '#f59e0b' },
  { name: 'Team E', shortName: 'TE', color: '#8b5cf6' },
  { name: 'Team F', shortName: 'TF', color: '#06b6d4' },
  { name: 'Team G', shortName: 'TG', color: '#f43f5e' },
  { name: 'Team H', shortName: 'TH', color: '#84cc16' },
  { name: 'Team I', shortName: 'TI', color: '#f97316' },
  { name: 'Team J', shortName: 'TJ', color: '#94a3b8' },
];

export function uid(prefix = 'id'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}_${Date.now().toString(36)}`;
}

export function createTeamsForCount(count: number, existingTeams: Team[] = []): Team[] {
  const clamped = Math.max(2, Math.min(10, count));
  const result: Team[] = [];
  for (let i = 0; i < clamped; i++) {
    if (existingTeams[i]) {
      result.push(existingTeams[i]);
    } else {
      const preset = TEAM_PRESETS[i % TEAM_PRESETS.length];
      result.push({
        id: `team_${i + 1}`,
        name: preset.name,
        shortName: preset.shortName,
        color: preset.color,
      });
    }
  }
  return result;
}

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function sortPlayersInOrder(players: Player[]): Player[] {
  const slotNum = (p: Player) => {
    const m = /^player_(\d+)$/.exec(p.id);
    return m ? Number(m[1]) : p.number || 9999;
  };
  return [...players].sort((a, b) => slotNum(a) - slotNum(b));
}

export function drawTeamsRandom(players: Player[], teams: Team[]): Player[] {
  if (teams.length === 0) return players;
  const shuffled = shuffleArray(players);
  const assignments = new Map<string, string>();
  shuffled.forEach((player, idx) => {
    assignments.set(player.id, teams[idx % teams.length].id);
  });
  return players.map((p) => ({
    ...p,
    teamId: assignments.get(p.id) ?? teams[0].id,
  }));
}

export function drawTeamsBalanced(players: Player[], teams: Team[]): Player[] {
  if (teams.length === 0) return players;

  const teamCount = teams.length;
  const assignments = new Map<string, string>();

  // 1. Distribute GKs first (shuffled among GKs, then assigned round-robin)
  const gks = shuffleArray(players.filter((p) => p.position === 'GK')).sort(
    (a, b) => b.rating - a.rating
  );
  const others = shuffleArray(players.filter((p) => p.position !== 'GK')).sort(
    (a, b) => b.rating - a.rating
  );

  const teamLoads = teams.map((t) => ({ id: t.id, count: 0, totalRating: 0 }));

  const assignToLightestTeam = (player: Player, preferLowestRating = true) => {
    teamLoads.sort((a, b) => {
      if (a.count !== b.count) return a.count - b.count;
      if (preferLowestRating && a.totalRating !== b.totalRating) {
        return a.totalRating - b.totalRating;
      }
      return Math.random() - 0.5;
    });
    const target = teamLoads[0];
    target.count += 1;
    target.totalRating += player.rating;
    assignments.set(player.id, target.id);
  };

  for (const gk of gks) {
    assignToLightestTeam(gk, true);
  }
  for (const p of others) {
    assignToLightestTeam(p, true);
  }

  // Keep original player order while updating teamId
  void teamCount;
  return players.map((p) => ({
    ...p,
    teamId: assignments.get(p.id) ?? teams[0].id,
  }));
}

function addMinutesToTime(timeStr: string, addMinutes: number): string | undefined {
  const m = /^(\d{1,2}):(\d{2})$/.exec(timeStr.trim());
  if (!m) return undefined;
  const total = Number(m[1]) * 60 + Number(m[2]) + addMinutes;
  const hh = Math.floor((total % 1440) / 60);
  const mm = total % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function generateRoundRobinMatches(
  teams: Team[],
  doubleRoundRobin = false,
  scheduleConfig?: {
    dayLabel?: string;
    startTime?: string;
    intervalMinutes?: number;
  }
): Match[] {
  if (teams.length < 2) return [];

  const teamIds = teams.map((t) => t.id);
  const hasBye = teamIds.length % 2 === 1;
  const slots = hasBye ? [...teamIds, 'BYE'] : [...teamIds];
  const n = slots.length;
  const roundsCount = n - 1;
  const matchesPerRound = n / 2;

  const firstLeg: Match[] = [];
  const rotating = slots.slice(1);

  for (let round = 0; round < roundsCount; round++) {
    const current = [slots[0], ...rotating];
    for (let i = 0; i < matchesPerRound; i++) {
      const t1 = current[i];
      const t2 = current[n - 1 - i];
      if (t1 === 'BYE' || t2 === 'BYE') continue;

      const swapHome = round % 2 === 1 && i === 0;
      const homeTeamId = swapHome ? t2 : t1;
      const awayTeamId = swapHome ? t1 : t2;

      const matchIndex = firstLeg.length;
      const computedTime = scheduleConfig?.startTime
        ? addMinutesToTime(
            scheduleConfig.startTime,
            matchIndex * (scheduleConfig.intervalMinutes ?? 30)
          )
        : undefined;

      firstLeg.push({
        id: uid('match'),
        round: round + 1,
        stage: 'league',
        homeTeamId,
        awayTeamId,
        status: 'scheduled',
        events: [],
        pitch: `Pitch ${(i % 2) + 1}`,
        dayLabel: scheduleConfig?.dayLabel?.trim() || undefined,
        timeLabel: computedTime,
      });
    }
    // Rotate clockwise: move last element to front
    const last = rotating.pop()!;
    rotating.unshift(last);
  }

  if (!doubleRoundRobin) return firstLeg;

  const secondLeg: Match[] = firstLeg.map((m, idx) => {
    const totalIndex = firstLeg.length + idx;
    const computedTime = scheduleConfig?.startTime
      ? addMinutesToTime(
          scheduleConfig.startTime,
          totalIndex * (scheduleConfig.intervalMinutes ?? 30)
        )
      : undefined;
    return {
      id: uid('match'),
      round: m.round + roundsCount,
      stage: 'league',
      homeTeamId: m.awayTeamId,
      awayTeamId: m.homeTeamId,
      status: 'scheduled',
      events: [],
      pitch: `Pitch ${(idx % 2) + 1}`,
      dayLabel: scheduleConfig?.dayLabel?.trim() || undefined,
      timeLabel: computedTime,
    };
  });

  return [...firstLeg, ...secondLeg];
}

export function getMatchScore(match: Match): { homeScore: number; awayScore: number } {
  let homeScore = 0;
  let awayScore = 0;

  for (const ev of match.events) {
    if (ev.type === 'goal') {
      if (ev.teamId === match.homeTeamId) homeScore += 1;
      else if (ev.teamId === match.awayTeamId) awayScore += 1;
    } else if (ev.type === 'own_goal') {
      if (ev.teamId === match.homeTeamId) awayScore += 1;
      else if (ev.teamId === match.awayTeamId) homeScore += 1;
    }
  }

  return { homeScore, awayScore };
}

export function computeStandings(
  teams: Team[],
  matches: Match[],
  settings: TournamentSettings
): TeamStanding[] {
  const map = new Map<string, TeamStanding>();
  for (const team of teams) {
    map.set(team.id, {
      team,
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      goalsFor: 0,
      goalsAgainst: 0,
      goalDifference: 0,
      points: 0,
      yellowCards: 0,
      redCards: 0,
      form: [],
    });
  }

  const leagueFinished = matches
    .filter((m) => m.status === 'finished' && m.stage === 'league')
    .sort((a, b) => a.round - b.round);

  for (const match of leagueFinished) {
    const home = map.get(match.homeTeamId);
    const away = map.get(match.awayTeamId);
    if (!home || !away) continue;

    const { homeScore, awayScore } = getMatchScore(match);

    home.played += 1;
    away.played += 1;
    home.goalsFor += homeScore;
    home.goalsAgainst += awayScore;
    away.goalsFor += awayScore;
    away.goalsAgainst += homeScore;

    if (homeScore > awayScore) {
      home.won += 1;
      home.points += settings.pointsWin;
      home.form.push('W');
      away.lost += 1;
      away.points += settings.pointsLoss;
      away.form.push('L');
    } else if (homeScore < awayScore) {
      away.won += 1;
      away.points += settings.pointsWin;
      away.form.push('W');
      home.lost += 1;
      home.points += settings.pointsLoss;
      home.form.push('L');
    } else {
      home.drawn += 1;
      home.points += settings.pointsDraw;
      home.form.push('D');
      away.drawn += 1;
      away.points += settings.pointsDraw;
      away.form.push('D');
    }
  }

  // Count cards across all finished/live matches for fair play visibility
  for (const match of matches) {
    if (match.status === 'scheduled') continue;
    for (const ev of match.events) {
      const row = map.get(ev.teamId);
      if (!row) continue;
      if (ev.type === 'yellow_card') row.yellowCards += 1;
      if (ev.type === 'red_card') row.redCards += 1;
    }
  }

  const standings = Array.from(map.values()).map((row) => ({
    ...row,
    goalDifference: row.goalsFor - row.goalsAgainst,
    form: row.form.slice(-5),
  }));

  standings.sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.goalDifference !== a.goalDifference) return b.goalDifference - a.goalDifference;
    if (b.goalsFor !== a.goalsFor) return b.goalsFor - a.goalsFor;
    const aCards = a.yellowCards + a.redCards * 3;
    const bCards = b.yellowCards + b.redCards * 3;
    if (aCards !== bCards) return aCards - bCards;
    return a.team.name.localeCompare(b.team.name);
  });

  return standings;
}

export function computePlayerStats(
  players: Player[],
  teams: Team[],
  matches: Match[]
): PlayerStats[] {
  const teamMap = new Map(teams.map((t) => [t.id, t]));
  const statsMap = new Map<string, PlayerStats>();

  for (const player of players) {
    statsMap.set(player.id, {
      player,
      team: player.teamId ? teamMap.get(player.teamId) ?? null : null,
      goals: 0,
      assists: 0,
      ownGoals: 0,
      yellowCards: 0,
      redCards: 0,
      matchesPlayed: 0,
    });
  }

  for (const match of matches) {
    if (match.status === 'scheduled') continue;

    // Count match played for players on home & away teams
    for (const st of statsMap.values()) {
      if (
        st.player.teamId === match.homeTeamId ||
        st.player.teamId === match.awayTeamId
      ) {
        st.matchesPlayed += 1;
      }
    }

    for (const ev of match.events) {
      const scorer = statsMap.get(ev.playerId);
      if (scorer) {
        if (ev.type === 'goal') scorer.goals += 1;
        else if (ev.type === 'own_goal') scorer.ownGoals += 1;
        else if (ev.type === 'yellow_card') scorer.yellowCards += 1;
        else if (ev.type === 'red_card') scorer.redCards += 1;
      }
      if (ev.assistPlayerId) {
        const assister = statsMap.get(ev.assistPlayerId);
        if (assister) assister.assists += 1;
      }
    }
  }

  return Array.from(statsMap.values());
}

export function sortEventsByMinute(events: MatchEvent[]): MatchEvent[] {
  return [...events].sort((a, b) => a.minute - b.minute);
}
