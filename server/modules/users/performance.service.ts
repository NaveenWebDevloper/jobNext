import { computeProfileCompleteness } from '../../../src/utils/domainLogic';
import { AppError } from '../../core/errors';
import { ApplicationModel, JobAlertModel } from '../applications/application.model';
import { CompanyModel } from '../companies/company.model';
import { InterviewModel } from '../interviews/interview.model';
import { JobModel } from '../jobs/job.model';
import { recommendationService } from '../jobs/recommendation.service';
import { MessageThreadModel } from '../messaging/messaging.model';
import { appUrl } from '../notifications/emailTemplates';
import { notificationService } from '../notifications/notification.service';
import { CandidateViewLogModel } from '../recruiter/recruiter.model';
import { UserModel } from './user.model';

function daysAgoIso(days: number): string {
  return new Date(Date.now() - days * 86400000).toISOString();
}

function formatDayLabel(isoDate: string): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
}

export const performanceService = {
  async getPerformance(userId: string, daysInput = 7) {
    const days = daysInput === 90 ? 90 : daysInput === 30 ? 30 : 7;
    const nowMs = Date.now();
    const cutoff180d = new Date(nowMs - 180 * 86400000).toISOString();
    const cutoff90d = new Date(nowMs - 90 * 86400000).toISOString();
    const cutoffWindow = new Date(nowMs - days * 86400000).toISOString();
    const cutoffPrevWindow = new Date(nowMs - days * 2 * 86400000).toISOString();
    const cutoff30d = new Date(nowMs - 30 * 86400000).toISOString();

    const [userDoc, logs, apps, alertCount, threads, interviews, recs] = await Promise.all([
      UserModel.findOne({ id: userId }).lean(),
      CandidateViewLogModel.find({
        candidateId: userId,
        viewedAt: { $gte: cutoff180d },
      })
        .sort({ viewedAt: -1 })
        .lean(),
      ApplicationModel.find({ seekerId: userId }).select('id jobId status appliedAt').lean(),
      JobAlertModel.countDocuments({ userId, active: true }),
      MessageThreadModel.find({ seekerId: userId })
        .select('id companyId companyName jobTitle messages lastMessageAt')
        .lean(),
      InterviewModel.find({ seekerId: userId }).select('id status scheduledAt').lean(),
      recommendationService.getRecommendedJobs({ userId, limit: 8 }),
    ]);

    if (!userDoc) throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    const u = userDoc as Record<string, unknown>;
    const p = (u.profile as Record<string, unknown>) || {};
    const ps = (p.privacySettings as Record<string, unknown>) || {};
    const logDocs = logs as Record<string, unknown>[];
    const appDocs = apps as Record<string, unknown>[];
    const threadDocs = threads as Record<string, unknown>[];
    const interviewDocs = interviews as Record<string, unknown>[];

    // Recruiter messages received in last 90d
    let recruiterMsgs90d = 0;
    let recruiterMsgsWindow = 0;
    let unrepliedThreads = 0;
    for (const th of threadDocs) {
      const msgs = Array.isArray(th.messages) ? (th.messages as Record<string, unknown>[]) : [];
      const recMsgs = msgs.filter((m) => String(m.senderId) !== userId);
      if (recMsgs.some((m) => String(m.sentAt || '') >= cutoff90d)) recruiterMsgs90d += 1;
      if (recMsgs.some((m) => String(m.sentAt || '') >= cutoffWindow)) recruiterMsgsWindow += 1;
      const last = msgs[msgs.length - 1];
      if (last && String(last.senderId) !== userId) {
        unrepliedThreads += 1;
      }
    }

    const logs90d = logDocs.filter((l) => String(l.viewedAt || '') >= cutoff90d);
    const searchAppearances90d = logs90d.filter((l) => l.action === 'search_appearance').length;
    const profileViews90d = logs90d.filter((l) => l.action === 'profile_view').length;
    const resumeDownloads90d = logs90d.filter((l) => l.action === 'resume_download').length;
    const shortlists90d =
      logs90d.filter((l) => l.action === 'shortlist').length +
      appDocs.filter(
        (a) =>
          String(a.appliedAt || '') >= cutoff90d &&
          ['shortlisted', 'interview', 'selected'].includes(String(a.status))
      ).length;
    const contacts90d = logs90d.filter((l) => l.action === 'contact').length;
    const recruiterActions90d =
      profileViews90d + resumeDownloads90d + shortlists90d + contacts90d + recruiterMsgs90d;

    const logsWindow = logDocs.filter((l) => String(l.viewedAt || '') >= cutoffWindow);
    const logsPrevWindow = logDocs.filter(
      (l) => String(l.viewedAt || '') >= cutoffPrevWindow && String(l.viewedAt || '') < cutoffWindow
    );

    const searchAppearancesWindow = logsWindow.filter((l) => l.action === 'search_appearance').length;
    const prevSearchAppearances = logsPrevWindow.filter((l) => l.action === 'search_appearance').length;
    const deltaPercent =
      prevSearchAppearances === 0
        ? searchAppearancesWindow > 0
          ? 100
          : 0
        : Math.round(((searchAppearancesWindow - prevSearchAppearances) / prevSearchAppearances) * 100);

    const recruiterActionsWindow =
      logsWindow.filter((l) => ['profile_view', 'resume_download', 'shortlist', 'contact'].includes(String(l.action)))
        .length + recruiterMsgsWindow;

    // Daily chart series for selected window (capped at 14 points for 30/90d readability)
    const bucketCount = days === 7 ? 7 : days === 30 ? 15 : 15;
    const stepDays = days === 7 ? 1 : days === 30 ? 2 : 6;
    const series: { date: string; label: string; searchAppearances: number; recruiterActions: number }[] = [];
    for (let i = bucketCount - 1; i >= 0; i--) {
      const endMs = nowMs - i * stepDays * 86400000;
      const startMs = endMs - stepDays * 86400000;
      const startIso = new Date(startMs).toISOString();
      const endIso = new Date(endMs).toISOString();
      const dayKey = endIso.slice(0, 10);
      const inBucket = logsWindow.filter((l) => {
        const v = String(l.viewedAt || '');
        return v >= startIso && v <= endIso;
      });
      series.push({
        date: dayKey,
        label: formatDayLabel(dayKey),
        searchAppearances: inBucket.filter((l) => l.action === 'search_appearance').length,
        recruiterActions: inBucket.filter((l) =>
          ['profile_view', 'resume_download', 'shortlist', 'contact'].includes(String(l.action))
        ).length,
      });
    }

    // Activity level calculation (0-100) across 5 weighted hiring-readiness pillars
    const completeness = computeProfileCompleteness(u as never);
    const hasResume = Array.isArray(u.resumes) && u.resumes.length > 0;
    const savedJobsCount = Array.isArray(u.savedJobIds) ? u.savedJobIds.length : 0;
    const interestedCount = logDocs.filter((l) => l.action === 'interest_shared').length;
    const skillsCount = Array.isArray(p.skills) ? p.skills.length : 0;
    const headlineStr = String(p.headline || '').trim();
    const hasMeaningfulHeadline =
      headlineStr.length >= 5 && headlineStr !== 'Job Seeker from Andhra Pradesh / Telangana';

    // 1. Login & Active Streak (max 15 pts)
    const lastLoginStr = String(
      u.lastLoginAt ||
        (Array.isArray(u.sessions) && u.sessions.length > 0
          ? (u.sessions[u.sessions.length - 1] as Record<string, unknown>).lastActiveAt
          : '') ||
        u.createdAt ||
        ''
    );
    const loginAgeDays = lastLoginStr
      ? Math.max(0, (nowMs - new Date(lastLoginStr).getTime()) / 86400000)
      : 30;
    const loginScore = loginAgeDays <= 2 ? 15 : loginAgeDays <= 7 ? 10 : loginAgeDays <= 14 ? 5 : 0;

    // 2. Profile Completeness, Resume & Explicit Freshness (max 30 pts)
    const hasExplicitUpdate = Boolean(p.updatedAt);
    const profileUpdatedStr = hasExplicitUpdate ? String(p.updatedAt) : '';
    const profileAgeDays = profileUpdatedStr
      ? Math.max(0, Math.floor((nowMs - new Date(profileUpdatedStr).getTime()) / 86400000))
      : 999;
    const completenessPts = Math.round((completeness.percent / 100) * 18);
    const resumePts = hasResume ? 7 : 0;
    const freshnessBonus =
      hasExplicitUpdate && completeness.percent >= 50
        ? profileAgeDays <= 14
          ? 5
          : profileAgeDays <= 30
            ? 2
            : 0
        : 0;
    const profileReadinessScore = completenessPts + resumePts + freshnessBonus;

    // 3. Job Search Engagement in last 30d (max 25 pts)
    const recentApplies = appDocs.filter((a) => String(a.appliedAt || '') >= cutoff30d).length;
    const applyPts = recentApplies >= 5 ? 15 : recentApplies >= 1 ? 8 : appDocs.length > 0 ? 4 : 0;
    const alertPts = alertCount > 0 ? 5 : 0;
    const saveOrInterestPts = savedJobsCount > 0 || interestedCount > 0 ? 5 : 0;
    const engagementScore = applyPts + alertPts + saveOrInterestPts;

    // 4. Recruiter Visibility & Resdex Searchability (max 15 pts)
    const showPhone = ps.showPhone !== false;
    const showEmail = ps.showEmail !== false;
    const visibility = String(ps.profileVisibility || p.privacyMode || 'all');
    const contactSharingOn = visibility !== 'hidden' && (showPhone || showEmail);
    const isResdexSearchable =
      visibility !== 'hidden' && hasResume && skillsCount >= 3 && hasMeaningfulHeadline;
    const visibilityScore = (contactSharingOn ? 5 : 0) + (isResdexSearchable ? 10 : 0);

    // 5. Recruiter Responsiveness (max 15 pts — only awarded when inbox activity exists)
    const pendingInterviews = interviewDocs.filter((iv) => iv.status === 'scheduled').length;
    const hasInboxActivity = threadDocs.length > 0 || interviewDocs.length > 0;
    const responseScore = !hasInboxActivity
      ? 0
      : unrepliedThreads === 0 && pendingInterviews === 0
        ? 15
        : 5;

    const activityScore = Math.min(
      100,
      profileReadinessScore + engagementScore + loginScore + visibilityScore + responseScore
    );
    const activityLevel: 'LOW' | 'MEDIUM' | 'HIGH' =
      activityScore >= 75 ? 'HIGH' : activityScore >= 45 ? 'MEDIUM' : 'LOW';

    const tips: {
      id: string;
      status: 'done' | 'action' | 'waiting';
      title: string;
      subtitle: string;
      actionLabel?: string;
      link?: string;
      canRefresh?: boolean;
    }[] = [
      {
        id: 'profile_readiness',
        status: completeness.percent >= 75 && hasResume ? 'done' : 'action',
        title:
          completeness.percent >= 75 && hasResume
            ? `Profile is ${completeness.percent}% complete with resume`
            : `Complete your profile (${completeness.percent}%) & add resume`,
        subtitle:
          completeness.percent >= 75 && hasResume
            ? 'Strong profile readiness increases recruiter shortlists'
            : !hasResume
              ? 'Upload or build your resume and fill core sections (+up to 25 pts)'
              : 'Reach 75%+ profile completion to appear in top Resdex searches',
        actionLabel: completeness.percent >= 75 && hasResume ? 'Edit profile' : 'Complete profile',
        link: '/dashboard/profile',
      },
      {
        id: 'engagement',
        status: recentApplies > 0 && alertCount > 0 ? 'done' : 'action',
        title:
          recentApplies > 0
            ? `Applied to ${recentApplies} job${recentApplies === 1 ? '' : 's'} in the last 30 days`
            : 'Apply to matching jobs & turn on job alerts',
        subtitle:
          alertCount > 0
            ? `${alertCount} active job alert${alertCount === 1 ? '' : 's'} · Active applicants rank higher`
            : 'Set a job alert and apply to roles to boost activity by up to +25 pts',
        actionLabel: recentApplies === 0 ? 'Browse jobs' : alertCount === 0 ? 'Set job alerts' : 'Browse jobs',
        link: recentApplies === 0 ? '/jobs' : alertCount === 0 ? '/dashboard/alerts' : '/jobs',
      },
      {
        id: 'freshness',
        status: hasExplicitUpdate && profileAgeDays <= 14 ? 'done' : 'action',
        title: !hasExplicitUpdate
          ? 'Profile not refreshed since signup'
          : profileAgeDays === 0
            ? 'Your profile was updated today'
            : `Your profile was updated ${profileAgeDays} day${profileAgeDays === 1 ? '' : 's'} ago`,
        subtitle:
          completeness.percent < 50
            ? 'Fill at least 50% of your profile, then refresh weekly to rank higher'
            : 'Fresh profiles rank higher in Resdex recruiter searches',
        actionLabel: 'Update profile now',
        link: '/dashboard/profile',
        canRefresh: true,
      },
      {
        id: 'messages',
        status: !hasInboxActivity
          ? 'waiting'
          : unrepliedThreads === 0 && pendingInterviews === 0
            ? 'done'
            : 'action',
        title: !hasInboxActivity
          ? 'No recruiter messages or interviews yet'
          : 'Respond to recruiter mails & interviews',
        subtitle: !hasInboxActivity
          ? 'Recruiters message active profiles with complete skills & resumes'
          : unrepliedThreads > 0
            ? `${unrepliedThreads} recruiter message(s) waiting for reply`
            : pendingInterviews > 0
              ? `${pendingInterviews} scheduled interview awaiting confirmation`
              : 'All caught up with recruiter inbox',
        actionLabel: !hasInboxActivity
          ? 'Check inbox'
          : unrepliedThreads > 0
            ? 'Check inbox'
            : pendingInterviews > 0
              ? 'Confirm interview'
              : 'Check inbox',
        link: pendingInterviews > 0 ? '/dashboard/interviews' : '/dashboard/messages',
      },
      {
        id: 'login',
        status: loginAgeDays <= 7 ? 'done' : 'action',
        title: 'Regularly log into your JobzNext account',
        subtitle:
          loginAgeDays <= 1
            ? 'Active today · Stay active every week (+15 pts)'
            : `Last active ${Math.round(loginAgeDays)} day(s) ago`,
      },
    ];

    // Top insights: searching/viewing companies + keywords
    const compCounts = new Map<string, { companyId: string; companyName: string; count: number }>();
    const kwCounts = new Map<string, number>();
    for (const l of logs90d) {
      if (!['search_appearance', 'profile_view', 'resume_download'].includes(String(l.action))) continue;
      const cid = String(l.companyId || '');
      if (cid) {
        const cur = compCounts.get(cid) || {
          companyId: cid,
          companyName: String(l.companyName || 'Verified Employer'),
          count: 0,
        };
        cur.count += 1;
        compCounts.set(cid, cur);
      }
      const kwRaw = String(l.keywords || '').trim();
      if (kwRaw) {
        for (const tok of kwRaw.split(',').map((s) => s.trim()).filter(Boolean)) {
          kwCounts.set(tok, (kwCounts.get(tok) || 0) + 1);
        }
      }
    }

    const interestedJobIds = new Set(
      logDocs.filter((l) => l.action === 'interest_shared' && l.jobId).map((l) => String(l.jobId))
    );

    const recItems = recs.items as Record<string, unknown>[];
    const recCompanyIds = Array.from(
      new Set([
        ...recItems.map((j) => String(j.companyId || '')).filter(Boolean),
        ...Array.from(compCounts.keys()),
      ])
    );
    const companies =
      recCompanyIds.length > 0
        ? await CompanyModel.find({ id: { $in: recCompanyIds } })
            .select('id name rating reviewCount size sector logoUrl logoInitials logoColor verificationStatus')
            .lean()
        : [];
    const compMap = new Map(companies.map((c) => [String((c as Record<string, unknown>).id), c as Record<string, unknown>]));

    const earlyAccessRoles = recItems.map((j) => {
      const comp = compMap.get(String(j.companyId || ''));
      return {
        id: String(j.id),
        title: String(j.title),
        companyId: String(j.companyId),
        companyName: String(comp?.name || j.companyName || 'Employer'),
        companyVerified: Boolean(j.companyVerified || comp?.verificationStatus === 'approved'),
        companyRating: Number(comp?.rating || 4.2),
        companySize: String(comp?.size || '11-50'),
        companyLogoUrl: comp?.logoUrl ? String(comp.logoUrl) : j.companyLogoUrl ? String(j.companyLogoUrl) : undefined,
        companyLogoInitials: String(comp?.logoInitials || j.companyLogoInitials || 'CO'),
        companyLogoColor: String(comp?.logoColor || j.companyLogoColor || '#0052CC'),
        sector: String(j.sector || ''),
        district: String(j.district || ''),
        state: String(j.state || 'TS'),
        experienceMin: Number(j.experienceMin || 0),
        experienceMax: Number(j.experienceMax || 3),
        salaryMin: Number(j.salaryMin || 0),
        salaryMax: Number(j.salaryMax || 0),
        salaryPeriod: String(j.salaryPeriod || 'monthly'),
        postedAt: String(j.postedAt || ''),
        matchScore: Number(j.matchScore || 75),
        alreadyInterested: interestedJobIds.has(String(j.id)),
      };
    });

    const recentActivity = logDocs
      .filter((l) => ['profile_view', 'resume_download', 'shortlist', 'search_appearance'].includes(String(l.action)))
      .slice(0, 10)
      .map((l) => {
        const comp = compMap.get(String(l.companyId || ''));
        return {
          id: String(l.id),
          action: String(l.action),
          companyId: String(l.companyId || ''),
          companyName: String(comp?.name || l.companyName || 'Verified Employer'),
          companyLogoInitials: String(comp?.logoInitials || 'CO'),
          companyLogoColor: String(comp?.logoColor || '#0052CC'),
          keywords: l.keywords ? String(l.keywords) : undefined,
          viewedAt: String(l.viewedAt || ''),
        };
      });

    return {
      summary90d: {
        searchAppearances: searchAppearances90d,
        recruiterActions: recruiterActions90d,
        breakdown: {
          profileViews: profileViews90d,
          resumeDownloads: resumeDownloads90d,
          shortlists: shortlists90d,
          recruiterMessages: recruiterMsgs90d,
          contacts: contacts90d,
        },
      },
      window: {
        days,
        searchAppearances: searchAppearancesWindow,
        prevSearchAppearances,
        deltaPercent,
        recruiterActions: recruiterActionsWindow,
        series,
      },
      activity: {
        score: activityScore,
        level: activityLevel,
        profileAgeDays: hasExplicitUpdate ? profileAgeDays : null,
        breakdown: {
          profileReadiness: { score: profileReadinessScore, max: 30 },
          engagement: { score: engagementScore, max: 25 },
          login: { score: loginScore, max: 15 },
          visibility: { score: visibilityScore, max: 15 },
          responsiveness: { score: responseScore, max: 15 },
        },
        tips,
      },
      completeness,
      topInsights: {
        companies: Array.from(compCounts.values())
          .sort((a, b) => b.count - a.count)
          .slice(0, 5)
          .map((item) => {
            const c = compMap.get(item.companyId);
            return {
              ...item,
              companyName: c?.name ? String(c.name) : item.companyName,
              logoInitials: c?.logoInitials ? String(c.logoInitials) : 'CO',
              logoColor: c?.logoColor ? String(c.logoColor) : '#0052CC',
            };
          }),
        keywords: Array.from(kwCounts.entries())
          .sort((a, b) => b[1] - a[1])
          .slice(0, 6)
          .map(([keyword, count]) => ({ keyword, count })),
      },
      recentActivity,
      earlyAccessRoles,
    };
  },

  async refreshProfileFreshness(userId: string) {
    const user = await UserModel.findOne({ id: userId }).lean();
    if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');

    const u = user as Record<string, unknown>;
    const p = (u.profile as Record<string, unknown>) || {};
    const now = new Date().toISOString();
    const lastBoost = String(p.lastBoostXpAt || '');
    const awardXp = !lastBoost || lastBoost < daysAgoIso(1);

    await UserModel.updateOne(
      { id: userId },
      {
        $set: {
          'profile.updatedAt': now,
          ...(awardXp ? { 'profile.lastBoostXpAt': now } : {}),
        },
        ...(awardXp ? { $inc: { 'profile.xp': 10 } } : {}),
      }
    );

    return { ok: true, updatedAt: now, xpAwarded: awardXp ? 10 : 0 };
  },

  async shareInterest(userId: string, jobId: string) {
    const [user, job] = await Promise.all([
      UserModel.findOne({ id: userId }).lean(),
      JobModel.findOne({ id: jobId }).lean(),
    ]);
    if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    if (!job) throw new AppError('Job not found', 404, 'JOB_NOT_FOUND');

    const u = user as Record<string, unknown>;
    const j = job as Record<string, unknown>;
    const dedupeKey = `int_${userId}_${jobId}`;
    const existing = await CandidateViewLogModel.findOne({ dedupeKey }).lean();
    if (existing) {
      return { ok: true, alreadyInterested: true };
    }

    const now = new Date().toISOString();
    await CandidateViewLogModel.create({
      id: `int-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      companyId: String(j.companyId),
      companyName: String(j.companyName || 'Employer'),
      sector: String(j.sector || ''),
      recruiterUserId: String(j.employerUserId || 'system'),
      candidateId: userId,
      action: 'interest_shared',
      jobId,
      dedupeKey,
      viewedAt: now,
    });

    const recipientIds = await notificationService.getCompanyRecipientIds(
      j.companyId ? String(j.companyId) : undefined,
      j.employerUserId ? String(j.employerUserId) : undefined
    );
    if (recipientIds.length > 0) {
      await notificationService.notifyUsers({
        userIds: recipientIds,
        eventKey: 'candidate.interest_shared',
        category: 'applications',
        type: 'application',
        priority: 'high',
        soundCue: 'success',
        title: `Candidate Interested: ${j.title}`,
        body: `${u.name} shared interest in "${j.title}". Review their profile in Find Candidates.`,
        link: '/employer/find-candidates',
        email: {
          subject: `Interested Candidate for ${j.title}: ${u.name}`,
          heading: 'A Matching Candidate Shared Interest',
          bodyHtml: `<p><strong>${String(u.name)}</strong> expressed interest in your role <strong>${String(j.title)}</strong>.</p><p>Open Find Candidates to review their profile and connect directly.</p>`,
          ctaLabel: 'View Candidates',
          ctaUrl: appUrl('/employer/find-candidates'),
        },
      });
    }

    return { ok: true, alreadyInterested: true };
  },
};

