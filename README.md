# JobzNext (`jobznext.com`)

**Connecting Talent. Creating Opportunities. Empowering Careers.**

Regional multi-sector job portal focused on **Andhra Pradesh (26 districts)** and **Telangana (33 districts)** in **English** and **తెలుగు (Telugu)**.

## How to Run

1. Install dependencies:
   ```bash
   npm install
   ```
2. Start the full-stack dev server (Express + Vite on port 3000):
   ```bash
   npm run dev
   ```
3. Run unit tests:
   ```bash
   npx tsx --test src/utils/domainLogic.test.ts
   ```
4. Build for production:
   ```bash
   npm run build && npm start
   ```

## Default Users & Demo Logins (1-Click on `/login` and `/admin/login`)

- **Job Seeker:** `karthik.seeker@jobznext.com` (alias: `seeker@jobznext.com`, Mobile: `+91 90000 11223`, Password: `demo1234`, OTP: `123456`)
- **Employer / Job Poster:** `hr@deccantechlabs.jobznext.com` (alias: `employer@jobznext.com`, Mobile: `+91 90000 22334`, Password: `demo1234`, OTP: `123456`)
- **Staffing Agency Job Poster:** `poster@jobznext.com` (alias: `jobposter@jobznext.com`, Mobile: `+91 90000 22445`, Password: `demo1234`, OTP: `123456`)
- **Super Admin (`/admin/login`, mandatory 2FA `654321`):** `super_admin@jobznext.com` (alias: `admin@jobznext.com`, Mobile: `+91 90000 33000`, Password: `admin1234`)
- **Other Admin Sub-Roles (`/admin/login`, mandatory 2FA `654321`):**
  - `moderator@jobznext.com`
  - `content_editor@jobznext.com`
  - `support_agent@jobznext.com`
  - `finance@jobznext.com`
  - `sales_manager@jobznext.com`

## Folder Map

- `server.ts` — Express server + Gemini Interactions API endpoints (`/api/ai/*`) with automatic offline mock fallback when `GEMINI_API_KEY` is unset.
- `src/types/` — All TypeScript domain models.
- `src/data/` — 16 sectors, 26 AP + 33 TS districts (English & Telugu), and deterministic seed generator (60 companies, 400 jobs, 30 walk-ins, 60 govt notifications, 12 blogs, 8 contests/sessions).
- `src/services/` — REST-like async service layer backed by `localStorage` (`src/services/api.ts`) + AI endpoint client (`src/services/aiClient.ts`).
- `src/i18n/` — `en.json`, `te.json`, and `I18nProvider`.
- `src/components/` — Reusable UI primitives, DataTable, Carousel, domain cards, brand SVG logo, and abstract illustrations.
- `src/layouts/` — `PublicLayout`, `SeekerDashboardLayout`, `EmployerLayout`, and `AdminLayout`.
- `src/pages/` — Public site, Seeker dashboard (7 routes), Employer portal (8 routes), Admin console (9 routes), Prepare & AI tools, SEO & Trust pages.

## Connecting a Real Backend Later

All UI components call async functions in `src/services/api.ts` (`jobsService`, `authService`, `applicationsService`, etc.). Replace the `withLatency(() => ...)` `localStorage` implementations with `fetch('/api/...')` calls pointing to your Node.js/MongoDB or Cloud SQL backend without changing UI components.

## Assumptions & Feature-Flagged / Simulated Items

- **Persistence:** Uses `localStorage` (`jobznext_db_v1`) so all created jobs, applications, alerts, CMS edits, and moderation actions persist across reloads in AI Studio without external database provisioning.
- **Payments & Verification:** Employer checkout simulates Razorpay test mode and calculates real 18% GST (CGST+SGST for AP/TS `36`/`37` GSTINs, IGST otherwise). Document uploads (resumes, GST certificates) store file metadata locally.
- **AI Features:** Powered server-side via `@google/genai` (`ai.interactions.create` with `gemini-helium`). If `GEMINI_API_KEY` is absent in the runtime environment, endpoints clearly return a `source: "mock"` label.
- **Mobile App Badges:** Displayed as "Coming soon" in the footer as requested.
- **Legal Pages:** Privacy, Terms, Refund Policy, and Summons pages are clearly marked `Draft: Needs Legal Review`.
