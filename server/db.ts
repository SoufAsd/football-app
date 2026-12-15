import fs from 'node:fs';
import path from 'node:path';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { Pool } from 'pg';
import { createEmptyTournament } from '../src/data/seedData.ts';
import type { TournamentState } from '../src/types.ts';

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

let pgPool: Pool | null = null;
let sqliteDb: DatabaseSync | null = null;

function isPostgres(): boolean {
  return Boolean((process.env.DATABASE_URL || '').trim());
}

function getPool(): Pool {
  if (!pgPool) {
    const url = (process.env.DATABASE_URL || '').trim();
    const isLocal = url.includes('localhost') || url.includes('127.0.0.1');
    pgPool = new Pool({
      connectionString: url,
      ssl: isLocal ? false : { rejectUnauthorized: false },
    });
  }
  return pgPool;
}

function getSqlite(): DatabaseSync {
  if (!sqliteDb) {
    const dataDir = process.env.DB_DIR
      ? path.resolve(process.env.DB_DIR)
      : path.resolve(process.cwd(), 'server', 'data');
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    sqliteDb = new DatabaseSync(path.join(dataDir, 'tournament.db'));
  }
  return sqliteDb;
}

export async function initDatabase(): Promise<void> {
  if (isPostgres()) {
    const pool = getPool();
    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        username TEXT UNIQUE NOT NULL,
        display_name TEXT NOT NULL,
        email TEXT UNIQUE,
        google_sub TEXT UNIQUE,
        phone TEXT,
        avatar_url TEXT,
        password_hash TEXT NOT NULL DEFAULT '',
        role TEXT NOT NULL CHECK(role IN ('admin', 'player')),
        status TEXT NOT NULL DEFAULT 'approved' CHECK(status IN ('pending', 'approved', 'rejected')),
        player_id TEXT,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS sessions (
        token TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        expires_at BIGINT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS tournament_state (
        id INTEGER PRIMARY KEY CHECK(id = 1),
        data TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
    `);

    const stateRes = await pool.query(
      'SELECT id FROM tournament_state WHERE id = 1'
    );
    if (stateRes.rowCount === 0) {
      const empty = createEmptyTournament(6);
      await pool.query(
        'INSERT INTO tournament_state (id, data, updated_at) VALUES (1, $1, $2)',
        [JSON.stringify(empty), new Date().toISOString()]
      );
    }
    return;
  }

  const db = getSqlite();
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
    db.exec(
      'CREATE UNIQUE INDEX IF NOT EXISTS idx_users_google_sub ON users(google_sub)'
    );
  }
  if (!colNames.has('phone')) {
    db.exec('ALTER TABLE users ADD COLUMN phone TEXT');
  }
  if (!colNames.has('avatar_url')) {
    db.exec('ALTER TABLE users ADD COLUMN avatar_url TEXT');
  }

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

export async function getTournamentState(): Promise<{
  state: TournamentState;
  updatedAt: string;
}> {
  if (isPostgres()) {
    const pool = getPool();
    const res = await pool.query<{ data: string; updated_at: string }>(
      'SELECT data, updated_at FROM tournament_state WHERE id = 1'
    );
    if (res.rows[0]) {
      return {
        state: JSON.parse(res.rows[0].data) as TournamentState,
        updatedAt: res.rows[0].updated_at,
      };
    }
    const empty = createEmptyTournament(6);
    const now = new Date().toISOString();
    await pool.query(
      'INSERT INTO tournament_state (id, data, updated_at) VALUES (1, $1, $2)',
      [JSON.stringify(empty), now]
    );
    return { state: empty, updatedAt: now };
  }

  const db = getSqlite();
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

export async function saveTournamentState(
  state: TournamentState
): Promise<string> {
  const now = new Date().toISOString();
  const payload = JSON.stringify(state);

  if (isPostgres()) {
    await getPool().query(
      'UPDATE tournament_state SET data = $1, updated_at = $2 WHERE id = 1',
      [payload, now]
    );
    return now;
  }

  getSqlite()
    .prepare('UPDATE tournament_state SET data = ?, updated_at = ? WHERE id = 1')
    .run(payload, now);
  return now;
}

export async function createSession(userId: string): Promise<string> {
  const token = randomBytes(32).toString('hex');
  const expiresAt = Date.now() + 1000 * 60 * 60 * 24 * 7;

  if (isPostgres()) {
    await getPool().query(
      'INSERT INTO sessions (token, user_id, expires_at) VALUES ($1, $2, $3)',
      [token, userId, expiresAt]
    );
    return token;
  }

  getSqlite()
    .prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)')
    .run(token, userId, expiresAt);
  return token;
}

export async function getUserBySessionToken(
  token: string
): Promise<DbUser | null> {
  if (isPostgres()) {
    const res = await getPool().query<DbUser & { expires_at: string }>(
      `SELECT u.*, s.expires_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token = $1`,
      [token]
    );
    const row = res.rows[0];
    if (!row) return null;
    if (Number(row.expires_at) < Date.now()) {
      await getPool().query('DELETE FROM sessions WHERE token = $1', [token]);
      return null;
    }
    return row;
  }

  const db = getSqlite();
  const row = db
    .prepare(
      `SELECT u.*, s.expires_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token = ?`
    )
    .get(token) as (DbUser & { expires_at: number }) | undefined;

  if (!row) return null;
  if (row.expires_at < Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
    return null;
  }
  return row;
}

export async function deleteSession(token: string): Promise<void> {
  if (isPostgres()) {
    await getPool().query('DELETE FROM sessions WHERE token = $1', [token]);
    return;
  }
  getSqlite().prepare('DELETE FROM sessions WHERE token = ?').run(token);
}

export async function deleteUserSessions(userId: string): Promise<void> {
  if (isPostgres()) {
    await getPool().query('DELETE FROM sessions WHERE user_id = $1', [userId]);
    return;
  }
  getSqlite().prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
}

export const dbStore = {
  findUserByGoogleOrEmail: async (
    googleSub: string,
    email: string
  ): Promise<DbUser | null> => {
    if (isPostgres()) {
      const res = await getPool().query<DbUser>(
        'SELECT * FROM users WHERE google_sub = $1 OR LOWER(email) = $2 LIMIT 1',
        [googleSub, email.toLowerCase()]
      );
      return res.rows[0] ?? null;
    }
    const row = getSqlite()
      .prepare('SELECT * FROM users WHERE google_sub = ? OR LOWER(email) = ?')
      .get(googleSub, email.toLowerCase()) as DbUser | undefined;
    return row ?? null;
  },

  findUserById: async (id: string): Promise<DbUser | null> => {
    if (isPostgres()) {
      const res = await getPool().query<DbUser>(
        'SELECT * FROM users WHERE id = $1 LIMIT 1',
        [id]
      );
      return res.rows[0] ?? null;
    }
    const row = getSqlite()
      .prepare('SELECT * FROM users WHERE id = ?')
      .get(id) as DbUser | undefined;
    return row ?? null;
  },

  usernameExists: async (username: string): Promise<boolean> => {
    if (isPostgres()) {
      const res = await getPool().query(
        'SELECT id FROM users WHERE LOWER(username) = LOWER($1) LIMIT 1',
        [username]
      );
      return (res.rowCount ?? 0) > 0;
    }
    return Boolean(
      getSqlite().prepare('SELECT id FROM users WHERE username = ?').get(username)
    );
  },

  countApprovedGoogleAdmins: async (): Promise<number> => {
    if (isPostgres()) {
      const res = await getPool().query<{ cnt: string }>(
        "SELECT COUNT(*) as cnt FROM users WHERE role = 'admin' AND google_sub IS NOT NULL AND status = 'approved'"
      );
      return Number(res.rows[0]?.cnt ?? 0);
    }
    const row = getSqlite()
      .prepare(
        "SELECT COUNT(*) as cnt FROM users WHERE role = 'admin' AND google_sub IS NOT NULL AND status = 'approved'"
      )
      .get() as { cnt: number };
    return row.cnt;
  },

  createGoogleUser: async (input: {
    id: string;
    username: string;
    displayName: string;
    email: string;
    googleSub: string;
    avatarUrl: string | null;
    role: UserRole;
    status: UserStatus;
    createdAt: string;
  }): Promise<DbUser> => {
    if (isPostgres()) {
      await getPool().query(
        `INSERT INTO users (id, username, display_name, email, google_sub, phone, avatar_url, password_hash, role, status, player_id, created_at)
         VALUES ($1, $2, $3, $4, $5, NULL, $6, '', $7, $8, NULL, $9)`,
        [
          input.id,
          input.username,
          input.displayName,
          input.email,
          input.googleSub,
          input.avatarUrl,
          input.role,
          input.status,
          input.createdAt,
        ]
      );
      return (await dbStore.findUserById(input.id))!;
    }

    getSqlite()
      .prepare(
        `INSERT INTO users (id, username, display_name, email, google_sub, phone, avatar_url, password_hash, role, status, player_id, created_at)
         VALUES (?, ?, ?, ?, ?, NULL, ?, '', ?, ?, NULL, ?)`
      )
      .run(
        input.id,
        input.username,
        input.displayName,
        input.email,
        input.googleSub,
        input.avatarUrl,
        input.role,
        input.status,
        input.createdAt
      );
    return (await dbStore.findUserById(input.id))!;
  },

  updateUserGoogleLogin: async (
    id: string,
    googleSub: string,
    email: string,
    avatarUrl: string | null
  ): Promise<DbUser> => {
    if (isPostgres()) {
      await getPool().query(
        'UPDATE users SET google_sub = $1, email = $2, avatar_url = COALESCE(avatar_url, $3) WHERE id = $4',
        [googleSub, email, avatarUrl, id]
      );
      return (await dbStore.findUserById(id))!;
    }
    getSqlite()
      .prepare(
        'UPDATE users SET google_sub = ?, email = ?, avatar_url = COALESCE(avatar_url, ?) WHERE id = ?'
      )
      .run(googleSub, email, avatarUrl, id);
    return (await dbStore.findUserById(id))!;
  },

  updateUserPhoneProfile: async (
    id: string,
    phone: string,
    displayName: string,
    avatarUrl: string | null
  ): Promise<DbUser> => {
    if (isPostgres()) {
      await getPool().query(
        'UPDATE users SET phone = $1, display_name = $2, avatar_url = $3 WHERE id = $4',
        [phone, displayName, avatarUrl, id]
      );
      return (await dbStore.findUserById(id))!;
    }
    getSqlite()
      .prepare(
        'UPDATE users SET phone = ?, display_name = ?, avatar_url = ? WHERE id = ?'
      )
      .run(phone, displayName, avatarUrl, id);
    return (await dbStore.findUserById(id))!;
  },

  updateUserAccount: async (
    id: string,
    displayName: string,
    phone: string | null,
    playerId: string | null,
    avatarUrl: string | null
  ): Promise<DbUser> => {
    if (isPostgres()) {
      await getPool().query(
        'UPDATE users SET display_name = $1, phone = $2, player_id = $3, avatar_url = $4 WHERE id = $5',
        [displayName, phone, playerId, avatarUrl, id]
      );
      return (await dbStore.findUserById(id))!;
    }
    getSqlite()
      .prepare(
        'UPDATE users SET display_name = ?, phone = ?, player_id = ?, avatar_url = ? WHERE id = ?'
      )
      .run(displayName, phone, playerId, avatarUrl, id);
    return (await dbStore.findUserById(id))!;
  },

  setUserPlayerId: async (userId: string, playerId: string): Promise<void> => {
    if (isPostgres()) {
      await getPool().query('UPDATE users SET player_id = $1 WHERE id = $2', [
        playerId,
        userId,
      ]);
      return;
    }
    getSqlite()
      .prepare('UPDATE users SET player_id = ? WHERE id = ?')
      .run(playerId, userId);
  },

  listUsedPlayerIdsExcept: async (excludeUserId: string): Promise<string[]> => {
    if (isPostgres()) {
      const res = await getPool().query<{ player_id: string }>(
        'SELECT player_id FROM users WHERE player_id IS NOT NULL AND id != $1',
        [excludeUserId]
      );
      return res.rows.map((r) => r.player_id);
    }
    const rows = getSqlite()
      .prepare('SELECT player_id FROM users WHERE player_id IS NOT NULL AND id != ?')
      .all(excludeUserId) as Array<{ player_id: string }>;
    return rows.map((r) => r.player_id);
  },

  listApprovedLinkedUsers: async (): Promise<
    Array<{
      player_id: string;
      display_name: string;
      phone: string | null;
      avatar_url: string | null;
    }>
  > => {
    if (isPostgres()) {
      const res = await getPool().query<{
        player_id: string;
        display_name: string;
        phone: string | null;
        avatar_url: string | null;
      }>(
        "SELECT player_id, display_name, phone, avatar_url FROM users WHERE status = 'approved' AND player_id IS NOT NULL"
      );
      return res.rows;
    }
    return getSqlite()
      .prepare(
        "SELECT player_id, display_name, phone, avatar_url FROM users WHERE status = 'approved' AND player_id IS NOT NULL"
      )
      .all() as Array<{
      player_id: string;
      display_name: string;
      phone: string | null;
      avatar_url: string | null;
    }>;
  },

  listAllUsers: async (): Promise<DbUser[]> => {
    const sql = `SELECT * FROM users
      ORDER BY CASE status WHEN 'pending' THEN 0 WHEN 'approved' THEN 1 ELSE 2 END, created_at DESC`;
    if (isPostgres()) {
      const res = await getPool().query<DbUser>(sql);
      return res.rows;
    }
    return getSqlite().prepare(sql).all() as unknown as DbUser[];
  },

  updateAdminUser: async (
    id: string,
    status: UserStatus,
    role: UserRole,
    playerId: string | null,
    displayName: string
  ): Promise<DbUser> => {
    if (isPostgres()) {
      await getPool().query(
        'UPDATE users SET status = $1, role = $2, player_id = $3, display_name = $4 WHERE id = $5',
        [status, role, playerId, displayName, id]
      );
      return (await dbStore.findUserById(id))!;
    }
    getSqlite()
      .prepare(
        'UPDATE users SET status = ?, role = ?, player_id = ?, display_name = ? WHERE id = ?'
      )
      .run(status, role, playerId, displayName, id);
    return (await dbStore.findUserById(id))!;
  },

  deleteUserById: async (id: string): Promise<boolean> => {
    if (isPostgres()) {
      const res = await getPool().query('DELETE FROM users WHERE id = $1', [id]);
      return (res.rowCount ?? 0) > 0;
    }
    const res = getSqlite().prepare('DELETE FROM users WHERE id = ?').run(id);
    return res.changes > 0;
  },
};
