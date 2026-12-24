import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, test } from 'node:test';
import mongoose from 'mongoose';
import { app } from '../app';
import { connectDb } from '../core/db';
import { seedIfEmpty } from '../core/seed';
import { openApiSpec } from '../docs/openapi';
import { ApplicationModel, JobAlertModel } from '../modules/applications/application.model';
import { OtpCodeModel, RefreshTokenModel } from '../modules/auth/refreshToken.model';
import { EmployerSubscriptionModel, SubscriptionPlanModel, TransactionModel } from '../modules/billing/billing.model';
import { PromoBannerModel } from '../modules/cms/cms.model';
import { InterviewModel } from '../modules/interviews/interview.model';
import { JobModel } from '../modules/jobs/job.model';
import { RecruiterFolderModel } from '../modules/recruiter/recruiter.model';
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
    EmployerSubscriptionModel.deleteMany({ planId: { $in: cleanupIds.planIds } }),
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
  const demoSeeker = await api('/api/v1/auth/demo-login', {
    method: 'POST',
    body: { role: 'jobseeker' },
  });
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
    api('/api/v1/auth/demo-login', { method: 'POST', body: { role: 'jobseeker' } }),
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
    api('/api/v1/auth/demo-login', { method: 'POST', body: { role: 'admin', adminSubRole: 'super_admin' } }),
  ]);
  const seekerToken = (seekerLogin.data as { token: string }).token;
  const seekerUser = (seekerLogin.data as { user: { id: string } }).user;
  const empToken = (empReg.data as { token: string }).token;
  const empUser = (empReg.data as { user: { companyId: string } }).user;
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
    api('/api/v1/auth/demo-login', { method: 'POST', body: { role: 'employer' } }),
    api('/api/v1/auth/demo-login', { method: 'POST', body: { role: 'admin', adminSubRole: 'super_admin' } }),
  ]);
  const empToken = (empLogin.data as { token: string }).token;
  const empUser = (empLogin.data as { user: { companyId: string } }).user;
  const adminToken = (adminLogin.data as { token: string }).token;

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
