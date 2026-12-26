import React, { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Calendar, ExternalLink, MessageSquare, Search, Send, ShieldCheck } from 'lucide-react';
import type { MessageThread } from '../../types';
import { notificationsService } from '../../services/api';
import { getCompanyAvatarMeta } from '../../utils/domainLogic';
import { useApp } from '../../store/AppContext';
import { Avatar, Button, Card, Skeleton } from '../../components/ui';

export function EmployerMessagesPage() {
  const { user, showToast } = useApp();
  const [searchParams] = useSearchParams();
  const requestedThreadId = searchParams.get('threadId') || '';

  const [threads, setThreads] = useState<MessageThread[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeThreadId, setActiveThreadId] = useState(requestedThreadId);
  const [mobileShowChat, setMobileShowChat] = useState(Boolean(requestedThreadId));
  const [filterQ, setFilterQ] = useState('');
  const [msgText, setMsgText] = useState('');
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const loadThreads = async (silent = false) => {
    if (!user) return;
    if (!silent) setLoading(true);
    try {
      const list = await notificationsService.listThreads(user.id, 'employer');
      setThreads(list);
      if (requestedThreadId && list.some((t) => t.id === requestedThreadId)) {
        setActiveThreadId(requestedThreadId);
      } else if (!activeThreadId && list[0]) {
        setActiveThreadId(list[0].id);
      }
    } catch {
      // ignore poll errors
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    document.title = 'Messages — JobzNext Employer';
    void loadThreads();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  // Real-time Socket.IO listener + serverless fallback poll
  useEffect(() => {
    const onRealtimeMessage = (ev: Event) => {
      const detail = (ev as CustomEvent<{ threadId: string; message: MessageThread['messages'][number] }>).detail;
      if (!detail?.threadId || !detail?.message) {
        void loadThreads(true);
        return;
      }
      setThreads((prev) => {
        const exists = prev.some((t) => t.id === detail.threadId);
        if (!exists) {
          void loadThreads(true);
          return prev;
        }
        return prev.map((t) => {
          if (t.id !== detail.threadId) return t;
          if (t.messages.some((m) => m.id === detail.message.id)) return t;
          return {
            ...t,
            messages: [...t.messages, detail.message],
            lastMessageAt: detail.message.sentAt,
          };
        });
      });
    };
    window.addEventListener('jobznext:message', onRealtimeMessage);
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadThreads(true);
      }
    }, 20000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        void loadThreads(true);
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('jobznext:message', onRealtimeMessage);
      document.removeEventListener('visibilitychange', onVisible);
      clearInterval(interval);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const activeThread = threads.find((t) => t.id === activeThreadId) || null;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeThread?.messages.length, activeThreadId]);

  const sendMessageText = async (text: string) => {
    if (!user || !activeThread || !text.trim() || sending) return;
    setSending(true);
    try {
      const updated = await notificationsService.sendMessage(
        activeThread.id,
        user.id,
        'employer',
        text.trim()
      );
      setMsgText('');
      setThreads((prev) =>
        prev.map((t) =>
          t.id === updated.id
            ? { ...t, messages: updated.messages, lastMessageAt: updated.lastMessageAt }
            : t
        )
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to send message', 'danger');
    } finally {
      setSending(false);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    await sendMessageText(msgText);
  };

  const visibleThreads = filterQ.trim()
    ? threads.filter((t) =>
        `${t.seekerName} ${t.jobTitle}`.toLowerCase().includes(filterQ.trim().toLowerCase())
      )
    : threads;

  const quickReplies = [
    'Hi! We shortlisted your profile — are you available for an interview?',
    'Could you confirm your notice period and expected salary?',
    'Please share your preferred time slot for a quick call.',
  ];

  if (loading) return <Skeleton className="h-80" />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-extrabold flex items-center gap-2">
            <MessageSquare className="h-5 w-5 text-[var(--primary)]" /> Candidate Messages
          </h1>
          <p className="text-xs text-[var(--muted)]">
            Realtime, zero-fee protected conversations with applicants and verified Resdex candidates.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:h-[calc(100vh-11.5rem)] lg:min-h-[520px]">
        {/* Left Sidebar: Conversations */}
        <Card className={`p-3 lg:col-span-4 flex-col gap-3 lg:h-full overflow-hidden ${mobileShowChat ? 'hidden lg:flex' : 'flex'}`}>
          <div className="flex items-center justify-between px-1">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
              Conversations ({threads.length})
            </h2>
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--muted)]" />
            <input
              type="text"
              value={filterQ}
              onChange={(e) => setFilterQ(e.target.value)}
              placeholder="Search candidate or job..."
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] py-1.5 pl-8 pr-3 text-xs focus:border-[var(--primary)] focus:outline-none"
            />
          </div>
          <div className="space-y-1.5 flex-1 min-h-0 overflow-y-auto pr-0.5">
            {visibleThreads.length === 0 ? (
              <p className="py-10 text-center text-xs text-[var(--muted)]">
                No conversations yet. Start a chat from Candidates or Find Candidates.
              </p>
            ) : (
              visibleThreads.map((t) => {
                const last = t.messages[t.messages.length - 1];
                const isActive = t.id === activeThreadId;
                const meta = getCompanyAvatarMeta(t.seekerName || 'CN');
                const ext = t as MessageThread & {
                  seekerPhotoUrl?: string;
                  seekerAvatarInitials?: string;
                  seekerAvatarColor?: string;
                };
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setActiveThreadId(t.id);
                      setMobileShowChat(true);
                    }}
                    className={`w-full rounded-xl border p-3 text-left text-xs transition-all cursor-pointer ${
                      isActive
                        ? 'border-[var(--primary)] bg-[var(--primary-soft)]/50 shadow-xs'
                        : 'border-[var(--border)] hover:bg-[var(--surface-muted)]'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <Avatar
                        initials={ext.seekerAvatarInitials || meta.initials}
                        color={ext.seekerAvatarColor || meta.color}
                        size="sm"
                        src={ext.seekerPhotoUrl}
                        alt={t.seekerName}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <p className="font-bold text-[var(--text)] truncate">{t.seekerName}</p>
                          {t.lastMessageAt && (
                            <span className="shrink-0 text-[10px] text-[var(--muted)]">
                              {new Date(t.lastMessageAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] font-semibold text-[var(--primary)] truncate">{t.jobTitle}</p>
                        {last && (
                          <p className="mt-1 truncate text-[11px] text-[var(--muted)]">{last.text}</p>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </Card>

        {/* Right Panel: Interactive Chat Window */}
        <Card className={`p-4 lg:col-span-8 flex-col justify-between min-h-[460px] lg:min-h-[520px] lg:h-full overflow-hidden ${mobileShowChat ? 'flex' : 'hidden lg:flex'}`}>
          {!activeThread ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 py-12 text-center text-xs text-[var(--muted)]">
              <MessageSquare className="h-8 w-8 text-[var(--muted)]/50" />
              <p className="font-semibold text-[var(--text)]">Select a conversation</p>
              <p>Start a chat from Candidates or Find Candidates to message a job seeker.</p>
            </div>
          ) : (() => {
            const activeMeta = getCompanyAvatarMeta(activeThread.seekerName || 'CN');
            const extActive = activeThread as MessageThread & {
              jobId?: string;
              seekerPhotoUrl?: string;
              seekerAvatarInitials?: string;
              seekerAvatarColor?: string;
            };
            const threadJobId = extActive.jobId;
            return (
              <>
                <div className="flex flex-col flex-1 min-h-0">
                  {/* Chat Header */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-3 mb-3">
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() => setMobileShowChat(false)}
                        aria-label="Back to conversations"
                        className="rounded-lg border border-[var(--border)] p-1.5 text-[var(--muted)] hover:text-[var(--text)] lg:hidden cursor-pointer"
                      >
                        <ArrowLeft className="h-4 w-4" />
                      </button>
                      <Avatar
                        initials={extActive.seekerAvatarInitials || activeMeta.initials}
                        color={extActive.seekerAvatarColor || activeMeta.color}
                        size="md"
                        src={extActive.seekerPhotoUrl}
                        alt={activeThread.seekerName}
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[var(--text)] truncate">{activeThread.seekerName}</p>
                        <p className="text-xs text-[var(--muted)] truncate">{activeThread.jobTitle}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {threadJobId && (
                        <Link to={`/employer/candidates?jobId=${threadJobId}`}>
                          <Button size="sm" variant="outline">
                            Pipeline <ExternalLink className="h-3 w-3" />
                          </Button>
                        </Link>
                      )}
                      <Link to="/employer/interviews">
                        <Button size="sm" variant="soft">
                          <Calendar className="h-3.5 w-3.5" /> Schedule Interview
                        </Button>
                      </Link>
                    </div>
                  </div>

                  {/* Safety Strip */}
                  <div className="mb-3 flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-[11px] text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-200">
                    <span className="inline-flex items-center gap-1.5">
                      <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      Zero-Fee Protected Chat: Messages are screened against fee/deposit scam keywords.
                    </span>
                  </div>

                  {/* Messages Feed */}
                  <div className="flex flex-col flex-1 min-h-0 gap-2.5 overflow-y-auto pr-1 py-1">
                    {activeThread.messages.length === 0 ? (
                      <p className="py-10 text-center text-xs text-[var(--muted)]">
                        No messages yet. Say hello to {activeThread.seekerName}!
                      </p>
                    ) : (
                      activeThread.messages.map((m) => {
                        const isMe = m.senderRole !== 'jobseeker';
                        return (
                          <div
                            key={m.id}
                            className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                          >
                            <div
                              className={`w-fit max-w-[75%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed shadow-xs ${
                                isMe
                                  ? 'rounded-br-sm bg-[var(--primary)] text-white'
                                  : 'rounded-bl-sm bg-[var(--surface-muted)] text-[var(--text)] border border-[var(--border)]'
                              }`}
                            >
                              <p className="whitespace-pre-wrap break-words">{m.text}</p>
                            </div>
                            <span className="mt-1 px-1 text-[10px] text-[var(--muted)]">
                              {isMe ? 'You' : activeThread.seekerName} ·{' '}
                              {new Date(m.sentAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                        );
                      })
                    )}
                    <div ref={bottomRef} />
                  </div>
                </div>

                {/* Quick Replies & Composer */}
                <div className="mt-3 space-y-2.5 border-t border-[var(--border)] pt-3">
                  <div className="flex flex-wrap gap-1.5">
                    {quickReplies.map((qr) => (
                      <button
                        key={qr}
                        type="button"
                        disabled={sending}
                        onClick={() => void sendMessageText(qr)}
                        className="rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-1 text-[11px] font-medium text-[var(--text)] hover:border-[var(--primary)] hover:text-[var(--primary)] transition-colors cursor-pointer"
                      >
                        {qr}
                      </button>
                    ))}
                  </div>
                  <form onSubmit={handleSend} className="flex gap-2">
                    <input
                      type="text"
                      value={msgText}
                      onChange={(e) => setMsgText(e.target.value)}
                      placeholder={`Message ${activeThread.seekerName}...`}
                      className="flex-1 rounded-full border border-[var(--border)] bg-[var(--bg)] px-4 py-2 text-xs focus:border-[var(--primary)] focus:outline-none"
                    />
                    <Button type="submit" size="sm" disabled={sending || !msgText.trim()}>
                      <Send className="h-3.5 w-3.5" /> {sending ? 'Sending...' : 'Send'}
                    </Button>
                  </form>
                </div>
              </>
            );
          })()}
        </Card>
      </div>
    </div>
  );
}
