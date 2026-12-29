import { Router } from 'express';
import { z } from 'zod';
import { AppError } from '../../core/errors';
import { requireAuth } from '../../core/middleware/auth';
import { assertRecruiterPermission, assertVerifiedCompany, getAuthorizedCompanyContext, requireRecruiterPermission, requireVerifiedCompany } from '../../core/middleware/companyAccess';
import { requireRole } from '../../core/middleware/rbac';
import { asyncHandler, validateBody } from '../../core/middleware/validate';
import { ApplicationModel } from '../applications/application.model';
import { JobModel } from '../jobs/job.model';
import { emailTemplates } from '../notifications/emailTemplates';
import { notificationService } from '../notifications/notification.service';
import { UserModel } from '../users/user.model';
import { InterviewModel } from './interview.model';

export const interviewRouter = Router();

function clean<T extends Record<string, unknown>>(doc: T) {
  const { _id, __v, ...rest } = doc;
  return rest;
}

interviewRouter.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const auth = req.auth!;
    const query: Record<string, unknown> = {};
    if (auth.role === 'jobseeker') {
      query.seekerId = auth.userId;
    } else if (auth.role !== 'admin') {
      const user = await UserModel.findOne({ id: auth.userId }).select('companyId').lean();
      const companyId = (user as Record<string, unknown> | null)?.companyId;
      if (companyId) {
        query.companyId = String(companyId);
      } else {
        query.recruiterId = auth.userId;
      }
    }
    const items = await InterviewModel.find(query).sort({ scheduledAt: 1 }).limit(200).lean();
    res.json(items.map((i) => clean(i as Record<string, unknown>)));
  })
);

const createInterviewSchema = z.object({
  applicationId: z.string().optional(),
  jobId: z.string().min(1),
  seekerId: z.string().min(1),
  scheduledAt: z.string().min(4),
  durationMinutes: z.number().min(10).max(240).optional(),
  mode: z.enum(['video', 'phone', 'in_person']).default('video'),
  locationOrLink: z.string().optional(),
  notes: z.string().optional(),
});

interviewRouter.post(
  '/',
  requireAuth,
  requireRole('employer', 'agency', 'recruiter', 'admin'),
  requireVerifiedCompany(),
  requireRecruiterPermission('canScheduleInterviews'),
  validateBody(createInterviewSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof createInterviewSchema>;
    const callerCtx =
      req.auth!.role !== 'admin' ? await getAuthorizedCompanyContext(req) : null;
    const [recruiter, seeker, app, job] = await Promise.all([
      callerCtx
        ? Promise.resolve(callerCtx.user)
        : UserModel.findOne({ id: req.auth!.userId }).select('id name companyId').lean(),
      UserModel.findOne({ id: body.seekerId }).select('id name').lean(),
      body.applicationId
        ? ApplicationModel.findOne({ id: body.applicationId }).lean()
        : ApplicationModel.findOne({ jobId: body.jobId, seekerId: body.seekerId }).lean(),
      JobModel.findOne({ id: body.jobId }).select('id title companyId companyName').lean(),
    ]);

    if (!seeker) throw new AppError('Candidate not found', 404, 'USER_NOT_FOUND');

    const r = (recruiter || {}) as Record<string, unknown>;
    const s = seeker as Record<string, unknown>;
    const a = (app || {}) as Record<string, unknown>;
    const j = (job || {}) as Record<string, unknown>;

    if (callerCtx) {
      if (a.companyId && String(a.companyId) !== callerCtx.companyId) {
        throw new AppError('Application does not belong to your company', 403, 'FORBIDDEN');
      }
      if (j.companyId && String(j.companyId) !== callerCtx.companyId) {
        throw new AppError('Job does not belong to your company', 403, 'FORBIDDEN');
      }
    }

    const companyId = String(
      callerCtx?.companyId || a.companyId || j.companyId || r.companyId || 'comp-default'
    );
    const companyName = String(
      callerCtx?.company?.name || a.companyName || j.companyName || 'Employer'
    );
    const jobTitle = String(a.jobTitle || j.title || 'Role Interview');
    const id = `int-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const now = new Date().toISOString();

    const locationOrLink =
      body.locationOrLink?.trim() ||
      (body.mode === 'video' ? `https://meet.jit.si/jobznext-${id}` : 'Office / Phone');

    const created = await InterviewModel.create({
      id,
      applicationId: a.id ? String(a.id) : body.applicationId,
      jobId: body.jobId,
      jobTitle,
      companyId,
      companyName,
      seekerId: body.seekerId,
      seekerName: String(s.name || 'Candidate'),
      recruiterId: req.auth!.userId,
      recruiterName: String(r.name || req.auth!.email),
      scheduledAt: body.scheduledAt,
      durationMinutes: body.durationMinutes || 30,
      mode: body.mode,
      locationOrLink,
      status: 'scheduled',
      outcome: 'pending',
      notes: body.notes || '',
      createdAt: now,
      updatedAt: now,
    });

    if (a.id) {
      const dateStr = body.scheduledAt.slice(0, 10);
      const timeStr = body.scheduledAt.slice(11, 16) || '11:00';
      await ApplicationModel.updateOne(
        { id: String(a.id) },
        {
          $set: {
            status: 'interview',
            interviewSlot: {
              date: dateStr,
              time: timeStr,
              mode: body.mode,
              locationOrLink,
            },
            updatedAt: now,
          },
          $push: {
            timeline: {
              status: 'interview',
              label: `Interview scheduled (${dateStr} ${timeStr}, ${body.mode})`,
              at: now,
              actorId: req.auth!.userId,
              actorName: String(r.name || req.auth!.email),
              note: body.notes,
            },
          },
        }
      );
    }

    const employerRecipientIds = await notificationService.getCompanyRecipientIds(
      companyId,
      req.auth!.userId
    );

    await Promise.allSettled([
      notificationService.notifyUsers({
        userIds: [body.seekerId],
        eventKey: 'interview.scheduled_seeker',
        category: 'interviews',
        type: 'interview',
        priority: 'high',
        soundCue: 'alert',
        title: `Interview Scheduled: ${jobTitle}`,
        body: `${companyName} scheduled a ${body.mode} interview on ${body.scheduledAt.slice(0, 16).replace('T', ' ')}.`,
        link: '/dashboard/interviews',
        email: emailTemplates.interviewScheduledSeeker({
          seekerName: String(s.name || 'Candidate'),
          jobTitle,
          companyName,
          mode: body.mode,
          scheduledAt: body.scheduledAt,
          locationOrLink,
          notes: body.notes,
        }),
      }),
      notificationService.notifyUsers({
        userIds: employerRecipientIds,
        eventKey: 'interview.scheduled_employer',
        category: 'interviews',
        type: 'interview',
        soundCue: 'success',
        title: `Interview Scheduled with ${s.name || 'Candidate'}`,
        body: `${jobTitle} (${body.mode}) on ${body.scheduledAt.slice(0, 16).replace('T', ' ')}.`,
        link: '/employer/interviews',
        email: (recUser) =>
          emailTemplates.interviewScheduledEmployer({
            recruiterName: String(recUser.name || 'Recruiter'),
            seekerName: String(s.name || 'Candidate'),
            jobTitle,
            mode: body.mode,
            scheduledAt: body.scheduledAt,
            locationOrLink,
          }),
      }),
    ]);

    res.status(201).json(created.toJSON());
  })
);

interviewRouter.patch(
  '/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const existing = await InterviewModel.findOne({ id }).lean();
    if (!existing) throw new AppError('Interview not found', 404, 'INTERVIEW_NOT_FOUND');

    const ex = existing as Record<string, unknown>;
    const auth = req.auth!;
    const isSeeker = auth.userId === String(ex.seekerId);

    if (!isSeeker && !['employer', 'agency', 'recruiter', 'admin'].includes(auth.role)) {
      throw new AppError('Not authorized to update interview', 403, 'FORBIDDEN');
    }
    if (!isSeeker && auth.role !== 'admin') {
      await assertVerifiedCompany(req, String(ex.companyId));
      await assertRecruiterPermission(req, 'canScheduleInterviews', String(ex.companyId));
    }

    const patch: Record<string, unknown> = { updatedAt: new Date().toISOString() };
    const b = req.body || {};

    if (isSeeker) {
      if (['confirmed', 'reschedule_requested', 'cancelled'].includes(b.status)) {
        patch.status = b.status;
      }
      if (typeof b.notes === 'string') patch.notes = b.notes;
    } else {
      if (['scheduled', 'confirmed', 'reschedule_requested', 'completed', 'cancelled', 'no_show'].includes(b.status)) {
        patch.status = b.status;
      }
      if (['pending', 'selected', 'next_round', 'rejected'].includes(b.outcome)) {
        patch.outcome = b.outcome;
      }
      if (b.scheduledAt) patch.scheduledAt = b.scheduledAt;
      if (['video', 'phone', 'in_person'].includes(b.mode)) patch.mode = b.mode;
      if (b.locationOrLink !== undefined) patch.locationOrLink = b.locationOrLink;
      if (b.notes !== undefined) patch.notes = b.notes;
    }

    const updated = await InterviewModel.findOneAndUpdate(
      { id },
      { $set: patch },
      { new: true }
    ).lean();

    if (
      !isSeeker &&
      ex.applicationId &&
      (patch.outcome === 'selected' || patch.outcome === 'rejected')
    ) {
      const appStatus = patch.outcome === 'selected' ? 'selected' : 'rejected';
      await ApplicationModel.updateOne(
        { id: String(ex.applicationId), status: { $ne: appStatus } },
        {
          $set: { status: appStatus, updatedAt: new Date().toISOString() },
          $push: {
            timeline: {
              status: appStatus,
              label: `Interview outcome: ${appStatus}`,
              at: new Date().toISOString(),
              actorId: auth.userId,
              actorName: auth.email,
            },
          },
        }
      );
    }

    const nextStatus = String(patch.status || ex.status);
    const nextOutcome = patch.outcome ? String(patch.outcome) : undefined;
    const recipientIds = isSeeker
      ? await notificationService.getCompanyRecipientIds(
          ex.companyId ? String(ex.companyId) : undefined,
          String(ex.recruiterId || '')
        )
      : [String(ex.seekerId)];

    await notificationService.notifyUsers({
      userIds: recipientIds,
      eventKey: 'interview.updated',
      category: 'interviews',
      type: 'interview',
      priority: 'high',
      soundCue: nextStatus === 'confirmed' || nextOutcome === 'selected' ? 'success' : 'alert',
      title: `Interview update: ${ex.jobTitle}`,
      body: `Interview status updated to "${nextStatus}"${nextOutcome ? ` (Outcome: ${nextOutcome})` : ''}.`,
      link: isSeeker ? '/employer/interviews' : '/dashboard/interviews',
      email: (recipient) =>
        emailTemplates.interviewUpdated({
          recipientName: String(recipient.name || 'there'),
          jobTitle: String(ex.jobTitle || 'Role'),
          status: nextStatus,
          outcome: nextOutcome,
          scheduledAt: patch.scheduledAt ? String(patch.scheduledAt) : String(ex.scheduledAt || ''),
          isSeekerRecipient: !isSeeker,
        }),
    });

    res.json(clean(updated as Record<string, unknown>));
  })
);

