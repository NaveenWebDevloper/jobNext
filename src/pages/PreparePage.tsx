import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Award,
  CheckCircle2,
  Clock,
  Flame,
  Mic,
  Printer,
  ShieldAlert,
  Sparkles,
  Square,
  Trophy,
  Users,
} from 'lucide-react';
import type { ContestOrSession, InterviewExperience, QuizTopic } from '../types';
import { ROLE_EXPLORER_ITEMS } from '../data/masters';
import { authService, contentService } from '../services/api';
import { callAiEndpoint } from '../services/aiClient';
import { useApp } from '../store/AppContext';
import { AlertBox, Badge, Button, Card, Chip, Input, Modal, ProgressBar, Skeleton } from '../components/ui';
import { PartnerAdShowcase } from '../components/PartnerAdShowcase';

export function PreparePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, featureFlags, refreshSession, showToast } = useApp();

  const initialTab = searchParams.get('tab') || 'quizzes';
  const [tab, setTab] = useState<string>(initialTab);
  const [quizzes, setQuizzes] = useState<QuizTopic[]>([]);
  const [contestsSessions, setContestsSessions] = useState<ContestOrSession[]>([]);
  const [experiences, setExperiences] = useState<InterviewExperience[]>([]);
  const [loading, setLoading] = useState(true);

  // Active Quiz state
  const [activeQuiz, setActiveQuiz] = useState<QuizTopic | null>(null);
  const [qIdx, setQIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [timeLeft, setTimeLeft] = useState(600);

  // Spoken English AI state
  const [recording, setRecording] = useState(false);
  const [spokenTranscript, setSpokenTranscript] = useState(
    'Good morning! I am a graduate from Hyderabad with skills in React, SQL, and customer support. I enjoy solving problems and working with local teams.'
  );
  const [spokenResult, setSpokenResult] = useState<{
    transcript: string;
    overallScore: number;
    percentile: number;
    fluency: number;
    clarity: number;
    grammar: number;
    feedback: string;
    source: string;
  } | null>(null);
  const [spokenLoading, setSpokenLoading] = useState(false);
  const [dailyAttempts, setDailyAttempts] = useState<number>(() => {
    try {
      return Number(localStorage.getItem('jobznext_spoken_attempts') || '0');
    } catch {
      return 0;
    }
  });
  const mediaRecRef = useRef<MediaRecorder | null>(null);

  // Scam Checker state
  const [scamInput, setScamInput] = useState('');
  const [scamResult, setScamResult] = useState<{ verdict: string; reasons: string[]; source: string } | null>(null);
  const [scamLoading, setScamLoading] = useState(false);

  // Tell me about yourself AI state
  const [tmayRole, setTmayRole] = useState('Software / Operations Associate');
  const [tmayScript, setTmayScript] = useState<{ script: string; source: string } | null>(null);
  const [tmayLoading, setTmayLoading] = useState(false);

  // Submit Interview Experience modal
  const [expModalOpen, setExpModalOpen] = useState(false);
  const [expCompany, setExpCompany] = useState('');
  const [expRole, setExpRole] = useState('');
  const [expSummary, setExpSummary] = useState('');

  // Certificate modal
  const [certItem, setCertItem] = useState<ContestOrSession | null>(null);

  const load = async () => {
    setLoading(true);
    const data = await contentService.getPrepareData();
    setQuizzes(data.quizzes);
    setContestsSessions(data.contestsSessions);
    setExperiences(data.interviewExperiences);
    const quizParam = searchParams.get('quiz');
    if (quizParam) {
      const found = data.quizzes.find((q) => q.id === quizParam);
      if (found) {
        setActiveQuiz(found);
        setTimeLeft(found.durationMin * 60);
      }
    }
    setLoading(false);
  };

  useEffect(() => {
    document.title = 'Prepare: Quizzes, Spoken English, Contests & AI Tools — JobzNext';
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!activeQuiz || quizSubmitted) return;
    const timer = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          setQuizSubmitted(true);
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [activeQuiz, quizSubmitted]);

  const switchTab = (next: string) => {
    setTab(next);
    setSearchParams({ tab: next }, { replace: true });
  };

  const handleFinishQuiz = async () => {
    setQuizSubmitted(true);
    if (user?.profile) {
      await authService.updateUser(user.id, {
        profile: {
          ...user.profile,
          xp: (user.profile.xp || 0) + 50,
          streakDays: (user.profile.streakDays || 0) + 1,
        },
      });
      await refreshSession();
      showToast('+50 XP earned!', 'success');
    }
  };

  const startMicRecording = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      showToast('Microphone API not available in this browser — edit the transcript below and evaluate.', 'info');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      mediaRecRef.current = rec;
      const chunks: BlobPart[] = [];
      rec.ondataavailable = (e) => chunks.push(e.data);
      rec.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
        showToast('Audio captured! Click Evaluate Response.', 'success');
      };
      rec.start();
      setRecording(true);
    } catch {
      showToast('Microphone access denied — you can still type/paste your answer below.', 'info');
    }
  };

  const stopMicRecording = () => {
    mediaRecRef.current?.stop();
    setRecording(false);
  };

  const handleEvaluateSpoken = async () => {
    if (dailyAttempts >= 3) {
      showToast('Daily free limit (3 attempts) reached. Try again tomorrow!', 'warning');
      return;
    }
    setSpokenLoading(true);
    try {
      const res = await callAiEndpoint<{
        transcript: string;
        overallScore: number;
        percentile: number;
        fluency: number;
        clarity: number;
        grammar: number;
        feedback: string;
      }>('spoken-english', {
        transcript: spokenTranscript,
        promptTopic: 'Introduce yourself and your strengths',
      });
      setSpokenResult(res);
      const nextCount = dailyAttempts + 1;
      setDailyAttempts(nextCount);
      try {
        localStorage.setItem('jobznext_spoken_attempts', String(nextCount));
      } catch {
        // ignore
      }
    } finally {
      setSpokenLoading(false);
    }
  };

  const handleScamCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!scamInput.trim()) return;
    setScamLoading(true);
    try {
      const res = await callAiEndpoint<{ verdict: string; reasons: string[] }>('scam-check', {
        message: scamInput,
      });
      setScamResult(res);
    } finally {
      setScamLoading(false);
    }
  };

  const handleGenerateTmay = async () => {
    setTmayLoading(true);
    try {
      const res = await callAiEndpoint<{ script: string }>('tell-me-about-yourself', {
        name: user?.name || 'Candidate',
        education: user?.profile?.qualification || 'Graduate / ITI',
        skills: user?.profile?.skills.map((s) => s.name) || ['Communication', 'Teamwork'],
        targetRole: tmayRole,
      });
      setTmayScript(res);
    } finally {
      setTmayLoading(false);
    }
  };

  if (!featureFlags.prepareSection) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12">
        <AlertBox tone="info" title="Prepare Hub Coming Soon">
          This module is currently toggled off by the platform administrator.
        </AlertBox>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1160px] px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[var(--text)] sm:text-3xl">JobzNext Prepare & AI Career Tools</h1>
          <p className="text-sm text-[var(--muted)]">
            Daily quizzes, role readiness, AI spoken-English assessment, contests, and Job Scam Checker.
          </p>
        </div>
        {user?.profile && (
          <div className="flex items-center gap-2">
            <Badge tone="warning"><Flame className="h-3.5 w-3.5" /> {user.profile.streakDays}d Streak</Badge>
            <Badge tone="primary"><Award className="h-3.5 w-3.5" /> {user.profile.xp} XP</Badge>
          </div>
        )}
      </div>

      {/* Navigation Chips */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'quizzes', label: 'Daily Quizzes & Aptitude' },
          { id: 'role-test', label: 'Role Readiness' },
          { id: 'spoken-english', label: 'Spoken English (AI)' },
          { id: 'contests', label: 'Contests & Sessions' },
          { id: 'interviews', label: 'Interview Q&A & Experiences' },
          { id: 'scam-checker', label: 'AI Job Scam Checker' },
        ].map((t) => (
          <Chip key={t.id} label={t.label} active={tab === t.id} onClick={() => switchTab(t.id)} />
        ))}
      </div>

      <PartnerAdShowcase variant="inline" />

      {loading ? (
        <Skeleton className="h-64" />
      ) : (
        <>
          {/* 1. QUIZZES */}
          {(tab === 'quizzes' || tab === 'aptitude') && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="lg:col-span-8 space-y-4">
                {activeQuiz ? (
                  <Card className="p-6 space-y-4">
                    <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
                      <div>
                        <h2 className="text-lg font-bold">{activeQuiz.title}</h2>
                        <p className="text-xs text-[var(--muted)]">
                          Question {qIdx + 1} of {activeQuiz.questions.length}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-[var(--primary)] tabular-nums">
                          <Clock className="h-4 w-4" />
                          {Math.floor(timeLeft / 60)}:{String(timeLeft % 60).padStart(2, '0')}
                        </span>
                        <Button variant="ghost" size="sm" onClick={() => { setActiveQuiz(null); setQuizSubmitted(false); setAnswers({}); setQIdx(0); }}>
                          Exit
                        </Button>
                      </div>
                    </div>

                    {!quizSubmitted ? (
                      <>
                        <p className="text-base font-semibold text-[var(--text)]">
                          {activeQuiz.questions[qIdx].question}
                        </p>
                        <div className="space-y-2">
                          {activeQuiz.questions[qIdx].options.map((opt, idx) => (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => setAnswers({ ...answers, [activeQuiz.questions[qIdx].id]: idx })}
                              className={`w-full rounded-xl border p-3 text-left text-sm transition-colors cursor-pointer ${
                                answers[activeQuiz.questions[qIdx].id] === idx
                                  ? 'border-[var(--primary)] bg-[var(--primary-soft)] font-semibold text-[var(--primary)]'
                                  : 'border-[var(--border)] hover:bg-[var(--surface-muted)]'
                              }`}
                            >
                              {opt}
                            </button>
                          ))}
                        </div>
                        <div className="flex justify-between pt-2">
                          <Button variant="outline" size="sm" disabled={qIdx === 0} onClick={() => setQIdx((i) => i - 1)}>
                            Previous
                          </Button>
                          {qIdx < activeQuiz.questions.length - 1 ? (
                            <Button size="sm" onClick={() => setQIdx((i) => i + 1)}>Next Question</Button>
                          ) : (
                            <Button size="sm" onClick={handleFinishQuiz}>Submit Quiz</Button>
                          )}
                        </div>
                      </>
                    ) : (
                      <div className="space-y-4">
                        <div className="rounded-2xl bg-[var(--primary-soft)] p-5 text-center">
                          <Trophy className="mx-auto h-8 w-8 text-[var(--accent)]" />
                          <h3 className="mt-2 text-xl font-extrabold">
                            Score:{' '}
                            {activeQuiz.questions.filter((q) => answers[q.id] === q.correctIndex).length} /{' '}
                            {activeQuiz.questions.length}
                          </h3>
                          <p className="text-xs text-[var(--muted)] mt-1">Shareable Result Card · Earned +50 XP</p>
                        </div>
                        <div className="space-y-2.5">
                          {activeQuiz.questions.map((q) => {
                            const ok = answers[q.id] === q.correctIndex;
                            return (
                              <div key={q.id} className="rounded-xl border border-[var(--border)] p-3 text-xs">
                                <p className="font-bold text-[var(--text)]">{q.question}</p>
                                <p className={`mt-1 font-semibold ${ok ? 'text-[var(--success)]' : 'text-[var(--danger)]'}`}>
                                  {ok ? 'Correct' : `Correct answer: ${q.options[q.correctIndex]}`}
                                </p>
                                <p className="mt-0.5 text-[var(--muted)]">{q.explanation}</p>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </Card>
                ) : (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {quizzes.map((q) => (
                      <Card key={q.id} className="p-5 flex flex-col justify-between">
                        <div>
                          <h3 className="text-base font-bold">{q.title}</h3>
                          <p className="mt-1 text-xs text-[var(--muted)]">{(q.tags || []).join(' · ')}</p>
                          <p className="mt-2 text-xs text-[var(--muted)] flex items-center gap-1">
                            <Users className="h-3.5 w-3.5" /> {q.startedCount} · {q.durationMin} mins
                          </p>
                        </div>
                        <div className="mt-4">
                          <Button
                            size="sm"
                            onClick={() => {
                              setActiveQuiz(q);
                              setQIdx(0);
                              setAnswers({});
                              setQuizSubmitted(false);
                              setTimeLeft(q.durationMin * 60);
                            }}
                          >
                            Start Quiz
                          </Button>
                        </div>
                      </Card>
                    ))}
                  </div>
                )}
              </div>

              <Card className="lg:col-span-4 p-5 h-fit space-y-3">
                <h3 className="text-sm font-bold flex items-center gap-2">
                  <Trophy className="h-4 w-4 text-[var(--accent)]" /> Weekly AP & TS Leaderboard
                </h3>
                {[
                  { name: 'Sai Kiran (Hyderabad)', xp: 920 },
                  { name: 'Lavanya M (Vijayawada)', xp: 840 },
                  { name: 'Pavan Kumar (Tirupati)', xp: 790 },
                  { name: user?.name || 'You', xp: user?.profile?.xp || 340 },
                ].map((row, idx) => (
                  <div key={row.name} className="flex items-center justify-between rounded-xl bg-[var(--bg)] px-3 py-2 text-xs">
                    <span className="font-semibold">#{idx + 1} {row.name}</span>
                    <span className="font-bold text-[var(--primary)] tabular-nums">{row.xp} XP</span>
                  </div>
                ))}
              </Card>
            </div>
          )}

          {/* 2. ROLE READINESS */}
          {tab === 'role-test' && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {ROLE_EXPLORER_ITEMS.map((r) => (
                <Card key={r.id} className="p-5 flex flex-col justify-between">
                  <div>
                    <Badge tone="neutral">{r.track}</Badge>
                    <h3 className="mt-2 text-base font-bold">{r.title}</h3>
                    <p className="mt-1 text-xs text-[var(--muted)]">Avg Salary: {r.avgSalary}</p>
                    <p className="mt-2 text-xs text-[var(--text)]">Skills: {(r.keySkills || []).join(' · ')}</p>
                  </div>
                  <Button size="sm" className="mt-4" onClick={() => switchTab('quizzes')}>
                    Take Readiness Check
                  </Button>
                </Card>
              ))}
            </div>
          )}

          {/* 3. SPOKEN ENGLISH AI */}
          {tab === 'spoken-english' && (
            <Card className="p-6 max-w-3xl space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold">Spoken-English Assessment (AI)</h2>
                  <p className="text-xs text-[var(--muted)]">
                    Prompt: "Introduce yourself and describe one skill or project you are proud of."
                  </p>
                </div>
                <Badge tone="info">Free attempts today: {dailyAttempts}/3</Badge>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {!recording ? (
                  <Button variant="outline" size="sm" onClick={startMicRecording}>
                    <Mic className="h-4 w-4 text-[var(--danger)]" /> Record with Mic
                  </Button>
                ) : (
                  <Button variant="danger" size="sm" onClick={stopMicRecording}>
                    <Square className="h-4 w-4" /> Stop Recording
                  </Button>
                )}
                <span className="text-xs text-[var(--muted)]">Or edit your spoken response below:</span>
              </div>

              <textarea
                rows={4}
                value={spokenTranscript}
                onChange={(e) => setSpokenTranscript(e.target.value)}
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-sm"
              />

              <Button onClick={handleEvaluateSpoken} disabled={spokenLoading}>
                <Sparkles className="h-4 w-4" />
                {spokenLoading ? 'Evaluating with Gemini AI...' : 'Evaluate Spoken Response'}
              </Button>

              {spokenResult && (
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-base font-bold">
                      Overall Score: {spokenResult.overallScore}/100 ({spokenResult.percentile}th percentile)
                    </h3>
                    <Badge tone={spokenResult.source === 'gemini' ? 'primary' : 'neutral'}>
                      {spokenResult.source === 'gemini' ? 'AI Scored (Gemini)' : 'Mock Offline Score'}
                    </Badge>
                  </div>
                  <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
                    <div>
                      <p className="text-[var(--muted)]">Fluency ({spokenResult.fluency}%)</p>
                      <ProgressBar value={spokenResult.fluency} />
                    </div>
                    <div>
                      <p className="text-[var(--muted)]">Clarity ({spokenResult.clarity}%)</p>
                      <ProgressBar value={spokenResult.clarity} />
                    </div>
                    <div>
                      <p className="text-[var(--muted)]">Grammar ({spokenResult.grammar}%)</p>
                      <ProgressBar value={spokenResult.grammar} />
                    </div>
                  </div>
                  <p className="text-xs leading-relaxed text-[var(--text)]">{spokenResult.feedback}</p>
                </div>
              )}
            </Card>
          )}

          {/* 4. CONTESTS & EXPERT SESSIONS */}
          {tab === 'contests' && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {contestsSessions.map((cs) => (
                <Card key={cs.id} className="p-5 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between text-xs">
                      <Badge tone={cs.kind === 'contest' ? 'primary' : 'info'}>
                        {cs.kind === 'contest' ? 'Contest' : 'Expert Session'}
                      </Badge>
                      <span className="font-semibold text-[var(--danger)]">{cs.closesIn}</span>
                    </div>
                    <h3 className="mt-2 text-base font-bold">{cs.title}</h3>
                    <p className="mt-1 text-xs text-[var(--muted)]">
                      {cs.organizer} · {cs.dateLabel}
                    </p>
                    {cs.speaker && <p className="mt-1 text-xs text-[var(--text)]">Speaker: {cs.speaker}</p>}
                  </div>
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
                    <span className="text-xs text-[var(--muted)] tabular-nums">
                      {cs.participantsCount.toLocaleString('en-IN')} registered
                    </span>
                    <div className="flex gap-2">
                      {cs.registered ? (
                        <Button variant="soft" size="sm" onClick={() => setCertItem(cs)}>
                          <CheckCircle2 className="h-3.5 w-3.5" /> Registered · Certificate
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          onClick={async () => {
                            await contentService.registerForContestOrSession(cs.id);
                            showToast(`Registered for ${cs.title}`, 'success');
                            load();
                          }}
                        >
                          Register Free
                        </Button>
                      )}
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}

          {/* 5. INTERVIEW Q&A & EXPERIENCES */}
          {tab === 'interviews' && (
            <div className="space-y-6">
              <Card className="p-6 space-y-3 bg-gradient-to-r from-[var(--peach-from)] to-[var(--peach-to)]">
                <h2 className="text-lg font-bold flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-[var(--primary)]" />
                  AI Personalised "Tell Me About Yourself" Generator
                </h2>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input
                    value={tmayRole}
                    onChange={(e) => setTmayRole(e.target.value)}
                    placeholder="Target role (e.g. Junior Electrician, React Developer, Staff Nurse)"
                  />
                  <Button onClick={handleGenerateTmay} disabled={tmayLoading} className="shrink-0">
                    {tmayLoading ? 'Generating...' : 'Generate Script'}
                  </Button>
                </div>
                {tmayScript && (
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 text-sm leading-relaxed">
                    <p>{tmayScript.script}</p>
                    <p className="mt-1 text-[11px] text-[var(--muted)]">
                      {tmayScript.source === 'gemini' ? 'Generated by Gemini AI' : 'Offline AI template'}
                    </p>
                  </div>
                )}
              </Card>

              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold">Candidate Interview Experiences</h2>
                <Button variant="outline" size="sm" onClick={() => setExpModalOpen(true)}>
                  Share Your Experience
                </Button>
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {experiences.map((ex) => (
                  <Card key={ex.id} className="p-5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold">{ex.companyName}</span>
                      <Badge tone={ex.outcome === 'Selected' ? 'success' : 'neutral'}>{ex.outcome}</Badge>
                    </div>
                    <p className="text-xs font-semibold text-[var(--primary)]">
                      {ex.role} · Difficulty: {ex.difficulty}
                    </p>
                    <p className="text-xs text-[var(--text)]">{ex.roundsSummary}</p>
                    <p className="text-xs text-[var(--muted)]">Tip: {ex.tips}</p>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {/* 6. AI JOB SCAM CHECKER */}
          {tab === 'scam-checker' && (
            <Card className="p-6 max-w-3xl space-y-4">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-5 w-5 text-[var(--danger)]" />
                <h2 className="text-lg font-bold">AI Job Scam Checker</h2>
              </div>
              <p className="text-xs text-[var(--muted)]">
                Paste any WhatsApp job message, SMS, email, or link. Our AI checks for fee demands, fake guarantees, and phishing risks.
              </p>
              <form onSubmit={handleScamCheck} className="space-y-3">
                <textarea
                  rows={4}
                  value={scamInput}
                  onChange={(e) => setScamInput(e.target.value)}
                  placeholder='Example: "Congratulations! Pay ₹1,500 registration fee via UPI to confirm your airport ground staff job..."'
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-sm"
                  required
                />
                <Button type="submit" disabled={scamLoading}>
                  {scamLoading ? 'Analyzing...' : 'Check Safety Now'}
                </Button>
              </form>

              {scamResult && (
                <AlertBox
                  tone={
                    scamResult.verdict.toLowerCase().includes('scam')
                      ? 'danger'
                      : scamResult.verdict.toLowerCase().includes('careful')
                        ? 'warning'
                        : 'success'
                  }
                  title={`Verdict: ${scamResult.verdict} (${scamResult.source === 'gemini' ? 'Gemini AI' : 'Offline Heuristic'})`}
                >
                  <ul className="mt-1 list-disc pl-4 space-y-1">
                    {scamResult.reasons.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                </AlertBox>
              )}
            </Card>
          )}
        </>
      )}

      {/* Share Experience Modal */}
      <Modal open={expModalOpen} onClose={() => setExpModalOpen(false)} title="Share Interview Experience">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await contentService.submitInterviewExperience({
              companyName: expCompany,
              role: expRole,
              difficulty: 'Moderate',
              outcome: 'Selected',
              roundsSummary: expSummary,
              tips: 'Be honest and prepare basics.',
            });
            setExpModalOpen(false);
            showToast('Interview experience published!', 'success');
            load();
          }}
          className="space-y-3"
        >
          <Input label="Company Name" value={expCompany} onChange={(e) => setExpCompany(e.target.value)} required />
          <Input label="Role" value={expRole} onChange={(e) => setExpRole(e.target.value)} required />
          <div>
            <label className="mb-1 block text-xs font-semibold">Interview Rounds & Questions</label>
            <textarea
              rows={3}
              value={expSummary}
              onChange={(e) => setExpSummary(e.target.value)}
              className="w-full rounded-xl border border-[var(--border)] p-2.5 text-xs"
              required
            />
          </div>
          <Button type="submit">Submit Experience</Button>
        </form>
      </Modal>

      {/* Certificate Preview Modal */}
      <Modal open={Boolean(certItem)} onClose={() => setCertItem(null)} title="Participation Certificate">
        {certItem && (
          <div className="space-y-4">
            <div className="rounded-2xl border-4 border-[var(--primary)] bg-white p-6 text-center text-slate-900">
              <p className="text-xs font-bold uppercase tracking-widest text-[var(--primary)]">JobzNext Certificate</p>
              <h3 className="mt-2 text-xl font-extrabold">{user?.name || 'Candidate'}</h3>
              <p className="mt-2 text-xs text-slate-600">
                is registered for <strong>{certItem.title}</strong> organized by {certItem.organizer}.
              </p>
              <p className="mt-4 text-[11px] text-slate-400">Issued on {new Date().toISOString().slice(0, 10)} · jobznext.com</p>
            </div>
            <Button onClick={() => window.print()} className="w-full">
              <Printer className="h-4 w-4" /> Print / Save PDF Certificate
            </Button>
          </div>
        )}
      </Modal>
    </div>
  );
}
