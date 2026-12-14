import fs from 'node:fs';
import path from 'node:path';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { createEmptyTournament } from '../src/data/seedData.ts';
import type { TournamentState } from '../src/types.ts';

const DATA_DIR = process.env.DB_DIR
  ? path.resolve(process.env.DB_DIR)
  : path.resolve(process.cwd(), 'server', 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'tournament.db');
export const db = new DatabaseSync(DB_PATH);

export type UserRole = 'admin' | 'player';
export type UserStatus = 'pending' | 'approved' | 'rejected';

export interface DbUser {
  id: string;
  username: string;
  display_name: string;
  email: string | null;
  google_sub: string | null;
  phone: string | null;
  avatar_url: string | null;
  password_hash: string;
  role: UserRole;
  status: UserStatus;
  player_id: string | null;
  created_at: string;
}

export interface PublicUser {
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

export function toPublicUser(u: DbUser): PublicUser {
  return {
    id: u.id,
    username: u.username,
    displayName: u.display_name,
    email: u.email ?? null,
    phone: u.phone ?? null,
    avatarUrl: u.avatar_url ?? null,
    role: u.role,
    status: u.status ?? 'approved',
    playerId: u.player_id,
  };
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return timingSafeEqual(keyBuf, derivedBuf);
}

export function initDatabase(): void {
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL COLLATE NOCASE,
      display_name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('admin', 'player')),
      status TEXT NOT NULL DEFAULT 'approved' CHECK(status IN ('pending', 'approved', 'rejected')),
      player_id TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      expires_at INTEGER NOT NULL,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS tournament_state (
      id INTEGER PRIMARY KEY CHECK(id = 1),
      data TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);

  // Migrate existing users table if new columns are missing
  const columns = db.prepare('PRAGMA table_info(users)').all() as Array<{
    name: string;
  }>;
  const colNames = new Set(columns.map((c) => c.name));
  if (!colNames.has('status')) {
    db.exec(
      "ALTER TABLE users ADD COLUMN status TEXT NOT NULL DEFAULT 'approved' CHECK(status IN ('pending', 'approved', 'rejected'))"
    );
  }
  if (!colNames.has('email')) {
    db.exec('ALTER TABLE users ADD COLUMN email TEXT');
    db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email ON users(email)');
  }
  if (!colNames.has('google_sub')) {
    db.exec('ALTER TABLE users ADD COLUMN google_sub TEXT');
    db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_users_google_sub ON users(google_sub)');
  }
  if (!colNames.has('phone')) {
    db.exec('ALTER TABLE users ADD COLUMN phone TEXT');
  }
  if (!colNames.has('avatar_url')) {
    db.exec('ALTER TABLE users ADD COLUMN avatar_url TEXT');
  }

  // Seed exactly 2 admin accounts + 1 demo player if no users exist
  const countRow = db.prepare('SELECT COUNT(*) as cnt FROM users').get() as {
    cnt: number;
  };
  if (countRow.cnt === 0) {
    const now = new Date().toISOString();
    const insertUser = db.prepare(`
      INSERT INTO users (id, username, display_name, password_hash, role, player_id, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    insertUser.run(
      'user_admin_1',
      'admin1',
      'Admin 1',
      hashPassword('Admin123!'),
      'admin',
      null,
      now
    );
    insertUser.run(
      'user_admin_2',
      'admin2',
      'Admin 2',
      hashPassword('Admin234!'),
      'admin',
      null,
      now
    );
    insertUser.run(
      'user_player_1',
      'player1',
      'Yassine Bounou',
      hashPassword('Player123!'),
      'player',
      'player_1',
      now
    );
  }

  // Seed tournament state if empty (clean empty state, no fake matches/goals)
  const stateRow = db
    .prepare('SELECT id FROM tournament_state WHERE id = 1')
    .get();
  if (!stateRow) {
    const empty = createEmptyTournament(6);
    db.prepare(
      'INSERT INTO tournament_state (id, data, updated_at) VALUES (1, ?, ?)'
    ).run(JSON.stringify(empty), new Date().toISOString());
  }
}

export function getTournamentState(): {
  state: TournamentState;
  updatedAt: string;
} {
  const row = db
    .prepare('SELECT data, updated_at FROM tournament_state WHERE id = 1')
    .get() as { data: string; updated_at: string } | undefined;

  if (!row) {
    const empty = createEmptyTournament(6);
    const now = new Date().toISOString();
    db.prepare(
      'INSERT INTO tournament_state (id, data, updated_at) VALUES (1, ?, ?)'
    ).run(JSON.stringify(empty), now);
    return { state: empty, updatedAt: now };
  }

  return {
    state: JSON.parse(row.data) as TournamentState,
    updatedAt: row.updated_at,
  };
}

export function saveTournamentState(state: TournamentState): string {
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO tournament_state (id, data, updated_at)
     VALUES (1, ?, ?)
     ON CONFLICT(id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`
  ).run(JSON.stringify(state), now);
  return now;
}

export function createSession(userId: string): string {
  const token = randomBytes(32).toString('hex');
  const expiresAt = Date.now() + 1000 * 60 * 60 * 24 * 7; // 7 days
  db.prepare(
    'INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)'
  ).run(token, userId, expiresAt);
  return token;
}

export function getUserBySessionToken(token: string): DbUser | null {
  if (!token) return null;
  const row = db
    .prepare(
      `SELECT u.* FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token = ? AND s.expires_at > ?`
    )
    .get(token, Date.now()) as DbUser | undefined;
  return row ?? null;
}

export function deleteSession(token: string): void {
  if (!token) return;
  db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
}
