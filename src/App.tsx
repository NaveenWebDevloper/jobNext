import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { I18nProvider } from './i18n';
import { AppProvider } from './store/AppContext';
import { ToastContainer, Skeleton } from './components/ui';
import { TourProvider } from './components/tour/TourProvider';
import { RoleGuard } from './components/RouteGuards';
import { PublicLayout } from './layouts/PublicLayout';

import { HomePage } from './pages/HomePage';
import { JobsPage } from './pages/JobsPage';
import { JobDetailPage } from './pages/JobDetailPage';

const EmployerLayout = lazy(() => import('./layouts/DashboardLayout').then((m) => ({ default: m.EmployerLayout })));
const SeekerDashboardLayout = lazy(() => import('./layouts/DashboardLayout').then((m) => ({ default: m.SeekerDashboardLayout })));
const AdminLayout = lazy(() => import('./layouts/AdminLayout').then((m) => ({ default: m.AdminLayout })));
const AuthPage = lazy(() => import('./pages/AuthPage').then((m) => ({ default: m.AuthPage })));
const AdminLoginPage = lazy(() => import('./pages/AdminLoginPage').then((m) => ({ default: m.AdminLoginPage })));
const ResetPasswordPage = lazy(() => import('./pages/ResetPasswordPage').then((m) => ({ default: m.ResetPasswordPage })));
const BlogPage = lazy(() => import('./pages/PublicContentPages').then((m) => ({ default: m.BlogPage })));
const CompaniesDirectoryPage = lazy(() => import('./pages/PublicContentPages').then((m) => ({ default: m.CompaniesDirectoryPage })));
const CompanyDetailPage = lazy(() => import('./pages/PublicContentPages').then((m) => ({ default: m.CompanyDetailPage })));
const GovtJobsPage = lazy(() => import('./pages/PublicContentPages').then((m) => ({ default: m.GovtJobsPage })));
const OverseasJobsPage = lazy(() => import('./pages/PublicContentPages').then((m) => ({ default: m.OverseasJobsPage })));
const WalkInsPage = lazy(() => import('./pages/PublicContentPages').then((m) => ({ default: m.WalkInsPage })));
const ContactAndReportPage = lazy(() => import('./pages/TrustAndSeoPages').then((m) => ({ default: m.ContactAndReportPage })));
const ForEmployersLandingPage = lazy(() => import('./pages/TrustAndSeoPages').then((m) => ({ default: m.ForEmployersLandingPage })));
const HelpCentrePage = lazy(() => import('./pages/TrustAndSeoPages').then((m) => ({ default: m.HelpCentrePage })));
const PricingPage = lazy(() => import('./pages/TrustAndSeoPages').then((m) => ({ default: m.PricingPage })));
const SeoLandingPage = lazy(() => import('./pages/TrustAndSeoPages').then((m) => ({ default: m.SeoLandingPage })));
const TrustLegalPage = lazy(() => import('./pages/TrustAndSeoPages').then((m) => ({ default: m.TrustLegalPage })));

const PreparePage = lazy(() => import('./pages/PreparePage').then((m) => ({ default: m.PreparePage })));
const NotificationsPage = lazy(() => import('./pages/NotificationsPage').then((m) => ({ default: m.NotificationsPage })));
const PublicResumePage = lazy(() => import('./pages/PublicResumePage').then((m) => ({ default: m.PublicResumePage })));
const SeekerHomePage = lazy(() => import('./pages/seeker/SeekerPages').then((m) => ({ default: m.SeekerHomePage })));
const SeekerApplicationsPage = lazy(() => import('./pages/seeker/SeekerPages').then((m) => ({ default: m.SeekerApplicationsPage })));
const SeekerInterviewsPage = lazy(() => import('./pages/seeker/SeekerPages').then((m) => ({ default: m.SeekerInterviewsPage })));
const SeekerSavedJobsPage = lazy(() => import('./pages/seeker/SeekerPages').then((m) => ({ default: m.SeekerSavedJobsPage })));
const SeekerAlertsPage = lazy(() => import('./pages/seeker/SeekerPages').then((m) => ({ default: m.SeekerAlertsPage })));
const SeekerMessagesPage = lazy(() => import('./pages/seeker/SeekerPages').then((m) => ({ default: m.SeekerMessagesPage })));
const SeekerSettingsPage = lazy(() => import('./pages/seeker/SeekerPages').then((m) => ({ default: m.SeekerSettingsPage })));
const ProfileResumePage = lazy(() => import('./pages/seeker/ProfileResumePage').then((m) => ({ default: m.ProfileResumePage })));
const ProfilePerformancePage = lazy(() => import('./pages/seeker/ProfilePerformancePage').then((m) => ({ default: m.ProfilePerformancePage })));

const EmployerDashboardPage = lazy(() => import('./pages/employer/EmployerPages').then((m) => ({ default: m.EmployerDashboardPage })));
const EmployerPostJobPage = lazy(() => import('./pages/employer/EmployerPages').then((m) => ({ default: m.EmployerPostJobPage })));
const EmployerJobsPage = lazy(() => import('./pages/employer/EmployerPages').then((m) => ({ default: m.EmployerJobsPage })));
const EmployerCandidatesPage = lazy(() => import('./pages/employer/EmployerPages').then((m) => ({ default: m.EmployerCandidatesPage })));
const EmployerFindCandidatesPage = lazy(() => import('./pages/employer/EmployerPages').then((m) => ({ default: m.EmployerFindCandidatesPage })));
const EmployerInterviewsPage = lazy(() => import('./pages/employer/EmployerPages').then((m) => ({ default: m.EmployerInterviewsPage })));
const EmployerBillingPage = lazy(() => import('./pages/employer/EmployerPages').then((m) => ({ default: m.EmployerBillingPage })));
const EmployerCompanyTeamPage = lazy(() => import('./pages/employer/EmployerPages').then((m) => ({ default: m.EmployerCompanyTeamPage })));
const EmployerReportsPage = lazy(() => import('./pages/employer/EmployerPages').then((m) => ({ default: m.EmployerReportsPage })));
const EmployerMessagesPage = lazy(() => import('./pages/employer/EmployerPages').then((m) => ({ default: m.EmployerMessagesPage })));
const EmployerOnboardingPage = lazy(() => import('./pages/employer/EmployerOnboardingPage').then((m) => ({ default: m.EmployerOnboardingPage })));
const EmployerPendingPage = lazy(() => import('./pages/employer/EmployerPendingPage').then((m) => ({ default: m.EmployerPendingPage })));

const AdminDashboardPage = lazy(() => import('./pages/admin/AdminPages').then((m) => ({ default: m.AdminDashboardPage })));
const AdminVerificationPage = lazy(() => import('./pages/admin/AdminPages').then((m) => ({ default: m.AdminVerificationPage })));
const AdminModerationPage = lazy(() => import('./pages/admin/AdminPages').then((m) => ({ default: m.AdminModerationPage })));
const AdminUsersPage = lazy(() => import('./pages/admin/AdminPages').then((m) => ({ default: m.AdminUsersPage })));
const AdminContentCmsPage = lazy(() => import('./pages/admin/AdminPages').then((m) => ({ default: m.AdminContentCmsPage })));
const AdminMastersPage = lazy(() => import('./pages/admin/AdminPages').then((m) => ({ default: m.AdminMastersPage })));
const AdminPaymentsPage = lazy(() => import('./pages/admin/AdminPages').then((m) => ({ default: m.AdminPaymentsPage })));
const AdminSupportPage = lazy(() => import('./pages/admin/AdminPages').then((m) => ({ default: m.AdminSupportPage })));
const AdminSettingsPage = lazy(() => import('./pages/admin/AdminPages').then((m) => ({ default: m.AdminSettingsPage })));
const AdminCandidatesResumesPage = lazy(() => import('./pages/admin/AdminPages').then((m) => ({ default: m.AdminCandidatesResumesPage })));
const AdminReportsPage = lazy(() => import('./pages/admin/AdminPages').then((m) => ({ default: m.AdminReportsPage })));

function RouteFallback() {
  return (
    <div className="mx-auto max-w-5xl p-8 space-y-4">
      <Skeleton className="h-10 w-64" />
      <Skeleton className="h-56 w-full" />
    </div>
  );
}

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: Error | null }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      return (
        <div className="mx-auto max-w-xl p-8 space-y-4">
          <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-900">
            <h2 className="text-base font-bold mb-1">Something went wrong</h2>
            <p className="font-mono text-xs mb-4">{this.state.error.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function SpaNavigator() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  useEffect(() => {
    const handler = (ev: Event) => {
      const link = (ev as CustomEvent<string>).detail;
      if (link) navigate(link);
    };
    window.addEventListener('jobznext:navigate', handler);
    return () => window.removeEventListener('jobznext:navigate', handler);
  }, [navigate]);
  return null;
}

export default function App() {
  return (
    <AppErrorBoundary>
      <I18nProvider>
        <AppProvider>
          <TourProvider>
          <BrowserRouter>
            <SpaNavigator />
            <AppErrorBoundary>
            <Suspense fallback={<RouteFallback />}>
            <Routes>
              {/* Public Shareable Resume */}
              <Route path="/r/:slug" element={<PublicResumePage />} />

              {/* Public Site */}
              <Route element={<PublicLayout />}>
                <Route path="/" element={<HomePage />} />
                <Route path="/jobs" element={<JobsPage />} />
                <Route path="/jobs/:id" element={<JobDetailPage />} />
                <Route path="/login" element={<AuthPage />} />
                <Route path="/reset-password" element={<ResetPasswordPage />} />
                <Route path="/walk-ins" element={<WalkInsPage />} />
                <Route path="/govt-jobs" element={<GovtJobsPage />} />
                <Route path="/overseas" element={<OverseasJobsPage />} />
                <Route path="/companies" element={<CompaniesDirectoryPage />} />
                <Route path="/companies/:id" element={<CompanyDetailPage />} />
                <Route path="/prepare" element={<PreparePage />} />
                <Route path="/blog" element={<BlogPage />} />
                <Route path="/for-employers" element={<ForEmployersLandingPage />} />
                <Route path="/pricing" element={<PricingPage />} />
                <Route path="/help" element={<HelpCentrePage />} />
                <Route path="/contact" element={<ContactAndReportPage />} />
                <Route path="/grievance" element={<ContactAndReportPage defaultCategory="grievance" />} />
                <Route path="/report" element={<ContactAndReportPage defaultCategory="fraud_report" />} />

                {/* Programmatic & Category SEO Landing Pages */}
                <Route
                  path="/it-jobs"
                  element={
                    <SeoLandingPage
                      title="IT & Software Jobs in Andhra Pradesh & Telangana"
                      description="Explore verified Full-Stack, React, Node.js, Java, QA, Cloud, and Data Engineering openings across AP & Telangana."
                      sector="it-software"
                    />
                  }
                />
                <Route
                  path="/non-it-jobs"
                  element={
                    <SeoLandingPage
                      title="Non-IT, Banking, Pharma, Manufacturing & Trade Jobs"
                      description="Explore verified openings across Banking, Healthcare, Manufacturing, Sales, Logistics, and Skilled Trades."
                    />
                  }
                />
                <Route
                  path="/fresher-jobs"
                  element={
                    <SeoLandingPage
                      title="Fresher & Entry-Level Jobs Across AP & Telangana"
                      description="Latest graduate, diploma, ITI, and 10th/12th pass fresher jobs with zero-fee verified employers."
                      fresher
                    />
                  }
                />
                <Route
                  path="/work-from-home-jobs"
                  element={
                    <SeoLandingPage
                      title="Work From Home & Remote Jobs"
                      description="Verified remote and work-from-home roles in Software, Support, Inside Sales, and Operations."
                    />
                  }
                />
                <Route
                  path="/jobs-in-hyderabad"
                  element={
                    <SeoLandingPage
                      title="Latest Jobs in Hyderabad & Secunderabad"
                      description="Explore verified IT, Pharma, BPO, Banking, and Blue-collar openings across HITEC City, Gachibowli, Madhapur, Uppal, and Secunderabad."
                      district="Hyderabad"
                    />
                  }
                />
                <Route
                  path="/software-jobs-in-vijayawada"
                  element={
                    <SeoLandingPage
                      title="Software & IT Jobs in Vijayawada (NTR District)"
                      description="Find React, Java, QA, and Support openings in Vijayawada, Gannavaram, and Mangalagiri IT parks."
                      district="NTR (Vijayawada)"
                      sector="it-software"
                    />
                  }
                />
                <Route
                  path="/government-jobs-telangana"
                  element={
                    <SeoLandingPage
                      title="Government & State Project Jobs in Telangana"
                      description="Latest TSPSC, Railway, Banking, and State contract openings across all 33 Telangana districts."
                      sector="government"
                    />
                  }
                />
                <Route
                  path="/electrician-jobs-in-guntur"
                  element={
                    <SeoLandingPage
                      title="Electrician, ITI & Technician Jobs in Guntur"
                      description="Verified industrial electrician, CNC operator, and plant technician jobs in Guntur, Mangalagiri, and Tenali."
                      district="Guntur"
                      sector="skilled-unskilled"
                    />
                  }
                />
                <Route
                  path="/10th-pass-jobs-in-andhra-pradesh"
                  element={
                    <SeoLandingPage
                      title="10th Pass, ITI & Fresher Jobs in Andhra Pradesh"
                      description="Entry-level delivery, warehouse, retail, manufacturing, and helper jobs across all 26 AP districts."
                      fresher
                    />
                  }
                />

                {/* Trust & Legal Pages */}
                <Route
                  path="/about"
                  element={
                    <TrustLegalPage
                      title="About JobzNext"
                      isLegal={false}
                      summary="JobzNext (jobznext.com) is built for Andhra Pradesh and Telangana — connecting freshers, ITI/Diploma trades, experienced professionals, women returning to work, and regional employers in Telugu and English."
                    />
                  }
                />
                <Route
                  path="/fraud-alert"
                  element={
                    <TrustLegalPage
                      title="Fraud Alert: Never Pay Money for a Job"
                      isLegal={false}
                      summary="JobzNext never authorizes recruiters, agencies, or third parties to demand registration fees, uniform charges, laptop security deposits, or interview fees from job seekers."
                    />
                  }
                />
                <Route
                  path="/trust-safety"
                  element={
                    <TrustLegalPage
                      title="Trust & Safety"
                      isLegal={false}
                      summary="Every employer goes through GSTIN/CIN/PAN verification. Unverified employers have contact details masked, and automated spam keyword filters flag suspicious fee demands."
                    />
                  }
                />
                <Route
                  path="/privacy"
                  element={
                    <TrustLegalPage
                      title="Privacy Policy (DPDP Act Aligned)"
                      summary="This Privacy Policy explains how JobzNext collects, processes, and protects your profile, resume, and phone number with explicit consent controls."
                    />
                  }
                />
                <Route
                  path="/terms"
                  element={
                    <TrustLegalPage
                      title="Terms & Conditions & Employer Agreement"
                      summary="By using JobzNext, employers agree never to charge job seekers any fee, and candidates agree to provide accurate profile and resume information."
                    />
                  }
                />
                <Route
                  path="/refund-policy"
                  element={
                    <TrustLegalPage
                      title="Refund & Credit Note Policy"
                      summary="Unused employer plan credits or duplicate GST transactions are eligible for review and credit-note issuance within 7 business days."
                    />
                  }
                />
                <Route
                  path="/summons"
                  element={
                    <TrustLegalPage
                      title="Summons & Law Enforcement Notices"
                      summary="Official legal notices and cyber-crime requests regarding fraudulent listings can be served to our nodal officer via contact@jobznext.com."
                    />
                  }
                />
              </Route>

              {/* Job Seeker Dashboard (7 menu items) */}
              <Route
                path="/dashboard"
                element={
                  <RoleGuard allowedRoles={['jobseeker']}>
                    <SeekerDashboardLayout />
                  </RoleGuard>
                }
              >
                <Route index element={<SeekerHomePage />} />
                <Route path="applications" element={<SeekerApplicationsPage />} />
                <Route path="interviews" element={<SeekerInterviewsPage />} />
                <Route path="saved" element={<SeekerSavedJobsPage />} />
                <Route path="alerts" element={<SeekerAlertsPage />} />
                <Route path="performance" element={<ProfilePerformancePage />} />
                <Route path="profile" element={<ProfileResumePage />} />
                <Route path="messages" element={<SeekerMessagesPage />} />
                <Route path="notifications" element={<NotificationsPage />} />
                <Route path="settings" element={<SeekerSettingsPage />} />
              </Route>

              {/* Employer Onboarding & Pending Approval (Before Dashboard Unlock) */}
              <Route
                path="/employer/onboarding"
                element={
                  <RoleGuard allowedRoles={['employer', 'agency', 'recruiter']}>
                    <EmployerOnboardingPage />
                  </RoleGuard>
                }
              />
              <Route
                path="/employer/pending-approval"
                element={
                  <RoleGuard allowedRoles={['employer', 'agency', 'recruiter']}>
                    <EmployerPendingPage />
                  </RoleGuard>
                }
              />

              {/* Employer & Recruiter Panel (8 menu items — Requires Admin Verification) */}
              <Route
                path="/employer"
                element={
                  <RoleGuard allowedRoles={['employer', 'agency', 'recruiter']} requireVerifiedCompany>
                    <EmployerLayout />
                  </RoleGuard>
                }
              >
                <Route index element={<EmployerDashboardPage />} />
                <Route path="post-job" element={<EmployerPostJobPage />} />
                <Route path="jobs" element={<EmployerJobsPage />} />
                <Route path="candidates" element={<EmployerCandidatesPage />} />
                <Route path="find-candidates" element={<EmployerFindCandidatesPage />} />
                <Route path="interviews" element={<EmployerInterviewsPage />} />
                <Route path="billing" element={<EmployerBillingPage />} />
                <Route path="company" element={<EmployerCompanyTeamPage />} />
                <Route path="reports" element={<EmployerReportsPage />} />
                <Route path="messages" element={<EmployerMessagesPage />} />
                <Route path="notifications" element={<NotificationsPage />} />
              </Route>

              {/* Super Admin Panel (separate login & dense layout) */}
              <Route path="/admin/login" element={<AdminLoginPage />} />
              <Route
                path="/admin"
                element={
                  <RoleGuard allowedRoles={['admin']} redirectTo="/admin/login">
                    <AdminLayout />
                  </RoleGuard>
                }
              >
                <Route index element={<AdminDashboardPage />} />
                <Route path="verification" element={<AdminVerificationPage />} />
                <Route path="moderation" element={<AdminModerationPage />} />
                <Route path="users" element={<AdminUsersPage />} />
                <Route path="candidates" element={<AdminCandidatesResumesPage />} />
                <Route path="content" element={<AdminContentCmsPage />} />
                <Route path="masters" element={<AdminMastersPage />} />
                <Route path="payments" element={<AdminPaymentsPage />} />
                <Route path="reports" element={<AdminReportsPage />} />
                <Route path="support" element={<AdminSupportPage />} />
                <Route path="notifications" element={<NotificationsPage />} />
                <Route path="settings" element={<AdminSettingsPage />} />
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
          </AppErrorBoundary>
          <ToastContainer />
        </BrowserRouter>
        </TourProvider>
      </AppProvider>
    </I18nProvider>
    </AppErrorBoundary>
  );
}
