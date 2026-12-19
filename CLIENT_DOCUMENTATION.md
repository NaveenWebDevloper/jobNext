# JobzNext (`jobznext.com`) — Client Demo & Feature Documentation

**Tagline:** *Connecting Talent. Creating Opportunities. Empowering Careers.*  
**Version:** Interactive Client Demo (v1.0)  
**Primary Region:** Andhra Pradesh (26 Districts) & Telangana (33 Districts)  
**Languages:** English & Telugu (`తెలుగు`)

---

## 1. Executive Summary — What This Website Is About

**JobzNext** is a multi-sector, bilingual (English & Telugu) regional job portal built specifically for **Andhra Pradesh and Telangana**. Its layout, clean card hierarchy, search-first hero, horizontal carousels, and Career Prepare hub are visually inspired by **Naukri.com**, while being simplified and tailored for:

- **White-collar & IT talent** (HITEC City, Gachibowli, Visakhapatnam, Vijayawada, Tirupati)
- **Freshers, Graduates, Diploma & ITI candidates**
- **Blue-collar & skilled trade workers** (Electricians, Technicians, CNC Operators, Drivers, Helpers)
- **Women returning to work & rural/semi-urban seekers**
- **Government & PSU job aspirants** (APPSC, TSPSC, Railways, Banking, Police, Teaching)
- **Direct Employers, SMEs, Staffing Agencies & Recruitment Consultants**

### Core Product Highlights
- **16 Industry Sectors:** IT & Software, Banking & Finance, Healthcare & Pharma, Education, Engineering, Manufacturing, Sales & Marketing, BPO & KPO, Government Jobs, Construction & Real Estate, Logistics & Transportation, Hospitality, Retail & E-commerce, HR & Administration, Overseas Jobs, and Skilled & Unskilled Trades.
- **59 Bilingual Districts:** All **26 Andhra Pradesh districts** and **33 Telangana districts** mapped in both English and Telugu (`తెలుగు`) with district-level job counts and filters.
- **Three Role-Based Applications in One Platform:**
  1. **Public Job Portal + Job Seeker Dashboard** (`/`, `/jobs`, `/dashboard/*`)
  2. **Employer & Staffing Job Poster Portal** (`/employer/*`)
  3. **Super Admin & Staff Operations Console** (`/admin/login`, `/admin/*`)
- **Zero-Fee Safety First:** Built-in automated spam keyword detection (flags fee demands, UPI scams, and deposit requests), unverified employer contact masking, mandatory MEA licence notices for overseas jobs, and an **AI Job Scam Checker**.

---

## 2. How to Access the Live Demo & Default Login Accounts

For effortless client review, the platform includes **pre-seeded realistic data** (60 verified/pending companies, 400 jobs, 30 walk-ins, 60 government notifications, 12 bilingual career blogs, and 8 quizzes/contests/sessions) and **one-click demo logins**.

### A. One-Click Demo Access
- **Public Users, Job Seekers & Employers:** Visit `/login` and click any of the instant login buttons on the left panel.
- **Admin & Staff Sub-Roles:** Visit `/admin/login` and click any of the **6 role cards** to test role-based access control.

### B. Default User Credentials

| Role | Name / Organization | Primary Email (Alias Email) | Mobile | Password | OTP / 2FA | Redirect Route |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Job Seeker** | Karthikeya Rao | `karthik.seeker@jobznext.com` *(or `seeker@jobznext.com`)* | `+91 90000 11223` | `demo1234` | OTP: `123456` | `/dashboard` |
| **Employer / Job Poster (Direct HR)** | Deccan TechLabs Pvt Ltd | `hr@deccantechlabs.jobznext.com` *(or `employer@jobznext.com`)* | `+91 90000 22334` | `demo1234` | OTP: `123456` | `/employer` |
| **Staffing Agency Job Poster** | Godavari MicroFin Services | `poster@jobznext.com` *(or `jobposter@jobznext.com`)* | `+91 90000 22445` | `demo1234` | OTP: `123456` | `/employer` |
| **Super Admin** | Platform Super Admin | `super_admin@jobznext.com` *(or `admin@jobznext.com`)* | `+91 90000 33000` | `admin1234` | 2FA: `654321` | `/admin` |

### C. Additional Admin Sub-Roles (Accessible at `/admin/login` with 2FA `654321`)
Each staff role dynamically restricts the Admin sidebar and permissions:
1. **Super Admin (`super_admin@jobznext.com`)** — Full access (Dashboard, Verification, Moderation, Users, CMS, Masters, Payments, Support, Settings & CRM)
2. **Moderator (`moderator@jobznext.com`)** — Employer verification, job moderation & spam queue, users, abuse reports
3. **Content Editor (`content_editor@jobznext.com`)** — Homepage CMS ordering/banners, government job notifications, bilingual masters
4. **Support Agent (`support_agent@jobznext.com`)** — Support tickets, user lookup, block/unblock actions
5. **Finance (`finance@jobznext.com`)** — Employer plans, GST revenue reports & invoices
6. **Sales Manager (`sales_manager@jobznext.com`)** — Employer verification, plans/payments, CRM pipeline

---

## 3. Complete Feature Inventory

### 3.1 Public Website & Discovery Pages (Naukri-Inspired)
- **Sticky Navigation Header & Mobile Bottom Bar:** Brand logo, quick links (*Jobs, Walk-ins, Govt Jobs, Prepare, Companies*), inline pill search bar, English / `తెలుగు` toggle, Light / Dark mode toggle, notification bell with unread indicator, and profile/menu pill.
- **Home Page (`/`) — 13 Modular CMS-Controlled Sections:**
  1. Dismissible announcement promo strip (`DRIVE'26`)
  2. Personalized logged-in Job Seeker snapshot (profile completeness meter, matched jobs, upcoming interview alert)
  3. Search-first Hero with 3-part pill search bar (Keyword + Voice Search mic + AP/TS District autocomplete), quick filter chips (*Fresher, Experienced, 10th/ITI, Women Returning, WFH, Near Me*), and hero floating illustrations
  4. *"I want to..."* Quick Action Cards + trust bar with animated platform counters
  5. Dark Sponsored Hiring Banner
  6. Featured & Latest Jobs horizontal carousel
  7. Browse by 16 Sectors grid with live job counts
  8. Browse by 59 Districts (Telangana 33 / Andhra Pradesh 26 tab switcher)
  9. Walk-ins & Campus Drives carousel + Government Jobs grid
  10. Top Hiring Companies carousel with industry filter chips (*All, IT Services, BFSI, Manufacturing*)
  11. **Prepare & Career Hub:** Daily Quizzes carousel, Role Explorer (with salary, skills & hiring company avatars), AI Spoken-English & Aptitude card, Interview Q&A & Scam Checker card, Contests & Expert Sessions carousel, and Resume Builder promo
  12. Career Guidance Blog with category filter tabs
  13. Employer Hiring CTA Strip + Zero-Fee Fraud Alert Banner
- **Job Search & Filters (`/jobs`):**
  - Multi-facet filtering: Keyword/Skill/Company (supports Telugu keyword mapping such as `ఎలక్ట్రీషియన్` → `Electrician`), District, Sector, Experience, Salary range, Job Type, Work Mode, Qualification (`10th`, `Intermediate`, `ITI`, `Diploma`, `Degree`, `PG`), Posted Within, Walk-in Only, Women-Friendly, WFH Only, Fresher-Friendly, Verified Employers Only, and Government Only.
  - Sort by *Newest* or *Highest Salary*, pagination (*Load More*), recent searches history, **Compare up to 2–3 Jobs side-by-side**, and **1-Click Save Search as Job Alert**.
- **Job Detail Page (`/jobs/:id`):**
  - Full bilingual job summary, match score percentage (for logged-in seekers), verified employer badge, screening questions, **2-Tap Quick Apply Modal** with **AI Cover Note Generator**, overseas MEA safety acknowledgement, similar jobs, save/follow company, **Report Job** modal, and **Schema.org `JobPosting` JSON-LD** injection for SEO.
- **Walk-ins & Campus Drives (`/walk-ins`):** Filterable by *Today / Tomorrow / This Weekend* and *Walk-ins / Campus Drives / Virtual & District Job Fairs*, with free pass confirmation.
- **Government Jobs (`/govt-jobs`):** Filterable across *Latest, State, Central, Banking, Railway, Police, Teaching, PSU* notifications, results, and admit cards.
- **MEA-Verified Overseas Jobs (`/overseas`):** Mandatory MEA Recruiting Agent safety checklist + filtered international listings.
- **Companies Directory & Company Profile (`/companies`, `/companies/:id`):** Search verified employers across AP & TS, view company ratings, reviews, salary insights, and active openings.
- **Prepare & AI Career Hub (`/prepare`):**
  - **Daily Quizzes & Aptitude:** Timed MCQ quizzes with instant score breakdown, explanations, +50 XP / streak rewards, and weekly AP & TS leaderboard.
  - **Role Readiness:** Role cards comparing regional average salary and required skills.
  - **Spoken English Assessment (AI):** Microphone recording (`MediaRecorder`) or transcript input with Fluency, Clarity, Grammar, and Percentile scoring (capped at 3 free attempts/day).
  - **Contests & Expert Sessions:** Free registration + printable **Participation Certificate** modal.
  - **Interview Q&A & Experiences:** Community interview rounds + **AI "Tell Me About Yourself" Script Generator** + Submit Experience modal.
  - **AI Job Scam Checker:** Paste any suspicious WhatsApp/SMS/email job offer to get a safety verdict (*Safe / Be careful / Likely scam*) and warning reasons.
- **Career Blog (`/blog`):** Bilingual articles for freshers, ITI/blue-collar trades, women returners, and interview preparation.
- **Programmatic SEO Landing Pages:** Pre-configured pages for `/jobs-in-hyderabad`, `/software-jobs-in-vijayawada`, `/government-jobs-telangana`, `/electrician-jobs-in-guntur`, and `/10th-pass-jobs-in-andhra-pradesh`.
- **Employer Landing, Pricing, Help & Trust Pages:** `/for-employers`, `/pricing`, `/help` (searchable FAQ), `/contact`, `/grievance`, `/report`, `/about`, `/fraud-alert`, `/trust-safety`, `/privacy`, `/terms`, `/refund-policy`, and `/summons`.
- **Official Support Emails Displayed:** `jobs@jobznext.com`, `careers@jobznext.com`, `recruiters@jobznext.com`, `support@jobznext.com`, `contact@jobznext.com`.
- **Accessibility & Performance Features:**
  - **Smooth Scrolling:** Lenis is enabled on public and discovery pages only, and is disabled for users who prefer reduced motion.
  - **Public-page Motion:** GSAP staggers the home hero reveal, while Framer Motion adds discovery-card entrances and micro-interactions. The hero subheadline types in English and Telugu; reduced-motion users see the full text without animation.
  - **Low-Bandwidth Lite Mode** toggle (reduces visual illustrations for rural/2G-3G networks).
  - **Floating JobzNext Guide Assistant** (English & Telugu career helper widget).
  - **Privacy & Cookie Preference Banner** (DPDP Act aligned).

---

### 3.2 Job Seeker Dashboard (`/dashboard/*` — 7 Protected Routes)
1. **Home (`/dashboard`):** Profile strength score, XP & streak badges, application/saved/referral summary stats, recommended jobs with skill-match percentages, and a **3-Step Skippable Onboarding Wizard**.
2. **My Applications (`/dashboard/applications`):** Vertical application status timeline (*Applied → Shortlisted → Interview → Selected / Rejected*), scheduled interview slot details, and candidate *Withdraw* action.
3. **Saved Jobs (`/dashboard/saved`):** Bookmarked jobs with quick unsave and apply access.
4. **Job Alerts (`/dashboard/alerts`):** Create up to 10 custom keyword/district alerts with Instant/Daily/Weekly frequency and In-App/Email/WhatsApp/SMS toggles; pause/resume/delete anytime.
5. **Profile, Resume Builder & Document Vault (`/dashboard/profile`):**
   - **AI Resume Auto-Fill:** Paste existing CV or WhatsApp bio text to extract name, headline, experience, skills, and summary.
   - **Core & Blue-Collar Profile:** Trade/specialty field, driving licence toggle, returning-after-break toggle, and profile privacy controls (*All verified employers / Applied companies only / Hidden*).
   - **8-Template Resume Builder:** Includes *Modern Hyderabad Tech*, *Simple 1-Page Blue-Collar / ITI*, *Classic Corporate*, *Pharma & Lab*, *Banking & Accounts*, *Fresher Campus*, *Telugu Bilingual*, and *Minimal Executive* — with section reordering, live ATS resume score, and PDF print/save.
   - **Document Vault:** Manage up to 5 resumes and set a default for 2-tap Quick Apply.
6. **Notifications & Recruiter Messages (`/dashboard/messages`, `/dashboard/notifications`):** Unread alert center + two-way recruiter messaging inbox with phone-number safety masking.
7. **Account & Privacy Settings (`/dashboard/settings`):** Language switch, Dark/Light theme, Lite Mode, active sessions viewer (*Log out of all other devices*), and **DPDP Data Rights** (*Download my data as JSON* and *Delete account*).

---

### 3.3 Employer & Staffing Job Poster Portal (`/employer/*` — 8 Protected Routes)
1. **Dashboard (`/employer`):** Verification status alert, active jobs, new applicants, scheduled interviews, resume credits, and a **7-day Views vs Applications Recharts Bar Chart**.
2. **Post a Job (`/employer/post-job`):** 3-step wizard (*Basics → Details & AI → Preview & Plan*) featuring:
   - English + optional Telugu job title
   - **AI Job Description Helper** (auto-drafts description and skills)
   - Walk-in & Overseas MEA toggles
   - Automated **anti-spam risk scanner** (flags registration fee/deposit keywords to `pending_review`)
   - Mandatory **Zero-Fee Employer Safety Declaration**
3. **My Jobs (`/employer/jobs`):** Status tabs (*All, Active, Pending Review, Paused, Expired, Draft, Closed*), Pause/Resume/Close actions, and **Bulk CSV Upload validator**.
4. **Candidates ATS Kanban (`/employer/candidates`):** Interactive **5-column Drag-and-Drop Kanban board** (*New → Shortlisted → Interview → Hired → Rejected*), slide-over candidate drawer with screening answers & recruiter notes, and **Export CSV**.
5. **Find Candidates (`/employer/find-candidates`):** District-filtered candidate database respecting privacy rules, with **1-credit contact unlock**.
6. **Interviews & Walk-In Drives (`/employer/interviews`):** Publish regional walk-in/campus events directly to the public `/walk-ins` page.
7. **Plans, Credits & GST Billing (`/employer/billing`):** Plan selection (*Starter Free ₹0, Growth Hiring ₹4,999, Enterprise ₹14,999*), coupon support (`TELUGU20`), automatic **18% GST breakdown** (**CGST 9% + SGST 9%** for AP `37` / TS `36` GSTINs; **IGST 18%** for other states), simulated test checkout, and printable **GST Tax Invoices**.
8. **Company Profile, Verification & Team (`/employer/company`):** GSTIN/CIN/PAN submission, document upload for Admin verification, and recruiter/viewer team invite manager.

---

### 3.4 Super Admin Console (`/admin/*` — 9 Protected Routes)
Accessible separately via `/admin/login` with mandatory 2FA (`654321`) and RBAC permissions:
1. **Platform Overview (`/admin`):** Total users, active/pending jobs, applications, pending GST/CIN verifications, MTD revenue (incl. 18% GST), and **Recharts Growth Area Chart**.
2. **Employer Verification Queue (`/admin/verification`):** Approve, request info, or reject companies with CSV export.
3. **Job Moderation & Spam Signals (`/admin/moderation`):** Filter *All / Pending Review / Overseas*, inspect automated spam risk badges, and approve or reject listings.
4. **Users, Staff & Impersonation (`/admin/users`):** Search users, **Block/Unblock** accounts, and **1-Click "Login-as" Impersonation** (displays an active impersonation banner with *Exit to Admin*).
5. **Content & Homepage CMS (`/admin/content`):** Reorder/show/hide homepage sections live, quick-publish Government Job Notifications, and send **Platform-Wide Broadcast Notifications**.
6. **Bilingual Masters (`/admin/masters`):** Reference view of all 16 Sectors, 59 AP/TS Districts (EN/తెలుగు), and standardized skills.
7. **Payments & GST Reports (`/admin/payments`):** Full transaction ledger with CGST/SGST/IGST breakdown and CSV export.
8. **Support Tickets & Fraud Blacklist (`/admin/support`):** Resolve grievance/fraud/support tickets and add keywords, phone numbers, emails, or companies to the platform blacklist.
9. **Feature Flags, CRM & Audit Logs (`/admin/settings`):** Live toggle switches (e.g., *Prepare Section, AI Tools, Maintenance Mode*), B2B & College Partnership CRM pipeline (*New → Contacted → Proposal → Won → Lost*), and immutable Audit Log trail.

---

## 4. What Works Right Now vs. What Is Simulated / Requires API Keys (Important for Client Review)

Because this delivery is a **self-contained interactive demo** (without external paid APIs, live payment gateways, or a production cloud database attached yet), some features run on **simulated local persistence** or **automatic offline fallbacks**. Please review this transparent breakdown with the client:

### 4.1 AI Features & `GEMINI_API_KEY` Dependency
All 6 AI endpoints in `server.ts` use the official `@google/genai` SDK (`gemini-helium` model via `ai.interactions.create`) when `GEMINI_API_KEY` is configured in the server environment.

**What happens in the Demo when `GEMINI_API_KEY` is NOT configured (or invalid):**  
Every AI endpoint automatically falls back without crashing and explicitly labels the response as `Offline / Mock` in the UI so the client knows whether live AI responded or the demo fallback responded:

| AI Feature | Endpoint | Live Behavior (With `GEMINI_API_KEY`) | Demo Fallback Behavior (Without `GEMINI_API_KEY`) |
| :--- | :--- | :--- | :--- |
| **JobzNext Guide Chatbot** | `POST /api/ai/guide` | Live bilingual EN/TE career assistant powered by Gemini | Returns structured offline guidance pointing to `/jobs`, `/walk-ins`, and zero-fee safety rules (`Offline Guide Response`) |
| **AI Job Description Helper** | `POST /api/ai/job-description` | Tailored bilingual JD + 4–6 extracted skills via Gemini | Returns deterministic JD template + standard skills (`Offline template`) |
| **AI Resume Parser** | `POST /api/ai/resume-parse` | Extracts name, headline, skills, years & summary from pasted CV text | Extracts first lines & defaults cleanly (`Offline parser`) |
| **AI Cover Note Generator** | `POST /api/ai/cover-note` | Writes a custom 3-sentence cover note tailored to the job & candidate | Returns clean template cover note (`Offline`) |
| **AI Spoken-English Evaluator** | `POST /api/ai/spoken-english` | Evaluates audio/transcript for fluency, clarity, grammar & percentile | Scores based on transcript word length & gives structured feedback (`Mock Offline Score`). *Note: Mic recording captures audio locally via browser `MediaRecorder`, while transcript evaluation works in both browsers.* |
| **AI "Tell Me About Yourself" Script** | `POST /api/ai/tell-me-about-yourself` | Custom 60-second interview pitch using user profile & target role | Generates template pitch using user's name, education & skills (`Offline AI template`) |
| **AI Job Scam Checker** | `POST /api/ai/scam-check` | Context-aware Gemini scam risk analysis + reasons | Runs real regex keyword rules (registration fee, UPI, deposit, Aadhaar/OTP phishing, fake visa guarantees) and outputs verdict (`Offline Heuristic`) |

> **Client Note on Voice Search (`HomePage`):** Browser voice search uses the native Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`). It works in supported Chromium browsers (Chrome/Edge) with microphone permission and falls back gracefully with an informational toast in unsupported headless/Safari environments.

---

### 4.2 Features Using Demo Simulation / Missing Third-Party Keys

| Area | Current Demo Implementation | What Is Needed for Production Launch |
| :--- | :--- | :--- |
| **Database & Persistence** | All data (jobs, applications, users, CMS edits, alerts, tickets, audit logs) persists in browser **`localStorage` (`jobznext_db_v1`)** with realistic 200–500ms simulated API latency in `src/services/api.ts`. Clearing browser storage resets to seed data. | Swap `localStorage` calls in `src/services/api.ts` for REST/GraphQL endpoints connected to **MongoDB / PostgreSQL (Cloud SQL) / Firebase Firestore**. |
| **Authentication (OTP, Email, Google Sign-In, 2FA, CAPTCHA)** | Mobile OTP accepts demo code **`123456`**; Admin 2FA accepts **`654321`**; "Continue with Google", "Forgot Password", and CAPTCHA checkboxes are UI/flow demos without real SMS/email delivery or OAuth tokens. | Integrate **Firebase Auth** or **MSG91 / Twilio** for live SMS OTP, **Google OAuth 2.0**, **Google reCAPTCHA / Cloudflare Turnstile**, and **TOTP 2FA**. |
| **Payments & GST Checkout** | Employer checkout (`/employer/billing`) uses a **Mock Razorpay Test Mode** modal. Coupon (`TELUGU20`) and 18% GST math (CGST+SGST vs IGST) are real calculations, and GST invoices are printable, but no real payment is processed. | Add **Razorpay / Cashfree / Stripe** live API keys (`RAZORPAY_KEY_ID`, `RAZORPAY_SECRET`) and webhook verification on the Express server. |
| **WhatsApp, SMS & Email Notifications** | Alert preferences (Email / SMS / WhatsApp) and recruiter messages save in app state and trigger in-app notifications; no external SMS, WhatsApp, or SMTP emails are sent. | Connect **Meta WhatsApp Business API**, **DLT-registered SMS gateway**, and **SendGrid / AWS SES** for `jobs@`, `recruiters@`, and `support@jobznext.com`. |
| **File Uploads (Resumes, GST/PAN Docs, Bulk CSV)** | Selecting a PDF/DOCX resume, GST verification certificate, or bulk CSV file validates/reads metadata locally and updates state without uploading binaries to cloud storage. | Connect **AWS S3 / Google Cloud Storage / Cloudinary** with virus scanning and signed download URLs. |
| **Govt Jobs & Employer GSTIN/MEA Verification** | Government notifications and company GSTIN/MEA checks use seeded data and manual Admin approval queues rather than live government APIs. | Integrate automated GST/MCA verification APIs and a scheduled scraper/RSS feed or CMS workflow for APPSC/TSPSC/SSC updates. |
| **Mobile Apps & Legal Pages** | Footer mobile app badges are marked **"Coming soon"**; Privacy Policy, Terms, Refund Policy, and Summons pages are marked **`Draft: Needs Legal Review`**. | Have legal counsel finalize DPDP-compliant policies prior to public launch; build native/PWA or React Native mobile apps if needed. |

---

## 5. Technical Architecture & Project Structure

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, React Router v7 (lazy-loaded route chunks), Recharts, Lucide Icons, Google Fonts (`Plus Jakarta Sans` & `Noto Sans Telugu`).
- **Backend Proxy:** Express (`server.ts`) running on port `3000`, hosting `/api/health` and `/api/ai/*` endpoints so `GEMINI_API_KEY` stays strictly server-side.
- **Clean Service Abstraction:** All UI components communicate strictly through async functions in `src/services/api.ts` and `src/services/aiClient.ts`, making backend migration straightforward without rewriting UI screens.

### Key Directory Map
- `server.ts` — Express server + Gemini Interactions API proxy + offline mock fallbacks
- `src/types/` — Central TypeScript domain models
- `src/data/` — 16 sectors, 59 AP/TS districts, deterministic dataset generator (`seedData.ts`), default login credentials
- `src/services/` — Mock REST API (`api.ts`), local storage engine (`storage.ts`), AI client (`aiClient.ts`)
- `src/utils/` — Pure domain business logic (`domainLogic.ts`: job match score, spam detection, INR salary formatting, GST calculation, Telugu search normalization, profile completeness) + unit tests (`domainLogic.test.ts`)
- `src/i18n/` — Bilingual English (`en.json`) & Telugu (`te.json`) translation dictionaries
- `src/layouts/` — Public, Job Seeker Dashboard, Employer Portal, and Admin Console layouts
- `src/pages/` — All public, seeker, employer, and admin views

---

## 6. Environment Configuration & Verification Commands

### Environment Variables (`.env.example`)
```env
# GEMINI_API_KEY: Required for live Gemini AI API calls (Guide, JD Helper, Resume Parser, Scam Check, Spoken English).
# When omitted, AI endpoints automatically use clearly-labeled offline mock fallbacks.
GEMINI_API_KEY="MY_GEMINI_API_KEY"

# APP_URL: Hosted application URL (used for self-referential links and future OAuth callbacks).
APP_URL="MY_APP_URL"
```

### Developer Commands
- **Install dependencies:** `npm install`
- **Run full-stack app (Port 3000):** `npm run dev`
- **Type-check:** `npm run lint` (`tsc --noEmit`)
- **Run domain unit tests:** `npx tsx --test src/utils/domainLogic.test.ts` *(6/6 unit tests passing)*
- **Production build & start:** `npm run build && npm start`

---

## 7. Recommended Client Walkthrough Flow (10-Minute Demo Script)

1. **Public Portal & Telugu Localization (2 mins):** Show `/` homepage (inspired by Naukri's card/carousel rhythm), toggle **తెలుగు** in the header, search `"React"` or `"Electrician"` by district, and compare two jobs side-by-side.
2. **Job Seeker Experience (2 mins):** Go to `/login`, click **Login as Job Seeker**, view match scores, click **Apply Now** on a job with the **AI Cover Note**, then open `/dashboard/profile` to demonstrate the **8-Template Resume Builder** and **AI Resume Parser**.
3. **Prepare & Anti-Scam Safety (2 mins):** Open `/prepare`, demo a timed quiz (+50 XP), test the **AI Job Scam Checker** with a fake fee message (*"Pay ₹1500 registration fee via UPI"*), and open the floating **JobzNext Guide** widget.
4. **Employer / Job Poster Portal (2 mins):** Switch via `/login` to **Employer / Job Poster** (or **Staffing Job Poster**), walk through the **3-step Post a Job** wizard with AI JD Helper, drag a candidate across the **ATS Kanban board** (`/employer/candidates`), and show **18% GST Invoice** generation (`/employer/billing`).
5. **Super Admin Console (2 mins):** Visit `/admin/login` (2FA `654321`), inspect the **Moderation Queue** (spam signals), reorder sections in **Content & CMS**, toggle a **Feature Flag**, and demonstrate **Admin Login-As Impersonation**.
