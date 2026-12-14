export type Position = 'GK' | 'DEF' | 'MID' | 'FWD';

export interface Player {
  id: string;
  name: string;
  position: Position;
  rating: number; // 1-99 used for optional balanced draw
  teamId: string | null;
  number: number;
  avatarUrl?: string | null;
}

export interface Team {
  id: string;
  name: string;
  shortName: string;
  color: string;
  captainId?: string | null;
  captainVotes?: Record<string, string>;
}

export type MatchEventType = 'goal' | 'own_goal' | 'yellow_card' | 'red_card';

export interface MatchEvent {
  id: string;
  type: MatchEventType;
  minute: number;
  teamId: string; // team of the player committing the event
  playerId: string;
  assistPlayerId?: string;
  note?: string;
}

export type MatchStatus = 'scheduled' | 'live' | 'finished';
export type MatchStage = 'league' | 'semi' | 'final' | 'third_place' | 'friendly';

export interface Match {
  id: string;
  round: number;
  stage: MatchStage;
  homeTeamId: string;
  awayTeamId: string;
  status: MatchStatus;
  events: MatchEvent[];
  pitch?: string;
  dayLabel?: string;
  timeLabel?: string;
}

export interface TournamentSettings {
  name: string;
  teamCount: number;
  doubleRoundRobin: boolean;
  pointsWin: number;
  pointsDraw: number;
  pointsLoss: number;
}

export interface TournamentState {
  settings: TournamentSettings;
  players: Player[];
  teams: Team[];
  matches: Match[];
}

export interface TeamStanding {
  team: Team;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
  yellowCards: number;
  redCards: number;
  form: ('W' | 'D' | 'L')[];
}

export interface PlayerStats {
  player: Player;
  team: Team | null;
  goals: number;
  assists: number;
  ownGoals: number;
  yellowCards: number;
  redCards: number;
  matchesPlayed: number;
}

export type UserRole = 'admin' | 'player';
export type UserStatus = 'pending' | 'approved' | 'rejected';

export interface AuthUser {
  id: string;
  username: string;
  displayName: string;
  email: string | null;
  phone: string | null;
  avatarUrl: string | null;
  role: UserRole;
  status: UserStatus;
  playerId: string | null;
}

export interface AdminUserRecord extends AuthUser {
  createdAt: string;
}

