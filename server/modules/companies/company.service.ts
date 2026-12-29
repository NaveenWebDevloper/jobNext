import { AppError } from '../../core/errors';
import { eventBus } from '../../core/events';
import { ApplicationModel } from '../applications/application.model';
import { TransactionModel } from '../billing/billing.model';
import { InterviewModel } from '../interviews/interview.model';
import { JobModel, WalkInEventModel } from '../jobs/job.model';
import { appUrl, emailTemplates } from '../notifications/emailTemplates';
import { notificationService } from '../notifications/notification.service';
import { CandidateDocumentModel } from '../users/candidateDocument.model';
import { CompanyModel } from './company.model';

function clean<T extends Record<string, unknown>>(doc: T) {
  const { _id, __v, ...rest } = doc;
  return {
    ...rest,
    verified: rest.verificationStatus === 'approved',
    ...(rest.gstin && !rest.gstNumber ? { gstNumber: rest.gstin } : {}),
    ...(rest.cin && !rest.cinNumber ? { cinNumber: rest.cin } : {}),
    ...(rest.pan && !rest.panNumber ? { panNumber: rest.pan } : {}),
  };
}

export const companyService = {
  async listCompanies(params?: {
    q?: string;
    sector?: string;
    state?: string;
    verificationStatus?: string;
  }) {
    const query: Record<string, unknown> = {};
    if (params?.sector) query.sector = params.sector;
    if (params?.state) query.state = params.state;
    if (params?.verificationStatus && params.verificationStatus !== 'all') {
      query.verificationStatus = params.verificationStatus;
    }
    if (params?.q) {
      const escaped = params.q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      query.$or = [
        { name: { $regex: escaped, $options: 'i' } },
        { district: { $regex: escaped, $options: 'i' } },
        { gstin: { $regex: escaped, $options: 'i' } },
      ];
    }
    const items = await CompanyModel.find(query)
      .select('-teamMembers -verificationDocs')
      .sort({ featuredOrder: -1, isFeatured: -1, rating: -1, name: 1 })
      .limit(200)
      .lean();
    return items.map((c) => clean(c as Record<string, unknown>));
  },

  async getById(id: string, opts?: { publicView?: boolean }) {
    const q = CompanyModel.findOne({ id });
    if (opts?.publicView) {
      q.select('-teamMembers -verificationDocs -gstin -gstNumber -cin -cinNumber -pan -panNumber');
    }
    const doc = await q.lean();
    if (!doc) throw new AppError('Company not found', 404, 'COMPANY_NOT_FOUND');
    return clean(doc as Record<string, unknown>);
  },

  async updateCompany(
    id: string,
    patch: Record<string, unknown>,
    actor: { id: string; email: string; role: string },
    opts?: { isAdmin?: boolean }
  ) {
    const safePatch: Record<string, unknown> = { ...patch };
    delete safePatch.id;
    delete safePatch._id;
    if (!opts?.isAdmin) {
      // Employers cannot self-approve, self-grant credits, or override trust/featured flags
      delete safePatch.verificationStatus;
      delete safePatch.verificationNotes;
      delete safePatch.trustScore;
      delete safePatch.isFeatured;
      delete safePatch.featuredOrder;
      delete safePatch.jobCreditsRemaining;
      delete safePatch.planName;
      delete safePatch.teamMembers;
    }
    if (safePatch.gstNumber !== undefined && safePatch.gstin === undefined) {
      safePatch.gstin = safePatch.gstNumber;
    }
    if (safePatch.gstin !== undefined && safePatch.gstNumber === undefined) {
      safePatch.gstNumber = safePatch.gstin;
    }
    if (safePatch.cinNumber !== undefined && safePatch.cin === undefined) {
      safePatch.cin = safePatch.cinNumber;
    }
    if (safePatch.panNumber !== undefined && safePatch.pan === undefined) {
      safePatch.pan = safePatch.panNumber;
    }
    const lat = safePatch.officeLat !== undefined ? Number(safePatch.officeLat) : undefined;
    const lng = safePatch.officeLng !== undefined ? Number(safePatch.officeLng) : undefined;
    if (lat !== undefined && lng !== undefined && Number.isFinite(lat) && Number.isFinite(lng)) {
      safePatch.officeLat = lat;
      safePatch.officeLng = lng;
      safePatch.geoLocation = { type: 'Point', coordinates: [lng, lat] };
    }
    const updated = await CompanyModel.findOneAndUpdate(
      { id },
      { $set: safePatch },
      { new: true }
    ).lean();
    if (!updated) throw new AppError('Company not found', 404, 'COMPANY_NOT_FOUND');

    const jobSync: Record<string, unknown> = {};
    if (safePatch.name !== undefined) jobSync.companyName = safePatch.name;
    if (safePatch.logoUrl !== undefined) jobSync.companyLogoUrl = safePatch.logoUrl;
    if (safePatch.logoInitials !== undefined) jobSync.companyLogoInitials = safePatch.logoInitials;
    if (safePatch.logoColor !== undefined) jobSync.companyLogoColor = safePatch.logoColor;
    if (Object.keys(jobSync).length > 0) {
      await JobModel.updateMany({ companyId: id }, { $set: jobSync });
    }
    if (safePatch.name !== undefined) {
      const nextName = String(safePatch.name);
      await Promise.all([
        ApplicationModel.updateMany({ companyId: id }, { $set: { companyName: nextName } }),
        InterviewModel.updateMany({ companyId: id }, { $set: { companyName: nextName } }),
        WalkInEventModel.updateMany({ companyId: id }, { $set: { companyName: nextName } }),
        TransactionModel.updateMany({ companyId: id }, { $set: { companyName: nextName } }),
      ]);
    }

    eventBus.emitAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'UPDATE_COMPANY',
      targetType: 'company',
      targetId: id,
      target: String((updated as Record<string, unknown>).name || id),
      afterSummary: Object.keys(safePatch).join(', '),
    });

    const updatedObj = clean(updated as Record<string, unknown>);
    if (
      (safePatch.gstNumber || safePatch.gstin || safePatch.cinNumber || safePatch.panNumber) &&
      updatedObj.verificationStatus !== 'approved'
    ) {
      const adminIds = await notificationService.getAdminRecipientIds(['moderator', 'sales_manager']);
      if (adminIds.length > 0) {
        await notificationService.notifyUsers({
          userIds: adminIds,
          eventKey: 'admin.company_docs_updated',
          category: 'system',
          type: 'system',
          title: `Verification Updated: ${updatedObj.name}`,
          body: `${updatedObj.name} submitted or updated KYC/GSTIN details.`,
          link: '/admin/verification',
        });
      }
    }

    return updatedObj;
  },

  async verifyCompany(
    id: string,
    status: 'pending' | 'approved' | 'needs_info' | 'rejected',
    notes: string | undefined,
    actor: { id: string; email: string; role: string }
  ) {
    const before = await this.getById(id);
    const updated = await CompanyModel.findOneAndUpdate(
      { id },
      { $set: { verificationStatus: status, verificationNotes: notes } },
      { new: true }
    ).lean();
    if (!updated) throw new AppError('Company not found', 404, 'COMPANY_NOT_FOUND');

    eventBus.emitAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'VERIFY_COMPANY',
      targetType: 'company',
      targetId: id,
      target: String(before.name),
      beforeSummary: String(before.verificationStatus),
      afterSummary: `${status}${notes ? ` (${notes})` : ''}`,
    });

    const recipientIds = await notificationService.getCompanyRecipientIds(id);
    if (recipientIds.length > 0) {
      await notificationService.notifyUsers({
        userIds: recipientIds,
        eventKey: 'company.verified',
        category: 'system',
        type: 'system',
        priority: 'high',
        soundCue: status === 'approved' ? 'success' : 'alert',
        title: `Company Verification: ${status.replace('_', ' ').toUpperCase()}`,
        body: notes
          ? `${before.name}: ${notes}`
          : `Verification status for ${before.name} is now "${status}".`,
        link: status === 'approved' ? '/employer' : '/employer/onboarding',
        email: emailTemplates.companyVerification(String(before.name), status, notes),
      });
    }

    return clean(updated as Record<string, unknown>);
  },

  async submitVerification(
    id: string,
    payload: {
      name: string;
      sector?: string;
      size?: string;
      state?: 'AP' | 'TS';
      district?: string;
      website?: string;
      description?: string;
      perks?: string[];
      logoUrl?: string;
      logoInitials?: string;
      logoColor?: string;
      gstin?: string;
      cin?: string;
      pan?: string;
      address?: string;
      officeLat?: number;
      officeLng?: number;
      verificationDocs?: { id: string; documentId?: string; name: string; docType?: string; uploadedAt?: string }[];
    },
    actor: { id: string; email: string; role: string }
  ) {
    const existing = await this.getById(id);
    const cleanName = String(payload.name || existing.name || '').trim();
    if (cleanName.length < 2) {
      throw new AppError('Company name is required (min 2 characters).', 400, 'VALIDATION_ERROR');
    }
    const gstin = String(payload.gstin || existing.gstin || '').trim().toUpperCase();
    const cin = String(payload.cin || existing.cin || '').trim().toUpperCase();
    const pan = String(payload.pan || existing.pan || '').trim().toUpperCase();
    const address = String(payload.address || existing.address || '').trim();

    if (!address || address.length < 4) {
      throw new AppError('Please enter your company office address.', 400, 'VALIDATION_ERROR');
    }
    if (!gstin && !cin && !pan) {
      throw new AppError(
        'Please provide at least one valid GSTIN, CIN, or Company PAN.',
        400,
        'TAX_ID_REQUIRED'
      );
    }
    if (gstin && !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(gstin)) {
      throw new AppError(
        'GSTIN must be a valid 15-character GST number (e.g. 36AABCU9603R1ZM).',
        400,
        'INVALID_GSTIN'
      );
    }

    const linkedDocs = await CandidateDocumentModel.find({
      $or: [{ companyId: id }, { userId: actor.id, category: 'identity' }],
    })
      .select('id name docType uploadedAt')
      .lean();

    const submittedDocs =
      Array.isArray(payload.verificationDocs) && payload.verificationDocs.length > 0
        ? payload.verificationDocs
        : linkedDocs.map((d) => ({
            id: String((d as Record<string, unknown>).id),
            documentId: String((d as Record<string, unknown>).id),
            name: String((d as Record<string, unknown>).name),
            docType: String((d as Record<string, unknown>).docType || 'business_kyc'),
            uploadedAt: String((d as Record<string, unknown>).uploadedAt || new Date().toISOString()),
          }));

    if (submittedDocs.length === 0) {
      throw new AppError(
        'Please upload at least one verification document (GST certificate, Incorporation, or PAN).',
        400,
        'DOCUMENT_REQUIRED'
      );
    }

    await CandidateDocumentModel.updateMany(
      { userId: actor.id, category: 'identity', companyId: { $exists: false } },
      { $set: { companyId: id } }
    );

    const now = new Date().toISOString();
    const patch: Record<string, unknown> = {
      name: cleanName,
      ...(payload.sector ? { sector: payload.sector } : {}),
      ...(payload.size ? { size: payload.size } : {}),
      ...(payload.state ? { state: payload.state } : {}),
      ...(payload.district ? { district: payload.district } : {}),
      ...(payload.website !== undefined ? { website: payload.website } : {}),
      ...(payload.description !== undefined ? { description: payload.description } : {}),
      ...(Array.isArray(payload.perks) ? { perks: payload.perks } : {}),
      ...(payload.logoUrl !== undefined ? { logoUrl: payload.logoUrl } : {}),
      ...(payload.logoInitials ? { logoInitials: payload.logoInitials } : {}),
      ...(payload.logoColor ? { logoColor: payload.logoColor } : {}),
      gstin,
      cin,
      pan,
      address,
      onboardingSubmitted: true,
      onboardingSubmittedAt: now,
      verificationStatus: 'pending',
      verificationNotes: '',
      verificationDocs: submittedDocs,
    };

    if (
      payload.officeLat !== undefined &&
      payload.officeLng !== undefined &&
      Number.isFinite(payload.officeLat) &&
      Number.isFinite(payload.officeLng)
    ) {
      patch.officeLat = payload.officeLat;
      patch.officeLng = payload.officeLng;
      patch.geoLocation = { type: 'Point', coordinates: [payload.officeLng, payload.officeLat] };
    }

    const updated = await this.updateCompany(id, patch, actor);

    eventBus.emitAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'SUBMIT_COMPANY_VERIFICATION',
      targetType: 'company',
      targetId: id,
      target: cleanName,
      afterSummary: `gstin=${gstin || 'n/a'}, docs=${submittedDocs.length}`,
    });

    const [companyRecipients, adminIds] = await Promise.all([
      notificationService.getCompanyRecipientIds(id, actor.id),
      notificationService.getAdminRecipientIds(['moderator', 'sales_manager']),
    ]);

    await Promise.allSettled([
      notificationService.notifyUsers({
        userIds: companyRecipients,
        eventKey: 'company.verification_submitted',
        category: 'system',
        type: 'system',
        soundCue: 'success',
        title: `Verification Submitted: ${cleanName}`,
        body: 'Your company profile & documents are now under Admin review. You will be notified once approved.',
        link: '/employer/pending-approval',
        email: {
          subject: `Verification Submitted: ${cleanName} — JobzNext`,
          heading: 'Company Verification Under Review',
          bodyHtml: `<p>Thank you! We received the company profile, tax registration details, and ${submittedDocs.length} verification document(s) for <strong>${cleanName}</strong>.</p><p>Our verification team will review and notify you via email once your Employer Portal is approved.</p>`,
          ctaLabel: 'View Application Status',
          ctaUrl: appUrl('/employer/pending-approval'),
        },
      }),
      adminIds.length > 0
        ? notificationService.notifyUsers({
            userIds: adminIds,
            eventKey: 'admin.company_verification_submitted',
            category: 'system',
            type: 'system',
            priority: 'high',
            soundCue: 'alert',
            title: `Ready for Review: ${cleanName}`,
            body: `${cleanName} submitted GSTIN/KYC details and ${submittedDocs.length} document(s) for approval.`,
            link: '/admin/verification',
            email: {
              subject: `[Admin Review] Employer Verification Submitted: ${cleanName}`,
              heading: 'Employer Awaiting Verification Approval',
              bodyHtml: `<p><strong>${cleanName}</strong> submitted their company details and ${submittedDocs.length} verification document(s).</p><p><strong>GSTIN:</strong> ${gstin || 'N/A'} · <strong>CIN:</strong> ${cin || 'N/A'} · <strong>PAN:</strong> ${pan || 'N/A'}</p>`,
              ctaLabel: 'Review & Approve in Admin',
              ctaUrl: appUrl('/admin/verification'),
            },
          })
        : Promise.resolve(),
    ]);

    return updated;
  },

  async listCompanyDocuments(companyId: string) {
    const company = await this.getById(companyId);
    const members = Array.isArray(company.teamMembers)
      ? (company.teamMembers as Record<string, unknown>[])
      : [];
    const memberIds = members.map((m) => String(m.userId || '')).filter(Boolean);
    const embeddedDocIds = Array.isArray(company.verificationDocs)
      ? (company.verificationDocs as Record<string, unknown>[])
          .map((d) => String(d.documentId || d.id || ''))
          .filter(Boolean)
      : [];

    const docs = await CandidateDocumentModel.find({
      $or: [
        { companyId },
        ...(embeddedDocIds.length > 0 ? [{ id: { $in: embeddedDocIds } }] : []),
        ...(memberIds.length > 0 ? [{ userId: { $in: memberIds }, category: 'identity' }] : []),
      ],
    })
      .select('-dataBase64')
      .sort({ uploadedAt: -1 })
      .lean();

    return docs.map((d) => clean(d as Record<string, unknown>));
  },
};

