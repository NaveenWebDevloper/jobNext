import { DISTRICT_COORDS } from '../../../src/data/masters';
import { detectSpamSignals, haversineKm } from '../../../src/utils/domainLogic';
import { ttlCache } from '../../core/cache';
import { AppError } from '../../core/errors';
import { eventBus } from '../../core/events';
import { auditService } from '../audit/audit.service';
import { EmployerSubscriptionModel } from '../billing/billing.model';
import { CompanyModel } from '../companies/company.model';
import { emailTemplates } from '../notifications/emailTemplates';
import { notificationService } from '../notifications/notification.service';
import { BlacklistModel } from '../support/support.model';
import { GovtNotificationModel, JobModel, WalkInEventModel } from './job.model';

function clean<T extends Record<string, unknown>>(doc: T) {
  const { _id, __v, ...rest } = doc;
  if (rest.title !== undefined && rest.companyId !== undefined) {
    return {
      ...rest,
      views: Number(rest.viewsCount ?? rest.views ?? 0),
      appliesCount: Number(rest.applicationsCount ?? rest.appliesCount ?? 0),
    };
  }
  return rest;
}

function buildJobSlug(title: string, district: string, id: string): string {
  const base = `${title || 'job'} ${district || 'india'}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  const suffix = id.split('-').slice(-1)[0] || String(Date.now()).slice(-5);
  return `${base || 'job'}-${suffix}`;
}

export interface JobSearchQuery {
  q?: string;
  district?: string;
  state?: string;
  sector?: string;
  experience?: string;
  salaryMin?: number;
  jobType?: string;
  workMode?: string;
  qualification?: string;
  postedWithinDays?: number;
  walkInOnly?: boolean;
  womenFriendly?: boolean;
  wfhOnly?: boolean;
  fresherFriendly?: boolean;
  verifiedOnly?: boolean;
  govtOnly?: boolean;
  overseasOnly?: boolean;
  status?: string;
  employerUserId?: string;
  companyId?: string;
  ids?: string[];
  lat?: number;
  lng?: number;
  radiusKm?: number;
  sort?: 'newest' | 'salary_desc' | 'relevant' | 'nearest';
  page?: number;
  limit?: number;
}

export const jobService = {
  async searchJobs(params: JobSearchQuery) {
    const query: Record<string, unknown> = {};

    if (params.status && params.status !== 'all') {
      query.status = params.status;
    } else if (!params.status && !params.employerUserId && !params.companyId) {
      query.status = 'active';
      const nowIso = new Date().toISOString();
      query.$and = [
        ...(Array.isArray(query.$and) ? (query.$and as Record<string, unknown>[]) : []),
        {
          $or: [
            { expiresAt: { $exists: false } },
            { expiresAt: '' },
            { expiresAt: null },
            { expiresAt: { $gt: nowIso } },
          ],
        },
      ];
    }

    if (params.employerUserId) query.employerUserId = params.employerUserId;
    if (params.companyId) query.companyId = params.companyId;
    if (params.ids && params.ids.length > 0) query.id = { $in: params.ids };
    if (params.district) query.district = params.district;
    if (params.state) query.state = params.state;
    if (params.sector) query.sector = params.sector;
    if (params.jobType) query.jobType = params.jobType;
    if (params.workMode) query.workMode = params.workMode;
    if (params.qualification) query.qualification = params.qualification;
    if (params.walkInOnly) query.isWalkIn = true;
    if (params.womenFriendly) query.womenFriendly = true;
    if (params.wfhOnly) query.workMode = 'remote';
    if (params.fresherFriendly) query.experienceMin = 0;
    if (params.verifiedOnly) query.companyVerified = true;
    if (params.govtOnly) query.isGovt = true;
    if (params.overseasOnly) query.isOverseas = true;

    if (params.experience === 'fresher') {
      query.experienceMin = 0;
    } else if (params.experience === '1-3') {
      query.experienceMax = { $gte: 1 };
      query.experienceMin = { $lte: 3 };
    } else if (params.experience === '3+') {
      query.experienceMax = { $gte: 3 };
    }

    if (Number.isFinite(params.salaryMin) && params.salaryMin! > 0) {
      query.salaryMax = { $gte: params.salaryMin! };
    }

    if (Number.isFinite(params.postedWithinDays) && params.postedWithinDays! > 0) {
      const cutoff = new Date(Date.now() - params.postedWithinDays! * 86400000).toISOString();
      query.postedAt = { $gte: cutoff };
    }

    if (params.q?.trim()) {
      const escaped = params.q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = { $regex: escaped, $options: 'i' };
      query.$or = [
        { title: regex },
        { companyName: regex },
        { district: regex },
        { description: regex },
        { skills: regex },
      ];
    }

    const sortSpec: Record<string, 1 | -1> =
      params.sort === 'salary_desc'
        ? { salaryMax: -1, postedAt: -1 }
        : { featured: -1, postedAt: -1 };

    const rawPage = Number(params.page);
    const rawLimit = Number(params.limit);
    const page = Number.isFinite(rawPage) ? Math.max(1, Math.floor(rawPage)) : 1;
    const limit = Number.isFinite(rawLimit) ? Math.min(100, Math.max(1, Math.floor(rawLimit))) : 12;
    const hasGeo =
      params.lat !== undefined &&
      params.lng !== undefined &&
      Number.isFinite(params.lat) &&
      Number.isFinite(params.lng);

    if (hasGeo && (params.sort === 'nearest' || (Number.isFinite(params.radiusKm) && params.radiusKm! > 0))) {
      const maxDistanceMeters =
        Number.isFinite(params.radiusKm) && params.radiusKm! > 0
          ? params.radiusKm! * 1000
          : undefined;
      try {
        const geoStage: Record<string, unknown> = {
          $geoNear: {
            near: { type: 'Point', coordinates: [params.lng!, params.lat!] },
            distanceField: 'distanceMeters',
            spherical: true,
            ...(maxDistanceMeters !== undefined ? { maxDistance: maxDistanceMeters } : {}),
            query,
          },
        };
        const [aggRes] = await JobModel.aggregate([
          geoStage as never,
          { $project: { embedding: 0 } },
          {
            $facet: {
              items: [{ $skip: (page - 1) * limit }, { $limit: limit }],
              meta: [{ $count: 'total' }],
            },
          },
        ]);
        const facetItems = Array.isArray(aggRes?.items) ? (aggRes.items as Record<string, unknown>[]) : [];
        const total = Number(aggRes?.meta?.[0]?.total ?? 0);
        if (total > 0 || facetItems.length > 0) {
          return {
            items: facetItems.map((doc) => {
              const cleaned = clean(doc);
              const distMeters = Number(cleaned.distanceMeters);
              delete cleaned.distanceMeters;
              return {
                ...cleaned,
                distanceKm: Number.isFinite(distMeters)
                  ? Math.round((distMeters / 1000) * 10) / 10
                  : undefined,
              };
            }),
            total,
            page,
            totalPages: Math.max(1, Math.ceil(total / limit)),
          };
        }
      } catch {
        // Fall through to DISTRICT_COORDS Haversine fallback if 2dsphere index isn't synced yet
      }

      const allMatched = await JobModel.find(query)
        .select('-embedding')
        .sort(sortSpec)
        .limit(300)
        .lean();
      const withDist = allMatched
        .map((doc) => {
          const j = clean(doc as Record<string, unknown>) as Record<string, unknown>;
          const geo = j.geoLocation as { coordinates?: number[] } | undefined;
          const dc = DISTRICT_COORDS[String(j.district || '')];
          const jLat = geo?.coordinates?.[1] ?? dc?.lat;
          const jLng = geo?.coordinates?.[0] ?? dc?.lng;
          const distanceKm =
            jLat !== undefined && jLng !== undefined
              ? haversineKm(params.lat!, params.lng!, jLat, jLng)
              : undefined;
          return { ...j, distanceKm } as Record<string, unknown> & { distanceKm?: number };
        })
        .filter((j) => {
          if (!params.radiusKm || params.radiusKm <= 0) return true;
          if (j.workMode === 'remote') return true;
          return j.distanceKm !== undefined && j.distanceKm <= params.radiusKm;
        });

      if (params.sort === 'nearest') {
        withDist.sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999));
      }

      const total = withDist.length;
      const items = withDist.slice((page - 1) * limit, page * limit);
      return {
        items,
        total,
        page,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      };
    }

    const [items, total] = await Promise.all([
      JobModel.find(query)
        .select('-embedding')
        .sort(sortSpec)
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      JobModel.countDocuments(query),
    ]);

    return {
      items: items.map((j) => {
        const cleaned = clean(j as Record<string, unknown>);
        if (hasGeo) {
          const geo = cleaned.geoLocation as { coordinates?: number[] } | undefined;
          const dc = DISTRICT_COORDS[String(cleaned.district || '')];
          const jLat = geo?.coordinates?.[1] ?? dc?.lat;
          const jLng = geo?.coordinates?.[0] ?? dc?.lng;
          if (jLat !== undefined && jLng !== undefined) {
            return { ...cleaned, distanceKm: haversineKm(params.lat!, params.lng!, jLat, jLng) };
          }
        }
        return cleaned;
      }),
      total,
      page,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  },

  async getFacets() {
    return ttlCache.getOrSet('jobs:facets', 60_000, async () => {
      const nowIso = new Date().toISOString();
      const [agg] = await JobModel.aggregate([
        {
          $match: {
            status: 'active',
            $or: [
              { expiresAt: { $exists: false } },
              { expiresAt: '' },
              { expiresAt: null },
              { expiresAt: { $gt: nowIso } },
            ],
          },
        },
        {
          $facet: {
            sectors: [{ $group: { _id: '$sector', count: { $sum: 1 } } }],
            districts: [{ $group: { _id: '$district', count: { $sum: 1 } } }],
          },
        },
      ]);
      const sectorCounts: Record<string, number> = {};
      (agg?.sectors || []).forEach((s: { _id?: unknown; count?: number }) => {
        if (s._id) sectorCounts[String(s._id)] = Number(s.count);
      });
      const districtCounts: Record<string, number> = {};
      (agg?.districts || []).forEach((d: { _id?: unknown; count?: number }) => {
        if (d._id) districtCounts[String(d._id)] = Number(d.count);
      });
      return { sectorCounts, districtCounts };
    });
  },

  async getOwnerInfo(idOrSlug: string) {
    const job = await JobModel.findOne({ $or: [{ id: idOrSlug }, { slug: idOrSlug }] })
      .select('id companyId status')
      .lean();
    if (!job) throw new AppError('Job not found', 404, 'JOB_NOT_FOUND');
    return job as Record<string, unknown>;
  },

  async getById(idOrSlug: string) {
    const job = await JobModel.findOneAndUpdate(
      { $or: [{ id: idOrSlug }, { slug: idOrSlug }] },
      { $inc: { viewsCount: 1 } },
      { new: true }
    ).lean();
    if (!job) throw new AppError('Job not found', 404, 'JOB_NOT_FOUND');
    return clean(job as Record<string, unknown>);
  },

  async createJob(
    data: Record<string, unknown>,
    actor: { id: string; email: string; role: string }
  ) {
    if (typeof data.idempotencyKey === 'string' && data.idempotencyKey.trim()) {
      const existingByKey = await JobModel.findOne({
        idempotencyKey: data.idempotencyKey.trim(),
      }).lean();
      if (existingByKey) {
        return clean(existingByKey as Record<string, unknown>);
      }
    }

    const recentCutoff = new Date(Date.now() - 60_000).toISOString();
    const incomingTitle = String(data.title || '').trim();
    if (data.companyId && incomingTitle) {
      const recentDuplicate = await JobModel.findOne({
        companyId: String(data.companyId),
        title: incomingTitle,
        district: String(data.district || ''),
        postedAt: { $gte: recentCutoff },
      }).lean();
      if (recentDuplicate) {
        return clean(recentDuplicate as Record<string, unknown>);
      }
    }

    const customKeywords = await ttlCache.getOrSet('blacklist:keywords', 60_000, async () => {
      const docs = await BlacklistModel.find({ type: 'keyword' }).select('value').limit(500).lean();
      return docs.map((b) => String((b as Record<string, unknown>).value || ''));
    });
    const spamSignals = detectSpamSignals(
      `${data.title || ''} ${data.description || ''}`,
      customKeywords
    );

    const company = data.companyId
      ? await CompanyModel.findOne({ id: data.companyId }).lean()
      : null;

    const id = `job-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const slug = buildJobSlug(String(data.title || 'job'), String(data.district || 'india'), id);
    const defaultExpiry = new Date(Date.now() + 30 * 86400000).toISOString();
    const status =
      spamSignals.length > 0
        ? 'pending_review'
        : (data.status as string) || 'active';

    // Enforce active job & featured boost limits when Paid Plans are enabled
    const paidPlansEnabled = await auditService.isPaidPlansEnabled();
    if (paidPlansEnabled && data.companyId && status !== 'draft' && actor.role !== 'admin') {
      const companyId = String(data.companyId);
      const [activeSub, activeCount] = await Promise.all([
        EmployerSubscriptionModel.findOne({ companyId, status: 'active' })
          .sort({ createdAt: -1 })
          .lean(),
        JobModel.countDocuments({ companyId, status: { $in: ['active', 'pending_review'] } }),
      ]);
      const subObj = activeSub as Record<string, unknown> | null;
      const planLabel = String((company as Record<string, unknown> | null)?.planName || '').toLowerCase();
      const fallbackLimit = planLabel.includes('enterprise')
        ? 999
        : planLabel.includes('pro') || planLabel.includes('growth')
          ? 15
          : planLabel.includes('starter')
            ? 8
            : 3;
      const jobLimit = Number(subObj?.jobLimit ?? fallbackLimit);
      if (subObj) {
        const isFeatured = data.tier === 'featured';
        const claimed = await EmployerSubscriptionModel.findOneAndUpdate(
          {
            id: String(subObj.id),
            jobsUsed: { $lt: jobLimit },
            ...(isFeatured ? { featuredRemaining: { $gt: 0 } } : {}),
          },
          {
            $inc: {
              jobsUsed: 1,
              ...(isFeatured ? { featuredRemaining: -1 } : {}),
            },
          },
          { new: true }
        ).lean();
        if (!claimed) {
          if (isFeatured && Number(subObj.featuredRemaining ?? 0) <= 0) {
            throw new AppError(
              'No featured job boosts remaining on your current plan.',
              402,
              'FEATURED_LIMIT_REACHED'
            );
          }
          throw new AppError(
            `Active job limit (${jobLimit}) reached for your current plan. Upgrade your plan or pause/close an existing job.`,
            402,
            'JOB_LIMIT_REACHED'
          );
        }
      } else if (activeCount >= jobLimit) {
        throw new AppError(
          `Active job limit (${jobLimit}) reached for your current plan. Upgrade your plan or pause/close an existing job.`,
          402,
          'JOB_LIMIT_REACHED'
        );
      }
    }

    const districtName = String(data.district || '');
    const dc = DISTRICT_COORDS[districtName];
    const compObj = company as Record<string, unknown> | null;
    const compGeo = compObj?.geoLocation as { coordinates?: number[] } | undefined;
    const sameDistrictAsCompany =
      !compObj?.district || String(compObj.district).toLowerCase() === districtName.toLowerCase();

    const lat =
      typeof data.lat === 'number' && Number.isFinite(data.lat)
        ? data.lat
        : sameDistrictAsCompany && compGeo?.coordinates?.length === 2
          ? compGeo.coordinates[1]
          : dc?.lat;
    const lng =
      typeof data.lng === 'number' && Number.isFinite(data.lng)
        ? data.lng
        : sameDistrictAsCompany && compGeo?.coordinates?.length === 2
          ? compGeo.coordinates[0]
          : dc?.lng;

    const created = await JobModel.create({
      ...data,
      id,
      slug,
      companyName:
        (data.companyName as string) ||
        (company ? String((company as Record<string, unknown>).name) : 'Regional Employer'),
      companyVerified: company
        ? (company as Record<string, unknown>).verificationStatus === 'approved'
        : false,
      companyLogoUrl: company ? String((company as Record<string, unknown>).logoUrl || '') : undefined,
      companyLogoInitials: company ? String((company as Record<string, unknown>).logoInitials || '') : undefined,
      companyLogoColor: company ? String((company as Record<string, unknown>).logoColor || '') : undefined,
      status,
      spamSignals,
      employerUserId: (data.employerUserId as string) || actor.id,
      postedAt: new Date().toISOString(),
      expiresAt: (data.expiresAt as string) || defaultExpiry,
      ...(lat !== undefined && lng !== undefined
        ? { geoLocation: { type: 'Point', coordinates: [lng, lat] } }
        : {}),
    });

    eventBus.emitAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'CREATE_JOB',
      targetType: 'job',
      targetId: id,
      target: String(data.title || id),
      afterSummary: `status=${status}, spam=${spamSignals.length}`,
    });

    const createdObj = created.toJSON() as Record<string, unknown>;
    ttlCache.invalidate('jobs:');
    const employerRecipientIds = await notificationService.getCompanyRecipientIds(
      data.companyId ? String(data.companyId) : undefined,
      actor.id
    );

    if (status === 'pending_review') {
      const adminIds = await notificationService.getAdminRecipientIds(['moderator']);
      await Promise.allSettled([
        notificationService.notifyUsers({
          userIds: employerRecipientIds,
          eventKey: 'job.pending_review',
          category: 'system',
          type: 'job',
          priority: 'high',
          soundCue: 'alert',
          title: `Job Held for Review: ${createdObj.title}`,
          body: 'Your job posting triggered automated safety checks and is under moderator review.',
          link: '/employer/jobs',
          email: emailTemplates.jobLifecycleEmployer({
            jobTitle: String(createdObj.title),
            status: 'pending_review',
            reason: spamSignals.length > 0 ? `Flagged terms: ${spamSignals.join(', ')}` : undefined,
          }),
        }),
        adminIds.length > 0
          ? notificationService.notifyUsers({
              userIds: adminIds,
              eventKey: 'admin.job_flagged',
              category: 'system',
              type: 'system',
              priority: 'high',
              soundCue: 'alert',
              title: `Flagged Job Review: ${createdObj.title}`,
              body: `${createdObj.companyName} posted a job requiring moderation.`,
              link: '/admin/moderation',
              email: emailTemplates.jobFlaggedAdmin(
                String(createdObj.title),
                String(createdObj.companyName || 'Employer'),
                spamSignals
              ),
            })
          : Promise.resolve(),
      ]);
    } else if (status === 'active') {
      await Promise.allSettled([
        notificationService.notifyUsers({
          userIds: employerRecipientIds,
          eventKey: 'job.published',
          category: 'system',
          type: 'job',
          soundCue: 'success',
          title: `Job Live: ${createdObj.title}`,
          body: `Your job in ${createdObj.district || 'India'} is now visible to candidates.`,
          link: '/employer/jobs',
          email: emailTemplates.jobLifecycleEmployer({
            jobTitle: String(createdObj.title),
            status: 'active',
          }),
        }),
        notificationService.triggerInstantJobAlerts(createdObj),
      ]);
    }

    return createdObj;
  },

  async updateJob(
    id: string,
    patch: Record<string, unknown>,
    actor: { id: string; email: string; role: string },
    opts?: { isAdmin?: boolean }
  ) {
    const safePatch: Record<string, unknown> = { ...patch };
    delete safePatch.id;
    delete safePatch._id;
    const before = await JobModel.findOne({ id }).lean();
    if (!before) throw new AppError('Job not found', 404, 'JOB_NOT_FOUND');

    const beforeStatus = String((before as Record<string, unknown>).status || '');
    if (!opts?.isAdmin) {
      delete safePatch.companyId;
      delete safePatch.companyVerified;
      delete safePatch.featured;
      delete safePatch.applicationsCount;
      delete safePatch.viewsCount;
      delete safePatch.savedCount;
      delete safePatch.spamSignals;
      delete safePatch.employerUserId;
      if (beforeStatus === 'pending_review' && safePatch.status === 'active') {
        throw new AppError(
          'Jobs under review require Admin moderation approval before going live.',
          403,
          'MODERATION_REQUIRED'
        );
      }
    }

    const updated = await JobModel.findOneAndUpdate(
      { id },
      { $set: safePatch },
      { new: true }
    ).lean();
    if (!updated) throw new AppError('Job not found', 404, 'JOB_NOT_FOUND');
    ttlCache.invalidate('jobs:');

    const updatedObj = updated as Record<string, unknown>;
    const nextStatus = String(updatedObj.status || '');

    if (safePatch.status && nextStatus !== beforeStatus) {
      const employerRecipientIds = await notificationService.getCompanyRecipientIds(
        updatedObj.companyId ? String(updatedObj.companyId) : undefined,
        updatedObj.employerUserId ? String(updatedObj.employerUserId) : undefined
      );

      if (['rejected', 'active', 'closed', 'paused'].includes(nextStatus)) {
        const titleMap: Record<string, string> = {
          rejected: `Job Rejected: ${updatedObj.title}`,
          active: `Job Approved & Live: ${updatedObj.title}`,
          closed: `Job Closed: ${updatedObj.title}`,
          paused: `Job Paused: ${updatedObj.title}`,
        };
        await notificationService.notifyUsers({
          userIds: employerRecipientIds,
          eventKey: `job.status_${nextStatus}`,
          category: 'system',
          type: 'job',
          priority: nextStatus === 'rejected' || nextStatus === 'active' ? 'high' : 'normal',
          soundCue: nextStatus === 'active' ? 'success' : nextStatus === 'rejected' ? 'alert' : 'default',
          title: titleMap[nextStatus] || `Job Updated: ${updatedObj.title}`,
          body: safePatch.rejectionReason
            ? `Reason: ${safePatch.rejectionReason}`
            : `Your job listing status is now "${nextStatus}".`,
          link: '/employer/jobs',
          email: emailTemplates.jobLifecycleEmployer({
            jobTitle: String(updatedObj.title),
            status: nextStatus,
            reason: safePatch.rejectionReason ? String(safePatch.rejectionReason) : undefined,
          }),
        });
      }

      if (nextStatus === 'active' && beforeStatus === 'pending_review') {
        await notificationService.triggerInstantJobAlerts(updatedObj);
      }
    }

    eventBus.emitAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'UPDATE_JOB',
      targetType: 'job',
      targetId: id,
      target: String(updatedObj.title || id),
      afterSummary: Object.keys(safePatch).join(', '),
    });

    return clean(updatedObj);
  },

  async deleteJob(id: string, actor: { id: string; email: string; role: string }) {
    const deleted = await JobModel.findOneAndDelete({ id }).lean();
    if (!deleted) throw new AppError('Job not found', 404, 'JOB_NOT_FOUND');
    ttlCache.invalidate('jobs:');
    eventBus.emitAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'DELETE_JOB',
      targetType: 'job',
      targetId: id,
      target: String((deleted as Record<string, unknown>).title || id),
    });
    return { ok: true };
  },

  async listWalkIns() {
    return ttlCache.getOrSet('jobs:walkins', 30_000, async () => {
      const nowIso = new Date().toISOString();
      const [events, walkInJobs] = await Promise.all([
        WalkInEventModel.find({ active: true }).limit(100).lean(),
        JobModel.find({
          status: 'active',
          isWalkIn: true,
          $or: [
            { expiresAt: { $exists: false } },
            { expiresAt: '' },
            { expiresAt: null },
            { expiresAt: { $gt: nowIso } },
          ],
        })
          .select('-embedding')
          .sort({ postedAt: -1 })
          .limit(30)
          .lean(),
      ]);

      const normalizedEvents = events.map((w) => clean(w as Record<string, unknown>));
      const existingIds = new Set(normalizedEvents.map((e) => String(e.id)));

      const mappedJobs = walkInJobs
        .filter((j) => !existingIds.has(String((j as Record<string, unknown>).id)))
        .map((doc) => {
          const j = clean(doc as Record<string, unknown>);
          return {
            id: String(j.id),
            title: String(j.title),
            titleTe: String(j.titleTe || j.title),
            companyId: String(j.companyId || ''),
            companyName: String(j.companyName || 'Employer'),
            verified: Boolean(j.companyVerified),
            type: 'walk-in',
            district: String(j.district || 'Hyderabad'),
            state: String(j.state || 'TS'),
            venue: `${j.mandal ? `${j.mandal}, ` : ''}${j.district || 'Hyderabad'}`,
            date: String(j.postedAt || nowIso).slice(0, 10),
            time: '10:00 AM – 04:00 PM',
            roles: Array.isArray(j.skills) ? j.skills.slice(0, 3).map(String) : [String(j.title)],
            qualification: String(j.qualification || 'Any'),
            salaryRange: `₹${Number(j.salaryMin || 0).toLocaleString('en-IN')} – ₹${Number(j.salaryMax || 0).toLocaleString('en-IN')}/mo`,
            jobId: String(j.id),
            active: true,
          };
        });

      return [...normalizedEvents, ...mappedJobs];
    });
  },

  async upsertWalkIn(data: Record<string, unknown>, actor: { id: string; email: string; role: string }) {
    const id = (data.id as string) || `walkin-${Date.now()}`;
    const doc = await WalkInEventModel.findOneAndUpdate(
      { id },
      { $set: { ...data, id } },
      { new: true, upsert: true }
    ).lean();
    ttlCache.invalidate('jobs:walkins');
    eventBus.emitAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'UPSERT_WALKIN',
      targetType: 'walkin',
      targetId: id,
      target: String(data.title || id),
    });
    return clean(doc as Record<string, unknown>);
  },

  async deleteWalkIn(id: string) {
    await WalkInEventModel.findOneAndDelete({ id });
    ttlCache.invalidate('jobs:walkins');
    return { ok: true };
  },

  async listGovtNotifications() {
    return ttlCache.getOrSet('jobs:govt', 120_000, async () => {
      const items = await GovtNotificationModel.find({ active: true }).limit(100).lean();
      return items.map((g) => clean(g as Record<string, unknown>));
    });
  },

  async upsertGovtNotification(
    data: Record<string, unknown>,
    actor: { id: string; email: string; role: string }
  ) {
    const id = (data.id as string) || `govt-${Date.now()}`;
    const doc = await GovtNotificationModel.findOneAndUpdate(
      { id },
      { $set: { ...data, id } },
      { new: true, upsert: true }
    ).lean();
    ttlCache.invalidate('jobs:govt');
    eventBus.emitAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'UPSERT_GOVT_NOTIFICATION',
      targetType: 'govt',
      targetId: id,
      target: String(data.title || id),
    });
    return clean(doc as Record<string, unknown>);
  },

  async deleteGovtNotification(id: string) {
    await GovtNotificationModel.findOneAndDelete({ id });
    ttlCache.invalidate('jobs:govt');
    return { ok: true };
  },
};

