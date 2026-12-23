import React, { useEffect, useRef, useState } from 'react';
import { authService } from '../services/api';
import { apiRequest } from '../services/http';
import type { User } from '../types';

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential?: string }) => void;
            auto_select?: boolean;
          }) => void;
          renderButton: (
            parent: HTMLElement,
            options: {
              theme?: 'outline' | 'filled_blue' | 'filled_black';
              size?: 'large' | 'medium' | 'small';
              text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
              width?: number;
              shape?: 'rectangular' | 'pill' | 'circle' | 'square';
            }
          ) => void;
          disableAutoSelect: () => void;
        };
      };
    };
  }
}

export function GoogleSignInButton({
  roleChoice = 'jobseeker',
  portal = 'public',
  text = 'continue_with',
  onSuccess,
  onError,
}: {
  roleChoice?: 'jobseeker' | 'employer';
  portal?: 'public' | 'admin';
  text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
  onSuccess: (user: User) => void | Promise<void>;
  onError: (message: string) => void;
}) {
  const btnRef = useRef<HTMLDivElement | null>(null);
  const [clientId, setClientId] = useState<string | null>(
    (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_GOOGLE_CLIENT_ID || null
  );
  const [configLoaded, setConfigLoaded] = useState(Boolean(clientId));

  useEffect(() => {
    if (clientId) return;
    apiRequest<{ googleClientId?: string | null }>('/audit/public-config')
      .then((cfg) => {
        if (cfg.googleClientId) setClientId(cfg.googleClientId);
      })
      .catch(() => {})
      .finally(() => setConfigLoaded(true));
  }, [clientId]);

  useEffect(() => {
    if (!clientId || !btnRef.current) return;

    const initGis = () => {
      const gis = window.google?.accounts?.id;
      if (!gis || !btnRef.current) return false;

      btnRef.current.innerHTML = '';
      gis.initialize({
        client_id: clientId,
        auto_select: false,
        callback: async (response) => {
          if (!response.credential) {
            onError('Google Sign-In did not return a credential.');
            return;
          }
          try {
            const user = await authService.loginWithGoogle(
              response.credential,
              roleChoice,
              portal
            );
            await onSuccess(user);
          } catch (err) {
            onError(err instanceof Error ? err.message : 'Google authentication failed.');
          }
        },
      });

      gis.renderButton(btnRef.current, {
        theme: 'outline',
        size: 'large',
        text,
        width: 340,
        shape: 'rectangular',
      });
      return true;
    };

    if (!initGis()) {
      const timer = setInterval(() => {
        if (initGis()) clearInterval(timer);
      }, 250);
      return () => clearInterval(timer);
    }
  }, [clientId, roleChoice, portal, text, onSuccess, onError]);

  if (!configLoaded) {
    return <div className="h-10 w-full animate-pulse rounded-lg bg-[var(--surface-muted)]" />;
  }

  if (!clientId) {
    return (
      <div className="rounded-lg border border-dashed border-[var(--border)] px-3 py-2 text-center text-xs text-[var(--muted)]">
        Google Sign-In ready — set <code className="font-mono">GOOGLE_CLIENT_ID</code> in <code className="font-mono">.env</code> to enable.
      </div>
    );
  }

  return <div ref={btnRef} className="flex justify-center" />;
}

