import React, { useState } from 'react';
import { MessageSquare, Send, ShieldAlert, X } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useI18n } from '../i18n';
import { useApp } from '../store/AppContext';
import { callAiEndpoint } from '../services/aiClient';
import { Button } from './ui';

export function CookieBanner() {
  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('jobznext_cookie_ok') === 'true';
    } catch {
      return false;
    }
  });
  const [manageOpen, setManageOpen] = useState(false);

  if (dismissed) return null;

  const accept = () => {
    try {
      localStorage.setItem('jobznext_cookie_ok', 'true');
    } catch {
      // ignore
    }
    setDismissed(true);
  };

  return (
    <div className="no-print fixed bottom-[72px] left-3 right-3 z-40 mx-auto max-w-2xl rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-xl md:bottom-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="text-xs text-[var(--muted)]">
          <p className="font-semibold text-[var(--text)]">Privacy & Cookie Preferences</p>
          <p className="mt-0.5">
            JobzNext uses essential storage to keep your language, saved jobs, and session active.{' '}
            <Link to="/privacy" className="underline text-[var(--primary)]">
              Privacy Policy
            </Link>
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button variant="outline" size="sm" onClick={() => setManageOpen((o) => !o)}>
            Manage
          </Button>
          <Button size="sm" onClick={accept}>
            Accept
          </Button>
        </div>
      </div>
      {manageOpen && (
        <div className="mt-3 border-t border-[var(--border)] pt-3 text-xs text-[var(--muted)] flex flex-wrap gap-4">
          <label className="inline-flex items-center gap-2">
            <input type="checkbox" checked disabled /> Essential Auth & Language (Always on)
          </label>
          <label className="inline-flex items-center gap-2">
            <input type="checkbox" defaultChecked /> Job Alerts & Recommendations
          </label>
        </div>
      )}
    </div>
  );
}

export function JobzNextGuideWidget() {
  const { lang } = useI18n();
  const { featureFlags } = useApp();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<{ role: 'user' | 'bot'; text: string; source?: string }[]>([
    {
      role: 'bot',
      text:
        lang === 'te'
          ? 'నమస్కారం! నేను JobzNext గైడ్. మీ జిల్లాలో ఉద్యోగాలు, వాక్-ఇన్స్, లేదా రెజ్యూమ్ గురించి అడగండి.'
          : 'Hello! I am JobzNext Guide. Ask me about jobs in AP & Telangana districts, walk-ins, resume tips, or scam checks.',
    },
  ]);

  if (!featureFlags.aiTools) return null;

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || loading) return;
    const q = input.trim();
    setInput('');
    setMessages((m) => [...m, { role: 'user', text: q }]);
    setLoading(true);
    try {
      const res = await callAiEndpoint<{ reply: string }>('guide', {
        query: q,
        language: lang,
        contextSummary: '59 districts across AP & Telangana, 16 sectors, 400+ seeded jobs, zero candidate fees.',
      });
      setMessages((m) => [...m, { role: 'bot', text: res.reply, source: res.source }]);
    } catch {
      setMessages((m) => [
        ...m,
        {
          role: 'bot',
          text: 'Unable to reach AI Guide right now. Browse /jobs or /walk-ins directly.',
          source: 'mock',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const isJobDetail = /^\/jobs\/[^/]+/.test(pathname);

  return (
    <div
      data-tour="guide-widget"
      className={`no-print fixed right-3 z-40 md:bottom-5 md:right-5 ${
        isJobDetail ? 'bottom-[128px]' : 'bottom-[72px]'
      }`}
    >
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open JobzNext Guide Assistant"
          title={lang === 'te' ? 'JobzNext గైడ్' : 'JobzNext Guide'}
          className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--primary)] text-white shadow-lg hover:bg-[var(--primary-hover)] cursor-pointer sm:h-auto sm:w-auto sm:gap-2 sm:px-4 sm:py-2.5 sm:text-xs sm:font-semibold"
        >
          <MessageSquare className="h-4 w-4 shrink-0" />
          <span className="hidden sm:inline">{lang === 'te' ? 'JobzNext గైడ్' : 'JobzNext Guide'}</span>
        </button>
      ) : (
        <div className="flex h-[420px] w-[330px] max-w-[calc(100vw-24px)] flex-col rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-2xl overflow-hidden">
          <div className="flex items-center justify-between bg-[var(--primary)] px-4 py-3 text-white">
            <div>
              <p className="text-sm font-bold">JobzNext Guide</p>
              <p className="text-[11px] opacity-85">AI Career & Safety Helper (AP/TS)</p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close JobzNext Guide"
              className="rounded-full p-1 hover:bg-white/15 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex items-center gap-2 bg-[var(--accent-soft)] px-3 py-1.5 text-[11px] text-amber-800 dark:text-amber-300">
            <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
            <span>Never pay money for a job. AI never invents listings.</span>
          </div>
          <div className="flex-1 space-y-2.5 overflow-y-auto p-3">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`max-w-[85%] rounded-2xl px-3 py-2 text-xs leading-relaxed ${
                  m.role === 'user'
                    ? 'ml-auto bg-[var(--primary)] text-white'
                    : 'bg-[var(--surface-muted)] text-[var(--text)]'
                }`}
              >
                <p>{m.text}</p>
                {m.source && (
                  <p className="mt-1 text-[10px] opacity-65">
                    {m.source === 'gemini' ? 'Powered by Gemini AI' : 'Offline Guide Response'}
                  </p>
                )}
              </div>
            ))}
            {loading && <p className="text-xs text-[var(--muted)]">Thinking...</p>}
          </div>
          <form onSubmit={send} className="flex items-center gap-2 border-t border-[var(--border)] p-2.5">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={lang === 'te' ? 'సందేహం అడగండి...' : 'Ask about jobs, districts...'}
              className="flex-1 rounded-full border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-xs text-[var(--text)] focus:border-[var(--primary)] focus:outline-none"
            />
            <button
              type="submit"
              aria-label="Send message"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--primary)] text-white cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
