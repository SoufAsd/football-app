import { useState } from 'react';
import { Camera, Save, Shield, Trash2, User as UserIcon, X } from 'lucide-react';
import { api } from '../api/client';
import { useI18n } from '../i18n';
import type { AuthUser, Player } from '../types';
import { resizeImageToDataUrl } from '../utils/image';
import { normalizeMoroccanPhone } from '../utils/phone';
import { AppSelect } from './AppSelect';
import { PlayerAvatar } from './PlayerAvatar';

interface AccountModalProps {
  user: AuthUser;
  players: Player[];
  onClose: () => void;
  onUpdated: (user: AuthUser) => void;
}

export function AccountModal({
  user,
  players,
  onClose,
  onUpdated,
}: AccountModalProps) {
  const { t } = useI18n();
  const [displayName, setDisplayName] = useState(user.displayName);
  const [phone, setPhone] = useState(user.phone ?? '');
  const [playerId, setPlayerId] = useState(user.playerId ?? '');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(
    user.avatarUrl ?? null
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const resized = await resizeImageToDataUrl(file, 256);
      setAvatarUrl(resized);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to process image');
    } finally {
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    let normalizedPhone = '';
    if (phone.trim()) {
      const parsed = normalizeMoroccanPhone(phone);
      if (!parsed) {
        setError(
          'Enter a valid Moroccan phone number (e.g. 06 12 34 56 78 or +212 6 12 34 56 78).'
        );
        return;
      }
      normalizedPhone = parsed;
    }
    setSaving(true);
    try {
      const res = await api.updateAccount({
        displayName,
        phone: normalizedPhone,
        playerId: playerId || null,
        avatarUrl,
      });
      onUpdated(res.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update account');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 sm:p-4 backdrop-blur-md">
      <div className="sport-card-elevated w-full max-w-md rounded-t-[28px] sm:rounded-[28px] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-black/35 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent)]">
              <UserIcon className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">{t('myAccount')}</h2>
              <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                <Shield className="h-3 w-3 text-[var(--accent)]" />
                {t('roleLabel')}:{' '}
                <strong className="uppercase text-slate-200">{user.role}</strong>
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* Profile Photo Upload */}
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-black/30 p-3.5">
            <div className="flex items-center gap-3 min-w-0">
              <PlayerAvatar name={displayName} avatarUrl={avatarUrl} size="lg" />
              <div className="min-w-0">
                <div className="text-xs font-bold text-white">{t('profilePhoto')}</div>
                <div className="text-[11px] text-slate-400 truncate">
                  {user.email ?? ''}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full sport-pill-active px-3 py-1.5 text-[11px] font-extrabold">
                <Camera className="h-3.5 w-3.5" />
                {t('upload')}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoChange}
                  className="hidden"
                />
              </label>
              {avatarUrl && (
                <button
                  type="button"
                  onClick={() => setAvatarUrl(null)}
                  className="rounded-full p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-400 transition"
                  title="Remove photo"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-400">
              {t('displayName')}
            </label>
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-black/40 px-3.5 py-2 text-sm text-white focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-400">
              {t('moroccanPhoneLabel')}
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="06 12 34 56 78 or +212 6 12 34 56 78"
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-black/40 px-3.5 py-2 text-sm text-white focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-400">
              {t('linkedPlayer')}
            </label>
            <AppSelect
              value={playerId}
              onChange={setPlayerId}
              title="Link Tournament Player"
              className="w-full"
              options={[
                { value: '', label: 'None' },
                ...players.map((p) => ({
                  value: p.id,
                  label: p.name,
                })),
              ]}
            />
          </div>

          {error && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full sport-pill-active py-2.5 text-xs font-extrabold disabled:opacity-50 transition"
          >
            <Save className="h-4 w-4" />
            {saving ? t('saving') : t('saveAccount')}
          </button>
        </form>
      </div>
    </div>
  );
}
