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
    const items = await ApplicationModel.find({ seekerId }).sort({ appliedAt: -1 }).lean();
    return items.map((a) => clean(a as Record<string, unknown>));
  },

  async listByEmployer(companyId?: string, jobId?: string) {
    const query: Record<string, unknown> = {};
    if (companyId) query.companyId = companyId;
    if (jobId) query.jobId = jobId;
    const items = await ApplicationModel.find(query).sort({ appliedAt: -1 }).lean();
    return items.map((a) => clean(a as Record<string, unknown>));
  },

  async getEmployerPipeline(companyId: string, jobId?: string) {
    const [companyDoc, jobDocs, appDocs, interviewDocs] = await Promise.all([
      CompanyModel.findOne({ id: companyId }).lean(),
      JobModel.find({ companyId }).sort({ postedAt: -1 }).lean(),
      ApplicationModel.find({ companyId }).sort({ appliedAt: -1 }).lean(),
      InterviewModel.find({ companyId }).sort({ scheduledAt: -1 }).lean(),
    ]);

    const companyVerified =
      (companyDoc as Record<string, unknown> | null)?.verificationStatus === 'approved';
    const jobsList = jobDocs as Record<string, unknown>[];
    const appsList = appDocs as Record<string, unknown>[];
    const interviewsList = interviewDocs as Record<string, unknown>[];

    const jobIds = jobsList.map((j) => String(j.id));
    const seekerIds = Array.from(new Set(appsList.map((a) => String(a.seekerId)).filter(Boolean)));

    const [seekerDocs, saverDocs] = await Promise.all([
      seekerIds.length > 0
        ? UserModel.find({ id: { $in: seekerIds } })
            .select(
              'id name email phone avatarUrl avatarInitials avatarColor lastLoginAt profile seekerProfile resumes'
            )
            .lean()
        : [],
      jobIds.length > 0
        ? UserModel.find({
            $or: [{ savedJobIds: { $in: jobIds } }, { 'seekerProfile.savedJobIds': { $in: jobIds } }],
          })
            .select('savedJobIds seekerProfile.savedJobIds')
            .lean()
        : [],
    ]);

    const savedCounts = new Map<string, number>();
    for (const u of saverDocs as Record<string, unknown>[]) {
      const topSaved = Array.isArray(u.savedJobIds) ? (u.savedJobIds as string[]) : [];
      const legacySaved = Array.isArray((u.seekerProfile as Record<string, unknown> | undefined)?.savedJobIds)
        ? (((u.seekerProfile as Record<string, unknown>).savedJobIds) as string[])
        : [];
      const uniqueForUser = new Set([...topSaved, ...legacySaved]);
      for (const jid of uniqueForUser) {
        savedCounts.set(jid, (savedCounts.get(jid) || 0) + 1);
      }
    }

    const jobMap = new Map<string, Record<string, unknown>>();
    const jobsSummary = jobsList.map((j) => {
      const jId = String(j.id);
      jobMap.set(jId, j);
      const jApps = appsList.filter((a) => String(a.jobId) === jId);
      const views = Number(j.viewsCount ?? j.views ?? 0);
      const savedCount = savedCounts.get(jId) || 0;
      const appliesCount = jApps.length;
      const stages = {
        applied: jApps.filter((a) => a.status === 'applied').length,
        viewed: jApps.filter((a) => a.status === 'viewed').length,
        shortlisted: jApps.filter((a) => a.status === 'shortlisted').length,
        interview: jApps.filter((a) => a.status === 'interview').length,
        selected: jApps.filter((a) => a.status === 'selected').length,
        rejected: jApps.filter((a) => a.status === 'rejected').length,
      };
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
      if (aid && !interviewByApp.has(aid)) {
        interviewByApp.set(aid, clean(iv));
      }
    }

    const targetApps = jobId ? appsList.filter((a) => String(a.jobId) === jobId) : appsList;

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

    const updated = await ApplicationModel.findOneAndUpdate({ id }, updateDoc, { new: true }).lean();
    if (!updated) throw new AppError('Application not found', 404, 'APPLICATION_NOT_FOUND');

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
      .select('id companyId')
      .lean();
    if (extras.companyId) {
      const unauthorized = apps.some(
        (a) => String((a as Record<string, unknown>).companyId) !== extras.companyId
      );
      if (unauthorized) {
        throw new AppError('Cannot update applications outside your company', 403, 'FORBIDDEN');
      }
    }
    const updated: Record<string, unknown>[] = [];
    for (const appDoc of apps) {
      const res = await this.updateStatus(String((appDoc as Record<string, unknown>).id), status, {
        employerNotes: extras.employerNotes,
        actorId: extras.actorId,
        actorName: extras.actorName,
      });
      updated.push(res);
    }
    return { updatedCount: updated.length, items: updated };
  },

  async toggleSavedJob(userId: string, jobId: string) {
    const user = await UserModel.findOne({ id: userId }).lean();
    if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    const u = user as Record<string, unknown>;
    const topSaved = Array.isArray(u.savedJobIds) ? (u.savedJobIds as string[]) : [];
    const profile = (u.seekerProfile as Record<string, unknown>) || {};
    const legacySaved = Array.isArray(profile.savedJobIds) ? (profile.savedJobIds as string[]) : [];
    const exists = topSaved.includes(jobId) || legacySaved.includes(jobId);

    await UserModel.updateOne(
      { id: userId },
      exists
        ? { $pull: { savedJobIds: jobId, 'seekerProfile.savedJobIds': jobId } }
        : { $addToSet: { savedJobIds: jobId, 'seekerProfile.savedJobIds': jobId } }
    );

    return { saved: !exists };
  },

  async listAlerts(userId: string) {
    const items = await JobAlertModel.find({ userId }).sort({ createdAt: -1 }).lean();
    return items.map((a) => clean(a as Record<string, unknown>));
  },

  async createAlert(userId: string, data: Record<string, unknown>) {
    const id = `alert-${Date.now()}`;
    const created = await JobAlertModel.create({
      ...data,
      id,
      userId,
      createdAt: new Date().toISOString(),
    });
    const alertTitle = String(data.title || 'Job Alert');
    await notificationService.notifyUsers({
      userIds: [userId],
      eventKey: 'alert.created',
      category: 'jobAlerts',
      type: 'alert',
      soundCue: 'success',
      title: `Job Alert Active: ${alertTitle}`,
      body: `We will notify you when matching jobs are posted (${data.frequency || 'daily'}).`,
      link: '/dashboard/alerts',
      email: (user) => ({
        subject: `Job Alert Activated: ${alertTitle}`,
        heading: 'Your Job Alert Is Active',
        bodyHtml: `<p>Hi <strong>${String(user.name || 'there')}</strong>,</p><p>Your job alert <strong>${alertTitle}</strong> (${String(data.frequency || 'daily')}) is now active.</p>`,
        ctaLabel: 'Manage Job Alerts',
        ctaUrl: `${process.env.APP_URL || 'http://localhost:3000'}/dashboard/alerts`,
      }),
    });
    return created.toJSON();
  },

  async toggleAlert(id: string, active: boolean) {
    const updated = await JobAlertModel.findOneAndUpdate(
      { id },
      { $set: { active } },
      { new: true }
    ).lean();
    if (!updated) throw new AppError('Alert not found', 404, 'ALERT_NOT_FOUND');
    return clean(updated as Record<string, unknown>);
  },

  async deleteAlert(id: string) {
    await JobAlertModel.findOneAndDelete({ id });
    return { ok: true };
  },
};

