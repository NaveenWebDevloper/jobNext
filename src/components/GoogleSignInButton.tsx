import React, { useEffect, useRef, useState } from 'react';
import { authService, contentService } from '../services/api';
import type { User } from '../types';

declare global {
  interface Window {
    __jobznextGsiClientId?: string;
    __jobznextGsiHandler?: ((response: { credential?: string }) => void) | null;
    google?: {
      accounts?: {
        id?: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential?: string }) => void;
            auto_select?: boolean;
            ux_mode?: 'popup' | 'redirect';
            itp_support?: boolean;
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
  const onSuccessRef = useRef(onSuccess);
  const onErrorRef = useRef(onError);
  const roleRef = useRef(roleChoice);
  const portalRef = useRef(portal);

  onSuccessRef.current = onSuccess;
  onErrorRef.current = onError;
  roleRef.current = roleChoice;
  portalRef.current = portal;

  const [clientId, setClientId] = useState<string | null>(
    (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_GOOGLE_CLIENT_ID || null
  );
  const [configLoaded, setConfigLoaded] = useState(Boolean(clientId));

  useEffect(() => {
    if (clientId) return;
    contentService
      .getPublicConfig()
      .then((cfg) => {
        if (cfg.googleClientId) setClientId(cfg.googleClientId);
      })
      .catch(() => {})
      .finally(() => setConfigLoaded(true));
  }, [clientId]);

  useEffect(() => {
    if (!clientId || !btnRef.current) return;
    let cancelled = false;

    const initGis = () => {
      if (cancelled) return true;
      const gis = window.google?.accounts?.id;
      const el = btnRef.current;
      if (!gis || !el) return false;

      window.__jobznextGsiHandler = async (response) => {
        if (!response.credential) {
          onErrorRef.current('Google Sign-In did not return a credential.');
          return;
        }
        try {
          const user = await authService.loginWithGoogle(
            response.credential,
            roleRef.current,
            portalRef.current
          );
          await onSuccessRef.current(user);
        } catch (err) {
          onErrorRef.current(err instanceof Error ? err.message : 'Google authentication failed.');
        }
      };

      if (window.__jobznextGsiClientId !== clientId) {
        window.__jobznextGsiClientId = clientId;
        gis.initialize({
          client_id: clientId,
          auto_select: false,
          ux_mode: 'popup',
          itp_support: true,
          callback: (response) => {
            window.__jobznextGsiHandler?.(response);
          },
        });
      }

      el.innerHTML = '';
      gis.renderButton(el, {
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
      return () => {
        cancelled = true;
        clearInterval(timer);
      };
    }

    return () => {
      cancelled = true;
    };
  }, [clientId, text]);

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
