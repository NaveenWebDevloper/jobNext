import { Router } from 'express';
import multer from 'multer';
import { resolveDesignTokens } from '../../../src/pages/seeker/profile/resumeDesignTokens';
import type { ResumeBuilderData } from '../../../src/types';
import { AppError } from '../../core/errors';
import { eventBus } from '../../core/events';
import { requireAuth } from '../../core/middleware/auth';
import { assertRecruiterPermission } from '../../core/middleware/companyAccess';
import { asyncHandler } from '../../core/middleware/validate';
import { fileStorage } from '../../core/storage';
import { ApplicationModel } from '../applications/application.model';
import { auditService } from '../audit/audit.service';
import { EmployerSubscriptionModel } from '../billing/billing.model';
import { CompanyModel } from '../companies/company.model';
import { emailTemplates } from '../notifications/emailTemplates';
import { notificationService } from '../notifications/notification.service';
import { CandidateViewLogModel } from '../recruiter/recruiter.model';
import { CandidateDocumentModel } from './candidateDocument.model';
import { UserModel } from './user.model';

export const resumeRouter = Router();

resumeRouter.get(
  '/public/:slug',
  asyncHandler(async (req, res) => {
    const slug = String(req.params.slug || '').trim();
    if (!slug) throw new AppError('Resume slug is required', 400, 'INVALID_SLUG');

    const user = await UserModel.findOne({
      resumes: { $elemMatch: { 'data.isPublic': true, 'data.publicSlug': slug } },
    })
      .select('name resumes')
      .lean();

    if (!user) throw new AppError('Public resume not found or sharing is disabled', 404, 'RESUME_NOT_FOUND');

    const resumes = Array.isArray((user as Record<string, unknown>).resumes)
      ? ((user as Record<string, unknown>).resumes as Record<string, unknown>[])
      : [];
    const match = resumes.find((r) => {
      const d = r.data as Record<string, unknown> | undefined;
      return d?.isPublic === true && d?.publicSlug === slug;
    });
    if (!match) throw new AppError('Public resume not found', 404, 'RESUME_NOT_FOUND');

    res.json({
      id: match.id,
      name: match.name,
      templateId: match.templateId || 'modern-blue',
      updatedAt: match.updatedAt,
      data: match.data,
    });
  })
);

const ALLOWED_RESUME_MIMES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const extOk = /\.(pdf|docx?|PDF|DOCX?)$/.test(file.originalname);
    if (ALLOWED_RESUME_MIMES.has(file.mimetype.toLowerCase()) || extOk) {
      cb(null, true);
    } else {
      cb(new AppError('Only PDF, DOC, and DOCX resume files are allowed.', 400, 'INVALID_FILE_TYPE'));
    }
  },
});

function validateMagicBytes(buffer: Buffer, mimeType: string, filename: string): boolean {
  if (buffer.length < 4) return false;
  const lower = filename.toLowerCase();
  if (mimeType === 'application/pdf' || lower.endsWith('.pdf')) {
    return buffer.subarray(0, 4).toString('ascii') === '%PDF';
  }
  if (lower.endsWith('.docx') || mimeType.includes('openxmlformats')) {
    // DOCX is a ZIP container starting with PK\x03\x04
    return buffer[0] === 0x50 && buffer[1] === 0x4b;
  }
  if (lower.endsWith('.doc') || mimeType === 'application/msword') {
    // Legacy OLE2 compound document header
    return buffer[0] === 0xd0 && buffer[1] === 0xcf && buffer[2] === 0x11 && buffer[3] === 0xe0;
  }
  return false;
}

resumeRouter.post(
  '/upload',
  requireAuth,
  upload.single('file'),
  asyncHandler(async (req, res) => {
    const file = req.file;
    if (!file) {
      throw new AppError('Please attach a PDF or DOCX resume file (field: file).', 400, 'FILE_REQUIRED');
    }

    if (!validateMagicBytes(file.buffer, file.mimetype, file.originalname)) {
      throw new AppError(
        'File signature does not match a valid PDF, DOC, or DOCX document.',
        400,
        'MALFORMED_FILE'
      );
    }

    const id = `res-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storageKey = `resumes/${req.auth!.userId}/${id}-${safeName}`;
    const stored = await fileStorage.uploadBuffer(storageKey, file.buffer, file.mimetype);

    const doc = await CandidateDocumentModel.create({
      id,
      userId: req.auth!.userId,
      name: file.originalname,
      category: 'resume',
      mimeType: file.mimetype,
      sizeKb: Math.max(1, Math.round(file.size / 1024)),
      storageProvider: stored.provider,
      storageKey: stored.storageKey,
      dataBase64: stored.dataBase64,
      verificationStatus: 'pending',
      sharedWithApplied: true,
      uploadedAt: new Date().toISOString(),
    });

    const isDefault = req.body?.isDefault === 'true' || req.body?.isDefault === true;
    const resumeEntry = {
      id,
      name: file.originalname,
      sizeKb: Math.max(1, Math.round(file.size / 1024)),
      uploadedAt: new Date().toISOString(),
      isDefault,
      mimeType: file.mimetype,
      documentId: id,
    };

    const user = await UserModel.findOne({ id: req.auth!.userId }).lean();
    const existingResumes = Array.isArray((user as Record<string, unknown> | null)?.resumes)
      ? ((user as Record<string, unknown>).resumes as Record<string, unknown>[])
      : [];
    const normalizedResumes = isDefault
      ? existingResumes.map((r) => ({ ...r, isDefault: false }))
      : existingResumes;

    await UserModel.updateOne(
      { id: req.auth!.userId },
      {
        $set: {
          resumes: [resumeEntry, ...normalizedResumes].slice(0, 10),
          'profile.updatedAt': new Date().toISOString(),
        },
      }
    );

    const obj = doc.toJSON() as Record<string, unknown>;
    delete obj.dataBase64;

    res.status(201).json({ document: obj, resume: resumeEntry });
  })
);

function escapeHtml(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function isDarkHex(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 < 140;
}

const GOOGLE_FONTS_LINK =
  'https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;600;700&family=Inter:wght@400;600;700&family=Lato:wght@400;700&family=Lora:wght@600;700&family=Noto+Sans+Telugu:wght@400;600;700&family=Playfair+Display:wght@600;700&family=Plus+Jakarta+Sans:wght@400;600;700;800&family=Poppins:wght@500;600;700&family=Source+Sans+3:wght@400;600;700&family=Space+Grotesk:wght@600;700&display=swap';

function renderBuilderResumeHtml(owner: Record<string, unknown>, entry: Record<string, unknown>): string {
  const d = (entry.data as Record<string, unknown>) || {};
  const p = (owner.profile as Record<string, unknown>) || {};
  const tokens = resolveDesignTokens(d as unknown as ResumeBuilderData, '#0052CC');
  const darkHeader = isDarkHex(tokens.headerBg);
  const headerText = darkHeader ? '#FFFFFF' : '#0F172A';
  const headerMuted = darkHeader ? 'rgba(255,255,255,0.82)' : '#475569';
  const headingTransform =
    d.headingCase === 'uppercase' ? 'uppercase' : d.headingCase === 'normal' ? 'none' : 'capitalize';
  const baseFontSize = d.fontScale === 'compact' ? '12px' : d.fontScale === 'relaxed' ? '14px' : '13px';

  const fullName = escapeHtml(d.fullName || owner.name || 'Candidate');
  const headline = escapeHtml(d.headline || p.headline || '');
  const email = escapeHtml(d.email || owner.email || '');
  const phone = escapeHtml(d.phone || owner.phone || '');
  const district = escapeHtml(d.district || p.currentDistrict || '');
  const linkedin = escapeHtml(d.linkedinUrl || '');
  const github = escapeHtml(d.githubUrl || '');
  const portfolio = escapeHtml(d.portfolioUrl || '');
  const summary = escapeHtml(d.summary || '');
  const photoUrl = d.showPhoto !== false && typeof d.photoUrl === 'string' && d.photoUrl ? d.photoUrl : '';
  const photoRadius = d.photoShape === 'square' ? '4px' : d.photoShape === 'rounded' ? '14px' : '999px';

  const skills = Array.isArray(d.skills)
    ? d.skills
    : Array.isArray(p.skills)
      ? p.skills.map((s) => (typeof s === 'string' ? s : String((s as Record<string, unknown>).name || '')))
      : [];
  const exps = Array.isArray(d.experience)
    ? (d.experience as Record<string, unknown>[])
    : Array.isArray(d.workExperience)
      ? (d.workExperience as Record<string, unknown>[])
      : [];
  const edus = Array.isArray(d.education)
    ? (d.education as Record<string, unknown>[])
    : Array.isArray(d.educationList)
      ? (d.educationList as Record<string, unknown>[])
      : [];
  const projects = Array.isArray(d.projects) ? (d.projects as Record<string, unknown>[]) : [];
  const certs = Array.isArray(d.certifications) ? (d.certifications as Record<string, unknown>[]) : [];
  const languages = Array.isArray(d.languages) ? (d.languages as string[]) : [];

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${fullName} — Resume</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="${GOOGLE_FONTS_LINK}" rel="stylesheet" />
  <style>
    * { box-sizing: border-box; }
    body { font-family: ${tokens.font.bodyFont}; font-size: ${baseFontSize}; color: #0f172a; margin: 0; padding: 24px; background: #f1f5f9; }
    .toolbar { max-width: 820px; margin: 0 auto 16px; display: flex; justify-content: space-between; align-items: center; gap: 8px; }
    .badge { font-size: 12px; color: #475569; font-weight: 600; }
    .btn { background: ${tokens.primary}; color: #fff; border: 0; padding: 9px 18px; border-radius: 8px; font-weight: 600; cursor: pointer; font-size: 13px; }
    .sheet { max-width: 820px; margin: 0 auto; background: #fff; border: 1px solid #e2e8f0; border-radius: 14px; overflow: hidden; box-shadow: 0 4px 20px rgba(15,23,42,0.06); }
    .header { background: ${tokens.headerBg}; color: ${headerText}; padding: 28px 36px; display: flex; align-items: center; gap: 20px; border-bottom: 3px solid ${tokens.primary}; }
    .avatar { width: 76px; height: 76px; object-fit: cover; border-radius: ${photoRadius}; border: 3px solid ${tokens.primary}; flex-shrink: 0; background: #fff; }
    h1 { font-family: ${tokens.font.headingFont}; margin: 0; font-size: 26px; font-weight: 800; letter-spacing: -0.02em; }
    .sub { color: ${headerMuted}; margin-top: 4px; font-size: 14px; font-weight: 600; }
    .meta { color: ${headerMuted}; margin-top: 8px; font-size: 12px; }
    .body { padding: 28px 36px; }
    h2 { font-family: ${tokens.font.headingFont}; font-size: 13px; text-transform: ${headingTransform}; letter-spacing: 0.06em; color: ${tokens.primary}; background: ${tokens.bandBg}; padding: 6px 12px; border-left: 3px solid ${tokens.primary}; border-radius: 4px; margin: 20px 0 10px; }
    h2:first-child { margin-top: 0; }
    p, li { line-height: 1.6; margin: 0 0 8px; }
    .item { margin-bottom: 12px; }
    .item-title { font-weight: 700; color: #0f172a; }
    .item-sub { font-size: 12px; color: #475569; margin-bottom: 4px; }
    .chips { display: flex; flex-wrap: wrap; gap: 6px; }
    .chip { background: ${tokens.sidebarBg}; border: 1px solid #e2e8f0; color: #0f172a; padding: 4px 11px; border-radius: 999px; font-size: 12px; font-weight: 500; }
    @media print { body { background: #fff; padding: 0; } .toolbar { display: none; } .sheet { border: 0; border-radius: 0; box-shadow: none; } }
  </style>
</head>
<body>
  <div class="toolbar">
    <span class="badge">Theme: ${escapeHtml(tokens.theme?.name || 'Custom')} · Font: ${escapeHtml(tokens.font.name)}</span>
    <button class="btn" onclick="window.print()">Print / Save as PDF</button>
  </div>
  <div class="sheet">
    <div class="header">
      ${photoUrl ? `<img class="avatar" src="${escapeHtml(photoUrl)}" alt="${fullName}" />` : ''}
      <div>
        <h1>${fullName}</h1>
        ${headline ? `<div class="sub">${headline}</div>` : ''}
        <div class="meta">${[district, email, phone, linkedin, github, portfolio].filter(Boolean).join(' · ')}</div>
      </div>
    </div>
    <div class="body">
      ${summary ? `<h2>Professional Summary</h2><p>${summary}</p>` : ''}
      ${exps.length ? `<h2>Work Experience</h2>${exps.map((e) => `<div class="item"><div class="item-title">${escapeHtml(e.role || e.designation || '')}${e.company || e.companyName ? ` — ${escapeHtml(e.company || e.companyName)}` : ''}</div>${e.duration ? `<div class="item-sub">${escapeHtml(e.duration)}</div>` : ''}<p>${escapeHtml(e.details || e.responsibilities || '').replace(/\n/g, '<br/>')}</p></div>`).join('')}` : ''}
      ${edus.length ? `<h2>Education</h2>${edus.map((e) => `<div class="item"><div class="item-title">${escapeHtml(e.degree || e.qualification || '')}${e.institution ? ` — ${escapeHtml(e.institution)}` : ''}</div><div class="item-sub">${[e.year ? escapeHtml(e.year) : '', e.score ? escapeHtml(e.score) : ''].filter(Boolean).join(' · ')}</div></div>`).join('')}` : ''}
      ${projects.length ? `<h2>Projects</h2>${projects.map((pr) => `<div class="item"><div class="item-title">${escapeHtml(pr.title || '')}</div>${Array.isArray(pr.technologies) && pr.technologies.length ? `<div class="item-sub">${escapeHtml(pr.technologies.join(', '))}</div>` : ''}<p>${escapeHtml(pr.details || '')}</p></div>`).join('')}` : ''}
      ${certs.length ? `<h2>Certifications</h2>${certs.map((c) => `<div class="item"><div class="item-title">${escapeHtml(c.name || '')}</div><div class="item-sub">${[c.issuer ? escapeHtml(c.issuer) : '', c.year ? escapeHtml(c.year) : ''].filter(Boolean).join(' · ')}</div></div>`).join('')}` : ''}
      ${skills.length ? `<h2>Skills</h2><div class="chips">${skills.map((s) => `<span class="chip">${escapeHtml(s)}</span>`).join('')}</div>` : ''}
      ${languages.length ? `<h2>Languages</h2><p>${languages.map((l) => escapeHtml(l)).join(', ')}</p>` : ''}
    </div>
  </div>
</body>
</html>`;
}

resumeRouter.get(
  '/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const resumeId = String(req.params.id);
    let doc = await CandidateDocumentModel.findOne({ id: resumeId })
      .select('+dataBase64')
      .lean();

    let builderOwner: Record<string, unknown> | null = null;
    let builderEntry: Record<string, unknown> | null = null;

    if (!doc) {
      const ownerUser = await UserModel.findOne({
        $or: [{ 'resumes.id': resumeId }, { 'resumes.documentId': resumeId }],
      }).lean();
      if (!ownerUser) throw new AppError('Resume not found', 404, 'RESUME_NOT_FOUND');
      builderOwner = ownerUser as Record<string, unknown>;
      const resumes = Array.isArray(builderOwner.resumes) ? (builderOwner.resumes as Record<string, unknown>[]) : [];
      builderEntry =
        resumes.find((r) => String(r.id) === resumeId || String(r.documentId) === resumeId) || null;
      if (!builderEntry) throw new AppError('Resume not found', 404, 'RESUME_NOT_FOUND');

      if (builderEntry.documentId) {
        doc = await CandidateDocumentModel.findOne({ id: String(builderEntry.documentId) })
          .select('+dataBase64')
          .lean();
      }
    }

    const d = (doc || {}) as Record<string, unknown>;
    const ownerId = doc ? String(d.userId) : String(builderOwner!.id);
    const resumeName = doc ? String(d.name || 'resume.pdf') : String(builderEntry?.name || 'Resume');
    const requester = req.auth!;

    if (requester.userId !== ownerId && requester.role !== 'admin') {
      if (!['employer', 'agency', 'recruiter'].includes(requester.role)) {
        throw new AppError('Not authorized to download this resume', 403, 'FORBIDDEN');
      }

      const companyCtx = await assertRecruiterPermission(req, 'canDownloadResumes');
      const companyId = companyCtx.companyId;
      const company = companyCtx.company;
      const companyVerified = company.verificationStatus === 'approved';
      if (!companyVerified) {
        throw new AppError(
          'Your company must be verified by Admin before downloading candidate resumes.',
          403,
          'COMPANY_UNVERIFIED'
        );
      }

      const [candidateUser, hasApplied] = await Promise.all([
        UserModel.findOne({ id: ownerId }).select('id profile').lean(),
        companyId
          ? ApplicationModel.findOne({ seekerId: ownerId, companyId }).select('id').lean()
          : null,
      ]);

      const candProfile = ((candidateUser as Record<string, unknown> | null)?.profile as Record<string, unknown>) || {};
      const privacySettings = (candProfile.privacySettings as Record<string, unknown>) || {};
      const privacyMode = candProfile.privacyMode || privacySettings.profileVisibility || 'all';
      if (privacyMode === 'hidden' || privacySettings.showResume === false) {
        throw new AppError('Candidate has restricted resume downloads.', 403, 'RESUME_PRIVATE');
      }

      if (privacyMode === 'applied_only' && companyId && !hasApplied) {
        throw new AppError(
          'Candidate only shares their resume with companies they have applied to.',
          403,
          'APPLIED_ONLY_RESTRICTION'
        );
      }

      // Active job applicants are free; Resdex downloads consume 1 credit once per candidate per company (when paidPlans enabled)
      if (companyId) {
        const paidPlansEnabled = await auditService.isPaidPlansEnabled();
        if (paidPlansEnabled && !hasApplied) {
          const alreadyUnlocked = await CandidateViewLogModel.findOne({
            companyId,
            candidateId: ownerId,
            action: 'resume_download',
          })
            .select('id')
            .lean();

          if (!alreadyUnlocked) {
            const nowIso = new Date().toISOString();
            const claimedSub = await EmployerSubscriptionModel.findOneAndUpdate(
              {
                companyId,
                status: 'active',
                creditsRemaining: { $gt: 0 },
                $or: [{ endsAt: { $exists: false } }, { endsAt: { $gt: nowIso } }],
              },
              { $inc: { creditsRemaining: -1 } },
              { sort: { createdAt: -1 }, new: true }
            ).lean();

            if (claimedSub) {
              await CompanyModel.updateOne(
                { id: companyId, jobCreditsRemaining: { $gt: 0 } },
                { $inc: { jobCreditsRemaining: -1 } }
              );
            } else {
              const activeSubExists = await EmployerSubscriptionModel.findOne({
                companyId,
                status: 'active',
              })
                .select('id')
                .lean();
              if (activeSubExists) {
                throw new AppError(
                  'No resume unlock credits remaining. Upgrade your plan in Plans & Billing.',
                  402,
                  'INSUFFICIENT_CREDITS'
                );
              }
              const claimedComp = await CompanyModel.findOneAndUpdate(
                { id: companyId, jobCreditsRemaining: { $gt: 0 } },
                { $inc: { jobCreditsRemaining: -1 } },
                { new: true }
              ).lean();
              if (!claimedComp) {
                throw new AppError(
                  'No resume unlock credits remaining. Purchase a plan in Plans & Billing.',
                  402,
                  'INSUFFICIENT_CREDITS'
                );
              }
            }
          }
        }

        await CandidateViewLogModel.create({
          id: `view-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          companyId,
          recruiterUserId: requester.userId,
          candidateId: ownerId,
          action: 'resume_download',
          viewedAt: new Date().toISOString(),
        });

        const compName = String((company as Record<string, unknown> | null)?.name || 'An employer');
        await notificationService.notifyUsers({
          userIds: [ownerId],
          eventKey: 'profile.resume_downloaded',
          category: 'profileViews',
          type: 'system',
          soundCue: 'success',
          title: `${compName} downloaded your resume`,
          body: `Recruiter from ${compName} downloaded "${resumeName}".`,
          link: '/dashboard',
          dedupeKey: `resume_dl_${companyId}_${ownerId}`,
          dedupeWindowMs: 24 * 60 * 60 * 1000,
          emailDedupeWindowMs: 24 * 60 * 60 * 1000,
          email: (cand) =>
            emailTemplates.profileActivity(
              String(cand.name || 'Candidate'),
              compName,
              `downloaded your resume (${resumeName})`
            ),
        });
      }

      eventBus.emitAudit({
        actorId: requester.userId,
        actorEmail: requester.email,
        actorRole: requester.role,
        action: 'DOWNLOAD_CANDIDATE_RESUME',
        targetType: 'resume',
        targetId: resumeId,
        target: `${resumeName} (candidate ${ownerId})`,
      });
    }

    if (!doc && builderOwner && builderEntry) {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'private, max-age=60');
      res.send(renderBuilderResumeHtml(builderOwner, builderEntry));
      return;
    }

    const buf = await fileStorage.readBuffer({
      storageProvider: d.storageProvider as string | undefined,
      storageKey: d.storageKey as string | undefined,
      dataBase64: d.dataBase64 as string | undefined,
    });
    res.setHeader('Content-Type', String(d.mimeType || 'application/pdf'));
    res.setHeader('Cache-Control', 'private, max-age=60');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${resumeName.replace(/"/g, '')}"`
    );
    res.send(buf);
  })
);

resumeRouter.delete(
  '/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const resumeId = String(req.params.id);
    const doc = await CandidateDocumentModel.findOneAndDelete({
      id: resumeId,
      userId: req.auth!.userId,
    }).lean();

    if (doc) {
      const d = doc as Record<string, unknown>;
      await fileStorage.deleteFile({
        storageProvider: d.storageProvider as string | undefined,
        storageKey: d.storageKey as string | undefined,
      });
    }

    const userUpdate = await UserModel.updateOne(
      { id: req.auth!.userId },
      { $pull: { resumes: { $or: [{ id: resumeId }, { documentId: resumeId }] } } }
    );

    if (!doc && userUpdate.modifiedCount === 0) {
      throw new AppError('Resume not found', 404, 'RESUME_NOT_FOUND');
    }

    res.json({ ok: true });
  })
);

