import { eventBus, type NotificationEventPayload } from '../../core/events';
import { sendNotificationEmail } from '../../core/mailer';
import { JobAlertModel } from '../applications/application.model';
import { CompanyModel } from '../companies/company.model';
import { InterviewModel } from '../interviews/interview.model';
import { JobModel } from '../jobs/job.model';
import { NotificationModel } from '../messaging/messaging.model';
import { UserModel } from '../users/user.model';
import { EmailLogModel } from './emailLog.model';
import { emailTemplates, renderEmailHtml, type EmailTemplateContent } from './emailTemplates';

export type NotificationCategory =
  | 'applications'
  | 'interviews'
  | 'messages'
  | 'jobAlerts'
  | 'profileViews'
  | 'billing'
  | 'security'
  | 'system';

export interface NotificationPrefs {
  inApp: boolean;
  email: boolean;
  browserPush: boolean;
  soundEnabled: boolean;
  categories: Record<NotificationCategory, boolean>;
}

export const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = {
  inApp: true,
  email: true,
  browserPush: true,
  soundEnabled: true,
  categories: {
    applications: true,
    interviews: true,
    messages: true,
    jobAlerts: true,
    profileViews: true,
    billing: true,
    security: true,
    system: true,
  },
};

export function normalizeNotificationPrefs(raw: unknown): NotificationPrefs {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const cats = (obj.categories && typeof obj.categories === 'object' ? obj.categories : {}) as Record<
    string,
    unknown
  >;
  return {
    inApp: obj.inApp !== false,
    email: obj.email !== false,
    browserPush: obj.browserPush !== false,
    soundEnabled: obj.soundEnabled !== false,
    categories: {
      applications: cats.applications !== false,
      interviews: cats.interviews !== false,
      messages: cats.messages !== false,
      jobAlerts: cats.jobAlerts !== false,
      profileViews: cats.profileViews !== false,
      billing: cats.billing !== false,
      security: cats.security !== false,
      system: cats.system !== false,
    },
  };
}

const TRANSACTIONAL_EMAIL_EVENTS = new Set([
  'auth.welcome_seeker',
  'auth.welcome_employer',
  'auth.password_reset_completed',
  'auth.account_locked',
  'auth.mfa_toggled',
  'auth.sessions_revoked',
  'auth.user_blocked',
  'auth.user_unblocked',
  'billing.payment_captured',
  'billing.subscription_cancelled',
  'billing.refund_updated',
  'company.verified',
  'support.ticket_ack',
  'support.ticket_reply',
]);

export interface NotifyUserInput {
  userIds: string[];
  eventKey: string;
  category: NotificationCategory;
  type: NotificationEventPayload['type'];
  title: string;
  body: string;
  link?: string;
  priority?: 'normal' | 'high';
  soundCue?: 'default' | 'success' | 'alert';
  dedupeKey?: string;
  dedupeWindowMs?: number;
  emailDedupeWindowMs?: number;
  metadata?: Record<string, unknown>;
  email?:
    | EmailTemplateContent
    | ((user: Record<string, unknown>) => EmailTemplateContent | null);
}

function isDeliverableEmail(email: string): boolean {
  const clean = email.trim().toLowerCase();
  if (!clean || !clean.includes('@')) return false;
  if (clean.endsWith('.local')) return false;
  return true;
}

async function logEmailAttempt(entry: {
  userId?: string;
  toEmail: string;
  eventKey: string;
  subject: string;
  status: 'sent' | 'skipped' | 'failed';
  providerMessageId?: string;
  reason?: string;
}) {
  try {
    await EmailLogModel.create({
      id: `elog-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      ...entry,
      createdAt: new Date().toISOString(),
    });
  } catch (err) {
    console.warn('[EmailLog] Write failed:', err instanceof Error ? err.message : err);
  }
}

export const notificationService = {
  async notifyUsers(input: NotifyUserInput): Promise<{ inAppCount: number; emailCount: number }> {
    const uniqueIds = Array.from(new Set(input.userIds.map(String).filter(Boolean)));
    if (uniqueIds.length === 0) return { inAppCount: 0, emailCount: 0 };

    const users = await UserModel.find({ id: { $in: uniqueIds }, blocked: { $ne: true } }).lean();
    if (users.length === 0) return { inAppCount: 0, emailCount: 0 };

    const now = new Date().toISOString();
    const inAppDocs: Record<string, unknown>[] = [];
    const emailJobs: Promise<void>[] = [];
    let emailCount = 0;

    for (const rawUser of users) {
      const user = rawUser as Record<string, unknown>;
      const userId = String(user.id);
      const prefs = normalizeNotificationPrefs(user.notificationPreferences);
      const categoryAllowed = prefs.categories[input.category] !== false;
      const isTransactional = TRANSACTIONAL_EMAIL_EVENTS.has(input.eventKey);

      let skipInApp = !prefs.inApp || (!categoryAllowed && !isTransactional);
      if (!skipInApp && input.dedupeKey && input.dedupeWindowMs && input.dedupeWindowMs > 0) {
        const cutoff = new Date(Date.now() - input.dedupeWindowMs).toISOString();
        const recent = await NotificationModel.findOne({
          userId,
          'metadata.dedupeKey': input.dedupeKey,
          createdAt: { $gte: cutoff },
        })
          .select('id')
          .lean();
        if (recent) skipInApp = true;
      }

      if (!skipInApp) {
        const id = `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        inAppDocs.push({
          id,
          userId,
          title: input.title,
          body: input.body,
          type: input.type,
          eventKey: input.eventKey,
          priority: input.priority || 'normal',
          soundCue: input.soundCue || 'default',
          read: false,
          link: input.link,
          metadata: {
            ...(input.metadata || {}),
            ...(input.dedupeKey ? { dedupeKey: input.dedupeKey } : {}),
          },
          createdAt: now,
        });
      }

      const emailContent =
        typeof input.email === 'function' ? input.email(user) : input.email;
      const userEmail = String(user.email || '').trim().toLowerCase();

      if (emailContent && isDeliverableEmail(userEmail)) {
        const emailAllowed = isTransactional || (prefs.email && categoryAllowed);
        if (!emailAllowed) {
          emailJobs.push(
            logEmailAttempt({
              userId,
              toEmail: userEmail,
              eventKey: input.eventKey,
              subject: emailContent.subject,
              status: 'skipped',
              reason: 'user_preference_disabled',
            })
          );
        } else {
          emailJobs.push(
            (async () => {
              if (input.dedupeKey && input.emailDedupeWindowMs && input.emailDedupeWindowMs > 0) {
                const emailCutoff = new Date(Date.now() - input.emailDedupeWindowMs).toISOString();
                const recentEmail = await EmailLogModel.findOne({
                  userId,
                  eventKey: input.eventKey,
                  subject: emailContent.subject,
                  status: 'sent',
                  createdAt: { $gte: emailCutoff },
                })
                  .select('id')
                  .lean();
                if (recentEmail) return;
              }
              const fullHtml = renderEmailHtml(emailContent);
              const res = await sendNotificationEmail(
                userEmail,
                emailContent.subject,
                emailContent.heading,
                emailContent.bodyHtml,
                { fullHtml }
              );
              if (res.error) {
                await logEmailAttempt({
                  userId,
                  toEmail: userEmail,
                  eventKey: input.eventKey,
                  subject: emailContent.subject,
                  status: 'failed',
                  reason: res.error,
                });
              } else {
                emailCount += 1;
                await logEmailAttempt({
                  userId,
                  toEmail: userEmail,
                  eventKey: input.eventKey,
                  subject: emailContent.subject,
                  status: 'sent',
                  providerMessageId: res.messageId,
                  reason: res.sentViaSmtp ? undefined : 'smtp_not_configured_dev_logged',
                });
              }
            })()
          );
        }
      }
    }

    if (inAppDocs.length > 0) {
      await NotificationModel.insertMany(inAppDocs);
      for (const doc of inAppDocs) {
        eventBus.emitNotificationPush({
          id: String(doc.id),
          userId: String(doc.userId),
          title: String(doc.title),
          body: String(doc.body),
          type: doc.type as NotificationEventPayload['type'],
          link: doc.link ? String(doc.link) : undefined,
          eventKey: String(doc.eventKey || ''),
          priority: (doc.priority as 'normal' | 'high') || 'normal',
          soundCue: (doc.soundCue as 'default' | 'success' | 'alert') || 'default',
          createdAt: String(doc.createdAt),
        });
      }
    }

    if (emailJobs.length > 0) {
      await Promise.allSettled(emailJobs);
    }

    return { inAppCount: inAppDocs.length, emailCount };
  },

  async sendAdhocEmail(
    toEmail: string,
    eventKey: string,
    content: EmailTemplateContent,
    userId?: string
  ) {
    if (!isDeliverableEmail(toEmail)) return { sent: false };
    const fullHtml = renderEmailHtml(content);
    const res = await sendNotificationEmail(
      toEmail,
      content.subject,
      content.heading,
      content.bodyHtml,
      { fullHtml }
    );
    await logEmailAttempt({
      userId,
      toEmail,
      eventKey,
      subject: content.subject,
      status: res.error ? 'failed' : 'sent',
      providerMessageId: res.messageId,
      reason: res.error || (res.sentViaSmtp ? undefined : 'smtp_not_configured_dev_logged'),
    });
    return { sent: !res.error };
  },

  async getCompanyRecipientIds(companyId?: string, fallbackUserId?: string): Promise<string[]> {
    const ids = new Set<string>();
    if (fallbackUserId) ids.add(fallbackUserId);
    if (!companyId) return Array.from(ids);

    const [company, companyUsers] = await Promise.all([
      CompanyModel.findOne({ id: companyId }).select('teamMembers').lean(),
      UserModel.find({
        companyId,
        role: { $in: ['employer', 'agency', 'recruiter'] },
        blocked: { $ne: true },
      })
        .select('id')
        .lean(),
    ]);

    const members = Array.isArray((company as Record<string, unknown> | null)?.teamMembers)
      ? ((company as Record<string, unknown>).teamMembers as Record<string, unknown>[])
      : [];
    for (const m of members) {
      if (m.status !== 'inactive' && m.userId) {
        ids.add(String(m.userId));
      }
    }
    for (const u of companyUsers) {
      ids.add(String((u as Record<string, unknown>).id));
    }
    return Array.from(ids);
  },

  async getAdminRecipientIds(subRoles: string[] = ['super_admin']): Promise<string[]> {
    const roles = Array.from(new Set(['super_admin', ...subRoles]));
    const admins = await UserModel.find({
      role: 'admin',
      blocked: { $ne: true },
      $or: [{ adminSubRole: { $in: roles } }, { adminSubRole: { $exists: false } }],
    })
      .select('id')
      .lean();
    return admins.map((a) => String((a as Record<string, unknown>).id));
  },

  async triggerInstantJobAlerts(job: Record<string, unknown>) {
    if (job.status !== 'active') return;
    const jobId = String(job.id);
    const title = String(job.title || 'Job Opening');
    const companyId = String(job.companyId || '');
    const companyName = String(job.companyName || 'Employer');
    const district = String(job.district || '');
    const sector = String(job.sector || '');
    const skills = Array.isArray(job.skills) ? job.skills.map(String).join(' ') : '';
    const searchable = `${title} ${companyName} ${district} ${sector} ${skills}`.toLowerCase();

    const [alerts, followers] = await Promise.all([
      JobAlertModel.find({ active: true, frequency: 'instant' }).limit(200).lean(),
      companyId
        ? UserModel.find({
            role: 'jobseeker',
            blocked: { $ne: true },
            followedCompanyIds: companyId,
          })
            .select('id name email')
            .limit(100)
            .lean()
        : [],
    ]);

    const matchedUserReasons = new Map<string, string>();
    for (const rawAlert of alerts) {
      const a = rawAlert as Record<string, unknown>;
      const uid = String(a.userId || '');
      if (!uid) continue;
      if (a.district && String(a.district).toLowerCase() !== district.toLowerCase()) continue;
      if (a.sector && String(a.sector).toLowerCase() !== sector.toLowerCase()) continue;
      const kw = String(a.keywords || '').trim().toLowerCase();
      if (kw) {
        const tokens = kw.split(/[\s,]+/).filter((t) => t.length > 1);
        if (tokens.length > 0 && !tokens.some((t) => searchable.includes(t))) continue;
      }
      matchedUserReasons.set(uid, `Matches your "${a.title}" job alert`);
    }

    for (const f of followers) {
      const uid = String((f as Record<string, unknown>).id);
      if (!matchedUserReasons.has(uid)) {
        matchedUserReasons.set(uid, `${companyName} (a company you follow) posted a new job`);
      }
    }

    if (matchedUserReasons.size === 0) return;

    await Promise.allSettled(
      Array.from(matchedUserReasons.entries()).map(([uid, reasonLabel]) =>
        this.notifyUsers({
          userIds: [uid],
          eventKey: 'job.alert_match',
          category: 'jobAlerts',
          type: 'alert',
          title: `Job Alert: ${title}`,
          body: `${companyName} (${district}) — ${reasonLabel}`,
          link: `/jobs/${jobId}`,
          soundCue: 'success',
          dedupeKey: `job_alert_${jobId}_${uid}`,
          dedupeWindowMs: 24 * 60 * 60 * 1000,
          email: (user) =>
            emailTemplates.jobAlertMatch({
              seekerName: String(user.name || 'Job Seeker'),
              jobTitle: title,
              companyName,
              district,
              jobId,
              reasonLabel,
            }),
        })
      )
    );
  },

  async runScheduledDigests() {
    const now = Date.now();
    const oneDayAgo = new Date(now - 24 * 60 * 60 * 1000).toISOString();
    const next24h = new Date(now + 24 * 60 * 60 * 1000).toISOString();
    const nowIso = new Date(now).toISOString();

    const [alerts, recentJobs, upcomingInterviews] = await Promise.all([
      JobAlertModel.find({ active: true, frequency: { $in: ['daily', 'weekly'] } }).limit(200).lean(),
      JobModel.find({ status: 'active', postedAt: { $gte: oneDayAgo } }).limit(100).lean(),
      InterviewModel.find({
        status: { $in: ['scheduled', 'confirmed'] },
        scheduledAt: { $gte: nowIso, $lte: next24h },
      })
        .limit(100)
        .lean(),
    ]);

    let alertSent = 0;
    for (const rawAlert of alerts) {
      const a = rawAlert as Record<string, unknown>;
      const match = recentJobs.find((rj) => {
        const j = rj as Record<string, unknown>;
        if (a.district && String(a.district).toLowerCase() !== String(j.district || '').toLowerCase()) {
          return false;
        }
        if (a.sector && String(a.sector).toLowerCase() !== String(j.sector || '').toLowerCase()) {
          return false;
        }
        const kw = String(a.keywords || '').trim().toLowerCase();
        if (!kw) return true;
        return `${j.title} ${j.description}`.toLowerCase().includes(kw);
      }) as Record<string, unknown> | undefined;

      if (match) {
        const res = await this.notifyUsers({
          userIds: [String(a.userId)],
          eventKey: 'job.alert_digest',
          category: 'jobAlerts',
          type: 'alert',
          title: `Job Digest: ${match.title}`,
          body: `${match.companyName} in ${match.district} matches "${a.title}".`,
          link: `/jobs/${match.id}`,
          dedupeKey: `digest_${a.id}_${new Date().toISOString().slice(0, 10)}`,
          dedupeWindowMs: 20 * 60 * 60 * 1000,
          email: (user) =>
            emailTemplates.jobAlertMatch({
              seekerName: String(user.name || 'Job Seeker'),
              jobTitle: String(match.title),
              companyName: String(match.companyName),
              district: String(match.district || 'AP / TS'),
              jobId: String(match.id),
              reasonLabel: `Daily/Weekly digest for "${a.title}"`,
            }),
        });
        alertSent += res.inAppCount;
      }
    }

    let remindersSent = 0;
    for (const rawIv of upcomingInterviews) {
      const iv = rawIv as Record<string, unknown>;
      const res = await this.notifyUsers({
        userIds: [String(iv.seekerId)],
        eventKey: 'interview.reminder',
        category: 'interviews',
        type: 'interview',
        priority: 'high',
        soundCue: 'alert',
        title: `Upcoming Interview Reminder: ${iv.jobTitle}`,
        body: `${iv.companyName} interview scheduled at ${String(iv.scheduledAt).replace('T', ' ').slice(0, 16)}.`,
        link: '/dashboard/interviews',
        dedupeKey: `iv_rem_${iv.id}`,
        dedupeWindowMs: 24 * 60 * 60 * 1000,
        email: (user) =>
          emailTemplates.interviewScheduledSeeker({
            seekerName: String(user.name || iv.seekerName || 'Candidate'),
            jobTitle: String(iv.jobTitle || 'Role'),
            companyName: String(iv.companyName || 'Employer'),
            mode: String(iv.mode || 'video'),
            scheduledAt: String(iv.scheduledAt || ''),
            locationOrLink: String(iv.locationOrLink || ''),
            notes: 'Reminder: Your interview is coming up within 24 hours.',
          }),
      });
      remindersSent += res.inAppCount;
    }

    return { alertSent, remindersSent };
  },
};

