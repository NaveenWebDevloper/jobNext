import type { SectorId } from '../../../src/types';
import { computeJobMatch } from '../../../src/utils/domainLogic';
import { AppError } from '../../core/errors';
import { CompanyModel } from '../companies/company.model';
import { InterviewModel } from '../interviews/interview.model';
import { JobModel } from '../jobs/job.model';
import { emailTemplates } from '../notifications/emailTemplates';
import { notificationService } from '../notifications/notification.service';
import { UserModel } from '../users/user.model';
import { ApplicationModel, JobAlertModel } from './application.model';

function clean<T extends Record<string, unknown>>(doc: T) {
  const { _id, __v, ...rest } = doc;
  return rest;
}

function extractSkillNames(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => (typeof item === 'string' ? item : String((item as Record<string, unknown>)?.name || '')))
    .map((s) => s.trim())
    .filter(Boolean);
}

export const applicationService = {
  async apply(
    seekerId: string,
    jobId: string,
    coverNote?: string,
    screeningAnswers?: Record<string, string>,
    extras?: { resumeId?: string; resumeName?: string }
  ) {
    const [job, seeker] = await Promise.all([
      JobModel.findOne({ id: jobId }).lean(),
      UserModel.findOne({ id: seekerId }).lean(),
    ]);
    if (!job) throw new AppError('Job not found', 404, 'JOB_NOT_FOUND');
    if (!seeker) throw new AppError('Seeker not found', 404, 'USER_NOT_FOUND');

    const j = job as Record<string, unknown>;
    const s = seeker as Record<string, unknown>;
    const profile =
      (s.profile as Record<string, unknown>) ||
      (s.seekerProfile as Record<string, unknown>) ||
      {};
    const resumes = Array.isArray(s.resumes) ? (s.resumes as { id?: string; name?: string; isDefault?: boolean }[]) : [];
    const defaultResume = resumes.find((r) => r.isDefault) || resumes[0];

    if (!['active', 'pending_review'].includes(String(j.status || 'active'))) {
      throw new AppError('This job is no longer accepting applications.', 400, 'JOB_NOT_ACTIVE');
    }

    const existing = await ApplicationModel.findOne({ jobId, seekerId }).lean();
    if (existing) {
      throw new AppError('You have already applied to this job', 409, 'ALREADY_APPLIED');
    }

    const now = new Date().toISOString();
    const id = `app-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;

    const resumeName = extras?.resumeName || defaultResume?.name || 'Primary Resume';
    const personalInfo = (profile.personalInfo as Record<string, unknown>) || {};
    const jobPrefs = (profile.jobPreferences as Record<string, unknown>) || {};
    const seekerDistrict = String(
      personalInfo.district || profile.currentDistrict || profile.district || ''
    );
    const seekerSkills = extractSkillNames(profile.skills);
    const preferredDistricts = Array.isArray(jobPrefs.preferredLocations)
      ? (jobPrefs.preferredLocations as string[])
      : Array.isArray(profile.preferredDistricts)
        ? (profile.preferredDistricts as string[])
        : [];
    const preferredSectors = Array.isArray(jobPrefs.preferredIndustries)
      ? (jobPrefs.preferredIndustries as string[])
      : Array.isArray(profile.preferredSectors)
        ? (profile.preferredSectors as string[])
        : [];

    const matchScore = computeJobMatch(
      {
        skills: Array.isArray(j.skills) ? (j.skills as string[]) : [],
        district: String(j.district || ''),
        sector: String(j.sector || '') as SectorId,
      },
      {
        skills: seekerSkills.map((name) => ({ name, level: 'intermediate' as const, verified: false })),
        preferredDistricts,
        preferredSectors: preferredSectors as SectorId[],
      }
    ).score;

    const created = await ApplicationModel.create({
      id,
      jobId,
      jobTitle: String(j.title),
      companyId: String(j.companyId),
      companyName: String(j.companyName),
      seekerId,
      seekerName: String(s.name),
      seekerPhone: String(s.phone || ''),
      seekerDistrict,
      seekerSkills,
      resumeId: extras?.resumeId || defaultResume?.id || '',
      resumeName,
      matchScore,
      status: 'applied',
      coverNote,
      screeningAnswers,
      timeline: [
        {
          status: 'applied',
          label: 'Application submitted',
          at: now,
          actorId: seekerId,
          actorName: String(s.name),
        },
      ],
      appliedAt: now,
      updatedAt: now,
    });

    await Promise.all([
      JobModel.updateOne({ id: jobId }, { $inc: { applicationsCount: 1 } }),
      UserModel.updateOne(
        { id: seekerId },
        { $addToSet: { 'seekerProfile.appliedJobIds': jobId } }
      ),
    ]);

    const employerRecipientIds = await notificationService.getCompanyRecipientIds(
      j.companyId ? String(j.companyId) : undefined,
      j.employerUserId ? String(j.employerUserId) : undefined
    );

    await Promise.allSettled([
      notificationService.notifyUsers({
        userIds: [seekerId],
        eventKey: 'application.submitted_seeker',
        category: 'applications',
        type: 'application',
        priority: 'high',
        soundCue: 'success',
        title: `Applied: ${j.title}`,
        body: `Your application to ${j.companyName} has been submitted.`,
        link: '/dashboard/applications',
        email: emailTemplates.applicationSubmittedSeeker(
          String(s.name || 'Candidate'),
          String(j.title),
          String(j.companyName),
          resumeName
        ),
      }),
      employerRecipientIds.length > 0
        ? notificationService.notifyUsers({
            userIds: employerRecipientIds,
            eventKey: 'application.new_applicant',
            category: 'applications',
            type: 'application',
            priority: 'high',
            soundCue: 'success',
            title: `New applicant for ${j.title}`,
            body: `${s.name} applied for ${j.title} (${matchScore}% match).`,
            link: '/employer/candidates',
            email: emailTemplates.newApplicantEmployer(
              String(j.title),
              String(s.name || 'Candidate'),
              matchScore,
              seekerDistrict || undefined
            ),
          })
        : Promise.resolve(),
    ]);

    return created.toJSON();
  },

  async listBySeeker(seekerId: string) {
    const items = await ApplicationModel.find({ seekerId }).sort({ appliedAt: -1 }).limit(200).lean();
    return items.map((a) => clean(a as Record<string, unknown>));
  },

  async listByEmployer(companyId?: string, jobId?: string) {
    const query: Record<string, unknown> = {};
    if (companyId) query.companyId = companyId;
    if (jobId) query.jobId = jobId;
    const items = await ApplicationModel.find(query).sort({ appliedAt: -1 }).limit(200).lean();
    return items.map((a) => clean(a as Record<string, unknown>));
  },

  async getEmployerPipeline(companyId: string, jobId?: string) {
    const [companyDoc, jobDocs, appDocs, interviewDocs] = await Promise.all([
      CompanyModel.findOne({ id: companyId }).select('id verificationStatus').lean(),
      JobModel.find({ companyId })
        .select(
          'id title sector district state status postedAt salaryMin salaryMax salaryPeriod experienceMin experienceMax openings viewsCount views savedCount skills'
        )
        .sort({ postedAt: -1 })
        .limit(100)
        .lean(),
      ApplicationModel.find({ companyId, ...(jobId ? { jobId } : {}) })
        .sort({ appliedAt: -1 })
        .limit(500)
        .lean(),
      InterviewModel.find({ companyId, ...(jobId ? { jobId } : {}) })
        .select('id applicationId jobId mode scheduledAt status outcome locationOrLink')
        .sort({ scheduledAt: 1 })
        .limit(300)
        .lean(),
    ]);

    const companyVerified =
      (companyDoc as Record<string, unknown> | null)?.verificationStatus === 'approved';
    const jobsList = jobDocs as Record<string, unknown>[];
    const appsList = appDocs as Record<string, unknown>[];
    const interviewsList = interviewDocs as Record<string, unknown>[];

    const jobsMissingSavedCount = jobsList
      .filter((j) => typeof j.savedCount !== 'number')
      .map((j) => String(j.id));
    const seekerIds = Array.from(new Set(appsList.map((a) => String(a.seekerId)).filter(Boolean)));

    const [seekerDocs, legacySaverCountsAgg] = await Promise.all([
      seekerIds.length > 0
        ? UserModel.find({ id: { $in: seekerIds } })
            .select(
              'id name email phone avatarUrl avatarInitials avatarColor lastLoginAt profile seekerProfile resumes.id'
            )
            .lean()
        : [],
      jobsMissingSavedCount.length > 0
        ? UserModel.aggregate([
            { $match: { savedJobIds: { $in: jobsMissingSavedCount } } },
            { $unwind: '$savedJobIds' },
            { $match: { savedJobIds: { $in: jobsMissingSavedCount } } },
            { $group: { _id: '$savedJobIds', count: { $sum: 1 } } },
          ])
        : [],
    ]);

    const legacySavedCounts = new Map<string, number>();
    for (const row of legacySaverCountsAgg as { _id?: unknown; count?: number }[]) {
      if (row._id) legacySavedCounts.set(String(row._id), Number(row.count || 0));
    }

    // Group applications by jobId in O(A) using a Map instead of nested O(J * A) filters
    const appsByJob = new Map<
      string,
      {
        total: number;
        stages: {
          applied: number;
          viewed: number;
          shortlisted: number;
          interview: number;
          selected: number;
          rejected: number;
        };
      }
    >();
    for (const rawApp of appsList) {
      const jId = String(rawApp.jobId || '');
      let bucket = appsByJob.get(jId);
      if (!bucket) {
        bucket = {
          total: 0,
          stages: { applied: 0, viewed: 0, shortlisted: 0, interview: 0, selected: 0, rejected: 0 },
        };
        appsByJob.set(jId, bucket);
      }
      bucket.total += 1;
      const st = String(rawApp.status || '');
      if (st in bucket.stages) {
        bucket.stages[st as keyof typeof bucket.stages] += 1;
      }
    }

    const jobMap = new Map<string, Record<string, unknown>>();
    const jobsSummary = jobsList.map((j) => {
      const jId = String(j.id);
      jobMap.set(jId, j);
      const bucket = appsByJob.get(jId);
      const views = Number(j.viewsCount ?? j.views ?? 0);
      const savedCount =
        typeof j.savedCount === 'number'
          ? Number(j.savedCount)
          : legacySavedCounts.get(jId) || 0;
      const appliesCount = bucket ? bucket.total : 0;
      const stages = bucket
        ? bucket.stages
        : { applied: 0, viewed: 0, shortlisted: 0, interview: 0, selected: 0, rejected: 0 };
      return {
        id: jId,
        title: String(j.title || 'Untitled Role'),
        sector: String(j.sector || ''),
        district: String(j.district || ''),
        state: String(j.state || 'TS'),
        status: String(j.status || 'active'),
        postedAt: String(j.postedAt || ''),
        salaryMin: Number(j.salaryMin || 0),
        salaryMax: Number(j.salaryMax || 0),
        salaryPeriod: String(j.salaryPeriod || 'monthly'),
        experienceMin: Number(j.experienceMin || 0),
        experienceMax: Number(j.experienceMax || 3),
        openings: Number(j.openings || 1),
        views,
        savedCount,
        appliesCount,
        conversionRate: views > 0 ? Math.min(100, Math.round((appliesCount / views) * 100)) : 0,
        stages,
      };
    });

    const seekerMap = new Map(
      (seekerDocs as Record<string, unknown>[]).map((u) => [String(u.id), u])
    );

    const interviewByApp = new Map<string, Record<string, unknown>>();
    for (const iv of interviewsList) {
      const aid = String(iv.applicationId || '');
      if (!aid) continue;
      if (iv.status === 'cancelled') continue;
      if (!interviewByApp.has(aid)) {
        interviewByApp.set(aid, clean(iv));
      }
    }

    const targetApps = appsList;

    const applications = targetApps.map((rawApp) => {
      const a = clean(rawApp);
      const u = seekerMap.get(String(a.seekerId));
      const p = ((u?.profile as Record<string, unknown>) || (u?.seekerProfile as Record<string, unknown>) || {});
      const ps = (p.privacySettings as Record<string, unknown>) || {};
      const pi = (p.personalInfo as Record<string, unknown>) || {};
      const jp = (p.jobPreferences as Record<string, unknown>) || {};
      const prof = (p.professionalInfo as Record<string, unknown>) || {};

      const visibility = String(ps.profileVisibility || p.privacyMode || 'all');
      const allowContactBase = companyVerified && visibility !== 'hidden';
      const allowPhone = allowContactBase && ps.showPhone !== false;
      const allowEmail = allowContactBase && ps.showEmail !== false;

      const skillsList =
        extractSkillNames(p.skills).length > 0
          ? extractSkillNames(p.skills)
          : Array.isArray(a.seekerSkills)
            ? (a.seekerSkills as string[])
            : [];

      const job = jobMap.get(String(a.jobId));
      const jobSkills = Array.isArray(job?.skills) ? (job!.skills as string[]) : [];
      const candLower = new Set(skillsList.map((s) => s.toLowerCase()));
      const matchedSkills = jobSkills.filter((js) => candLower.has(js.toLowerCase()));
      const missingSkills = jobSkills.filter((js) => !candLower.has(js.toLowerCase()));

      const resumes = Array.isArray(u?.resumes) ? (u!.resumes as Record<string, unknown>[]) : [];
      const contactMaskedReason = !companyVerified
        ? 'Contact details unlock once your company is Admin-verified.'
        : visibility === 'hidden'
          ? 'Candidate has restricted profile visibility.'
          : !allowPhone && !allowEmail
            ? 'Candidate chose to keep phone & email private.'
            : undefined;

      return {
        ...a,
        seekerSkills: skillsList,
        seekerPhone: allowPhone ? String(u?.phone || a.seekerPhone || '') : '',
        matchedSkills,
        missingSkills,
        nextInterview: interviewByApp.get(String(a.id)) || null,
        candidate: u
          ? {
              id: String(u.id),
              name: String(u.name || a.seekerName),
              headline: String(p.headline || prof.currentRole || ''),
              avatarUrl: u.avatarUrl ? String(u.avatarUrl) : undefined,
              avatarInitials: String(u.avatarInitials || String(u.name || 'JS').slice(0, 2).toUpperCase()),
              avatarColor: String(u.avatarColor || '#0052CC'),
              district: String(pi.district || p.currentDistrict || a.seekerDistrict || ''),
              state: String(pi.state || 'TS'),
              qualification: String(p.qualification || ''),
              experienceYears: Number(p.experienceYears ?? prof.totalExperienceYears ?? 0),
              noticePeriod: String(jp.noticePeriod || p.noticePeriod || 'Immediate'),
              expectedSalaryMin: Number(jp.expectedSalary || p.expectedSalaryMin || 0),
              expectedSalaryMax: Number(p.expectedSalaryMax || 0),
              languages: Array.isArray(p.languages) ? (p.languages as string[]) : [],
              skills: skillsList,
              workExperience: Array.isArray(p.workExperience) ? p.workExperience : [],
              educationList: Array.isArray(p.educationList) ? p.educationList : [],
              resumesCount: resumes.length,
              lastActiveAt: u.lastLoginAt ? String(u.lastLoginAt) : undefined,
              email: allowEmail ? String(u.email || '') : undefined,
              phone: allowPhone ? String(u.phone || '') : undefined,
              contactMaskedReason,
            }
          : null,
      };
    });

    return {
      companyVerified,
      selectedJobId: jobId || null,
      jobsSummary,
      applications,
    };
  },

  async updateStatus(
    id: string,
    status: string | undefined,
    extras: {
      employerNotes?: string;
      interviewSchedule?: unknown;
      recruiterRating?: number;
      actorId?: string;
      actorName?: string;
    }
  ) {
    const existing = await ApplicationModel.findOne({ id }).lean();
    if (!existing) throw new AppError('Application not found', 404, 'APPLICATION_NOT_FOUND');
    const prev = existing as Record<string, unknown>;
    const nextStatus = status || String(prev.status);
    const statusChanged = Boolean(status && status !== String(prev.status));
    const now = new Date().toISOString();

    const updateDoc: Record<string, unknown> = {
      $set: {
        status: nextStatus,
        ...(extras.employerNotes !== undefined ? { employerNotes: extras.employerNotes } : {}),
        ...(extras.recruiterRating !== undefined ? { recruiterRating: extras.recruiterRating } : {}),
        ...(extras.interviewSchedule !== undefined
          ? { interviewSlot: extras.interviewSchedule, interviewSchedule: extras.interviewSchedule }
          : {}),
        updatedAt: now,
      },
    };
    if (statusChanged) {
      updateDoc.$push = {
        timeline: {
          status: nextStatus,
          label: `Status updated to ${nextStatus}`,
          at: now,
          ...(extras.actorId ? { actorId: extras.actorId } : {}),
          ...(extras.actorName ? { actorName: extras.actorName } : {}),
          ...(extras.employerNotes ? { note: extras.employerNotes } : {}),
        },
      };
    }

    const updated = await ApplicationModel.findOneAndUpdate(
      statusChanged ? { id, status: { $ne: nextStatus } } : { id },
      updateDoc,
      { new: true }
    ).lean();
    if (!updated) {
      const latest = await ApplicationModel.findOne({ id }).lean();
      if (!latest) throw new AppError('Application not found', 404, 'APPLICATION_NOT_FOUND');
      return clean(latest as Record<string, unknown>);
    }

    const a = clean(updated as Record<string, unknown>);
    if (statusChanged) {
      const isPositive = ['shortlisted', 'interview', 'selected'].includes(nextStatus);

      await notificationService.notifyUsers({
        userIds: [String(a.seekerId)],
        eventKey: `application.status_${nextStatus}`,
        category: 'applications',
        type: 'application',
        priority: isPositive ? 'high' : 'normal',
        soundCue: isPositive ? 'success' : 'default',
        title: `Application update: ${a.jobTitle}`,
        body: `Your application status at ${a.companyName} is now "${nextStatus}".`,
        link: '/dashboard/applications',
        email: (user) =>
          emailTemplates.applicationStatusUpdated(
            String(user.name || a.seekerName || 'Candidate'),
            String(a.jobTitle),
            String(a.companyName),
            nextStatus,
            extras.employerNotes
          ),
      });

      if (nextStatus === 'withdrawn') {
        const employerRecipientIds = await notificationService.getCompanyRecipientIds(
          a.companyId ? String(a.companyId) : undefined
        );
        if (employerRecipientIds.length > 0) {
          await notificationService.notifyUsers({
            userIds: employerRecipientIds,
            eventKey: 'application.withdrawn',
            category: 'applications',
            type: 'application',
            title: `Application withdrawn: ${a.jobTitle}`,
            body: `${a.seekerName} withdrew their application for ${a.jobTitle}.`,
            link: '/employer/candidates',
            email: emailTemplates.applicationWithdrawnEmployer(
              String(a.seekerName || 'Candidate'),
              String(a.jobTitle)
            ),
          });
        }
      }
    }

    return a;
  },

  async bulkUpdateStatus(
    ids: string[],
    status: string,
    extras: {
      companyId?: string;
      employerNotes?: string;
      actorId?: string;
      actorName?: string;
    }
  ) {
    const uniqueIds = Array.from(new Set(ids.filter(Boolean))).slice(0, 50);
    if (uniqueIds.length === 0) {
      throw new AppError('No application IDs provided', 400, 'EMPTY_SELECTION');
    }
    const apps = await ApplicationModel.find({ id: { $in: uniqueIds } })
      .select('id companyId seekerId seekerName jobTitle companyName status')
      .lean();
    if (extras.companyId) {
      const unauthorized = apps.some(
        (a) => String((a as Record<string, unknown>).companyId) !== extras.companyId
      );
      if (unauthorized) {
        throw new AppError('Cannot update applications outside your company', 403, 'FORBIDDEN');
      }
    }

    const appDocs = apps as Record<string, unknown>[];
    if (appDocs.length === 0) {
      return { updatedCount: 0, items: [] };
    }

    const now = new Date().toISOString();
    const changedApps = appDocs.filter((a) => String(a.status) !== status);
    const unchangedIds = appDocs.filter((a) => String(a.status) === status).map((a) => String(a.id));
    const changedIds = changedApps.map((a) => String(a.id));

    await Promise.all([
      changedIds.length > 0
        ? ApplicationModel.updateMany(
            { id: { $in: changedIds }, status: { $ne: status } },
            {
              $set: {
                status,
                ...(extras.employerNotes !== undefined ? { employerNotes: extras.employerNotes } : {}),
                updatedAt: now,
              },
              $push: {
                timeline: {
                  status,
                  label: `Status updated to ${status}`,
                  at: now,
                  ...(extras.actorId ? { actorId: extras.actorId } : {}),
                  ...(extras.actorName ? { actorName: extras.actorName } : {}),
                  ...(extras.employerNotes ? { note: extras.employerNotes } : {}),
                },
              },
            }
          )
        : Promise.resolve(),
      unchangedIds.length > 0 && extras.employerNotes !== undefined
        ? ApplicationModel.updateMany(
            { id: { $in: unchangedIds } },
            { $set: { employerNotes: extras.employerNotes, updatedAt: now } }
          )
        : Promise.resolve(),
    ]);

    if (changedApps.length > 0) {
      const isPositive = ['shortlisted', 'interview', 'selected'].includes(status);
      const grouped = new Map<string, { jobTitle: string; companyName: string; seekerIds: string[] }>();
      for (const a of changedApps) {
        const jobTitle = String(a.jobTitle || 'Job');
        const companyName = String(a.companyName || 'Employer');
        const key = `${jobTitle}::${companyName}`;
        const bucket = grouped.get(key) || { jobTitle, companyName, seekerIds: [] };
        bucket.seekerIds.push(String(a.seekerId));
        grouped.set(key, bucket);
      }
      await Promise.allSettled(
        Array.from(grouped.values()).map((g) =>
          notificationService.notifyUsers({
            userIds: g.seekerIds,
            eventKey: `application.status_${status}`,
            category: 'applications',
            type: 'application',
            priority: isPositive ? 'high' : 'normal',
            soundCue: isPositive ? 'success' : 'default',
            title: `Application update: ${g.jobTitle}`,
            body: `Your application status at ${g.companyName} is now "${status}".`,
            link: '/dashboard/applications',
            email: (user) =>
              emailTemplates.applicationStatusUpdated(
                String(user.name || 'Candidate'),
                g.jobTitle,
                g.companyName,
                status,
                extras.employerNotes
              ),
          })
        )
      );
    }

    const updatedDocs = await ApplicationModel.find({
      id: { $in: appDocs.map((a) => String(a.id)) },
    }).lean();
    return {
      updatedCount: updatedDocs.length,
      items: updatedDocs.map((d) => clean(d as Record<string, unknown>)),
    };
  },

  async toggleSavedJob(userId: string, jobId: string) {
    // Atomic conditional add; if already present, fall back to atomic pull
    const added = await UserModel.findOneAndUpdate(
      {
        id: userId,
        savedJobIds: { $ne: jobId },
        'seekerProfile.savedJobIds': { $ne: jobId },
      },
      { $addToSet: { savedJobIds: jobId, 'seekerProfile.savedJobIds': jobId } },
      { new: false }
    )
      .select('id')
      .lean();

    if (added) {
      await JobModel.updateOne({ id: jobId }, { $inc: { savedCount: 1 } });
      return { saved: true };
    }

    const removed = await UserModel.findOneAndUpdate(
      {
        id: userId,
        $or: [{ savedJobIds: jobId }, { 'seekerProfile.savedJobIds': jobId }],
      },
      { $pull: { savedJobIds: jobId, 'seekerProfile.savedJobIds': jobId } },
      { new: false }
    )
      .select('id')
      .lean();
    if (!removed) {
      throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    }

    await JobModel.updateOne(
      { id: jobId, savedCount: { $gt: 0 } },
      { $inc: { savedCount: -1 } }
    );
    return { saved: false };
  },

  async listAlerts(userId: string) {
    const items = await JobAlertModel.find({ userId }).sort({ createdAt: -1 }).limit(50).lean();
    return items.map((a) => clean(a as Record<string, unknown>));
  },

  async createAlert(userId: string, data: Record<string, unknown>) {
    const count = await JobAlertModel.countDocuments({ userId });
    if (count >= 25) {
      throw new AppError('Maximum 25 job alerts allowed per account.', 400, 'ALERT_LIMIT_REACHED');
    }
    const id = `alert-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const safeAlert = {
      id,
      userId,
      title: String(data.title || 'Job Alert').slice(0, 120),
      keywords: data.keywords ? String(data.keywords).slice(0, 200) : '',
      district: data.district ? String(data.district).slice(0, 80) : '',
      sector: data.sector ? String(data.sector).slice(0, 80) : '',
      minSalary: data.minSalary !== undefined ? Number(data.minSalary) || 0 : undefined,
      frequency: ['instant', 'daily', 'weekly'].includes(String(data.frequency))
        ? String(data.frequency)
        : 'daily',
      active: data.active !== false,
      createdAt: new Date().toISOString(),
    };
    const created = await JobAlertModel.create(safeAlert);
    const alertTitle = safeAlert.title;
    await notificationService.notifyUsers({
      userIds: [userId],
      eventKey: 'alert.created',
      category: 'jobAlerts',
      type: 'alert',
      soundCue: 'success',
      title: `Job Alert Active: ${alertTitle}`,
      body: `We will notify you when matching jobs are posted (${safeAlert.frequency}).`,
      link: '/dashboard/alerts',
      email: (user) => ({
        subject: `Job Alert Activated: ${alertTitle}`,
        heading: 'Your Job Alert Is Active',
        bodyHtml: `<p>Hi <strong>${String(user.name || 'there').replace(/</g, '&lt;')}</strong>,</p><p>Your job alert <strong>${alertTitle.replace(/</g, '&lt;')}</strong> (${safeAlert.frequency}) is now active.</p>`,
        ctaLabel: 'Manage Job Alerts',
        ctaUrl: `${process.env.APP_URL || 'http://localhost:3000'}/dashboard/alerts`,
      }),
    });
    return created.toJSON();
  },

  async toggleAlert(id: string, userId: string, active: boolean) {
    const updated = await JobAlertModel.findOneAndUpdate(
      { id, userId },
      { $set: { active } },
      { new: true }
    ).lean();
    if (!updated) throw new AppError('Alert not found', 404, 'ALERT_NOT_FOUND');
    return clean(updated as Record<string, unknown>);
  },

  async deleteAlert(id: string, userId: string) {
    const deleted = await JobAlertModel.findOneAndDelete({ id, userId }).lean();
    if (!deleted) throw new AppError('Alert not found', 404, 'ALERT_NOT_FOUND');
    return { ok: true };
  },
};

