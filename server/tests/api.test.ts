process.env.SMTP_DISABLE_OUTBOUND = 'true';
import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, test } from 'node:test';
import mongoose from 'mongoose';
import { app } from '../app';
import { closeDb, connectDb, getDbPoolDiagnostics } from '../core/db';
import { seedIfEmpty } from '../core/seed';
import { openApiSpec } from '../docs/openapi';
import { ApplicationModel, JobAlertModel } from '../modules/applications/application.model';
import { OtpCodeModel, RefreshTokenModel } from '../modules/auth/refreshToken.model';
import { AuditLogModel } from '../modules/audit/audit.model';
import { EmployerSubscriptionModel, SubscriptionPlanModel, TransactionModel } from '../modules/billing/billing.model';
import { PromoBannerModel } from '../modules/cms/cms.model';
import { InterviewModel } from '../modules/interviews/interview.model';
import { JobModel } from '../modules/jobs/job.model';
import { MessageThreadModel, NotificationModel } from '../modules/messaging/messaging.model';
import { EmailLogModel } from '../modules/notifications/emailLog.model';
import { CompanyModel } from '../modules/companies/company.model';
import { RecruiterFolderModel, CandidateViewLogModel } from '../modules/recruiter/recruiter.model';
import { SupportTicketModel } from '../modules/support/support.model';
import { CandidateDocumentModel } from '../modules/users/candidateDocument.model';
import { UserModel } from '../modules/users/user.model';

let server: http.Server;
let baseUrl = '';

const cleanupIds = {
  userEmails: [] as string[],
  userIds: [] as string[],
  jobIds: [] as string[],
  appIds: [] as string[],
  alertIds: [] as string[],
  interviewIds: [] as string[],
  docIds: [] as string[],
  folderIds: [] as string[],
  planIds: [] as string[],
  txnOrderIds: [] as string[],
  bannerIds: [] as string[],
  ticketIds: [] as string[],
  companyIds: [] as string[],
};

async function api(
  path: string,
  opts: { method?: string; token?: string; body?: unknown; form?: FormData; headers?: Record<string, string> } = {}
) {
  const headers: Record<string, string> = { ...(opts.headers || {}) };
  if (opts.token) headers.Authorization = `Bearer ${opts.token}`;
  let body: BodyInit | undefined;
  if (opts.form) {
    body = opts.form;
  } else if (opts.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(opts.body);
  }
  const res = await fetch(`${baseUrl}${path}`, {
    method: opts.method || 'GET',
    headers,
    body,
  });
  const ct = res.headers.get('content-type') || '';
  const data = ct.includes('application/json') ? await res.json() : await res.text();
  return { status: res.status, headers: res.headers, data };
}

let cachedTestSeeker: { user: { id: string; resumes?: { id: string }[] }; token: string } | null = null;
let cachedTestEmployer: { user: { id: string; companyId: string }; token: string } | null = null;

async function testActorLogin(role: 'jobseeker' | 'employer' | 'admin', adminSubRole = 'super_admin') {
  if (role === 'admin') {
    return api('/api/v1/auth/demo-login', {
      method: 'POST',
      body: { role: 'admin', adminSubRole },
    });
  }
  if (role === 'jobseeker') {
    if (!cachedTestSeeker) {
      const email = `ephem.seeker.${Date.now()}@jobznext.test`;
      cleanupIds.userEmails.push(email);
      const reg = await api('/api/v1/auth/register', {
        method: 'POST',
        body: {
          name: 'Ephemeral Test Seeker',
          email,
          phone: '+919988776655',
          password: 'Password@123',
          role: 'jobseeker',
        },
      });
      const regData = reg.data as { user: { id: string }; token: string };
      cleanupIds.userIds.push(regData.user.id);
      await api('/api/v1/candidate/profile/section', {
        method: 'PATCH',
        token: regData.token,
        body: {
          profilePatch: {
            headline: 'React & TypeScript Full Stack Developer',
            currentDistrict: 'Hyderabad',
            languages: ['Telugu', 'English'],
            skills: [
              { name: 'React', level: 'intermediate', verified: false },
              { name: 'TypeScript', level: 'intermediate', verified: false },
              { name: 'Telugu', level: 'expert', verified: false },
            ],
          },
        },
      });
      const resSave = await api('/api/v1/resumes/save', {
        method: 'POST',
        token: regData.token,
        body: {
          name: 'Ephemeral_CV.pdf',
          templateId: 'modern-blue',
          isDefault: true,
          data: {
            fullName: 'Ephemeral Test Seeker',
            email,
            phone: '+919988776655',
            headline: 'React & TypeScript Developer',
            skills: ['React', 'TypeScript'],
          },
        },
      });
      const savedResume = (resSave.data as { id?: string }) || {};
      cachedTestSeeker = {
        user: { id: regData.user.id, resumes: savedResume.id ? [{ id: savedResume.id }] : [] },
        token: regData.token,
      };
    }
    return { status: 200, headers: new Headers(), data: cachedTestSeeker };
  }
  if (!cachedTestEmployer) {
    const email = `ephem.employer.${Date.now()}@jobznext.test`;
    cleanupIds.userEmails.push(email);
    const reg = await api('/api/v1/auth/register', {
      method: 'POST',
      body: {
        name: 'Ephemeral Test Employer',
        email,
        password: 'Password@123',
        role: 'employer',
        companyName: 'Ephemeral Test Tech Pvt Ltd',
      },
    });
    const regData = reg.data as { user: { id: string; companyId: string }; token: string };
    cleanupIds.userIds.push(regData.user.id);
    if (regData.user.companyId) cleanupIds.companyIds.push(regData.user.companyId);
    cachedTestEmployer = regData;
  }
  return { status: 200, headers: new Headers(), data: cachedTestEmployer };
}

before(async () => {
  await connectDb();
  await seedIfEmpty();
  server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;
  baseUrl = `http://127.0.0.1:${port}`;
});

after(async () => {
  await Promise.allSettled([
    cleanupIds.userEmails.length ? UserModel.deleteMany({ email: { $in: cleanupIds.userEmails } }) : Promise.resolve(),
    cleanupIds.userIds.length ? RefreshTokenModel.deleteMany({ userId: { $in: cleanupIds.userIds } }) : Promise.resolve(),
    cleanupIds.userIds.length ? NotificationModel.deleteMany({ userId: { $in: cleanupIds.userIds } }) : Promise.resolve(),
    cleanupIds.userIds.length ? EmailLogModel.deleteMany({ userId: { $in: cleanupIds.userIds } }) : Promise.resolve(),
    cleanupIds.companyIds.length ? CompanyModel.deleteMany({ id: { $in: cleanupIds.companyIds } }) : Promise.resolve(),
    cleanupIds.jobIds.length ? JobModel.deleteMany({ id: { $in: cleanupIds.jobIds } }) : Promise.resolve(),
    cleanupIds.appIds.length ? ApplicationModel.deleteMany({ id: { $in: cleanupIds.appIds } }) : Promise.resolve(),
    cleanupIds.alertIds.length ? JobAlertModel.deleteMany({ id: { $in: cleanupIds.alertIds } }) : Promise.resolve(),
    cleanupIds.interviewIds.length ? InterviewModel.deleteMany({ id: { $in: cleanupIds.interviewIds } }) : Promise.resolve(),
    cleanupIds.docIds.length ? CandidateDocumentModel.deleteMany({ id: { $in: cleanupIds.docIds } }) : Promise.resolve(),
    cleanupIds.folderIds.length ? RecruiterFolderModel.deleteMany({ id: { $in: cleanupIds.folderIds } }) : Promise.resolve(),
    cleanupIds.planIds.length ? SubscriptionPlanModel.deleteMany({ id: { $in: cleanupIds.planIds } }) : Promise.resolve(),
    cleanupIds.txnOrderIds.length ? TransactionModel.deleteMany({ razorpayOrderId: { $in: cleanupIds.txnOrderIds } }) : Promise.resolve(),
    cleanupIds.bannerIds.length ? PromoBannerModel.deleteMany({ id: { $in: cleanupIds.bannerIds } }) : Promise.resolve(),
    cleanupIds.ticketIds.length ? SupportTicketModel.deleteMany({ id: { $in: cleanupIds.ticketIds } }) : Promise.resolve(),
    OtpCodeModel.deleteMany({ target: '+919999988888' }),
    EmployerSubscriptionModel.deleteMany({
      $or: [
        { planId: { $in: cleanupIds.planIds } },
        { companyId: { $in: cleanupIds.companyIds } },
      ],
    }),
    TransactionModel.deleteMany({ companyId: { $in: cleanupIds.companyIds } }),
    MessageThreadModel.deleteMany({ seekerId: { $in: cleanupIds.userIds } }),
    CandidateViewLogModel.deleteMany({
      $or: [
        { candidateId: { $in: cleanupIds.userIds } },
        { companyId: { $in: cleanupIds.companyIds } },
      ],
    }),
    AuditLogModel.deleteMany({ actorId: { $in: cleanupIds.userIds } }),
  ]);

  server?.closeAllConnections?.();
  await new Promise<void>((resolve) => (server ? server.close(() => resolve()) : resolve()));
  await mongoose.disconnect();
});

test('1. Health, OpenAPI, Swagger UI, and SEO Sitemap', async () => {
  const health = await api('/api/health');
  assert.equal(health.status, 200);
  assert.equal((health.data as { ok: boolean; dbConnected: boolean }).ok, true);
  assert.equal((health.data as { dbConnected: boolean }).dbConnected, true);

  const specRes = await api('/api/openapi.json');
  assert.equal(specRes.status, 200);
  assert.equal((specRes.data as typeof openApiSpec).openapi, '3.0.3');

  const docsRes = await api('/api/docs/');
  assert.equal(docsRes.status, 200);

  const sitemapRes = await api('/sitemap.xml');
  assert.equal(sitemapRes.status, 200);
  assert.ok(String(sitemapRes.data).includes('<urlset'));
  assert.ok(String(sitemapRes.data).includes('/jobs/'));
});

test('2. Auth: Register, Login, Refresh Token Rotation & Reuse Detection, OTP, MFA, Logout-All', async () => {
  const uniqueSuffix = String(Date.now()).slice(-8);
  const testPhone = `+9199${uniqueSuffix}`;
  const testEmail = `apitest.${Date.now()}@jobznext.test`;
  cleanupIds.userEmails.push(testEmail);

  const reg = await api('/api/v1/auth/register', {
    method: 'POST',
    body: {
      name: 'API Test Seeker',
      email: testEmail,
      phone: testPhone,
      password: 'Password@123',
      role: 'jobseeker',
    },
  });
  assert.equal(reg.status, 201);
  const regData = reg.data as { user: { id: string; email: string }; token: string; refreshToken: string };
  assert.ok(regData.token);
  assert.ok(regData.refreshToken);
  cleanupIds.userIds.push(regData.user.id);

  const badLogin = await api('/api/v1/auth/login', {
    method: 'POST',
    body: { identifier: testEmail, password: 'WrongPassword!' },
  });
  assert.equal(badLogin.status, 401);

  const login = await api('/api/v1/auth/login', {
    method: 'POST',
    body: { identifier: testEmail, password: 'Password@123' },
  });
  assert.equal(login.status, 200);
  const loginData = login.data as { token: string; refreshToken: string };

  const sess = await api('/api/v1/auth/session', { token: loginData.token });
  assert.equal(sess.status, 200);
  assert.equal((sess.data as { user: { email: string } }).user.email, testEmail);

  // Refresh rotation
  const refreshed = await api('/api/v1/auth/refresh', {
    method: 'POST',
    body: { refreshToken: loginData.refreshToken },
  });
  assert.equal(refreshed.status, 200);
  const refreshedData = refreshed.data as { token: string; refreshToken: string };
  assert.notEqual(refreshedData.refreshToken, loginData.refreshToken);

  // Reuse detection on rotated-out token
  const reuse = await api('/api/v1/auth/refresh', {
    method: 'POST',
    body: { refreshToken: loginData.refreshToken },
  });
  assert.equal(reuse.status, 401);

  // OTP send + login
  const otpSend = await api('/api/v1/auth/otp-send', {
    method: 'POST',
    body: { phone: testPhone },
  });
  assert.equal(otpSend.status, 200);

  const otpLogin = await api('/api/v1/auth/otp-login', {
    method: 'POST',
    body: { phone: testPhone, otp: '123456', roleChoice: 'jobseeker' },
  });
  assert.equal(otpLogin.status, 200);

  // MFA toggle & Logout all
  const mfa = await api('/api/v1/auth/mfa/toggle', {
    method: 'POST',
    token: refreshedData.token,
    body: { enabled: true },
  });
  assert.equal(mfa.status, 200);
  assert.equal((mfa.data as { user: { twoFactorEnabled: boolean } }).user.twoFactorEnabled, true);

  const logoutAll = await api('/api/v1/auth/logout-all', {
    method: 'POST',
    token: refreshedData.token,
  });
  assert.equal(logoutAll.status, 200);
});

test('3. Candidate Profile, Document Vault & Multipart PDF/DOCX Resume Endpoints', async () => {
  const demoSeeker = await testActorLogin('jobseeker');
  assert.equal(demoSeeker.status, 200);
  const seekerToken = (demoSeeker.data as { token: string }).token;

  const profileRes = await api('/api/v1/candidate/profile', { token: seekerToken });
  assert.equal(profileRes.status, 200);

  const patchSec = await api('/api/v1/candidate/profile/section', {
    method: 'PATCH',
    token: seekerToken,
    body: { profilePatch: { noticePeriod: 'Immediate' } },
  });
  assert.equal(patchSec.status, 200);

  // Reject non-PDF spoofed file
  const fakeForm = new FormData();
  fakeForm.append('file', new Blob(['not-a-pdf'], { type: 'application/pdf' }), 'fake.pdf');
  const badUpload = await api('/api/v1/resumes/upload', {
    method: 'POST',
    token: seekerToken,
    form: fakeForm,
  });
  assert.equal(badUpload.status, 400);

  // Valid PDF magic bytes upload
  const pdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a]); // %PDF-1.4
  const okForm = new FormData();
  okForm.append('file', new Blob([pdfBytes], { type: 'application/pdf' }), 'test-cv.pdf');
  okForm.append('isDefault', 'false');
  const okUpload = await api('/api/v1/resumes/upload', {
    method: 'POST',
    token: seekerToken,
    form: okForm,
  });
  assert.equal(okUpload.status, 201);
  const resumeId = (okUpload.data as { document: { id: string } }).document.id;
  cleanupIds.docIds.push(resumeId);

  const dl = await api(`/api/v1/resumes/${resumeId}`, { token: seekerToken });
  assert.equal(dl.status, 200);

  const delRes = await api(`/api/v1/resumes/${resumeId}`, { method: 'DELETE', token: seekerToken });
  assert.equal(delRes.status, 200);
});

test('4. Jobs (Slugs, Expiry, Search Alias), Applications, Interviews & Recruiter Team + Resdex', async () => {
  const empEmail = `emp.test4.${Date.now()}@jobznext.test`;
  cleanupIds.userEmails.push(empEmail);
  const [seekerLogin, empReg, adminLogin] = await Promise.all([
    testActorLogin('jobseeker'),
    api('/api/v1/auth/register', {
      method: 'POST',
      body: {
        name: 'Test4 Employer',
        email: empEmail,
        password: 'Password@123',
        role: 'employer',
        companyName: 'Test4 Tech Pvt Ltd',
      },
    }),
    testActorLogin('admin', 'super_admin'),
  ]);
  const seekerToken = (seekerLogin.data as { token: string }).token;
  const seekerUser = (seekerLogin.data as { user: { id: string } }).user;
  const empToken = (empReg.data as { token: string }).token;
  const empUser = (empReg.data as { user: { companyId: string } }).user;
  if (empUser.companyId) cleanupIds.companyIds.push(empUser.companyId);
  const adminToken = (adminLogin.data as { token: string }).token;

  // Facets & Walk-ins & Govt
  const [facets, walkins, govt] = await Promise.all([
    api('/api/v1/jobs/facets'),
    api('/api/v1/jobs/walk-ins'),
    api('/api/v1/jobs/govt-notifications'),
  ]);
  assert.equal(facets.status, 200);
  assert.equal(walkins.status, 200);
  assert.equal(govt.status, 200);

  // Unverified employer cannot post jobs before completing onboarding & Admin approval
  const unverifiedPost = await api('/api/v1/jobs', {
    method: 'POST',
    token: empToken,
    body: {
      companyId: empUser.companyId,
      title: 'Blocked Until Verified',
      sector: 'it-software',
      state: 'TS',
      district: 'Hyderabad',
    },
  });
  assert.equal(unverifiedPost.status, 403);
  assert.equal((unverifiedPost.data as { code?: string }).code, 'COMPANY_NOT_VERIFIED');

  // Upload company KYC doc & submit verification
  const compDocUpload = await api('/api/v1/candidate/documents', {
    method: 'POST',
    token: empToken,
    body: {
      name: 'Company_GST_Cert.png',
      category: 'identity',
      mimeType: 'image/png',
      dataBase64: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
      companyId: empUser.companyId,
      docType: 'GST Certificate',
    },
  });
  assert.equal(compDocUpload.status, 201);
  cleanupIds.docIds.push((compDocUpload.data as { id: string }).id);

  const submitVerif = await api(`/api/v1/companies/${empUser.companyId}/submit-verification`, {
    method: 'POST',
    token: empToken,
    body: {
      name: 'Test4 Tech Pvt Ltd',
      sector: 'it-software',
      state: 'TS',
      district: 'Hyderabad',
      gstin: '36AABCU9603R1ZM',
      address: 'HITEC City, Hyderabad',
    },
  });
  assert.equal(submitVerif.status, 200);
  assert.equal((submitVerif.data as { onboardingSubmitted?: boolean }).onboardingSubmitted, true);

  const empSess = await api('/api/v1/auth/session', { token: empToken });
  assert.equal(empSess.status, 200);
  const empSessStatus = (empSess.data as { user: { companyStatus?: { onboardingSubmitted?: boolean; verificationStatus?: string } } }).user.companyStatus;
  assert.equal(empSessStatus?.onboardingSubmitted, true);
  assert.equal(empSessStatus?.verificationStatus, 'pending');

  const compDocsCheck = await api(`/api/v1/companies/${empUser.companyId}/documents`, { token: adminToken });
  assert.equal(compDocsCheck.status, 200);
  assert.ok(Array.isArray(compDocsCheck.data) && (compDocsCheck.data as unknown[]).length >= 1);

  // Admin approves the employer company -> unlocks Employer Portal & job posting
  const adminVerifyEmp = await api(`/api/v1/companies/${empUser.companyId}/verify`, {
    method: 'POST',
    token: adminToken,
    body: { status: 'approved', notes: 'GST verified in test' },
  });
  assert.equal(adminVerifyEmp.status, 200);

  // Create job with readable slug + future expiry + idempotencyKey
  const idemKey = `idem-test-${Date.now()}`;
  const createdJob = await api('/api/v1/jobs', {
    method: 'POST',
    token: empToken,
    body: {
      companyId: empUser.companyId,
      title: 'Senior MERN Stack Engineer',
      sector: 'it-software',
      state: 'TS',
      district: 'Hyderabad',
      salaryMin: 60000,
      salaryMax: 110000,
      skills: ['React', 'Node.js', 'MongoDB'],
      description: 'Build scalable recruitment marketplace APIs.',
      idempotencyKey: idemKey,
    },
  });
  assert.equal(createdJob.status, 201);
  const job = createdJob.data as { id: string; slug: string };
  assert.ok(job.slug.startsWith('senior-mern-stack-engineer-hyderabad'));
  cleanupIds.jobIds.push(job.id);

  // Duplicate submission with same idempotencyKey returns the same job without creating a second one
  const dupJob = await api('/api/v1/jobs', {
    method: 'POST',
    token: empToken,
    body: {
      companyId: empUser.companyId,
      title: 'Senior MERN Stack Engineer',
      sector: 'it-software',
      state: 'TS',
      district: 'Hyderabad',
      idempotencyKey: idemKey,
    },
  });
  assert.equal(dupJob.status, 201);
  assert.equal((dupJob.data as { id: string }).id, job.id);

  // Company Office GPS update -> Job inherits company geoLocation
  const compPatch = await api(`/api/v1/companies/${empUser.companyId}`, {
    method: 'PATCH',
    token: empToken,
    body: { officeLat: 17.4435, officeLng: 78.3772 },
  });
  assert.equal(compPatch.status, 200);
  const compGeo = (compPatch.data as { geoLocation?: { coordinates?: number[] } }).geoLocation;
  assert.deepEqual(compGeo?.coordinates, [78.3772, 17.4435]);

  // Fetch by slug & search alias & geo/recommended endpoints
  const bySlug = await api(`/api/v1/jobs/${job.slug}`);
  assert.equal(bySlug.status, 200);
  const searchAlias = await api('/api/v1/jobs/search?keyword=MERN&location=Hyderabad');
  assert.equal(searchAlias.status, 200);
  const geoSearch = await api('/api/v1/jobs?lat=17.385&lng=78.4867&radiusKm=100&sort=nearest');
  assert.equal(geoSearch.status, 200);
  const recJobs = await api('/api/v1/jobs/recommended?lat=17.385&lng=78.4867&limit=5', {
    token: seekerToken,
  });
  assert.equal(recJobs.status, 200);
  assert.equal((recJobs.data as { usedGps: boolean }).usedGps, true);

  // Expired job should not show in active search
  const expiredJob = await api('/api/v1/jobs', {
    method: 'POST',
    token: empToken,
    body: {
      companyId: empUser.companyId,
      title: 'ExpiredRoleSentinelXYZ',
      sector: 'it-software',
      state: 'TS',
      district: 'Hyderabad',
      expiresAt: new Date(Date.now() - 86400000).toISOString(),
    },
  });
  assert.equal(expiredJob.status, 201);
  const expId = (expiredJob.data as { id: string }).id;
  cleanupIds.jobIds.push(expId);
  const expSearch = await api('/api/v1/jobs?q=ExpiredRoleSentinelXYZ');
  assert.equal((expSearch.data as { items: unknown[] }).items.length, 0);

  // Apply with resume snapshot
  const applied = await api('/api/v1/applications/apply', {
    method: 'POST',
    token: seekerToken,
    body: { jobId: job.id, coverNote: 'Excited to apply', resumeId: 'res-test', resumeName: 'MERN_CV.pdf' },
  });
  assert.equal(applied.status, 201);
  const appId = (applied.data as { id: string }).id;
  cleanupIds.appIds.push(appId);

  const myApps = await api('/api/v1/applications/mine', { token: seekerToken });
  assert.equal(myApps.status, 200);
  const empApps = await api(`/api/v1/applications/employer?companyId=${empUser.companyId}`, { token: empToken });
  assert.equal(empApps.status, 200);

  // Update status with timeline actor
  const statusPatch = await api(`/api/v1/applications/${appId}/status`, {
    method: 'PATCH',
    token: empToken,
    body: { status: 'shortlisted', employerNotes: 'Strong MERN background' },
  });
  assert.equal(statusPatch.status, 200);

  // Schedule 1-on-1 Interview -> Seeker Confirms -> Employer records outcome
  const intCreate = await api('/api/v1/interviews', {
    method: 'POST',
    token: empToken,
    body: {
      applicationId: appId,
      jobId: job.id,
      seekerId: seekerUser.id,
      scheduledAt: '2026-12-30T10:30',
      mode: 'video',
      notes: 'Technical round',
    },
  });
  assert.equal(intCreate.status, 201);
  const intId = (intCreate.data as { id: string }).id;
  cleanupIds.interviewIds.push(intId);

  const seekerConfirm = await api(`/api/v1/interviews/${intId}`, {
    method: 'PATCH',
    token: seekerToken,
    body: { status: 'confirmed' },
  });
  assert.equal(seekerConfirm.status, 200);
  assert.equal((seekerConfirm.data as { status: string }).status, 'confirmed');

  const empOutcome = await api(`/api/v1/interviews/${intId}`, {
    method: 'PATCH',
    token: empToken,
    body: { status: 'completed', outcome: 'selected' },
  });
  assert.equal(empOutcome.status, 200);
  assert.equal((empOutcome.data as { outcome: string }).outcome, 'selected');

  // Job Alerts & Saved Jobs
  const savedToggle = await api(`/api/v1/applications/saved/${job.id}/toggle`, {
    method: 'POST',
    token: seekerToken,
  });
  assert.equal(savedToggle.status, 200);

  const alertRes = await api('/api/v1/applications/alerts', {
    method: 'POST',
    token: seekerToken,
    body: { title: 'MERN Alerts', keywords: 'MERN', district: 'Hyderabad' },
  });
  assert.equal(alertRes.status, 201);
  const alertId = (alertRes.data as { id: string }).id;
  cleanupIds.alertIds.push(alertId);
  await api(`/api/v1/applications/alerts/${alertId}`, { method: 'DELETE', token: seekerToken });

  // Recruiter Team Invite & Remove + Resdex Search & Folder
  const recEmail = `recruiter.${Date.now()}@jobznext.test`;
  cleanupIds.userEmails.push(recEmail);
  const invite = await api('/api/v1/recruiters', {
    method: 'POST',
    token: empToken,
    body: { name: 'Hiring Recruiter', email: recEmail, teamRole: 'recruiter' },
  });
  assert.equal(invite.status, 201);
  const recList = await api('/api/v1/recruiters', { token: empToken });
  assert.equal(recList.status, 200);

  // Analytics endpoint
  const analytics = await api('/api/v1/recruiter/analytics?days=7', { token: empToken });
  assert.equal(analytics.status, 200);
  const analyticsData = analytics.data as { dailySeries: unknown[]; funnel: Record<string, number> };
  assert.ok(Array.isArray(analyticsData.dailySeries));
  assert.equal(analyticsData.dailySeries.length, 7);

  // Employer Walk-In creation (no longer 403)
  const empWalkIn = await api('/api/v1/jobs/walk-ins', {
    method: 'POST',
    token: empToken,
    body: {
      title: 'Test Walk-In Drive',
      district: 'Hyderabad',
      state: 'TS',
      venue: 'Madhapur Office',
      date: '2026-12-30',
    },
  });
  assert.equal(empWalkIn.status, 201);
  const walkInId = (empWalkIn.data as { id: string }).id;
  await api(`/api/v1/jobs/walk-ins/${walkInId}`, { method: 'DELETE', token: empToken });

  // Cross-company ownership guard
  const crossPatch = await api('/api/v1/companies/comp-nonexistent-other', {
    method: 'PATCH',
    token: empToken,
    body: { name: 'Hacked' },
  });
  assert.equal(crossPatch.status, 403);

  // Viewer permission enforcement
  const viewerEmail = `viewer.${Date.now()}@jobznext.test`;
  cleanupIds.userEmails.push(viewerEmail);
  const viewerInvite = await api('/api/v1/recruiters', {
    method: 'POST',
    token: empToken,
    body: { name: 'ReadOnly Viewer', email: viewerEmail, teamRole: 'viewer' },
  });
  assert.equal(viewerInvite.status, 201);
  const viewerLogin = await api('/api/v1/auth/login', {
    method: 'POST',
    body: { identifier: viewerEmail, password: 'Recruiter@2026' },
  });
  assert.equal(viewerLogin.status, 200);
  const viewerToken = (viewerLogin.data as { token: string }).token;
  const viewerPostJob = await api('/api/v1/jobs', {
    method: 'POST',
    token: viewerToken,
    body: { title: 'Blocked Job', sector: 'it-software', district: 'Hyderabad' },
  });
  assert.equal(viewerPostJob.status, 403);

  const resdex = await api('/api/v1/recruiter/candidates/search', {
    method: 'POST',
    token: empToken,
    body: { keywords: 'React OR Telugu', limit: 5 },
  });
  assert.equal(resdex.status, 200);
  const resdexItems = (resdex.data as { items: { id: string }[] }).items || [];
  if (resdexItems.length > 0) {
    // Admin-verified employer sees candidate phone, email, enriched fields & job match analysis
    const verifiedCand = await api(`/api/v1/recruiter/candidates/${resdexItems[0].id}?jobId=${job.id}`, {
      token: empToken,
    });
    assert.equal(verifiedCand.status, 200);
    const verifiedPayload = verifiedCand.data as {
      candidate: { contactUnlocked: boolean; phone: string; email: string; skillDetails?: unknown[] };
      companyApplications?: unknown[];
      teamActivity?: unknown[];
      matchAnalysis?: { jobId: string; score: number; breakdown: Record<string, number> } | null;
    };
    const candData = verifiedPayload.candidate;
    assert.equal(candData.contactUnlocked, true);
    assert.notEqual(candData.phone, 'Hidden by candidate privacy');
    assert.notEqual(candData.email, 'Hidden by candidate privacy');
    assert.ok(Array.isArray(candData.skillDetails));
    assert.ok(Array.isArray(verifiedPayload.companyApplications));
    assert.ok(Array.isArray(verifiedPayload.teamActivity));
    assert.equal(verifiedPayload.matchAnalysis?.jobId, job.id);
    assert.equal(typeof verifiedPayload.matchAnalysis?.score, 'number');

    const inviteRes = await api(`/api/v1/recruiter/candidates/${resdexItems[0].id}/invite`, {
      method: 'POST',
      token: empToken,
      body: { jobId: job.id },
    });
    assert.equal(inviteRes.status, 200);
    assert.equal((inviteRes.data as { ok: boolean }).ok, true);
  }

  const folder = await api('/api/v1/recruiter/folders', {
    method: 'POST',
    token: empToken,
    body: { name: 'Test Folder' },
  });
  assert.equal(folder.status, 201);
  const folderId = (folder.data as { id: string }).id;
  cleanupIds.folderIds.push(folderId);
  await api(`/api/v1/recruiter/folders/${folderId}`, { method: 'DELETE', token: empToken });

  // Admin dashboard & new Admin endpoints check
  const adminDash = await api('/api/v1/admin/dashboard', { token: adminToken });
  assert.equal(adminDash.status, 200);
  const dashData = adminDash.data as { signupSeries: unknown[] };
  assert.ok(Array.isArray(dashData.signupSeries));
  assert.equal(dashData.signupSeries.length, 6);

  const [adminReports, adminResumes, adminSubs] = await Promise.all([
    api('/api/v1/admin/reports?days=30', { token: adminToken }),
    api('/api/v1/admin/resumes', { token: adminToken }),
    api('/api/v1/admin/subscriptions', { token: adminToken }),
  ]);
  assert.equal(adminReports.status, 200);
  assert.equal(adminResumes.status, 200);
  assert.equal(adminSubs.status, 200);

  // Admin Delete User check (create disposable user and delete it)
  const tempEmail = `temp.del.${Date.now()}@jobznext.test`;
  const tempCreate = await api('/api/v1/users', {
    method: 'POST',
    token: adminToken,
    body: { name: 'Temp Delete', email: tempEmail, role: 'jobseeker' },
  });
  assert.equal(tempCreate.status, 201);
  const tempUserId = (tempCreate.data as { id: string }).id;
  const tempDel = await api(`/api/v1/users/${tempUserId}`, { method: 'DELETE', token: adminToken });
  assert.equal(tempDel.status, 200);

  // Admin Job Moderation (PATCH & DELETE without companyId)
  const adminModPatch = await api(`/api/v1/jobs/${job.id}`, {
    method: 'PATCH',
    token: adminToken,
    body: { status: 'active' },
  });
  assert.equal(adminModPatch.status, 200);
  const adminModDel = await api(`/api/v1/jobs/${job.id}`, {
    method: 'DELETE',
    token: adminToken,
  });
  assert.equal(adminModDel.status, 200);

  // Company logo update & propagation check
  const compLogoPatch = await api(`/api/v1/companies/${empUser.companyId}`, {
    method: 'PATCH',
    token: empToken,
    body: {
      logoUrl: 'https://example.com/logo.png',
      logoInitials: 'T4',
      logoColor: '#0D9488',
    },
  });
  assert.equal(compLogoPatch.status, 200);
  assert.equal((compLogoPatch.data as { logoUrl?: string }).logoUrl, 'https://example.com/logo.png');

  // Realtime Chat Thread + Anti-Scam Filter check
  const chatThr = await api('/api/v1/messaging/threads', {
    method: 'POST',
    token: empToken,
    body: { seekerId: seekerUser.id, jobId: job.id, jobTitle: 'Senior MERN Stack Engineer' },
  });
  assert.equal(chatThr.status, 201);
  const thrId = (chatThr.data as { id: string }).id;

  const okMsg = await api(`/api/v1/messaging/threads/${thrId}/messages`, {
    method: 'POST',
    token: empToken,
    body: { body: 'Hi! Are you available for a 30-min technical round tomorrow?', senderName: 'employer' },
  });
  assert.equal(okMsg.status, 200);

  const scamMsg = await api(`/api/v1/messaging/threads/${thrId}/messages`, {
    method: 'POST',
    token: empToken,
    body: { body: 'Please pay a registration fee of 500 via upi transfer', senderName: 'employer' },
  });
  assert.equal(scamMsg.status, 400);
});

test('5. Subscriptions, Razorpay Create-Order / Verify / Idempotent Webhook, CMS, Masters, Messaging, Support, AI', async () => {
  const [empLogin, adminLogin] = await Promise.all([
    testActorLogin('employer'),
    testActorLogin('admin', 'super_admin'),
  ]);
  const empToken = (empLogin.data as { token: string }).token;
  const empUser = (empLogin.data as { user: { companyId: string } }).user;
  const adminToken = (adminLogin.data as { token: string }).token;

  await api(`/api/v1/companies/${empUser.companyId}/verify`, {
    method: 'POST',
    token: adminToken,
    body: { status: 'approved', notes: 'Ensure demo company verified for billing test' },
  });

  // Dynamic Plan Creation & Listing
  const plans = await api('/api/v1/subscriptions/plans');
  assert.equal(plans.status, 200);
  assert.ok(Array.isArray(plans.data) && (plans.data as unknown[]).length >= 3);

  const customPlan = await api('/api/v1/subscriptions/plans', {
    method: 'POST',
    token: adminToken,
    body: {
      name: `API Test Plan ${Date.now()}`,
      priceInr: 999,
      validityDays: 15,
      jobLimit: 5,
      resumeUnlockCredits: 25,
      active: true,
    },
  });
  assert.equal(customPlan.status, 201);
  const planId = (customPlan.data as { id: string }).id;
  cleanupIds.planIds.push(planId);

  // Order + Idempotent Webhook
  const orderRes = await api('/api/v1/payments/create-order', {
    method: 'POST',
    token: empToken,
    body: { companyId: empUser.companyId, planId, gstin: '36AABCU1000R1Z5' },
  });
  assert.equal(orderRes.status, 201);
  const orderId = (orderRes.data as { orderId: string }).orderId;
  cleanupIds.txnOrderIds.push(orderId);

  const webhookPayload = {
    event: 'payment.captured',
    payload: { payment: { entity: { id: `pay_test_${Date.now()}`, order_id: orderId } } },
  };
  const wh1 = await api('/api/v1/payments/webhook', { method: 'POST', body: webhookPayload });
  assert.equal(wh1.status, 200);
  const wh2 = await api('/api/v1/payments/webhook', { method: 'POST', body: webhookPayload });
  assert.equal(wh2.status, 200);
  assert.equal((wh2.data as { idempotent?: boolean }).idempotent, true);

  // CMS & Ad tracking & Masters & Audit & Support & AI
  const banner = await api('/api/v1/cms/banners', {
    method: 'POST',
    token: adminToken,
    body: { titleEn: 'Test Ad', isAdvertisement: true, advertiserName: 'TestCorp', active: true },
  });
  assert.equal(banner.status, 201);
  const bannerId = (banner.data as { id: string }).id;
  cleanupIds.bannerIds.push(bannerId);

  const track = await api(`/api/v1/cms/banners/${bannerId}/track`, {
    method: 'POST',
    body: { action: 'click' },
  });
  assert.equal(track.status, 200);

  const [masters, pubConfig, notifs, threads, companies, auditLogs, aiScam, aiJd] = await Promise.all([
    api('/api/v1/masters'),
    api('/api/v1/audit/public-config'),
    api('/api/v1/messaging/notifications', { token: empToken }),
    api('/api/v1/messaging/threads', { token: empToken }),
    api('/api/v1/companies'),
    api('/api/v1/audit/logs', { token: adminToken }),
    api('/api/v1/ai/scam-check', {
      method: 'POST',
      body: { message: 'Pay Rs 1500 registration fee via UPI to confirm interview' },
    }),
    api('/api/v1/ai/job-description', {
      method: 'POST',
      body: { title: 'React Developer', district: 'Hyderabad' },
    }),
  ]);
  assert.equal(masters.status, 200);
  assert.equal(pubConfig.status, 200);
  assert.equal(notifs.status, 200);
  assert.equal(threads.status, 200);
  assert.equal(companies.status, 200);
  assert.equal(auditLogs.status, 200);
  assert.equal(aiScam.status, 200);
  assert.equal(aiJd.status, 200);
  const aiJdBody = aiJd.data as {
    description: string;
    structured?: { overview: string; responsibilities: string[]; requirements: string[] };
    skills: string[];
  };
  assert.ok(aiJdBody.description.includes('Key Responsibilities:'));
  assert.ok(aiJdBody.description.includes('Requirements & Qualifications:'));
  assert.ok(aiJdBody.description.includes('\n• '));
  assert.ok(Array.isArray(aiJdBody.structured?.responsibilities) && aiJdBody.structured!.responsibilities.length >= 3);

  // Resume ATS & Enhance endpoints
  const [atsAnalyze, atsTailor, enhanceBullets, enhanceKeywords] = await Promise.all([
    api('/api/ai/resume-ats', {
      method: 'POST',
      body: {
        mode: 'analyze',
        resumeData: {
          fullName: 'Naveen Vadla',
          headline: 'Full Stack Developer',
          phone: '+919676549869',
          email: 'naveen@jobznext.com',
          summary: 'Built React and Node.js applications reducing API latency by 30%.',
          skills: ['React', 'JavaScript', 'Node.js', 'SQL'],
          experience: [{ role: 'Developer', company: 'TechCo', duration: '2024', details: 'Built APIs' }],
          education: [{ degree: 'B.Tech', institution: 'JNTU', year: '2023' }],
        },
        jobDescription: 'Looking for React, TypeScript, Node.js, MongoDB developer.',
      },
    }),
    api('/api/ai/resume-ats', {
      method: 'POST',
      body: {
        mode: 'tailor',
        jobTitle: 'MERN Engineer',
        resumeData: {
          fullName: 'Naveen Vadla',
          headline: 'Software Engineer',
          skills: ['React', 'Node.js', 'MongoDB'],
          summary: 'Experienced web developer.',
        },
        jobDescription: 'React, Node.js, MongoDB full stack role.',
      },
    }),
    api('/api/ai/resume-enhance', {
      method: 'POST',
      body: {
        task: 'bullets',
        input: 'worked on react UI. fixed backend bugs',
        context: { role: 'Frontend Developer' },
      },
    }),
    api('/api/ai/resume-enhance', {
      method: 'POST',
      body: {
        task: 'extract_keywords',
        input: 'Required: React, TypeScript, Tailwind, PostgreSQL, Docker',
      },
    }),
  ]);
  assert.equal(atsAnalyze.status, 200);
  assert.ok(typeof (atsAnalyze.data as { atsScore: number }).atsScore === 'number');
  assert.equal(atsTailor.status, 200);
  assert.ok((atsTailor.data as { summary: string }).summary.length > 10);
  assert.equal(enhanceBullets.status, 200);
  assert.ok((enhanceBullets.data as { text: string }).text.includes('•'));
  assert.equal(enhanceKeywords.status, 200);
  assert.ok(Array.isArray((enhanceKeywords.data as { skills: string[] }).skills));

  // Cover Letter Studio & Public Resume Slug
  const [coverLetterRes, missingPublicRes] = await Promise.all([
    api('/api/ai/cover-letter', {
      method: 'POST',
      body: {
        jobTitle: 'Senior React Developer',
        companyName: 'Deccan TechLabs',
        resumeData: { fullName: 'Naveen Vadla', headline: 'Frontend Engineer', skills: ['React', 'TypeScript'] },
      },
    }),
    api('/api/v1/resumes/public/nonexistent-resume-slug-xyz'),
  ]);
  assert.equal(coverLetterRes.status, 200);
  assert.ok((coverLetterRes.data as { body: string }).body.length > 20);
  assert.equal(missingPublicRes.status, 404);

  const ticket = await api('/api/v1/support/tickets', {
    method: 'POST',
    body: {
      category: 'support',
      subject: 'API Test Ticket',
      description: 'Verifying support ticket creation endpoint.',
      contactEmail: 'test@jobznext.test',
    },
  });
  assert.equal(ticket.status, 201);
  cleanupIds.ticketIds.push((ticket.data as { id: string }).id);
});

test('8. Notifications & Email Hub: Registration, Apply, Status Update, Preferences & Cleanup', async () => {
  const ts = Date.now();
  const seekerEmail = `notif.seeker.${ts}@jobznext.test`;
  const employerEmail = `notif.emp.${ts}@jobznext.test`;
  cleanupIds.userEmails.push(seekerEmail, employerEmail);

  const seekerReg = await api('/api/v1/auth/register', {
    method: 'POST',
    body: {
      name: 'Notif Seeker',
      email: seekerEmail,
      password: 'Password@123',
      role: 'jobseeker',
    },
  });
  assert.equal(seekerReg.status, 201);
  const seekerData = seekerReg.data as { user: { id: string }; token: string };
  cleanupIds.userIds.push(seekerData.user.id);

  const empReg = await api('/api/v1/auth/register', {
    method: 'POST',
    body: {
      name: 'Notif Employer',
      email: employerEmail,
      password: 'Password@123',
      role: 'employer',
    },
  });
  assert.equal(empReg.status, 201);
  const empData = empReg.data as { user: { id: string; companyId: string }; token: string };
  cleanupIds.userIds.push(empData.user.id);
  if (empData.user.companyId) cleanupIds.companyIds.push(empData.user.companyId);

  const [seekerNotifsAfterReg, empNotifsAfterReg] = await Promise.all([
    api('/api/v1/messaging/notifications', { token: seekerData.token }),
    api('/api/v1/messaging/notifications', { token: empData.token }),
  ]);
  assert.equal(seekerNotifsAfterReg.status, 200);
  assert.equal(empNotifsAfterReg.status, 200);
  assert.ok(
    (seekerNotifsAfterReg.data as { eventKey?: string }[]).some(
      (n) => n.eventKey === 'auth.welcome_seeker'
    )
  );
  assert.ok(
    (empNotifsAfterReg.data as { eventKey?: string }[]).some(
      (n) => n.eventKey === 'auth.welcome_employer'
    )
  );

  const adminLogin8 = await testActorLogin('admin', 'super_admin');
  const adminToken8 = (adminLogin8.data as { token: string }).token;
  await api(`/api/v1/companies/${empData.user.companyId}/verify`, {
    method: 'POST',
    token: adminToken8,
    body: { status: 'approved', notes: 'Verified for Test 8' },
  });

  // Employer posts an active job -> receives job.published notification
  const jobRes = await api('/api/v1/jobs', {
    method: 'POST',
    token: empData.token,
    body: {
      title: `QA Notification Role ${ts}`,
      sector: 'it-software',
      state: 'TS',
      district: 'Hyderabad',
      salaryMin: 30000,
      salaryMax: 50000,
      description: 'Testing notifications and email dispatch on job apply.',
      skills: ['TypeScript'],
      status: 'active',
    },
  });
  assert.equal(jobRes.status, 201);
  const jobId = (jobRes.data as { id: string }).id;
  cleanupIds.jobIds.push(jobId);

  // Seeker applies -> BOTH seeker and employer receive notifications & email logs
  const applyRes = await api('/api/v1/applications/apply', {
    method: 'POST',
    token: seekerData.token,
    body: { jobId, coverNote: 'Excited to apply' },
  });
  assert.equal(applyRes.status, 201);
  const appId = (applyRes.data as { id: string }).id;
  cleanupIds.appIds.push(appId);

  const [seekerNotifsApply, empNotifsApply] = await Promise.all([
    api('/api/v1/messaging/notifications', { token: seekerData.token }),
    api('/api/v1/messaging/notifications', { token: empData.token }),
  ]);
  const seekerApplyNotif = (seekerNotifsApply.data as { id: string; eventKey?: string }[]).find(
    (n) => n.eventKey === 'application.submitted_seeker'
  );
  const empApplyNotif = (empNotifsApply.data as { id: string; eventKey?: string }[]).find(
    (n) => n.eventKey === 'application.new_applicant'
  );
  assert.ok(seekerApplyNotif);
  assert.ok(empApplyNotif);

  // Mark individual notification read & delete
  const readRes = await api(`/api/v1/messaging/notifications/${seekerApplyNotif.id}/read`, {
    method: 'POST',
    token: seekerData.token,
  });
  assert.equal(readRes.status, 200);

  // Update notification preferences (disable application emails, keep security)
  const prefRes = await api('/api/v1/users/me/notification-preferences', {
    method: 'PATCH',
    token: seekerData.token,
    body: {
      soundEnabled: false,
      categories: { applications: false },
    },
  });
  assert.equal(prefRes.status, 200);
  const prefUser = prefRes.data as {
    notificationPreferences: { soundEnabled: boolean; categories: { applications: boolean } };
  };
  assert.equal(prefUser.notificationPreferences.soundEnabled, false);
  assert.equal(prefUser.notificationPreferences.categories.applications, false);

  // Status update skips disabled category email & logs skipped
  const statusRes = await api(`/api/v1/applications/${appId}/status`, {
    method: 'PATCH',
    token: empData.token,
    body: { status: 'shortlisted' },
  });
  assert.equal(statusRes.status, 200);

  const skippedEmailLog = await EmailLogModel.findOne({
    userId: seekerData.user.id,
    eventKey: 'application.status_shortlisted',
    status: 'skipped',
  }).lean();
  assert.ok(skippedEmailLog);

  const syntheticEmailLog = await EmailLogModel.findOne({
    userId: seekerData.user.id,
    eventKey: 'auth.welcome_seeker',
    status: 'skipped',
    reason: 'reserved_test_domain',
  }).lean();
  assert.ok(syntheticEmailLog);

  // Delete notification endpoint
  const delNotifRes = await api(`/api/v1/messaging/notifications/${seekerApplyNotif.id}`, {
    method: 'DELETE',
    token: seekerData.token,
  });
  assert.equal(delNotifRes.status, 200);

  // Tour progress & coach-mark persistence check
  const tourRes = await api('/api/v1/users/me/tour-progress', {
    method: 'PATCH',
    token: seekerData.token,
    body: {
      completedTours: ['tour_seeker_start'],
      dismissedCoachMarks: ['cm_profile_ats'],
      checklistDismissed: false,
    },
  });
  assert.equal(tourRes.status, 200);
  const tourUser = tourRes.data as {
    tourProgress?: { completedTours: string[]; dismissedCoachMarks: string[] };
  };
  assert.deepEqual(tourUser.tourProgress?.completedTours, ['tour_seeker_start']);
  assert.deepEqual(tourUser.tourProgress?.dismissedCoachMarks, ['cm_profile_ats']);
});

test('9. Job Seeker Profile Performance: Fresh Account Baseline, Search Appearances, Activity Level, Refresh & Share Interest', async () => {
  // Freshly registered seeker should start at LOW activity (< 45) & 0% completeness
  const freshEmail = `perf-fresh-${Date.now()}@jobznext.local`;
  const freshReg = await api('/api/v1/auth/register', {
    method: 'POST',
    body: {
      role: 'jobseeker',
      name: 'Fresh Candidate',
      email: freshEmail,
      password: 'Password123!',
    },
  });
  assert.equal(freshReg.status, 201);
  const freshToken = (freshReg.data as { token: string }).token;
  const freshUserId = (freshReg.data as { user: { id: string } }).user.id;
  try {
    const freshPerfRes = await api('/api/v1/candidate/performance?days=7', { token: freshToken });
    assert.equal(freshPerfRes.status, 200);
    const freshPerf = freshPerfRes.data as {
      activity: { score: number; level: string; breakdown: Record<string, { score: number; max: number }> };
      completeness: { percent: number };
    };
    assert.equal(freshPerf.completeness.percent, 0);
    assert.equal(freshPerf.activity.level, 'LOW');
    assert.ok(freshPerf.activity.score < 45, `Expected fresh score < 45, got ${freshPerf.activity.score}`);
    assert.equal(freshPerf.activity.breakdown.responsiveness.score, 0);
  } finally {
    await UserModel.deleteMany({ id: freshUserId });
  }

  const [seekerLogin, empLogin, adminLogin] = await Promise.all([
    testActorLogin('jobseeker'),
    testActorLogin('employer'),
    testActorLogin('admin', 'super_admin'),
  ]);
  const seekerToken = (seekerLogin.data as { token: string }).token;
  const seekerUser = (seekerLogin.data as { user: { id: string } }).user;
  const empToken = (empLogin.data as { token: string }).token;
  const empUser = (empLogin.data as { user: { companyId: string } }).user;
  const adminToken = (adminLogin.data as { token: string }).token;

  await api(`/api/v1/companies/${empUser.companyId}/verify`, {
    method: 'POST',
    token: adminToken,
    body: { status: 'approved' },
  });

  // Recruiter runs Resdex search matching seeded seeker -> logs search_appearance
  const searchRes = await api('/api/v1/recruiter/candidates/search', {
    method: 'POST',
    token: empToken,
    body: { keywords: 'React OR Telugu', limit: 10 },
  });
  assert.equal(searchRes.status, 200);

  // Recruiter views candidate profile -> logs profile_view
  const viewRes = await api(`/api/v1/recruiter/candidates/${seekerUser.id}`, {
    token: empToken,
  });
  assert.equal(viewRes.status, 200);

  // Seeker checks performance for 7, 30, and 90 days
  const perfRes = await api('/api/v1/candidate/performance?days=7', {
    token: seekerToken,
  });
  assert.equal(perfRes.status, 200);
  const perf = perfRes.data as {
    summary90d: { searchAppearances: number; recruiterActions: number };
    window: { days: number; series: unknown[] };
    activity: { score: number; level: string; tips: unknown[] };
    earlyAccessRoles: { id: string }[];
  };
  assert.ok(perf.summary90d.searchAppearances >= 1);
  assert.ok(perf.summary90d.recruiterActions >= 1);
  assert.equal(perf.window.days, 7);
  assert.ok(perf.window.series.length > 0);
  assert.ok(['LOW', 'MEDIUM', 'HIGH'].includes(perf.activity.level));
  assert.ok(Array.isArray(perf.activity.tips) && perf.activity.tips.length >= 3);

  // Refresh profile freshness
  const refreshRes = await api('/api/v1/candidate/performance/refresh-profile', {
    method: 'POST',
    token: seekerToken,
  });
  assert.equal(refreshRes.status, 200);
  assert.equal((refreshRes.data as { ok: boolean }).ok, true);

  // Share interest on an early-access role (if any active jobs exist)
  if (perf.earlyAccessRoles.length > 0) {
    const targetJobId = perf.earlyAccessRoles[0].id;
    const share1 = await api('/api/v1/candidate/performance/share-interest', {
      method: 'POST',
      token: seekerToken,
      body: { jobId: targetJobId },
    });
    assert.equal(share1.status, 200);
    assert.equal((share1.data as { alreadyInterested: boolean }).alreadyInterested, true);
    await CandidateViewLogModel.deleteMany({
      candidateId: seekerUser.id,
      action: 'interest_shared',
      jobId: targetJobId,
    });
  }
});

test('10. Free-for-All Mode: paidPlans=false in public-config & bypasses 0-credit job/resume gates', async () => {
  const pubRes = await api('/api/v1/audit/public-config');
  assert.equal(pubRes.status, 200);
  const pubFlags = (pubRes.data as { featureFlags?: { paidPlans?: boolean } }).featureFlags;
  assert.equal(pubFlags?.paidPlans, false);

  const [empLogin, seekerLogin, adminLogin] = await Promise.all([
    testActorLogin('employer'),
    testActorLogin('jobseeker'),
    testActorLogin('admin', 'super_admin'),
  ]);
  const empToken = (empLogin.data as { token: string }).token;
  const empCompanyId = (empLogin.data as { user: { companyId: string } }).user.companyId;
  const seekerId = (seekerLogin.data as { user: { id: string } }).user.id;
  const adminToken = (adminLogin.data as { token: string }).token;

  await api(`/api/v1/companies/${empCompanyId}/verify`, {
    method: 'POST',
    token: adminToken,
    body: { status: 'approved' },
  });

  // Set company jobCreditsRemaining to 0 and verify posting featured job & Resdex resume download succeed
  const compBefore = await CompanyModel.findOne({ id: empCompanyId }).lean();
  const prevCredits = Number((compBefore as Record<string, unknown> | null)?.jobCreditsRemaining ?? 2);
  let createdJobId = '';
  try {
    await CompanyModel.updateOne({ id: empCompanyId }, { $set: { jobCreditsRemaining: 0 } });

    const jobRes = await api('/api/v1/jobs', {
      method: 'POST',
      token: empToken,
      body: {
        companyId: empCompanyId,
        companyName: 'Free Access Co',
        title: `Free Access Engineer ${Date.now()}`,
        sector: 'it-software',
        district: 'Hyderabad',
        state: 'TS',
        workMode: 'onsite',
        jobType: 'full-time',
        qualification: 'Degree',
        salaryMin: 25000,
        salaryMax: 45000,
        experienceMin: 0,
        experienceMax: 3,
        vacancies: 2,
        description: 'Testing Free-for-All unlimited job posting without credits.',
        skills: ['TypeScript', 'Node.js'],
        tier: 'featured',
      },
    });
    assert.equal(jobRes.status, 201);
    createdJobId = (jobRes.data as { id: string }).id;

    // Resdex resume download succeeds with 0 credits when paidPlans is false
    const seekerDoc = await UserModel.findOne({ id: seekerId }).lean();
    const resumes = ((seekerDoc as Record<string, unknown> | null)?.resumes as { id: string }[]) || [];
    if (resumes.length > 0) {
      const dlRes = await api(`/api/v1/resumes/${resumes[0].id}`, { token: empToken });
      assert.equal(dlRes.status, 200);
    }
  } finally {
    if (createdJobId) await JobModel.deleteMany({ id: createdJobId });
    await CompanyModel.updateOne({ id: empCompanyId }, { $set: { jobCreditsRemaining: prevCredits } });
  }
});

test('11. Per-Job Candidate Pipeline: Views, Bookmarks, Enriched Details, Rating/Notes & Bulk Status', async () => {
  const [seekerLogin, empLogin, adminLogin] = await Promise.all([
    testActorLogin('jobseeker'),
    testActorLogin('employer'),
    testActorLogin('admin', 'super_admin'),
  ]);
  const seekerToken = (seekerLogin.data as { token: string }).token;
  const empToken = (empLogin.data as { token: string }).token;
  const empCompanyId = (empLogin.data as { user: { companyId: string } }).user.companyId;
  const adminToken = (adminLogin.data as { token: string }).token;

  await api(`/api/v1/companies/${empCompanyId}/verify`, {
    method: 'POST',
    token: adminToken,
    body: { status: 'approved' },
  });

  // Create a fresh job, record a job view + bookmark, then apply
  const jobRes = await api('/api/v1/jobs', {
    method: 'POST',
    token: empToken,
    body: {
      companyId: empCompanyId,
      companyName: 'Pipeline Corp',
      title: `Pipeline Engineer ${Date.now()}`,
      sector: 'it-software',
      district: 'Hyderabad',
      state: 'TS',
      workMode: 'onsite',
      jobType: 'full-time',
      qualification: 'Degree',
      salaryMin: 30000,
      salaryMax: 55000,
      experienceMin: 0,
      experienceMax: 3,
      vacancies: 3,
      description: 'Testing per-job pipeline metrics & candidate details.',
      skills: ['React', 'TypeScript'],
      tier: 'free',
    },
  });
  assert.equal(jobRes.status, 201);
  const jobId = (jobRes.data as { id: string }).id;
  let appId = '';

  try {
    // View job (increments viewsCount) + toggle save
    const viewJobRes = await api(`/api/v1/jobs/${jobId}`);
    assert.equal(viewJobRes.status, 200);
    const saveRes = await api(`/api/v1/applications/saved/${jobId}/toggle`, {
      method: 'POST',
      token: seekerToken,
    });
    assert.equal(saveRes.status, 200);
    assert.equal((saveRes.data as { saved: boolean }).saved, true);

    // Apply to job
    const applyRes = await api('/api/v1/applications/apply', {
      method: 'POST',
      token: seekerToken,
      body: { jobId, coverNote: 'Excited to join!' },
    });
    assert.equal(applyRes.status, 201);
    appId = (applyRes.data as { id: string }).id;

    // Fetch per-job pipeline
    const pipeRes = await api(`/api/v1/applications/employer/pipeline?companyId=${empCompanyId}&jobId=${jobId}`, {
      token: empToken,
    });
    assert.equal(pipeRes.status, 200);
    const pipe = pipeRes.data as {
      companyVerified: boolean;
      jobsSummary: { id: string; views: number; savedCount: number; appliesCount: number; conversionRate: number }[];
      applications: { id: string; candidate: { name: string; skills: string[] } | null; recruiterRating?: number }[];
    };
    assert.equal(pipe.companyVerified, true);
    const jobSum = pipe.jobsSummary.find((j) => j.id === jobId);
    assert.ok(jobSum);
    assert.ok(jobSum.views >= 1);
    assert.ok(jobSum.savedCount >= 1);
    assert.equal(jobSum.appliesCount, 1);
    assert.ok(jobSum.conversionRate > 0);
    assert.equal(pipe.applications.length, 1);
    assert.ok(pipe.applications[0].candidate?.name);

    // Rate + add recruiter note without changing status
    const rateRes = await api(`/api/v1/applications/${appId}/status`, {
      method: 'PATCH',
      token: empToken,
      body: { recruiterRating: 5, employerNotes: 'Strong React fit' },
    });
    assert.equal(rateRes.status, 200);
    assert.equal((rateRes.data as { recruiterRating: number }).recruiterRating, 5);

    // Bulk status move
    const bulkRes = await api('/api/v1/applications/bulk-status', {
      method: 'PATCH',
      token: empToken,
      body: { applicationIds: [appId], status: 'shortlisted' },
    });
    assert.equal(bulkRes.status, 200);
    assert.equal((bulkRes.data as { updatedCount: number }).updatedCount, 1);
  } finally {
    if (appId) await ApplicationModel.deleteMany({ id: appId });
    await api(`/api/v1/applications/saved/${jobId}/toggle`, { method: 'POST', token: seekerToken }).catch(() => {});
    await JobModel.deleteMany({ id: jobId });
  }
});

test('12. DB Pooling Recovery, Consolidated Bootstrap, Lite Session & TTL/Index Schemas', async () => {
  // Pool diagnostics & reconnect recovery after disconnect
  const diag = getDbPoolDiagnostics();
  assert.equal(diag.readyState, 1);
  assert.ok(diag.configuredMaxPoolSize >= 1);
  assert.ok(diag.configuredMaxIdleTimeMS >= 5000);

  await closeDb();
  assert.equal(mongoose.connection.readyState, 0);
  await connectDb();
  assert.equal(mongoose.connection.readyState, 1);

  // Consolidated bootstrap endpoint & Cache-Control headers
  const [bootstrap, pubCfg, masters] = await Promise.all([
    api('/api/v1/cms/bootstrap'),
    api('/api/v1/audit/public-config'),
    api('/api/v1/masters'),
  ]);
  assert.equal(bootstrap.status, 200);
  assert.ok((bootstrap.headers.get('cache-control') || '').includes('s-maxage=60'));
  const bData = bootstrap.data as {
    sections: unknown[];
    banners: unknown[];
    blogs: unknown[];
    featureFlags: Record<string, unknown>;
    realtimeSocket: boolean;
  };
  assert.ok(Array.isArray(bData.sections));
  assert.ok(Array.isArray(bData.banners));
  assert.ok(Array.isArray(bData.blogs));
  assert.equal(typeof bData.realtimeSocket, 'boolean');
  assert.equal(pubCfg.status, 200);
  assert.ok((pubCfg.headers.get('cache-control') || '').includes('s-maxage=60'));
  assert.equal(masters.status, 200);
  assert.ok((masters.headers.get('cache-control') || '').includes('s-maxage=300'));

  // Lite session check returns core auth identity without heavy arrays
  const seekerLogin = await testActorLogin('jobseeker');
  const seekerToken = (seekerLogin.data as { token: string }).token;
  const liteSess = await api('/api/v1/auth/session?lite=1', { token: seekerToken });
  assert.equal(liteSess.status, 200);
  const liteUser = (liteSess.data as { user: Record<string, unknown> }).user;
  assert.ok(liteUser?.id);
  assert.equal(liteUser?.resumes, undefined);

  // Verify TTL & key compound indexes exist on schema definitions
  const notifIndexes = NotificationModel.schema.indexes();
  assert.ok(notifIndexes.some(([spec, opts]) => spec.expireAt === 1 && opts?.expireAfterSeconds === 0));
  const emailIndexes = EmailLogModel.schema.indexes();
  assert.ok(emailIndexes.some(([spec, opts]) => spec.expireAt === 1 && opts?.expireAfterSeconds === 0));
  const viewLogIndexes = CandidateViewLogModel.schema.indexes();
  assert.ok(viewLogIndexes.some(([spec]) => spec.companyId === 1 && spec.action === 1 && spec.viewedAt === -1));
  const appIndexes = ApplicationModel.schema.indexes();
  assert.ok(appIndexes.some(([spec]) => spec.companyId === 1 && spec.appliedAt === -1));
});
