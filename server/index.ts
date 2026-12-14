import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';

const envPath = path.resolve(process.cwd(), '.env');
if (fs.existsSync(envPath)) {
  process.loadEnvFile(envPath);
}
import {
  createSession,
  db,
  deleteSession,
  getTournamentState,
  getUserBySessionToken,
  initDatabase,
  saveTournamentState,
  toPublicUser,
  type DbUser,
} from './db.ts';
import type { TournamentState } from '../src/types.ts';
import { normalizeMoroccanPhone } from '../src/utils/phone.ts';
import { sortPlayersInOrder } from '../src/utils/tournament.ts';
import { notifyAdminNewPlayer } from './notify.ts';

initDatabase();

const app = express();
const PORT = Number(process.env.PORT || 3001);
const SESSION_COOKIE = 'pm30_session';

app.use(express.json({ limit: '2mb' }));

interface AuthedRequest extends Request {
  user?: DbUser;
  sessionToken?: string;
}

function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.cookie;
  if (!header) return {};
  const result: Record<string, string> = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    result[key] = val;
  }
  return result;
}

function autoAssignNextPlayerSlot(
  userId: string,
  displayName: string
): string | null {
  const { state } = getTournamentState();
  const usedRows = db
    .prepare('SELECT player_id FROM users WHERE player_id IS NOT NULL AND id != ?')
    .all(userId) as Array<{ player_id: string }>;
  const usedIds = new Set(usedRows.map((r) => r.player_id));
  const available = sortPlayersInOrder(state.players).find(
    (p) => !usedIds.has(p.id)
  );
  if (!available) return null;

  db.prepare('UPDATE users SET player_id = ? WHERE id = ?').run(
    available.id,
    userId
  );

  if (/^Player \d+$/i.test(available.name)) {
    const nextState: TournamentState = {
      ...state,
      players: state.players.map((p) =>
        p.id === available.id ? { ...p, name: displayName } : p
      ),
    };
    saveTournamentState(nextState);
  }

  return available.id;
}

function setSessionCookie(res: Response, token: string): void {
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 1000 * 60 * 60 * 24 * 7,
  });
}

function requireSession(req: AuthedRequest, res: Response, next: NextFunction) {
  const cookies = parseCookies(req);
  const token = cookies[SESSION_COOKIE];
  if (!token) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  const user = getUserBySessionToken(token);
  if (!user) {
    res.status(401).json({ error: 'Invalid or expired session' });
    return;
  }
  req.user = user;
  req.sessionToken = token;
  next();
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  requireSession(req, res, () => {
    if (req.user?.status !== 'approved') {
      res.status(403).json({
        error:
          req.user?.status === 'pending'
            ? 'Your account is pending admin approval.'
            : 'Your account request was declined.',
      });
      return;
    }
    next();
  });
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  requireAuth(req, res, () => {
    if (req.user?.role !== 'admin') {
      res.status(403).json({
        error: 'Only tournament admins can modify matches, draws, or players.',
      });
      return;
    }
    next();
  });
}

// Auth Routes (Google Sign-In + Phone Onboarding)
app.get('/api/auth/config', (_req, res) => {
  res.json({
    googleClientId: process.env.GOOGLE_CLIENT_ID || '',
  });
});

app.post('/api/auth/google', async (req, res) => {
  const googleClientId = process.env.GOOGLE_CLIENT_ID || '';
  if (!googleClientId) {
    res.status(500).json({
      error: 'GOOGLE_CLIENT_ID is not configured on the server.',
    });
    return;
  }

  const credential = String(req.body?.credential ?? '').trim();
  if (!credential) {
    res.status(400).json({ error: 'Missing Google credential token.' });
    return;
  }

  try {
    const verifyRes = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`
    );
    if (!verifyRes.ok) {
      res.status(401).json({ error: 'Invalid Google sign-in token.' });
      return;
    }

    const payload = (await verifyRes.json()) as {
      aud?: string;
      sub?: string;
      email?: string;
      email_verified?: string | boolean;
      name?: string;
      picture?: string;
    };

    if (payload.aud !== googleClientId) {
      res.status(401).json({ error: 'Google token audience mismatch.' });
      return;
    }
    if (!payload.sub || !payload.email || (payload.email_verified !== true && payload.email_verified !== 'true')) {
      res.status(401).json({ error: 'Google account email is not verified.' });
      return;
    }

    const email = payload.email.toLowerCase();
    const googleSub = payload.sub;
    const displayName = (payload.name || email.split('@')[0]).trim();
    const avatarUrl = payload.picture || null;

    let user = db
      .prepare('SELECT * FROM users WHERE google_sub = ? OR LOWER(email) = ?')
      .get(googleSub, email) as DbUser | undefined;

    if (!user) {
      const adminEmails = (process.env.ADMIN_EMAILS || '')
        .split(',')
        .map((e) => e.trim().toLowerCase())
        .filter(Boolean);

      const googleAdminRow = db
        .prepare(
          "SELECT COUNT(*) as cnt FROM users WHERE role = 'admin' AND google_sub IS NOT NULL AND status = 'approved'"
        )
        .get() as { cnt: number };

      const isDesignatedAdmin =
        adminEmails.includes(email) || googleAdminRow.cnt === 0;

      const baseUsername =
        email
          .split('@')[0]
          .replace(/[^a-zA-Z0-9_.-]/g, '')
          .slice(0, 20) || 'player';
      let username = baseUsername;
      const existingUsername = db
        .prepare('SELECT id FROM users WHERE username = ?')
        .get(username);
      if (existingUsername) {
        username = `${baseUsername}_${randomBytes(2).toString('hex')}`;
      }

      const id = `user_${randomBytes(8).toString('hex')}`;
      const now = new Date().toISOString();
      db.prepare(
        `INSERT INTO users (id, username, display_name, email, google_sub, phone, avatar_url, password_hash, role, status, player_id, created_at)
         VALUES (?, ?, ?, ?, ?, NULL, ?, '', ?, ?, NULL, ?)`
      ).run(
        id,
        username,
        displayName,
        email,
        googleSub,
        avatarUrl,
        isDesignatedAdmin ? 'admin' : 'player',
        isDesignatedAdmin ? 'approved' : 'pending',
        now
      );

      user = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as DbUser;
    } else {
      db.prepare(
        'UPDATE users SET google_sub = ?, email = ?, avatar_url = COALESCE(?, avatar_url) WHERE id = ?'
      ).run(googleSub, email, avatarUrl, user.id);
      user = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id) as DbUser;
    }

    if (user.status === 'approved' && !user.player_id) {
      autoAssignNextPlayerSlot(user.id, user.display_name);
      user = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id) as DbUser;
    }

    const token = createSession(user.id);
    setSessionCookie(res, token);
    res.json({ user: toPublicUser(user) });
  } catch {
    res.status(500).json({ error: 'Failed to verify Google sign-in.' });
  }
});

app.post('/api/auth/phone', requireSession, (req: AuthedRequest, res) => {
  const user = req.user!;
  const normalizedPhone = normalizeMoroccanPhone(String(req.body?.phone ?? ''));
  if (!normalizedPhone) {
    res.status(400).json({
      error:
        'Please enter a valid Moroccan phone number (e.g. 06 12 34 56 78 or +212 6 12 34 56 78).',
    });
    return;
  }

  const nextDisplay = String(req.body?.displayName ?? '').trim() || user.display_name;
  let nextAvatarUrl = user.avatar_url;
  if (req.body?.avatarUrl !== undefined) {
    const str = req.body.avatarUrl ? String(req.body.avatarUrl) : '';
    if (!str) {
      nextAvatarUrl = null;
    } else if (
      (str.startsWith('data:image/') || str.startsWith('https://')) &&
      str.length <= 300_000
    ) {
      nextAvatarUrl = str;
    }
  }

  db.prepare(
    'UPDATE users SET phone = ?, display_name = ?, avatar_url = ? WHERE id = ?'
  ).run(normalizedPhone, nextDisplay, nextAvatarUrl, user.id);

  const updated = db
    .prepare('SELECT * FROM users WHERE id = ?')
    .get(user.id) as DbUser;

  if (updated.status === 'pending') {
    notifyAdminNewPlayer(updated).catch(() => {});
  }

  res.json({ user: toPublicUser(updated) });
});

app.post('/api/auth/logout', (req: AuthedRequest, res) => {
  const cookies = parseCookies(req);
  const token = cookies[SESSION_COOKIE];
  if (token) deleteSession(token);
  res.clearCookie(SESSION_COOKIE, { path: '/' });
  res.json({ ok: true });
});

app.get('/api/auth/me', requireSession, (req: AuthedRequest, res) => {
  let user = req.user!;
  if (user.status === 'approved' && !user.player_id) {
    autoAssignNextPlayerSlot(user.id, user.display_name);
    user = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id) as DbUser;
  }
  res.json({ user: toPublicUser(user) });
});

app.patch('/api/auth/account', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const { displayName, phone, playerId, avatarUrl } = req.body ?? {};

  const nextDisplay =
    displayName !== undefined ? String(displayName).trim() : user.display_name;
  let nextPhone = user.phone;
  if (phone !== undefined) {
    const raw = String(phone).trim();
    if (!raw) {
      nextPhone = null;
    } else {
      const normalized = normalizeMoroccanPhone(raw);
      if (!normalized) {
        res.status(400).json({
          error:
            'Please enter a valid Moroccan phone number (e.g. 06 12 34 56 78 or +212 6 12 34 56 78).',
        });
        return;
      }
      nextPhone = normalized;
    }
  }
  const nextPlayerId =
    playerId !== undefined ? (playerId ? String(playerId) : null) : user.player_id;

  let nextAvatarUrl = user.avatar_url;
  if (avatarUrl !== undefined) {
    if (avatarUrl === null || avatarUrl === '') {
      nextAvatarUrl = null;
    } else {
      const str = String(avatarUrl);
      if (
        (!str.startsWith('data:image/') && !str.startsWith('https://')) ||
        str.length > 300_000
      ) {
        res.status(400).json({ error: 'Invalid or too-large profile image.' });
        return;
      }
      nextAvatarUrl = str;
    }
  }

  if (!nextDisplay) {
    res.status(400).json({ error: 'Display name cannot be empty.' });
    return;
  }

  db.prepare(
    `UPDATE users
     SET display_name = ?, phone = ?, player_id = ?, avatar_url = ?
     WHERE id = ?`
  ).run(nextDisplay, nextPhone, nextPlayerId, nextAvatarUrl, user.id);

  const updated = db
    .prepare('SELECT * FROM users WHERE id = ?')
    .get(user.id) as DbUser;

  res.json({ user: toPublicUser(updated) });
});

// Tournament Routes
app.get('/api/tournament', requireAuth, (_req, res) => {
  const { state, updatedAt } = getTournamentState();
  const linkedRows = db
    .prepare(
      "SELECT player_id, phone, avatar_url FROM users WHERE status = 'approved' AND player_id IS NOT NULL"
    )
    .all() as Array<{
    player_id: string;
    phone: string | null;
    avatar_url: string | null;
  }>;

  const playerPhones: Record<string, string> = {};
  const playerAvatars: Record<string, string> = {};

  for (const p of state.players) {
    if (p.avatarUrl) {
      playerAvatars[p.id] = p.avatarUrl;
    }
  }
  for (const r of linkedRows) {
    if (r.phone) {
      playerPhones[r.player_id] = r.phone;
    }
    if (r.avatar_url) {
      playerAvatars[r.player_id] = r.avatar_url;
    }
  }

  res.json({
    state,
    updatedAt,
    joinedCount: linkedRows.length,
    playerPhones,
    playerAvatars,
  });
});

app.put('/api/tournament', requireAdmin, (req, res) => {
  const incoming = req.body?.state as TournamentState | undefined;
  if (
    !incoming ||
    !incoming.settings ||
    !Array.isArray(incoming.players) ||
    !Array.isArray(incoming.teams) ||
    !Array.isArray(incoming.matches)
  ) {
    res.status(400).json({ error: 'Invalid tournament state payload.' });
    return;
  }

  const updatedAt = saveTournamentState(incoming);
  res.json({ ok: true, updatedAt });
});

// Team Captain Voting & Captain Team Rename Routes
app.post('/api/team/vote-captain', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!user.player_id) {
    res.status(400).json({
      error: 'Link your account to a player profile first (in My Account) to vote for captain.',
    });
    return;
  }

  const candidatePlayerId = String(req.body?.candidatePlayerId ?? '').trim();
  if (!candidatePlayerId) {
    res.status(400).json({ error: 'Missing candidatePlayerId.' });
    return;
  }

  const { state } = getTournamentState();
  const voterPlayer = state.players.find((p) => p.id === user.player_id);
  if (!voterPlayer || !voterPlayer.teamId) {
    res.status(400).json({
      error: 'You must be assigned to a team before voting for captain.',
    });
    return;
  }

  const candidate = state.players.find((p) => p.id === candidatePlayerId);
  if (!candidate || candidate.teamId !== voterPlayer.teamId) {
    res.status(400).json({
      error: 'You can only vote for a player on your own team.',
    });
    return;
  }

  const teamId = voterPlayer.teamId;
  const teamPlayers = new Set(
    state.players.filter((p) => p.teamId === teamId).map((p) => p.id)
  );

  const nextTeams = state.teams.map((t) => {
    if (t.id !== teamId) return t;
    const votes: Record<string, string> = { ...(t.captainVotes ?? {}) };
    votes[voterPlayer.id] = candidate.id;

    // Tally votes for current squad members only
    const counts = new Map<string, number>();
    for (const [voterId, candId] of Object.entries(votes)) {
      if (!teamPlayers.has(voterId) || !teamPlayers.has(candId)) continue;
      counts.set(candId, (counts.get(candId) ?? 0) + 1);
    }

    let topCaptainId: string | null = t.captainId ?? null;
    let topVotes = topCaptainId ? (counts.get(topCaptainId) ?? 0) : -1;
    for (const [candId, cnt] of counts.entries()) {
      if (cnt > topVotes) {
        topVotes = cnt;
        topCaptainId = candId;
      }
    }

    return {
      ...t,
      captainVotes: votes,
      captainId: topCaptainId,
    };
  });

  const nextState: TournamentState = { ...state, teams: nextTeams };
  const updatedAt = saveTournamentState(nextState);
  res.json({ state: nextState, updatedAt });
});

app.patch('/api/team/rename', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const teamId = String(req.body?.teamId ?? '').trim();
  const name = String(req.body?.name ?? '').trim();
  const rawShort = String(req.body?.shortName ?? '').trim();

  if (!teamId || !name) {
    res.status(400).json({ error: 'Team ID and name are required.' });
    return;
  }

  const { state } = getTournamentState();
  const targetTeam = state.teams.find((t) => t.id === teamId);
  if (!targetTeam) {
    res.status(404).json({ error: 'Team not found.' });
    return;
  }

  const isCaptain =
    Boolean(user.player_id) && targetTeam.captainId === user.player_id;
  if (user.role !== 'admin' && !isCaptain) {
    res.status(403).json({
      error: 'Only the team captain or an admin can rename this team.',
    });
    return;
  }

  const shortName =
    rawShort.toUpperCase().slice(0, 3) ||
    name
      .replace(/[^a-zA-Z0-9]/g, '')
      .slice(0, 3)
      .toUpperCase() ||
    targetTeam.shortName;

  const nextState: TournamentState = {
    ...state,
    teams: state.teams.map((t) =>
      t.id === teamId ? { ...t, name: name.slice(0, 32), shortName } : t
    ),
  };

  const updatedAt = saveTournamentState(nextState);
  res.json({ state: nextState, updatedAt });
});

// Admin User Management Routes
app.get('/api/admin/users', requireAdmin, (_req, res) => {
  const rows = db
    .prepare(
      `SELECT * FROM users
       ORDER BY CASE status WHEN 'pending' THEN 0 WHEN 'approved' THEN 1 ELSE 2 END, created_at DESC`
    )
    .all() as unknown as DbUser[];

  res.json({
    users: rows.map((u) => ({
      ...toPublicUser(u),
      createdAt: u.created_at,
    })),
  });
});

app.patch('/api/admin/users/:id', requireAdmin, (req: AuthedRequest, res) => {
  const targetId = String(req.params.id);
  const target = db
    .prepare('SELECT * FROM users WHERE id = ?')
    .get(targetId) as DbUser | undefined;

  if (!target) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  const { status, role, playerId, displayName } = req.body ?? {};
  const nextStatus =
    status === 'pending' || status === 'approved' || status === 'rejected'
      ? status
      : target.status;
  const nextRole =
    role === 'admin' || role === 'player' ? role : target.role;
  let nextPlayerId =
    playerId !== undefined ? (playerId ? String(playerId) : null) : target.player_id;
  const nextDisplay =
    displayName !== undefined && String(displayName).trim()
      ? String(displayName).trim()
      : target.display_name;

  if (target.id === req.user?.id && (nextRole !== 'admin' || nextStatus !== 'approved')) {
    res.status(400).json({ error: 'You cannot demote or suspend your own admin account.' });
    return;
  }

  // Auto-link to the next available player slot in order when approving
  if (nextStatus === 'approved' && !nextPlayerId && playerId === undefined) {
    nextPlayerId = autoAssignNextPlayerSlot(targetId, nextDisplay);
  }

  db.prepare(
    `UPDATE users
     SET status = ?, role = ?, player_id = ?, display_name = ?
     WHERE id = ?`
  ).run(nextStatus, nextRole, nextPlayerId, nextDisplay, targetId);

  if (nextStatus !== 'approved') {
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(targetId);
  }

  const updated = db
    .prepare('SELECT * FROM users WHERE id = ?')
    .get(targetId) as DbUser;

  res.json({
    user: {
      ...toPublicUser(updated),
      createdAt: updated.created_at,
    },
  });
});

app.delete('/api/admin/users/:id', requireAdmin, (req: AuthedRequest, res) => {
  const targetId = String(req.params.id);
  if (targetId === req.user?.id) {
    res.status(400).json({ error: 'You cannot delete your own account.' });
    return;
  }

  const result = db.prepare('DELETE FROM users WHERE id = ?').run(targetId);
  if (result.changes === 0) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  res.json({ ok: true });
});

// Serve built frontend (dist/) in production when present
const distDir = path.resolve(process.cwd(), 'dist');
if (fs.existsSync(path.join(distDir, 'index.html'))) {
  app.use(express.static(distDir));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`Tournoi Football API listening on http://localhost:${PORT}`);
});
