import type {
  AdminUserRecord,
  AuthUser,
  TournamentState,
  UserRole,
  UserStatus,
} from '../types';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers ?? {}),
    },
    ...options,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  authConfig: () => request<{ googleClientId: string }>('/api/auth/config'),

  me: () => request<{ user: AuthUser }>('/api/auth/me'),

  googleLogin: (credential: string) =>
    request<{ user: AuthUser }>('/api/auth/google', {
      method: 'POST',
      body: JSON.stringify({ credential }),
    }),

  savePhone: (phone: string, displayName?: string, avatarUrl?: string | null) =>
    request<{ user: AuthUser }>('/api/auth/phone', {
      method: 'POST',
      body: JSON.stringify({ phone, displayName, avatarUrl }),
    }),

  logout: () =>
    request<{ ok: boolean }>('/api/auth/logout', {
      method: 'POST',
    }),

  updateAccount: (payload: {
    displayName?: string;
    phone?: string;
    playerId?: string | null;
    avatarUrl?: string | null;
  }) =>
    request<{ user: AuthUser }>('/api/auth/account', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getTournament: () =>
    request<{
      state: TournamentState;
      updatedAt: string;
      joinedCount: number;
      playerPhones: Record<string, string>;
      playerAvatars: Record<string, string>;
    }>('/api/tournament'),

  saveTournament: (state: TournamentState) =>
    request<{ ok: boolean; updatedAt: string }>('/api/tournament', {
      method: 'PUT',
      body: JSON.stringify({ state }),
    }),

  voteCaptain: (candidatePlayerId: string) =>
    request<{ state: TournamentState; updatedAt: string }>(
      '/api/team/vote-captain',
      {
        method: 'POST',
        body: JSON.stringify({ candidatePlayerId }),
      }
    ),

  renameTeamAsCaptain: (teamId: string, name: string, shortName?: string) =>
    request<{ state: TournamentState; updatedAt: string }>('/api/team/rename', {
      method: 'PATCH',
      body: JSON.stringify({ teamId, name, shortName }),
    }),

  listUsers: () =>
    request<{ users: AdminUserRecord[] }>('/api/admin/users'),

  updateUser: (
    id: string,
    payload: {
      status?: UserStatus;
      role?: UserRole;
      playerId?: string | null;
      displayName?: string;
    }
  ) =>
    request<{ user: AdminUserRecord }>(`/api/admin/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteUser: (id: string) =>
    request<{ ok: boolean }>(`/api/admin/users/${id}`, {
      method: 'DELETE',
    }),
};
