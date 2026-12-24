import { Router } from 'express';
import { z } from 'zod';
import { AppError } from '../../core/errors';
import { eventBus } from '../../core/events';
import { sendNotificationEmail } from '../../core/mailer';
import { requireAuth } from '../../core/middleware/auth';
import { assertRecruiterPermission, requireRecruiterPermission } from '../../core/middleware/companyAccess';
import { requireRole } from '../../core/middleware/rbac';
import { asyncHandler, validateBody } from '../../core/middleware/validate';
import { ApplicationModel } from '../applications/application.model';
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
      const user = await UserModel.findOne({ id: auth.userId }).lean();
      const companyId = (user as Record<string, unknown> | null)?.companyId;
      if (companyId) {
        query.companyId = String(companyId);
      } else {
        query.recruiterId = auth.userId;
      }
    }
    const items = await InterviewModel.find(query).sort({ scheduledAt: 1 }).lean();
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
  requireRecruiterPermission('canScheduleInterviews'),
  validateBody(createInterviewSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof createInterviewSchema>;
    const [recruiter, seeker, app] = await Promise.all([
      UserModel.findOne({ id: req.auth!.userId }).lean(),
      UserModel.findOne({ id: body.seekerId }).lean(),
      body.applicationId
        ? ApplicationModel.findOne({ id: body.applicationId }).lean()
        : ApplicationModel.findOne({ jobId: body.jobId, seekerId: body.seekerId }).lean(),
    ]);

    if (!seeker) throw new AppError('Candidate not found', 404, 'USER_NOT_FOUND');

    const r = (recruiter || {}) as Record<string, unknown>;
    const s = seeker as Record<string, unknown>;
    const a = (app || {}) as Record<string, unknown>;

    const companyId = String(a.companyId || r.companyId || 'comp-default');
    const companyName = String(a.companyName || 'Employer');
    const jobTitle = String(a.jobTitle || 'Role Interview');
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

    eventBus.emitNotification({
      userId: body.seekerId,
      title: `Interview Scheduled: ${jobTitle}`,
      body: `${companyName} scheduled a ${body.mode} interview on ${body.scheduledAt.slice(0, 16).replace('T', ' ')}.`,
      type: 'interview',
      link: '/dashboard/interviews',
    });

    if (s.email && !String(s.email).endsWith('.local')) {
      void sendNotificationEmail(
        String(s.email),
        `Interview Invitation: ${jobTitle} at ${companyName}`,
        `Interview Scheduled for ${jobTitle}`,
        `<p>Hi ${s.name},</p><p><strong>${companyName}</strong> has scheduled your <strong>${body.mode}</strong> interview for <strong>${jobTitle}</strong> on <strong>${body.scheduledAt}</strong>.</p><p>Location / Link: ${locationOrLink}</p>`
      );
    }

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
      if (b.status) patch.status = b.status;
      if (b.outcome) patch.outcome = b.outcome;
      if (b.scheduledAt) patch.scheduledAt = b.scheduledAt;
      if (b.mode) patch.mode = b.mode;
      if (b.locationOrLink !== undefined) patch.locationOrLink = b.locationOrLink;
      if (b.notes !== undefined) patch.notes = b.notes;
    }

    const updated = await InterviewModel.findOneAndUpdate(
      { id },
      { $set: patch },
      { new: true }
    ).lean();

    const notifyTarget = isSeeker ? String(ex.recruiterId) : String(ex.seekerId);
    eventBus.emitNotification({
      userId: notifyTarget,
      title: `Interview update: ${ex.jobTitle}`,
      body: `Interview status updated to "${patch.status || ex.status}"${patch.outcome ? ` (Outcome: ${patch.outcome})` : ''}.`,
      type: 'interview',
      link: isSeeker ? '/employer/interviews' : '/dashboard/interviews',
    });

    res.json(clean(updated as Record<string, unknown>));
  })
);

