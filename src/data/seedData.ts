import type { Match, Player, Position, TournamentState } from '../types';
import {
  createTeamsForCount,
  generateRoundRobinMatches,
  uid,
} from '../utils/tournament';

const SAMPLE_PLAYERS: Array<{ name: string; position: Position; rating: number }> = [
  // 6 Goalkeepers
  { name: 'Yassine Bounou', position: 'GK', rating: 88 },
  { name: 'Lucas Chevalier', position: 'GK', rating: 84 },
  { name: 'Mateo Silva', position: 'GK', rating: 81 },
  { name: 'Karim Ziani', position: 'GK', rating: 79 },
  { name: 'Noah Becker', position: 'GK', rating: 77 },
  { name: 'Samir Haddad', position: 'GK', rating: 76 },
  // 8 Defenders
  { name: 'Achraf Hakimi', position: 'DEF', rating: 90 },
  { name: 'Theo Hernandez', position: 'DEF', rating: 86 },
  { name: 'Ruben Dias', position: 'DEF', rating: 88 },
  { name: 'Nayef Aguerd', position: 'DEF', rating: 83 },
  { name: 'Tariq Lamptey', position: 'DEF', rating: 80 },
  { name: 'Sven Botman', position: 'DEF', rating: 82 },
  { name: 'Omar El Kaddouri', position: 'DEF', rating: 78 },
  { name: 'Diego Costa Jr.', position: 'DEF', rating: 77 },
  // 8 Midfielders
  { name: 'Azzedine Ounahi', position: 'MID', rating: 85 },
  { name: 'Pedri Gonzalez', position: 'MID', rating: 89 },
  { name: 'Sofyan Amrabat', position: 'MID', rating: 84 },
  { name: 'Jude Sterling', position: 'MID', rating: 87 },
  { name: 'Bilal El Khannouss', position: 'MID', rating: 82 },
  { name: 'Luka Novak', position: 'MID', rating: 80 },
  { name: 'Amine Harit', position: 'MID', rating: 81 },
  { name: 'Ryan Cherki', position: 'MID', rating: 83 },
  // 8 Forwards
  { name: 'Hakim Ziyech', position: 'FWD', rating: 86 },
  { name: 'Kylian Moreau', position: 'FWD', rating: 91 },
  { name: 'Youssef En-Nesyri', position: 'FWD', rating: 85 },
  { name: 'Brahim Diaz', position: 'FWD', rating: 87 },
  { name: 'Rafael Leao', position: 'FWD', rating: 88 },
  { name: 'Soufiane Rahimi', position: 'FWD', rating: 84 },
  { name: 'Julian Alvarez', position: 'FWD', rating: 86 },
  { name: 'Timo Werner', position: 'FWD', rating: 79 },
];

export function createSampleTournament(): TournamentState {
  const teams = createTeamsForCount(6);

  // Assign 5 players per team (1 GK + balanced outfield)
  const players: Player[] = SAMPLE_PLAYERS.map((sp, idx) => {
    const teamIndex = idx % 6;
    return {
      id: `player_${idx + 1}`,
      name: sp.name,
      position: sp.position,
      rating: sp.rating,
      teamId: teams[teamIndex].id,
      number: Math.floor(idx / 6) * 2 + 1 + (idx % 3),
    };
  });

  const matches = generateRoundRobinMatches(teams, false);

  const byTeam = (teamId: string) => players.filter((p) => p.teamId === teamId);

  // Populate Rounds 1 & 2 as finished with realistic goals, assists & cards
  const enrichedMatches: Match[] = matches.map((m, idx) => {
    const homePlayers = byTeam(m.homeTeamId);
    const awayPlayers = byTeam(m.awayTeamId);

    if (m.round === 1) {
      if (idx === 0) {
        return {
          ...m,
          status: 'finished',
          events: [
            { id: uid('ev'), type: 'goal', minute: 7, teamId: m.homeTeamId, playerId: homePlayers[4].id, assistPlayerId: homePlayers[2].id },
            { id: uid('ev'), type: 'yellow_card', minute: 14, teamId: m.awayTeamId, playerId: awayPlayers[1].id },
            { id: uid('ev'), type: 'goal', minute: 21, teamId: m.awayTeamId, playerId: awayPlayers[3].id },
            { id: uid('ev'), type: 'goal', minute: 28, teamId: m.homeTeamId, playerId: homePlayers[3].id, assistPlayerId: homePlayers[4].id },
          ],
        };
      }
      if (idx === 1) {
        return {
          ...m,
          status: 'finished',
          events: [
            { id: uid('ev'), type: 'goal', minute: 11, teamId: m.awayTeamId, playerId: awayPlayers[4].id, assistPlayerId: awayPlayers[2].id },
            { id: uid('ev'), type: 'yellow_card', minute: 19, teamId: m.homeTeamId, playerId: homePlayers[1].id },
            { id: uid('ev'), type: 'red_card', minute: 26, teamId: m.homeTeamId, playerId: homePlayers[1].id, note: '2nd yellow / tactical foul' },
            { id: uid('ev'), type: 'goal', minute: 29, teamId: m.awayTeamId, playerId: awayPlayers[3].id },
          ],
        };
      }
      return {
        ...m,
        status: 'finished',
        events: [
          { id: uid('ev'), type: 'goal', minute: 9, teamId: m.homeTeamId, playerId: homePlayers[3].id },
          { id: uid('ev'), type: 'goal', minute: 18, teamId: m.awayTeamId, playerId: awayPlayers[4].id },
        ],
      };
    }

    if (m.round === 2) {
      if (idx === 3) {
        return {
          ...m,
          status: 'finished',
          events: [
            { id: uid('ev'), type: 'goal', minute: 5, teamId: m.homeTeamId, playerId: homePlayers[4].id },
            { id: uid('ev'), type: 'goal', minute: 12, teamId: m.homeTeamId, playerId: homePlayers[4].id, assistPlayerId: homePlayers[2].id },
            { id: uid('ev'), type: 'yellow_card', minute: 17, teamId: m.awayTeamId, playerId: awayPlayers[2].id },
            { id: uid('ev'), type: 'goal', minute: 24, teamId: m.awayTeamId, playerId: awayPlayers[3].id },
            { id: uid('ev'), type: 'goal', minute: 27, teamId: m.homeTeamId, playerId: homePlayers[2].id },
          ],
        };
      }
      if (idx === 4) {
        return {
          ...m,
          status: 'finished',
          events: [
            { id: uid('ev'), type: 'yellow_card', minute: 8, teamId: m.homeTeamId, playerId: homePlayers[2].id },
            { id: uid('ev'), type: 'goal', minute: 16, teamId: m.awayTeamId, playerId: awayPlayers[4].id, assistPlayerId: awayPlayers[3].id },
            { id: uid('ev'), type: 'yellow_card', minute: 22, teamId: m.awayTeamId, playerId: awayPlayers[1].id },
          ],
        };
      }
      return {
        ...m,
        status: 'finished',
        events: [
          { id: uid('ev'), type: 'goal', minute: 10, teamId: m.homeTeamId, playerId: homePlayers[3].id },
          { id: uid('ev'), type: 'goal', minute: 20, teamId: m.awayTeamId, playerId: awayPlayers[4].id },
          { id: uid('ev'), type: 'goal', minute: 25, teamId: m.homeTeamId, playerId: homePlayers[4].id },
        ],
      };
    }

    if (m.round === 3 && idx === 6) {
      return {
        ...m,
        status: 'live',
        events: [
          { id: uid('ev'), type: 'goal', minute: 6, teamId: m.homeTeamId, playerId: homePlayers[4].id },
          { id: uid('ev'), type: 'yellow_card', minute: 13, teamId: m.awayTeamId, playerId: awayPlayers[2].id },
        ],
      };
    }

    return m;
  });

  return {
    settings: {
      name: 'Champions 30 Cup',
      teamCount: 6,
      doubleRoundRobin: false,
      pointsWin: 3,
      pointsDraw: 1,
      pointsLoss: 0,
    },
    players,
    teams,
    matches: enrichedMatches,
  };
}

export function createEmptyTournament(teamCount = 6): TournamentState {
  const teams = createTeamsForCount(teamCount);
  const positions: Position[] = ['GK', 'DEF', 'MID', 'FWD'];
  const players: Player[] = Array.from({ length: 30 }, (_, i) => ({
    id: `player_${i + 1}`,
    name: `Player ${i + 1}`,
    position: i < teamCount ? 'GK' : positions[1 + (i % 3)],
    rating: 75,
    teamId: null,
    number: i + 1,
  }));

  return {
    settings: {
      name: 'Tournoi football',
      teamCount,
      doubleRoundRobin: false,
      pointsWin: 3,
      pointsDraw: 1,
      pointsLoss: 0,
    },
    players,
    teams,
    matches: [],
  };
}
