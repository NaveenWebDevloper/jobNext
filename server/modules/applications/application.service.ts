import { AppError } from '../../core/errors';
import { eventBus } from '../../core/events';
import { JobModel } from '../jobs/job.model';
import { UserModel } from '../users/user.model';
import { ApplicationModel, JobAlertModel } from './application.model';

function clean<T extends Record<string, unknown>>(doc: T) {
  const { _id, __v, ...rest } = doc;
  return rest;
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
    const profile = (s.seekerProfile as Record<string, unknown>) || {};
    const resumes = Array.isArray(s.resumes) ? (s.resumes as { id?: string; name?: string; isDefault?: boolean }[]) : [];
    const defaultResume = resumes.find((r) => r.isDefault) || resumes[0];

    const existing = await ApplicationModel.findOne({ jobId, seekerId }).lean();
    if (existing) {
      throw new AppError('You have already applied to this job', 409, 'ALREADY_APPLIED');
    }

    const now = new Date().toISOString();
    const id = `app-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;

    const created = await ApplicationModel.create({
      id,
      jobId,
      jobTitle: String(j.title),
      companyId: String(j.companyId),
      companyName: String(j.companyName),
      seekerId,
      seekerName: String(s.name),
      seekerPhone: String(s.phone || ''),
      seekerDistrict: String(profile.district || (s.profile as Record<string, unknown> | undefined)?.currentDistrict || ''),
      seekerSkills: Array.isArray(profile.skills) ? profile.skills : [],
      resumeId: extras?.resumeId || defaultResume?.id || '',
      resumeName: extras?.resumeName || defaultResume?.name || 'Primary Resume',
      matchScore: 80,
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

    if (j.employerUserId) {
      eventBus.emitNotification({
        userId: String(j.employerUserId),
        title: `New applicant for ${j.title}`,
        body: `${s.name} applied for ${j.title}.`,
        type: 'application',
        link: '/employer/candidates',
      });
    }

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

  async updateStatus(
    id: string,
    status: string,
    extras: {
      employerNotes?: string;
      interviewSchedule?: unknown;
      actorId?: string;
      actorName?: string;
    }
  ) {
    const now = new Date().toISOString();
    const updated = await ApplicationModel.findOneAndUpdate(
      { id },
      {
        $set: {
          status,
          ...(extras.employerNotes !== undefined ? { employerNotes: extras.employerNotes } : {}),
          ...(extras.interviewSchedule !== undefined
            ? { interviewSlot: extras.interviewSchedule, interviewSchedule: extras.interviewSchedule }
            : {}),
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
      },
      { new: true }
    ).lean();
    if (!updated) throw new AppError('Application not found', 404, 'APPLICATION_NOT_FOUND');

    const a = clean(updated as Record<string, unknown>);
    eventBus.emitNotification({
      userId: String(a.seekerId),
      title: `Application update: ${a.jobTitle}`,
      body: `Your application status at ${a.companyName} is now "${status}".`,
      type: 'application',
      link: '/dashboard/applications',
    });

    return a;
  },

  async toggleSavedJob(userId: string, jobId: string) {
    const user = await UserModel.findOne({ id: userId }).lean();
    if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    const profile = ((user as Record<string, unknown>).seekerProfile as Record<string, unknown>) || {};
    const saved = Array.isArray(profile.savedJobIds) ? (profile.savedJobIds as string[]) : [];
    const exists = saved.includes(jobId);

    await UserModel.updateOne(
      { id: userId },
      exists
        ? { $pull: { 'seekerProfile.savedJobIds': jobId } }
        : { $addToSet: { 'seekerProfile.savedJobIds': jobId } }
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

