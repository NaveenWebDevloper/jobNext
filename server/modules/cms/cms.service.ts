import { ttlCache } from '../../core/cache';
import { eventBus } from '../../core/events';
import {
  BlogPostModel,
  CmsSectionModel,
  CompanyReviewModel,
  InterviewExperienceModel,
  PromoBannerModel,
} from './cms.model';

function clean<T extends Record<string, unknown>>(doc: T) {
  const { _id, __v, ...rest } = doc;
  return rest;
}

export const cmsService = {
  async listSections() {
    return ttlCache.getOrSet('cms:sections', 60_000, async () => {
      const items = await CmsSectionModel.find().sort({ order: 1 }).lean();
      return items.map((s) => clean(s as Record<string, unknown>));
    });
  },

  async saveSections(sections: Record<string, unknown>[], actor: { id: string; email: string; role: string }) {
    await Promise.all(
      sections.map((sec) =>
        CmsSectionModel.findOneAndUpdate(
          { id: sec.id },
          { $set: sec },
          { upsert: true, new: true }
        )
      )
    );
    ttlCache.invalidate('cms:sections');
    eventBus.emitAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'SAVE_CMS_SECTIONS',
      targetType: 'cms',
      target: 'Homepage CMS Sections',
    });
    return this.listSections();
  },

  async listBanners() {
    return ttlCache.getOrSet('cms:banners', 60_000, async () => {
      const items = await PromoBannerModel.find().lean();
      return items.map((b) => clean(b as Record<string, unknown>));
    });
  },

  async upsertBanner(data: Record<string, unknown>, actor: { id: string; email: string; role: string }) {
    const id = (data.id as string) || `banner-${Date.now()}`;
    const doc = await PromoBannerModel.findOneAndUpdate(
      { id },
      { $set: { ...data, id } },
      { new: true, upsert: true }
    ).lean();
    ttlCache.invalidate('cms:banners');
    eventBus.emitAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'UPSERT_BANNER',
      targetType: 'cms',
      targetId: id,
      target: String(data.titleEn || id),
    });
    return clean(doc as Record<string, unknown>);
  },

  async deleteBanner(id: string) {
    await PromoBannerModel.findOneAndDelete({ id });
    ttlCache.invalidate('cms:banners');
    return { ok: true };
  },

  async listBlogs(includeDrafts = false, opts?: { summaryOnly?: boolean }) {
    if (!includeDrafts) {
      const cacheKey = opts?.summaryOnly ? 'cms:blogs:pub:summary' : 'cms:blogs:pub';
      return ttlCache.getOrSet(cacheKey, 60_000, async () => {
        const q = BlogPostModel.find({ published: true }).sort({ publishedAt: -1 }).limit(100);
        if (opts?.summaryOnly) q.select('-content');
        const items = await q.lean();
        return items.map((b) => clean(b as Record<string, unknown>));
      });
    }
    const items = await BlogPostModel.find({}).sort({ publishedAt: -1 }).limit(200).lean();
    return items.map((b) => clean(b as Record<string, unknown>));
  },

  async upsertBlog(data: Record<string, unknown>, actor: { id: string; email: string; role: string }) {
    const id = (data.id as string) || `blog-${Date.now()}`;
    const slug =
      (data.slug as string) ||
      String(data.title || id)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
    const doc = await BlogPostModel.findOneAndUpdate(
      { id },
      { $set: { ...data, id, slug } },
      { new: true, upsert: true }
    ).lean();
    ttlCache.invalidate('cms:blogs');
    eventBus.emitAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'UPSERT_BLOG',
      targetType: 'cms',
      targetId: id,
      target: String(data.title || id),
    });
    return clean(doc as Record<string, unknown>);
  },

  async deleteBlog(id: string) {
    await BlogPostModel.findOneAndDelete({ id });
    ttlCache.invalidate('cms:blogs');
    return { ok: true };
  },

  async listReviews(companyId?: string, includeHidden = false) {
    const query: Record<string, unknown> = {};
    if (companyId) query.companyId = companyId;
    if (!includeHidden) query.moderationStatus = 'approved';
    const items = await CompanyReviewModel.find(query).sort({ createdAt: -1 }).limit(200).lean();
    return items.map((r) => clean(r as Record<string, unknown>));
  },

  async createReview(data: Record<string, unknown>) {
    const id = `rev-${Date.now()}`;
    const created = await CompanyReviewModel.create({
      ...data,
      id,
      moderationStatus: 'approved',
      createdAt: new Date().toISOString(),
    });
    return created.toJSON();
  },

  async moderateReview(id: string, moderationStatus: 'approved' | 'hidden' | 'pending') {
    const updated = await CompanyReviewModel.findOneAndUpdate(
      { id },
      { $set: { moderationStatus } },
      { new: true }
    ).lean();
    return updated ? clean(updated as Record<string, unknown>) : null;
  },

  async listInterviews(companyId?: string, includeHidden = false) {
    const query: Record<string, unknown> = {};
    if (companyId) query.companyId = companyId;
    if (!includeHidden) query.moderationStatus = 'approved';
    const items = await InterviewExperienceModel.find(query).sort({ createdAt: -1 }).limit(200).lean();
    return items.map((i) => clean(i as Record<string, unknown>));
  },

  async moderateInterview(id: string, moderationStatus: 'approved' | 'hidden' | 'pending') {
    const updated = await InterviewExperienceModel.findOneAndUpdate(
      { id },
      { $set: { moderationStatus } },
      { new: true }
    ).lean();
    return updated ? clean(updated as Record<string, unknown>) : null;
  },
};

