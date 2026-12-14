import { useEffect, useRef, useState } from 'react';
import { Award, Flame, Phone, ShieldCheck, Trophy, Users } from 'lucide-react';
import { api } from '../api/client';
import { useI18n, type Lang } from '../i18n';
import type { AuthUser } from '../types';
import { PitchBackdrop } from './PitchBackdrop';

interface AuthScreenProps {
  onAuthenticated: (user: AuthUser) => void;
}

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential: string }) => void;
          }) => void;
          renderButton: (
            parent: HTMLElement,
            options: {
              theme?: 'outline' | 'filled_blue' | 'filled_black';
              size?: 'large' | 'medium' | 'small';
              width?: number;
              shape?: 'pill' | 'rectangular' | 'circle' | 'square';
              text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
            }
          ) => void;
        };
      };
    };
  }
}

export function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const { lang, setLang, t } = useI18n();
  const [googleClientId, setGoogleClientId] = useState<string>(
    import.meta.env.VITE_GOOGLE_CLIENT_ID || ''
  );
  const [configLoaded, setConfigLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const buttonContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api
      .authConfig()
      .then((res) => {
        if (res.googleClientId) {
          setGoogleClientId(res.googleClientId);
        }
      })
      .catch(() => {})
      .finally(() => setConfigLoaded(true));
  }, []);

  useEffect(() => {
    if (!configLoaded || !googleClientId || !buttonContainerRef.current) return;

    const initGoogle = () => {
      if (!window.google?.accounts?.id || !buttonContainerRef.current) return;
      buttonContainerRef.current.innerHTML = '';
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: async (response) => {
          setError(null);
          setLoading(true);
          try {
            const res = await api.googleLogin(response.credential);
            onAuthenticated(res.user);
          } catch (err) {
            setError(
              err instanceof Error ? err.message : 'Google sign-in failed'
            );
          } finally {
            setLoading(false);
          }
        },
      });
      window.google.accounts.id.renderButton(buttonContainerRef.current, {
        theme: 'filled_black',
        size: 'large',
        shape: 'pill',
        text: 'continue_with',
        width: 300,
      });
    };

    if (window.google?.accounts?.id) {
      initGoogle();
      return;
    }

    const scriptId = 'google-gsi-client';
    let script = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement('script');
      script.id = scriptId;
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }
    script.addEventListener('load', initGoogle);
    return () => {
      script?.removeEventListener('load', initGoogle);
    };
  }, [configLoaded, googleClientId, onAuthenticated]);

  return (
    <div className="relative min-h-screen flex items-center justify-center p-4 overflow-hidden">
      <PitchBackdrop />

      <div className="relative z-10 w-full max-w-md space-y-4">
        {/* Language Switcher */}
        <div className="flex justify-center">
          <div className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1 shadow-sm backdrop-blur-xl">
            {(
              [
                { id: 'en', label: 'EN' },
                { id: 'fr', label: 'FR' },
                { id: 'ar', label: 'الدارجة' },
              ] as Array<{ id: Lang; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setLang(opt.id)}
                className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                  lang === opt.id
                    ? 'sport-pill-active'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Football Matchday Hero Banner */}
        <div
          className="relative overflow-hidden rounded-[28px] p-6 shadow-2xl"
          style={{
            background: 'var(--hero-bg)',
            color: 'var(--hero-ink)',
            boxShadow: '0 20px 50px -15px var(--accent-glow)',
          }}
        >
          {/* Decorative Pitch Circle */}
          <svg
            aria-hidden="true"
            viewBox="0 0 200 200"
            className="pointer-events-none absolute -right-10 -bottom-10 h-44 w-44 opacity-15"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
          >
            <circle cx="100" cy="100" r="70" />
            <circle cx="100" cy="100" r="6" fill="currentColor" />
            <line x1="100" y1="10" x2="100" y2="190" />
          </svg>

          <div className="relative flex items-center justify-between gap-3">
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[10px] font-extrabold uppercase tracking-widest"
              style={{
                background: 'var(--hero-pill-bg)',
                color: 'var(--hero-pill-ink)',
              }}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-rose-500 animate-pulse" />
              {t('matchdayLeague')}
            </span>
            <Trophy className="h-6 w-6 stroke-[2.5]" />
          </div>

          <div className="relative mt-4 space-y-1">
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-tight leading-none">
              Tournoi Football
            </h1>
            <p
              className="text-xs font-semibold leading-relaxed"
              style={{ color: 'var(--hero-muted)' }}
            >
              {t('authSubtitle')}
            </p>
          </div>

          <div className="relative mt-4 flex flex-wrap gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-full bg-black/15 px-2.5 py-1 text-[10px] font-extrabold">
              <Flame className="h-3 w-3" /> {t('pillLiveGoals')}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-black/15 px-2.5 py-1 text-[10px] font-extrabold">
              <Users className="h-3 w-3" /> {t('pillSquadDraw')}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-black/15 px-2.5 py-1 text-[10px] font-extrabold">
              <Award className="h-3 w-3" /> {t('pillTopScorers')}
            </span>
          </div>
        </div>

        {/* Google Auth Card */}
        <div className="sport-card rounded-[28px] p-6 shadow-2xl space-y-5">
          <div className="text-center space-y-1">
            <h2 className="text-base font-extrabold text-white">
              {t('joinLockerRoom')}
            </h2>
            <p className="text-xs text-slate-400">
              {t('oneTapGoogle')}
            </p>
          </div>

          {!configLoaded ? (
            <div className="py-4 text-center text-xs text-slate-400">
              {t('loadingApp')}
            </div>
          ) : googleClientId ? (
            <div className="flex flex-col items-center justify-center gap-3 py-1">
              <div
                ref={buttonContainerRef}
                className="flex min-h-[44px] items-center justify-center"
              />
              {loading && (
                <span className="text-xs font-semibold text-[var(--accent)]">
                  {t('enteringPitch')}
                </span>
              )}
            </div>
          ) : (
            <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 text-xs text-amber-300 space-y-1.5 text-center">
              <div className="font-bold">{t('signInUnavailable')}</div>
              <p className="opacity-85 leading-relaxed">
                {t('signInUnavailableDesc')}
              </p>
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-300">
              {error}
            </div>
          )}

          <div className="space-y-2 border-t border-[var(--border-subtle)] pt-4">
            <div className="flex items-start gap-2.5 rounded-2xl border border-[var(--border-subtle)] bg-black/30 p-3 text-[11px] text-slate-400">
              <Phone className="h-4 w-4 shrink-0 text-[var(--accent)] mt-0.5" />
              <span>{t('firstTimePhone')}</span>
            </div>
            <div className="flex items-start gap-2.5 rounded-2xl border border-[var(--border-subtle)] bg-black/30 p-3 text-[11px] text-slate-400">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--accent)] mt-0.5" />
              <span>{t('waitApprovalHint')}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
