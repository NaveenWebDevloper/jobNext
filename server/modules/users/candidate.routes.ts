import crypto from 'crypto';
import { Router } from 'express';
import { z } from 'zod';
import { env } from '../../core/env';
import { AppError } from '../../core/errors';
import { requireAuth } from '../../core/middleware/auth';
import { asyncHandler, validateBody } from '../../core/middleware/validate';
import { fileStorage } from '../../core/storage';
import { notificationService } from '../notifications/notification.service';
import { CandidateDocumentModel } from './candidateDocument.model';
import { performanceService } from './performance.service';
import { UserModel } from './user.model';
import { userService } from './user.service';

export const candidateRouter = Router();

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'image/jpeg',
  'image/jpg',
  'image/png',
]);
const MAX_DOC_BYTES = 5 * 1024 * 1024; // 5 MB

function signDocumentToken(docId: string, userId: string, expiresAtMs: number): string {
  const payload = `${docId}.${userId}.${expiresAtMs}`;
  const sig = crypto
    .createHmac('sha256', env.JWT_SECRET)
    .update(payload)
    .digest('hex');
  return Buffer.from(`${payload}.${sig}`).toString('base64url');
}

function verifyDocumentToken(token: string): { docId: string; userId: string } {
  let decoded = '';
  try {
    decoded = Buffer.from(token, 'base64url').toString('utf8');
  } catch {
    throw new AppError('Invalid download token', 403, 'INVALID_TOKEN');
  }
  const parts = decoded.split('.');
  if (parts.length !== 4) {
    throw new AppError('Malformed download token', 403, 'INVALID_TOKEN');
  }
  const [docId, userId, expStr, sig] = parts;
  const expiresAtMs = Number(expStr);
  if (!Number.isFinite(expiresAtMs) || Date.now() > expiresAtMs) {
    throw new AppError('Signed download URL has expired', 403, 'TOKEN_EXPIRED');
  }
  const expectedSig = crypto
    .createHmac('sha256', env.JWT_SECRET)
    .update(`${docId}.${userId}.${expStr}`)
    .digest('hex');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    throw new AppError('Invalid download signature', 403, 'INVALID_SIGNATURE');
  }
  return { docId, userId };
}

function validateVaultMagicBytes(buffer: Buffer, mimeType: string): boolean {
  if (buffer.byteLength < 4) return false;
  if (mimeType === 'application/pdf') {
    return buffer.subarray(0, 4).toString('ascii') === '%PDF';
  }
  if (mimeType === 'image/png') {
    return buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
  }
  if (mimeType === 'image/jpeg' || mimeType === 'image/jpg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
    return buffer[0] === 0x50 && buffer[1] === 0x4b;
  }
  if (mimeType === 'application/msword') {
    return buffer[0] === 0xd0 && buffer[1] === 0xcf && buffer[2] === 0x11 && buffer[3] === 0xe0;
  }
  return false;
}

// Get full candidate profile + documents metadata
candidateRouter.get(
  '/profile',
  requireAuth,
  asyncHandler(async (req, res) => {
    const [user, docs] = await Promise.all([
      userService.findById(req.auth!.userId),
      CandidateDocumentModel.find({ userId: req.auth!.userId })
        .sort({ uploadedAt: -1 })
        .lean(),
    ]);
    if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    res.json({
      user,
      documents: docs.map(({ _id, __v, dataBase64, ...rest }) => rest),
    });
  })
);

const sectionPatchSchema = z.object({
  userFields: z
    .object({
      name: z.string().min(2).max(100).optional(),
      phone: z.string().max(30).optional(),
    })
    .optional(),
  profilePatch: z.record(z.string(), z.unknown()),
});

// Update any candidate profile section safely with atomic dotted $set & updatedAt stamp
candidateRouter.patch(
  '/profile/section',
  requireAuth,
  validateBody(sectionPatchSchema),
  asyncHandler(async (req, res) => {
    const userId = req.auth!.userId;
    const { userFields, profilePatch } = req.body as z.infer<typeof sectionPatchSchema>;

    const setObj: Record<string, unknown> = {
      'profile.updatedAt': new Date().toISOString(),
    };
    for (const [key, value] of Object.entries(profilePatch)) {
      if (!key || key.startsWith('$') || key.includes('.')) {
        throw new AppError(`Invalid profile field key: ${key}`, 400, 'VALIDATION_ERROR');
      }
      setObj[`profile.${key}`] = value;
    }
    if (userFields?.name) setObj.name = userFields.name.trim();
    if (userFields?.phone !== undefined) setObj.phone = userFields.phone.trim();

    const updated = await UserModel.findOneAndUpdate(
      { id: userId },
      { $set: setObj },
      { new: true }
    )
      .select('-passwordHash -sessions')
      .lean();
    if (!updated) throw new AppError('User not found', 404, 'USER_NOT_FOUND');

    const { _id, __v, passwordHash, ...cleanUser } = updated as Record<string, unknown>;
    res.json(cleanUser);
  })
);

// Save / update candidate resumes array (create, duplicate, rename, delete, versions)
const resumesSchema = z.object({
  resumes: z.array(z.record(z.string(), z.unknown())).max(10),
});

candidateRouter.put(
  '/resumes',
  requireAuth,
  validateBody(resumesSchema),
  asyncHandler(async (req, res) => {
    const updated = await UserModel.findOneAndUpdate(
      { id: req.auth!.userId },
      {
        $set: {
          resumes: req.body.resumes,
          'profile.updatedAt': new Date().toISOString(),
        },
      },
      { new: true }
    ).lean();
    if (!updated) throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    const { _id, __v, passwordHash, ...cleanUser } = updated as Record<string, unknown>;
    res.json(cleanUser);
  })
);

// Document Vault: list metadata
candidateRouter.get(
  '/documents',
  requireAuth,
  asyncHandler(async (req, res) => {
    const docs = await CandidateDocumentModel.find({ userId: req.auth!.userId })
      .sort({ uploadedAt: -1 })
      .lean();
    res.json(docs.map(({ _id, __v, dataBase64, ...rest }) => rest));
  })
);

// Document Vault: upload PDF, JPG, or PNG (base64 validated)
const uploadDocSchema = z.object({
  name: z.string().min(1).max(160),
  category: z.enum([
    'identity',
    'education',
    'employment',
    'certification',
    'licence',
    'resume',
    'other',
  ]),
  mimeType: z.string(),
  dataBase64: z.string().min(10),
  expiryDate: z.string().optional(),
  sharedWithApplied: z.boolean().optional(),
  companyId: z.string().optional(),
  docType: z.string().optional(),
});

candidateRouter.post(
  '/documents',
  requireAuth,
  validateBody(uploadDocSchema),
  asyncHandler(async (req, res) => {
    const { name, category, mimeType, dataBase64, expiryDate, sharedWithApplied, companyId, docType } =
      req.body as z.infer<typeof uploadDocSchema>;

    if (!ALLOWED_MIME_TYPES.has(mimeType.toLowerCase())) {
      throw new AppError(
        'Unsupported file type. Only PDF, DOC, DOCX, JPG, and PNG files are allowed.',
        400,
        'UNSUPPORTED_FILE_TYPE'
      );
    }

    const rawBase64 = dataBase64.includes(',') ? dataBase64.split(',')[1] : dataBase64;
    const buffer = Buffer.from(rawBase64, 'base64');
    if (buffer.byteLength > MAX_DOC_BYTES) {
      throw new AppError('File exceeds maximum 5 MB limit.', 400, 'FILE_TOO_LARGE');
    }
    if (!validateVaultMagicBytes(buffer, mimeType.toLowerCase())) {
      throw new AppError(
        'Uploaded file content does not match its declared PDF, DOC/DOCX, JPG, or PNG format.',
        400,
        'INVALID_FILE_SIGNATURE'
      );
    }

    const id = `doc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const safeName = name.trim().replace(/[^a-zA-Z0-9._-]/g, '_');
    const stored = await fileStorage.uploadBuffer(
      `documents/${req.auth!.userId}/${id}-${safeName}`,
      buffer,
      mimeType.toLowerCase()
    );

    const uploadedAt = new Date().toISOString();
    const created = await CandidateDocumentModel.create({
      id,
      userId: req.auth!.userId,
      ...(companyId ? { companyId } : {}),
      ...(docType ? { docType } : {}),
      name: name.trim(),
      category,
      mimeType: mimeType.toLowerCase(),
      sizeKb: Math.max(1, Math.round(buffer.byteLength / 1024)),
      storageProvider: stored.provider,
      storageKey: stored.storageKey,
      dataBase64: stored.dataBase64,
      expiryDate: expiryDate || undefined,
      verificationStatus: 'pending',
      sharedWithApplied: Boolean(sharedWithApplied),
      uploadedAt,
    });

    if (category === 'resume') {
      const resumeEntry = {
        id,
        name: name.trim(),
        sizeKb: Math.max(1, Math.round(buffer.byteLength / 1024)),
        uploadedAt,
        isDefault: false,
        mimeType: mimeType.toLowerCase(),
        documentId: id,
      };
      await UserModel.updateOne(
        { id: req.auth!.userId },
        {
          $push: { resumes: { $each: [resumeEntry], $position: 0, $slice: 10 } },
          $set: { 'profile.updatedAt': uploadedAt },
        }
      );
    }

    const adminIds = await notificationService.getAdminRecipientIds(['moderator', 'support_agent']);
    if (adminIds.length > 0) {
      await notificationService.notifyUsers({
        userIds: adminIds,
        eventKey: 'admin.document_uploaded',
        category: 'system',
        type: 'system',
        title: `New Document Pending Verification`,
        body: `${name.trim()} (${category}) uploaded for review.`,
        link: '/admin/candidates',
      });
    }

    const obj = created.toJSON() as Record<string, unknown>;
    delete obj.dataBase64;
    res.status(201).json(obj);
  })
);

// Document Vault: rename, update category/expiry/sharing permissions
candidateRouter.patch(
  '/documents/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const patch: Record<string, unknown> = {};
    if (typeof req.body?.name === 'string' && req.body.name.trim()) {
      patch.name = req.body.name.trim();
    }
    if (typeof req.body?.category === 'string') patch.category = req.body.category;
    if (typeof req.body?.expiryDate === 'string') patch.expiryDate = req.body.expiryDate || undefined;
    if (typeof req.body?.sharedWithApplied === 'boolean') {
      patch.sharedWithApplied = req.body.sharedWithApplied;
    }

    const updated = await CandidateDocumentModel.findOneAndUpdate(
      { id: String(req.params.id), userId: req.auth!.userId },
      { $set: patch },
      { new: true }
    ).lean();
    if (!updated) throw new AppError('Document not found', 404, 'DOCUMENT_NOT_FOUND');

    const { _id, __v, dataBase64, ...rest } = updated as Record<string, unknown>;
    res.json(rest);
  })
);

// Document Vault: delete
candidateRouter.delete(
  '/documents/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const deleted = await CandidateDocumentModel.findOneAndDelete({
      id: String(req.params.id),
      userId: req.auth!.userId,
    }).lean();
    if (!deleted) throw new AppError('Document not found', 404, 'DOCUMENT_NOT_FOUND');
    const delObj = deleted as Record<string, unknown>;
    await fileStorage.deleteFile({
      storageProvider: delObj.storageProvider as string | undefined,
      storageKey: delObj.storageKey as string | undefined,
    });
    if (delObj.category === 'resume') {
      const targetId = String(delObj.id);
      await UserModel.updateOne(
        { id: req.auth!.userId },
        { $pull: { resumes: { $or: [{ id: targetId }, { documentId: targetId }] } } }
      );
    }
    res.json({ ok: true });
  })
);

// Document Vault: generate short-lived (5-minute) HMAC-signed URL
candidateRouter.get(
  '/documents/:id/signed-url',
  requireAuth,
  asyncHandler(async (req, res) => {
    const query =
      req.auth!.role === 'admin'
        ? { id: String(req.params.id) }
        : { id: String(req.params.id), userId: req.auth!.userId };
    const doc = await CandidateDocumentModel.findOne(query).lean();
    if (!doc) throw new AppError('Document not found', 404, 'DOCUMENT_NOT_FOUND');

    const d = doc as Record<string, unknown>;
    const expiresAtMs = Date.now() + 5 * 60 * 1000;
    const token = signDocumentToken(String(d.id), String(d.userId), expiresAtMs);
    res.json({
      url: `/api/v1/candidate/documents/download?token=${encodeURIComponent(token)}`,
      expiresAt: new Date(expiresAtMs).toISOString(),
    });
  })
);

// Document Vault: download or preview using verified signed token
candidateRouter.get(
  '/documents/download',
  asyncHandler(async (req, res) => {
    const token = String(req.query.token || '');
    if (!token) throw new AppError('Missing download token', 400, 'MISSING_TOKEN');
    const { docId, userId } = verifyDocumentToken(token);

    const doc = await CandidateDocumentModel.findOne({ id: docId, userId })
      .select('+dataBase64')
      .lean();
    if (!doc) throw new AppError('Document not found', 404, 'DOCUMENT_NOT_FOUND');

    const d = doc as Record<string, unknown>;
    const buf = await fileStorage.readBuffer({
      storageProvider: d.storageProvider as string | undefined,
      storageKey: d.storageKey as string | undefined,
      dataBase64: d.dataBase64 as string | undefined,
    });
    res.setHeader('Content-Type', String(d.mimeType || 'application/octet-stream'));
    res.setHeader('Cache-Control', 'private, max-age=60');
    const disposition = req.query.download === '1' ? 'attachment' : 'inline';
    res.setHeader(
      'Content-Disposition',
      `${disposition}; filename="${String(d.name || 'document').replace(/"/g, '')}"`
    );
    res.send(buf);
  })
);

candidateRouter.get(
  '/performance',
  requireAuth,
  asyncHandler(async (req, res) => {
    const days = req.query.days ? Number(req.query.days) : 7;
    res.json(await performanceService.getPerformance(req.auth!.userId, days));
  })
);

candidateRouter.post(
  '/performance/refresh-profile',
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json(await performanceService.refreshProfileFreshness(req.auth!.userId));
  })
);

candidateRouter.post(
  '/performance/share-interest',
  requireAuth,
  asyncHandler(async (req, res) => {
    const jobId = String(req.body?.jobId || '').trim();
    if (!jobId) throw new AppError('jobId is required', 400, 'VALIDATION_ERROR');
    res.json(await performanceService.shareInterest(req.auth!.userId, jobId));
  })
);

