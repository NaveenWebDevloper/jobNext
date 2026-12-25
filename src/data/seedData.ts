import type {
  AdminSubRole,
  Application,
  AuditLogEntry,
  BlacklistEntry,
  BlogPost,
  CmsSectionConfig,
  Company,
  CompanyReview,
  ContestOrSession,
  CrmLead,
  FeatureFlags,
  GovtNotification,
  InterviewExperience,
  Job,
  JobAlert,
  JobType,
  MessageThread,
  NotificationItem,
  PromoBannerConfig,
  QualificationLevel,
  QuizTopic,
  SectorId,
  SupportTicket,
  TransactionRecord,
  User,
  WalkInEvent,
  WorkMode,
} from '../types';
import { ALL_DISTRICTS, SECTORS } from './masters';

const PALETTES = [
  '#0052CC',
  '#0F766E',
  '#D97706',
  '#7C3AED',
  '#DC2626',
  '#0284C7',
  '#16A34A',
  '#9333EA',
  '#FF6B00',
  '#003D99',
];

const COMPANY_PREFIXES = [
  'Deccan',
  'Godavari',
  'Krishna',
  'Charminar',
  'Vizag',
  'Amaravati',
  'Kakatiya',
  'Vindhya',
  'Nagarjuna',
  'Sri City',
  'Telangana',
  'Coastal',
  'Rayala',
  'Bhavani',
  'Pragati',
  'Surya',
  'Vamsi',
  'Coromandel',
  'Penna',
  'Manjeera',
];

const COMPANY_SUFFIXES: Record<SectorId, string[]> = {
  'it-software': ['TechLabs Pvt Ltd', 'CloudWorks', 'Systems India'],
  'banking-finance': ['MicroFin Services', 'Capital Trust', 'Grameen FinServ'],
  'healthcare-pharma': ['Lifecare Hospitals', 'BioSynth Pharma', 'Diagnostics'],
  education: ['Vidya Academy', 'Jr. College Network', 'Skill Institute'],
  engineering: ['InfraTech Engg', 'Precision Controls', 'Power Systems'],
  manufacturing: ['AutoComp Industries', 'Polymers Pvt Ltd', 'Steel Works'],
  'sales-marketing': ['GrowthBridge Media', 'AgriMarkets', 'Distribution Corp'],
  'bpo-kpo': ['VoiceConnect BPO', 'DataServe KPO', 'SupportHub'],
  government: ['State Recruitment Cell', 'Public Sector Board', 'District Authority'],
  'construction-real-estate': ['Buildcon Developers', 'Metro Infra', 'Urban Spaces'],
  'logistics-transport': ['SwiftHaul Logistics', 'PortCargo Express', 'ColdChain'],
  hospitality: ['Heritage Hotels', 'Grand Kitchens', 'Resort & Suites'],
  'retail-ecommerce': ['BazaarMart Retail', 'FreshCart Stores', 'Metro Mart'],
  'hr-admin': ['TalentFirst Staffing', 'PeopleOps Partners', 'Workforce India'],
  overseas: ['Global Mobility MEA', 'GulfTech Placements', 'EuroCare Staffing'],
  'skilled-unskilled': ['PowerGrid Contractors', 'FacilityServe', 'Industrial Trades'],
};

const CORE_CITIES = [
  { district: 'Hyderabad', state: 'TS' as const, mandal: 'HITEC City' },
  { district: 'Hyderabad', state: 'TS' as const, mandal: 'Secunderabad' },
  { district: 'Warangal', state: 'TS' as const, mandal: 'Hanamkonda' },
  { district: 'NTR (Vijayawada)', state: 'AP' as const, mandal: 'Benz Circle' },
  { district: 'Visakhapatnam', state: 'AP' as const, mandal: 'Gajuwaka' },
  { district: 'Guntur', state: 'AP' as const, mandal: 'Mangalagiri' },
  { district: 'Tirupati', state: 'AP' as const, mandal: 'Sri City' },
  { district: 'SPSR Nellore', state: 'AP' as const, mandal: 'Krishnapatnam' },
  { district: 'Kurnool', state: 'AP' as const, mandal: 'Orvakal' },
  { district: 'East Godavari (Rajahmundry)', state: 'AP' as const, mandal: 'Rajahmundry Urban' },
  { district: 'Karimnagar', state: 'TS' as const, mandal: 'Karimnagar' },
  { district: 'Nizamabad', state: 'TS' as const, mandal: 'Armoor' },
  { district: 'Khammam', state: 'TS' as const, mandal: 'Khammam' },
];

export function generateCompanies(): Company[] {
  const companies: Company[] = [];
  for (let i = 0; i < 60; i++) {
    const sector = SECTORS[i % SECTORS.length].id;
    const prefix = COMPANY_PREFIXES[i % COMPANY_PREFIXES.length];
    const suffixes = COMPANY_SUFFIXES[sector];
    const suffix = suffixes[Math.floor(i / COMPANY_PREFIXES.length) % suffixes.length];
    const name = `${prefix} ${suffix}`;
    const city = CORE_CITIES[i % CORE_CITIES.length];
    const verified = i % 7 !== 0; // ~85% verified
    const initials = name
      .split(' ')
      .slice(0, 2)
      .map((w) => w[0])
      .join('')
      .toUpperCase();

    companies.push({
      id: `comp-${i + 1}`,
      name,
      sector,
      size: (['11-50', '51-200', '201-1000', '1000+'] as const)[i % 4],
      state: city.state,
      district: city.district,
      address: `Plot ${12 + i}, ${city.mandal}, ${city.district}, ${city.state}`,
      website: `https://www.${prefix.toLowerCase().replace(/\s+/g, '')}.example.com`,
      description: `${name} is a regional employer across ${city.district} and nearby mandals, hiring skilled local talent with transparent salaries and zero candidate fees.`,
      perks: ['PF & ESI Benefits', 'Weekly / Monthly Timely Pay', 'Safe Workplace', 'Skill Training'],
      logoInitials: initials,
      logoColor: PALETTES[i % PALETTES.length],
      rating: Number((3.6 + ((i * 3) % 13) * 0.1).toFixed(1)),
      reviewCount: 18 + ((i * 19) % 420),
      verified,
      verificationStatus: verified ? 'approved' : i % 14 === 0 ? 'needs_info' : 'pending',
      trustScore: verified ? 84 + (i % 15) : 52 + (i % 15),
      womenSafeWorkplace: i % 3 === 0 || sector === 'healthcare-pharma' || sector === 'bpo-kpo',
      gstNumber: city.state === 'TS' ? `36AABCU${1000 + i}R1Z5` : `37AABCU${2000 + i}R1Z2`,
      cinNumber: `U72900${city.state}2019PTC${100000 + i}`,
      isAgency: sector === 'hr-admin' || sector === 'overseas',
      clientNames: sector === 'hr-admin' ? ['Sri City Auto OEM', 'MedPlus Regional Hub'] : undefined,
      plan: i % 5 === 0 ? 'enterprise' : i % 2 === 0 ? 'growth' : 'free',
      credits: 40 + (i % 6) * 20,
      createdAt: '2026-06-15T09:00:00Z',
    });
  }
  return companies;
}

const ROLE_TEMPLATES: Record<
  SectorId,
  { title: string; titleTe: string; qual: QualificationLevel; type: JobType; minSal: number; maxSal: number; skills: string[] }[]
> = {
  'it-software': [
    { title: 'Frontend React Developer', titleTe: 'ఫ్రంట్‌ఎండ్ రియాక్ట్ డెవలపర్', qual: 'Degree', type: 'full-time', minSal: 35000, maxSal: 75000, skills: ['React', 'TypeScript', 'Tailwind CSS', 'REST API'] },
    { title: 'Java Backend Engineer', titleTe: 'జావా బ్యాకెండ్ ఇంజనీర్', qual: 'Degree', type: 'full-time', minSal: 40000, maxSal: 90000, skills: ['Java', 'Spring Boot', 'SQL', 'Microservices'] },
    { title: 'QA Manual & Automation Tester', titleTe: 'క్యూఏ టెస్టర్', qual: 'Degree', type: 'full-time', minSal: 22000, maxSal: 42000, skills: ['Selenium', 'SQL', 'Test Cases', 'API Testing'] },
  ],
  'banking-finance': [
    { title: 'Branch Relationship Officer', titleTe: 'బ్రాంచ్ రిలేషన్‌షిప్ ఆఫీసర్', qual: 'Degree', type: 'full-time', minSal: 20000, maxSal: 34000, skills: ['KYC Verification', 'Retail Loans', 'Customer Service', 'Telugu'] },
    { title: 'Accounts & Tally Executive', titleTe: 'అకౌంట్స్ & టాలీ ఎగ్జిక్యూటివ్', qual: 'Degree', type: 'full-time', minSal: 18000, maxSal: 28000, skills: ['Tally Prime', 'GST Filing', 'Excel', 'Bookkeeping'] },
  ],
  'healthcare-pharma': [
    { title: 'Staff Nurse (B.Sc / GNM)', titleTe: 'స్టాఫ్ నర్సు', qual: 'Diploma', type: 'full-time', minSal: 18000, maxSal: 30000, skills: ['Nursing Care', 'Patient Monitoring', 'ICU Basics', 'Telugu'] },
    { title: 'Medical Lab Technician (DMLT)', titleTe: 'మెడికల్ ల్యాబ్ టెక్నీషియన్', qual: 'Diploma', type: 'full-time', minSal: 15000, maxSal: 24000, skills: ['Phlebotomy', 'Sample Processing', 'Lab Safety', 'Reporting'] },
    { title: 'Pharma QA / QC Chemist', titleTe: 'ఫార్మా క్యూఏ / క్యూసీ కెమిస్ట్', qual: 'Degree', type: 'full-time', minSal: 24000, maxSal: 45000, skills: ['Pharma QA/QC', 'HPLC', 'GMP', 'Documentation'] },
  ],
  education: [
    { title: 'High School Mathematics Teacher', titleTe: 'గణిత ఉపాధ్యాయుడు', qual: 'Degree', type: 'full-time', minSal: 20000, maxSal: 36000, skills: ['Mathematics', 'Classroom Management', 'English', 'Telugu'] },
    { title: 'Primary School Teacher (PRT)', titleTe: 'ప్రాథమిక పాఠశాల టీచర్', qual: 'Degree', type: 'full-time', minSal: 15000, maxSal: 25000, skills: ['Teaching', 'Child Engagement', 'Telugu', 'English Communication'] },
  ],
  engineering: [
    { title: 'AutoCAD Mechanical Design Engineer', titleTe: 'ఆటోక్యాడ్ మెకానికల్ ఇంజనీర్', qual: 'Diploma', type: 'full-time', minSal: 22000, maxSal: 38000, skills: ['AutoCAD', 'SolidWorks', 'GD&T', 'BOM'] },
    { title: 'Electrical Maintenance Engineer', titleTe: 'ఎలక్ట్రికల్ మెయింటెనెన్స్ ఇంజనీర్', qual: 'Diploma', type: 'full-time', minSal: 21000, maxSal: 35000, skills: ['PLC Automation', 'LT/HT Panels', 'Preventive Maintenance'] },
  ],
  manufacturing: [
    { title: 'CNC Machine Operator', titleTe: 'సీఎన్‌సీ మెషిన్ ఆపరేటర్', qual: 'ITI', type: 'full-time', minSal: 16000, maxSal: 25000, skills: ['CNC Operation', 'Micrometer', 'Safety Standards', 'Shift Work'] },
    { title: 'Production Line Supervisor', titleTe: 'ప్రొడక్షన్ సూపర్‌వైజర్', qual: 'Diploma', type: 'full-time', minSal: 20000, maxSal: 32000, skills: ['Line Balancing', 'Quality Control', 'Team Handling', '5S'] },
  ],
  'sales-marketing': [
    { title: 'Field Sales Executive (FMCG / Agri)', titleTe: 'ఫీల్డ్ సేల్స్ ఎగ్జిక్యూటివ్', qual: 'Intermediate', type: 'full-time', minSal: 16000, maxSal: 28000, skills: ['Field Sales', 'Two-Wheeler', 'Telugu', 'Dealer Network'] },
    { title: 'Digital Marketing Specialist', titleTe: 'డిజిటల్ మార్కెటింగ్ స్పెషలిస్ట్', qual: 'Degree', type: 'full-time', minSal: 22000, maxSal: 40000, skills: ['Digital Marketing', 'Meta Ads', 'SEO', 'Content'] },
  ],
  'bpo-kpo': [
    { title: 'Telugu Voice Support Executive', titleTe: 'తెలుగు వాయిస్ సపోర్ట్ ఎగ్జిక్యూటివ్', qual: 'Intermediate', type: 'full-time', minSal: 15000, maxSal: 22000, skills: ['Telugu', 'Customer Support', 'CRM', 'Typing'] },
    { title: 'Non-Voice Data Associate', titleTe: 'నాన్-వాయిస్ డేటా అసోసియేట్', qual: 'Degree', type: 'full-time', minSal: 16500, maxSal: 24000, skills: ['Excel', 'English Communication', 'Data Accuracy'] },
  ],
  government: [
    { title: 'Contract Technical Assistant (State Project)', titleTe: 'కాంట్రాక్ట్ టెక్నికల్ అసిస్టెంట్', qual: 'Diploma', type: 'contract', minSal: 22000, maxSal: 28000, skills: ['Telugu Typing', 'Computer Basics', 'Field Reporting'] },
  ],
  'construction-real-estate': [
    { title: 'Civil Site Supervisor', titleTe: 'సివిల్ సైట్ సూపర్‌వైజర్', qual: 'Diploma', type: 'full-time', minSal: 19000, maxSal: 32000, skills: ['Site Supervision', 'BBS Reading', 'AutoCAD', 'Safety'] },
    { title: 'Real Estate Property Advisor', titleTe: 'ప్రాపర్టీ అడ్వైజర్', qual: 'Intermediate', type: 'full-time', minSal: 18000, maxSal: 40000, skills: ['Client Visits', 'Negotiation', 'Telugu', 'CRM'] },
  ],
  'logistics-transport': [
    { title: 'Delivery Partner (Two-Wheeler)', titleTe: 'డెలివరీ పార్టనర్', qual: '10th', type: 'daily-wage', minSal: 750, maxSal: 1100, skills: ['Two-Wheeler Delivery', 'Smartphone Maps', 'Driving Licence'] },
    { title: 'Heavy Commercial Vehicle Driver', titleTe: 'హెవీ వెహికల్ డ్రైవర్', qual: '10th', type: 'full-time', minSal: 20000, maxSal: 29000, skills: ['Heavy Vehicle Driving', 'Route Knowledge', 'Safety'] },
    { title: 'Warehouse Packing & Inventory Staff', titleTe: 'వేర్‌హౌస్ ప్యాకింగ్ సిబ్బంది', qual: '10th', type: 'full-time', minSal: 13500, maxSal: 19000, skills: ['Warehouse Operations', 'Barcode Scanner', 'Loading'] },
  ],
  hospitality: [
    { title: 'Hotel Front Desk Executive', titleTe: 'హోటల్ ఫ్రంట్ డెస్క్ ఎగ్జిక్యూటివ్', qual: 'Intermediate', type: 'full-time', minSal: 15000, maxSal: 23000, skills: ['Guest Relations', 'Billing', 'English Communication', 'Telugu'] },
    { title: 'South Indian Commis Chef', titleTe: 'సౌత్ ఇండియన్ చెఫ్', qual: '10th', type: 'full-time', minSal: 16000, maxSal: 26000, skills: ['South Indian Cooking', 'Hygiene', 'Kitchen Prep'] },
  ],
  'retail-ecommerce': [
    { title: 'Retail Store Cashier & Billing', titleTe: 'రిటైల్ క్యాషియర్ & బిల్లింగ్', qual: 'Intermediate', type: 'full-time', minSal: 14000, maxSal: 20000, skills: ['POS Billing', 'Cash Handling', 'Customer Service'] },
    { title: 'Showroom Sales Associate', titleTe: 'షోరూమ్ సేల్స్ అసోసియేట్', qual: '10th', type: 'full-time', minSal: 13500, maxSal: 21000, skills: ['Customer Assistance', 'Display Merchandising', 'Telugu'] },
  ],
  'hr-admin': [
    { title: 'HR Recruiter (Bulk & Blue-Collar)', titleTe: 'హెచ్‌ఆర్ రిక్రూటర్', qual: 'Degree', type: 'full-time', minSal: 18000, maxSal: 30000, skills: ['HR Recruitment', 'Sourcing', 'Excel', 'Telugu'] },
    { title: 'Office Administrator', titleTe: 'ఆఫీస్ అడ్మినిస్ట్రేటర్', qual: 'Degree', type: 'full-time', minSal: 16000, maxSal: 25000, skills: ['MS Office', 'Vendor Management', 'Attendance'] },
  ],
  overseas: [
    { title: 'Industrial Electrician (UAE — MEA Verified)', titleTe: 'ఎలక్ట్రీషియన్ (యూఏఈ - విదేశీ)', qual: 'ITI', type: 'contract', minSal: 55000, maxSal: 85000, skills: ['Electrical Wiring', 'Industrial Maintenance', 'Safety'] },
    { title: 'Registered Staff Nurse (Singapore / Gulf)', titleTe: 'స్టాఫ్ నర్సు (విదేశీ)', qual: 'Degree', type: 'contract', minSal: 85000, maxSal: 135000, skills: ['Nursing Care', 'Emergency Response', 'English'] },
  ],
  'skilled-unskilled': [
    { title: 'Certified Industrial Electrician', titleTe: 'ఎలక్ట్రీషియన్', qual: 'ITI', type: 'full-time', minSal: 16000, maxSal: 25000, skills: ['Electrical Wiring', 'Panel Repair', 'Safety'] },
    { title: 'ITI Fitter & Welder (Apprenticeship / Full-time)', titleTe: 'ఐటీఐ ఫిట్టర్ & వెల్డర్', qual: 'ITI', type: 'apprenticeship', minSal: 14500, maxSal: 22000, skills: ['ARC/MIG Welding', 'Pipe Fitting', 'Blueprint Reading'] },
    { title: 'Facility Security Guard', titleTe: 'సెక్యూరిటీ గార్డ్', qual: '10th', type: 'full-time', minSal: 13000, maxSal: 17500, skills: ['Gate Register', 'CCTV Monitoring', 'Night Shift'] },
  ],
};

export function generateJobs(companies: Company[]): Job[] {
  const jobs: Job[] = [];
  for (let i = 0; i < 400; i++) {
    const company = companies[i % companies.length];
    const sector = SECTORS[i % SECTORS.length].id;
    const templates = ROLE_TEMPLATES[sector];
    const tpl = templates[i % templates.length];
    const districtObj = ALL_DISTRICTS[i % ALL_DISTRICTS.length];
    const mandal = districtObj.mandals[i % districtObj.mandals.length];
    const workMode: WorkMode =
      sector === 'it-software' || sector === 'bpo-kpo'
        ? (['onsite', 'hybrid', 'remote'] as const)[i % 3]
        : 'onsite';
    const isWalkIn = i % 9 === 0 && sector !== 'overseas';
    const isOverseas = sector === 'overseas';
    const isGovernment = sector === 'government';
    const fresherFriendly = i % 3 === 0 || tpl.qual === '10th' || tpl.qual === 'ITI';
    const womenFriendly = company.womenSafeWorkplace || i % 4 === 0;
    const salaryPeriod = tpl.type === 'daily-wage' ? 'daily' : 'monthly';
    const postedDaysAgo = i % 24;
    const postedAt = new Date(Date.now() - postedDaysAgo * 86400000).toISOString();
    const expiresAt = new Date(Date.now() + (30 - (i % 15)) * 86400000).toISOString();

    jobs.push({
      id: `job-${i + 1}`,
      companyId: company.id,
      companyName: company.name,
      companyVerified: company.verified,
      title: tpl.title,
      titleTe: tpl.titleTe,
      sector,
      roleCategory: tpl.title,
      district: districtObj.nameEn,
      mandal,
      state: districtObj.state,
      workMode,
      jobType: tpl.type,
      qualification: tpl.qual,
      experienceMin: fresherFriendly ? 0 : 1 + (i % 3),
      experienceMax: fresherFriendly ? 2 : 4 + (i % 4),
      salaryMin: tpl.minSal,
      salaryMax: tpl.maxSal,
      salaryPeriod,
      vacancies: 2 + (i % 12),
      skills: tpl.skills,
      description: `${company.name} is hiring ${tpl.title} in ${districtObj.nameEn} (${mandal}). ${
        fresherFriendly ? 'Freshers and local candidates from nearby mandals are welcome to apply. ' : ''
      }Transparent pay with PF/ESI where applicable. JobzNext employers never charge candidates any registration or deposit fee.`,
      descriptionTe: `${company.name} సంస్థ ${districtObj.nameTe} (${mandal}) లో ${tpl.titleTe} ఉద్యోగాలకు నియామకాలు చేస్తోంది. అర్హత: ${tpl.qual}. ఏ ఉద్యోగానికైనా ఎలాంటి రుసుము చెల్లించాల్సిన అవసరం లేదు.`,
      fresherFriendly,
      womenFriendly,
      isWalkIn,
      walkInDetails: isWalkIn
        ? {
            date: '2026-12-22',
            time: '10:00 AM – 04:00 PM',
            venue: `${company.address}`,
            contactPerson: 'HR Desk (Verified)',
          }
        : undefined,
      isOverseas,
      overseasDetails: isOverseas
        ? {
            country: i % 2 === 0 ? 'UAE (Dubai)' : 'Singapore',
            meaLicenceNo: `B-1420/TG/PER/1000/${2022 + (i % 4)}`,
            visaSponsored: true,
          }
        : undefined,
      isGovernment,
      tier: i % 10 === 0 ? 'featured' : i % 3 === 0 ? 'standard' : 'free',
      status: i === 398 || i === 399 ? 'pending_review' : i === 397 ? 'expired' : 'active',
      spamRiskSignals: [],
      screeningQuestions: [
        {
          id: 'sq-1',
          question: `Are you available to work in ${districtObj.nameEn} (${mandal})?`,
          type: 'yes_no',
          mustHaveAnswer: 'Yes',
        },
        {
          id: 'sq-2',
          question: 'How soon can you join if shortlisted?',
          type: 'text',
        },
      ],
      postedAt,
      expiresAt,
      views: 80 + ((i * 37) % 1400),
      appliesCount: 6 + ((i * 11) % 95),
    });
  }
  return jobs;
}

export function generateWalkIns(companies: Company[]): WalkInEvent[] {
  const events: WalkInEvent[] = [];
  for (let i = 0; i < 30; i++) {
    const company = companies[i % companies.length];
    const dist = ALL_DISTRICTS[i % ALL_DISTRICTS.length];
    const dayOffset = i % 7;
    const d = new Date(Date.now() + dayOffset * 86400000);
    const isoDate = d.toISOString().slice(0, 10);
    const kind = i % 5 === 0 ? 'campus-drive' : i % 9 === 0 ? 'job-fair' : 'walk-in';
    events.push({
      id: `walkin-${i + 1}`,
      title:
        kind === 'campus-drive'
          ? `${dist.nameEn} Poly & Degree Campus Placement Drive`
          : kind === 'job-fair'
            ? `${dist.nameEn} Multi-Sector Mega Job Mela`
            : `${company.name} Direct Walk-In Interview`,
      titleTe:
        kind === 'campus-drive'
          ? `${dist.nameTe} క్యాంపస్ ప్లేస్‌మెంట్ డ్రైవ్`
          : `${company.name} డైరెక్ట్ వాక్-ఇన్ ఇంటర్వ్యూ`,
      companyId: company.id,
      companyName: company.name,
      verified: company.verified,
      type: kind,
      district: dist.nameEn,
      state: dist.state,
      venue: `${dist.mandals[0]} Industrial & Tech Hub, ${dist.nameEn}`,
      date: isoDate,
      time: '09:30 AM – 03:30 PM',
      roles: i % 2 === 0 ? ['Electrician', 'CNC Operator', 'Technician'] : ['Support Associate', 'Sales Executive', 'Accounts'],
      qualification: i % 2 === 0 ? 'ITI' : 'Degree',
      salaryRange: i % 2 === 0 ? '₹16,000 – ₹25,000/mo' : '₹18,000 – ₹32,000/mo',
      status: i === 29 ? 'pending' : 'approved',
    });
  }
  return events;
}

export function generateGovtNotifications(): GovtNotification[] {
  const cats: GovtNotification['category'][] = [
    'State',
    'Central',
    'Banking',
    'Railway',
    'Police',
    'Teaching',
    'PSU',
    'Latest',
  ];
  const titles = [
    { en: 'APPSC Group-II & Technical Posts Notification', te: 'ఏపీపీఎస్సీ గ్రూప్-II & టెక్నికల్ ఉద్యోగాల నోటిఫికేషన్', dept: 'APPSC' },
    { en: 'TSPSC Group-IV Junior Assistant & Typist Recruitment', te: 'టీఎస్‌పీఎస్సీ గ్రూప్-IV జూనియర్ అసిస్టెంట్ నియామకం', dept: 'TSPSC' },
    { en: 'South Central Railway Apprentice & Technician Posts', te: 'దక్షిణ మధ్య రైల్వే అప్రెంటిస్ & టెక్నీషియన్ పోస్టులు', dept: 'SCR Railway' },
    { en: 'IBPS RRB Officer Scale-I & Office Assistant', te: 'ఐబీపీఎస్ ఆర్‌ఆర్‌బీ ఆఫీసర్ & క్లర్క్ ఉద్యోగాలు', dept: 'IBPS Banking' },
    { en: 'AP & Telangana Police Constable Recruitment Update', te: 'ఏపీ & తెలంగాణ పోలీస్ కానిస్టేబుల్ నియామక సమాచారం', dept: 'State Police Board' },
    { en: 'DSC / TRT School Assistant & SGT Teacher Posts', te: 'డీఎస్సీ / టీఆర్‌టీ ఉపాధ్యాయ పోస్టులు', dept: 'Dept. of School Education' },
    { en: 'BHEL & Singareni Collieries Trade Apprentice', te: 'బీహెచ్‌ఈఎల్ & సింగరేణి ట్రేడ్ అప్రెంటిస్', dept: 'PSU Joint Board' },
    { en: 'SSC CHSL & Multi-Tasking Staff (MTS) Regional Zone', te: 'ఎస్‌ఎస్‌సీ సీహెచ్‌ఎస్‌ఎల్ & ఎంటీఎస్ ఉద్యోగాలు', dept: 'SSC Southern Region' },
  ];
  const items: GovtNotification[] = [];
  for (let i = 0; i < 60; i++) {
    const t = titles[i % titles.length];
    const cat = cats[i % cats.length];
    const daysLeft = 3 + (i % 35);
    const lastDate = new Date(Date.now() + daysLeft * 86400000).toISOString().slice(0, 10);
    items.push({
      id: `govt-${i + 1}`,
      title: `${t.en} (${2026} Cycle #${Math.floor(i / 8) + 1})`,
      titleTe: t.te,
      department: t.dept,
      category: cat,
      stateScope: i % 3 === 0 ? 'AP' : i % 3 === 1 ? 'TS' : 'All India',
      vacancies: 45 + ((i * 27) % 1200),
      qualification: i % 3 === 0 ? '10th / ITI' : i % 2 === 0 ? 'Any Degree' : 'Intermediate / Diploma',
      lastDate,
      updateType: (['Notification', 'Admit Card', 'Result', 'Exam Date'] as const)[i % 4],
      officialUrl: 'https://www.ncs.gov.in',
      summary: `Official ${t.dept} recruitment cycle open for eligible candidates across Andhra Pradesh and Telangana. Apply strictly on the official government portal before ${lastDate}.`,
    });
  }
  return items;
}

export const SEED_BLOGS: BlogPost[] = [
  {
    id: 'blog-1',
    title: 'How to Spot Fake Job Offers & UPI Registration Fee Scams in AP & TS',
    titleTe: 'నకిలీ ఉద్యోగ ప్రకటనలు & యూపీఐ ఫీజు మోసాలను గుర్తించడం ఎలా?',
    category: 'Career Advice',
    readTimeMin: 4,
    author: 'JobzNext Trust & Safety Team',
    publishedAt: '2026-12-12',
    excerpt: 'Legitimate employers never ask for security deposits, uniform fees, or interview charges via UPI.',
    content: 'Always verify the GST/CIN Verified Employer badge on JobzNext. Never transfer money for offer letters, laptop security deposits, or visa processing before MEA licence verification.',
  },
  {
    id: 'blog-2',
    title: 'Sri City, Visakhapatnam & Patancheru: Top Manufacturing Hubs Hiring ITI Freshers',
    titleTe: 'శ్రీ సిటీ, వైజాగ్ & పటాన్‌చెరు: ఐటీఐ ఫ్రెషర్లకు టాప్ తయారీ సంస్థలు',
    category: 'Blue-Collar & ITI',
    readTimeMin: 5,
    author: 'Srinivas Rao',
    publishedAt: '2026-12-10',
    excerpt: 'Discover high-growth CNC, electrician, and EV assembly roles with free hostel and PF benefits.',
    content: 'Andhra Pradesh and Telangana industrial corridors are actively onboarding ITI Fitter, Electrician, and Diploma trainees with structured stipend-to-permanent pathways.',
  },
  {
    id: 'blog-3',
    title: 'Returning to Work After a Career Break: A Guide for Women in Telugu States',
    titleTe: 'కెరీర్ విరామం తర్వాత మహిళలకు మళ్ళీ ఉద్యోగ అవకాశాలు',
    category: 'Women Returners',
    readTimeMin: 5,
    author: 'Lakshmi Prasanna',
    publishedAt: '2026-12-08',
    excerpt: 'Flexible hybrid roles in BPO, HR, Accounts, and IT with Women-Safe Workplace certified employers.',
    content: 'Use the Women-Friendly and Returning After Break filters on JobzNext to discover supportive teams offering structured onboarding and daytime shifts.',
  },
  {
    id: 'blog-4',
    title: 'Telugu & English Resume Tips for Freshers and Diploma Graduates',
    titleTe: 'ఫ్రెషర్లు & డిప్లొమా విద్యార్థులకు మెరుగైన రెజ్యూమ్ చిట్కాలు',
    category: 'Interview Tips',
    readTimeMin: 3,
    author: 'Kiran Kumar',
    publishedAt: '2026-12-06',
    excerpt: 'Keep your resume to one clean page highlighting trade skills, district availability, and projects.',
    content: 'Recruiters scan resumes in under 15 seconds. Lead with your district, qualification, key tools, and internship or apprentice hands-on work.',
  },
  {
    id: 'blog-5',
    title: 'Hyderabad HITEC City & Tier-2 Tech Expansion in Vijayawada and Warangal',
    titleTe: 'హైదరాబాద్, విజయవాడ & వరంగల్‌లలో పెరుగుతున్న ఐటీ ఉద్యోగాలు',
    category: 'Telugu States Hiring',
    readTimeMin: 6,
    author: 'Anusha Reddy',
    publishedAt: '2026-12-04',
    excerpt: 'How regional GCCs and mid-size product firms are opening satellite offices in AP and TS.',
    content: 'Beyond Madhapur and Gachibowli, tech parks in Madhurawada (Vizag), Mangalagiri (Guntur), and Hanamkonda are hiring full-stack and QA engineers.',
  },
  {
    id: 'blog-6',
    title: 'Cracking Telugu Voice & Non-Voice BPO Interviews with Confidence',
    titleTe: 'తెలుగు & ఇంగ్లీష్ బీపీఓ ఇంటర్వ్యూలలో విజయం సాధించడం ఎలా?',
    category: 'Interview Tips',
    readTimeMin: 4,
    author: 'Madhavi Latha',
    publishedAt: '2026-12-02',
    excerpt: 'Practice clarity, active listening, and polite objection handling using our Spoken English tool.',
    content: 'Use JobzNext Prepare’s Spoken English assessment to check your fluency and pacing before your next voice process walk-in.',
  },
  ...Array.from({ length: 6 }).map((_, idx) => ({
    id: `blog-${idx + 7}`,
    title: [
      'APPSC & TSPSC Exam Calendar: Balancing Prep with Part-Time Roles',
      'Heavy Vehicle & Fleet Logistics Opportunities Across Coastal AP',
      'Pharma QA/QC Career Roadmap in Genome Valley & Parawada',
      'MEA Verification Checklist Before Accepting Any Gulf or Singapore Job',
      'Retail & Quick-Commerce Boom in Guntur, Tirupati & Karimnagar',
      'How to Prepare for Direct Walk-In Drives in 48 Hours',
    ][idx],
    titleTe: 'ఏపీ & తెలంగాణ ఉద్యోగార్థులకు కెరీర్ గైడ్',
    category: (['Career Advice', 'Telugu States Hiring', 'Interview Tips', 'Blue-Collar & ITI', 'Women Returners'] as const)[idx % 5],
    readTimeMin: 4 + (idx % 3),
    author: 'JobzNext Editorial',
    publishedAt: `2026-11-${25 - idx}`,
    excerpt: 'Practical insights tailored for candidates across rural, semi-urban, and metro hubs of AP & Telangana.',
    content: 'Prepare smartly with verified local labour trends, skill checklists, and zero-fee verified openings on JobzNext.',
  })),
];

export const SEED_QUIZZES: QuizTopic[] = [
  {
    id: 'quiz-aptitude',
    title: 'Quantitative Aptitude',
    titleTe: 'ఆప్టిట్యూడ్ & గణితం',
    tags: ['Percentages', 'Time & Work', 'Ratios'],
    startedCount: '99.5k+ have started',
    durationMin: 10,
    questions: [
      {
        id: 'q1',
        question: 'A technician completes a panel installation in 6 hours and another in 3 hours. Together, how many hours will they take?',
        options: ['2 hours', '4.5 hours', '1.5 hours', '3 hours'],
        correctIndex: 0,
        explanation: 'Combined rate = 1/6 + 1/3 = 1/2 job per hour, so 2 hours.',
      },
      {
        id: 'q2',
        question: 'If a monthly salary of ₹20,000 increases by 15%, what is the new salary?',
        options: ['₹21,500', '₹23,000', '₹22,500', '₹24,000'],
        correctIndex: 1,
        explanation: '15% of 20,000 is 3,000. 20,000 + 3,000 = ₹23,000.',
      },
      {
        id: 'q3',
        question: 'A delivery van travels 180 km from Vijayawada to Rajahmundry in 3 hours. What is its average speed?',
        options: ['50 km/h', '55 km/h', '60 km/h', '65 km/h'],
        correctIndex: 2,
        explanation: '180 / 3 = 60 km/h.',
      },
    ],
  },
  {
    id: 'quiz-iti',
    title: 'ITI Electrical & Safety Basics',
    titleTe: 'ఐటీఐ ఎలక్ట్రికల్ & భద్రత',
    tags: ['Wiring', 'LOTO Safety', 'Ohm Law'],
    startedCount: '42.1k+ have started',
    durationMin: 8,
    questions: [
      {
        id: 'iq1',
        question: 'In a 3-phase industrial supply in India, what is the standard line-to-line voltage?',
        options: ['230 V', '415 V', '110 V', '600 V'],
        correctIndex: 1,
        explanation: 'Standard 3-phase line-to-line voltage is ~415V (400–440V) at 50 Hz.',
      },
      {
        id: 'iq2',
        question: 'What does LOTO stand for in factory electrical maintenance?',
        options: ['Load On Turn Off', 'Lockout Tagout', 'Line Output Test Operation', 'Low Output Trip'],
        correctIndex: 1,
        explanation: 'Lockout-Tagout (LOTO) ensures equipment is de-energized before servicing.',
      },
    ],
  },
  {
    id: 'quiz-dsa',
    title: 'SQL, DSA & Web Basics',
    titleTe: 'ఎస్‌క్యూఎల్ & డీఎస్‌ఏ బేసిక్స్',
    tags: ['SQL Joins', 'Arrays', 'React'],
    startedCount: '68.4k+ have started',
    durationMin: 12,
    questions: [
      {
        id: 'dq1',
        question: 'Which SQL clause filters grouped aggregate results?',
        options: ['WHERE', 'HAVING', 'ORDER BY', 'DISTINCT'],
        correctIndex: 1,
        explanation: 'HAVING filters groups created by GROUP BY.',
      },
      {
        id: 'dq2',
        question: 'What is the time complexity of binary search on a sorted array of n items?',
        options: ['O(n)', 'O(log n)', 'O(n log n)', 'O(1)'],
        correctIndex: 1,
        explanation: 'Binary search halves the search interval each step: O(log n).',
      },
    ],
  },
  {
    id: 'quiz-govt-gk',
    title: 'AP & Telangana Govt GK',
    titleTe: 'ఏపీ & తెలంగాణ జనరల్ నాలెడ్జ్',
    tags: ['APPSC', 'TSPSC', 'Geography'],
    startedCount: '112k+ have started',
    durationMin: 10,
    questions: [
      {
        id: 'gq1',
        question: 'How many districts are currently in Telangana and Andhra Pradesh respectively?',
        options: ['33 and 26', '31 and 25', '33 and 13', '29 and 26'],
        correctIndex: 0,
        explanation: 'Telangana has 33 districts and Andhra Pradesh has 26 districts.',
      },
      {
        id: 'gq2',
        question: 'Which industrial corridor node is located in Tirupati district, AP?',
        options: ['Genome Valley', 'Sri City', 'HITEC City', 'Ramagundam'],
        correctIndex: 1,
        explanation: 'Sri City Integrated Business City is a major industrial hub in Tirupati district.',
      },
    ],
  },
];

export const SEED_CONTESTS_SESSIONS: ContestOrSession[] = [
  {
    id: 'cs-1',
    kind: 'contest',
    title: 'Telugu States Coding & Aptitude Challenge 2026',
    titleTe: 'తెలుగు రాష్ట్రాల కోడింగ్ & ఆప్టిట్యూడ్ ఛాలెంజ్',
    organizer: 'JobzNext Campus Guild',
    dateLabel: '24 Dec · 7:00 PM IST',
    closesIn: 'Entry closes in 2d',
    tags: ['Aptitude', 'SQL/DSA', 'Certificate'],
    participantsCount: 14200,
  },
  {
    id: 'cs-2',
    kind: 'contest',
    title: 'ITI & Diploma Technical Skills Olympiad',
    titleTe: 'ఐటీఐ & డిప్లొమా టెక్నికల్ స్కిల్స్ ఒలింపియాడ్',
    organizer: 'Sri City Skill Forum',
    dateLabel: '27 Dec · 10:00 AM IST',
    closesIn: 'Entry closes in 5d',
    tags: ['Electrical', 'CNC', 'Safety'],
    participantsCount: 6850,
  },
  {
    id: 'cs-3',
    kind: 'contest',
    title: 'Banking & Accounts Speed Test (AP/TS)',
    titleTe: 'బ్యాంకింగ్ & అకౌంట్స్ స్పీడ్ టెస్ట్',
    organizer: 'Deccan Finance Academy',
    dateLabel: '28 Dec · 5:00 PM IST',
    closesIn: 'Entry closes in 6d',
    tags: ['Tally', 'Banking GK', 'Reasoning'],
    participantsCount: 9120,
  },
  {
    id: 'cs-4',
    kind: 'contest',
    title: 'Women Returners Career Readiness Sprint',
    titleTe: 'మహిళా రీటర్నర్స్ కెరీర్ రెడీనెస్ స్ప్రింట్',
    organizer: 'JobzNext Inclusion Cell',
    dateLabel: '30 Dec · 4:00 PM IST',
    closesIn: 'Entry closes in 8d',
    tags: ['Communication', 'HR/Admin', 'Remote'],
    participantsCount: 5340,
  },
  {
    id: 'cs-5',
    kind: 'session',
    title: 'Crack Pharma QA/QC & Biotech Interviews in Hyderabad',
    titleTe: 'ఫార్మా క్యూఏ/క్యూసీ ఇంటర్వ్యూల ప్రత్యేక సెషన్',
    organizer: 'BioSynth Pharma HR',
    dateLabel: '21 Dec · 6:00 PM IST',
    closesIn: 'Entry closes in 1d',
    tags: ['Pharma', 'Freshers', 'Live Q&A'],
    participantsCount: 3410,
    speaker: 'Dr. Padmavathi N, Head QA',
    recordingAvailable: true,
  },
  {
    id: 'cs-6',
    kind: 'session',
    title: 'How to Build a Standout Resume for Vizag & Vijayawada Employers',
    titleTe: 'వైజాగ్ & విజయవాడ కంపెనీల కోసం బలమైన రెజ్యూమ్ తయారీ',
    organizer: 'JobzNext Career Mentors',
    dateLabel: '23 Dec · 5:30 PM IST',
    closesIn: 'Entry closes in 3d',
    tags: ['Resume', 'Telugu/English', 'Freshers'],
    participantsCount: 7890,
    speaker: 'Raghavendra M, Lead Recruiter',
    recordingAvailable: true,
  },
  {
    id: 'cs-7',
    kind: 'session',
    title: 'Overseas Jobs Without Scams: Verifying MEA Licences',
    titleTe: 'విదేశీ ఉద్యోగాలలో మోసాల నుండి రక్షణ: MEA లైసెన్స్ తనిఖీ',
    organizer: 'JobzNext Trust & Safety',
    dateLabel: '26 Dec · 11:00 AM IST',
    closesIn: 'Entry closes in 4d',
    tags: ['Overseas', 'Safety', 'Blue-Collar'],
    participantsCount: 4120,
    speaker: 'Suresh Babu, Compliance Advisor',
  },
  {
    id: 'cs-8',
    kind: 'session',
    title: 'APPSC & TSPSC + Private Sector Dual Strategy',
    titleTe: 'ప్రభుత్వ & ప్రైవేట్ ఉద్యోగాలకు ద్వంద్వ ప్రణాళిక',
    organizer: 'Kakatiya Career Circle',
    dateLabel: '29 Dec · 6:30 PM IST',
    closesIn: 'Entry closes in 7d',
    tags: ['Govt Exams', 'Career Strategy'],
    participantsCount: 11200,
    speaker: 'Venkatesh Rao, Mentor',
  },
];

export const SEED_USERS: User[] = [
  {
    id: 'user-seeker-1',
    name: 'Karthikeya Varma',
    email: 'karthik.seeker@jobznext.com',
    phone: '+91 90000 11223',
    role: 'jobseeker',
    avatarInitials: 'KV',
    avatarColor: '#0052CC',
    emailVerified: true,
    twoFactorEnabled: false,
    blocked: false,
    createdAt: '2026-08-10T10:00:00Z',
    consent: {
      termsAcceptedAt: '2026-08-10T10:00:00Z',
      privacyAcceptedAt: '2026-08-10T10:00:00Z',
      marketingOptIn: true,
      marketingUpdatedAt: '2026-08-10T10:00:00Z',
    },
    sessions: [
      { id: 'sess-1', device: 'Chrome on Android (Mobile)', location: 'Hyderabad, TS', lastActiveAt: '2026-12-19T10:15:00Z', current: true },
      { id: 'sess-2', device: 'Chrome on Windows Laptop', location: 'Vijayawada, AP', lastActiveAt: '2026-12-17T18:40:00Z' },
    ],
    profile: {
      headline: 'B.Tech Graduate · React, SQL & Operations Enthusiast',
      headlineTe: 'బీటెక్ గ్రాడ్యుయేట్ · రియాక్ట్, ఎస్‌క్యూఎల్ నైపుణ్యాలు',
      seekerCategory: 'fresher',
      qualification: 'Degree',
      experienceYears: 1,
      currentDistrict: 'Hyderabad',
      mandal: 'HITEC City',
      preferredDistricts: ['Hyderabad', 'NTR (Vijayawada)', 'Visakhapatnam'],
      preferredSectors: ['it-software', 'bpo-kpo', 'banking-finance'],
      skills: [
        { name: 'React', level: 'intermediate' },
        { name: 'TypeScript', level: 'intermediate' },
        { name: 'SQL', level: 'beginner' },
        { name: 'Telugu', level: 'expert' },
        { name: 'English Communication', level: 'intermediate' },
      ],
      languages: ['Telugu', 'English', 'Hindi'],
      certifications: ['NPTEL Web Development', 'SQL Foundations'],
      expectedSalaryMin: 25000,
      expectedSalaryMax: 45000,
      noticePeriod: 'Immediate',
      hasDrivingLicence: true,
      returningAfterBreak: false,
      privacyMode: 'all',
      hiddenCompanyIds: [],
      blockedCompanyIds: [],
      onboardingCompleted: true,
      xp: 340,
      streakDays: 4,
      badges: ['Profile Pioneer', 'Quiz Explorer'],
      vaultDocuments: [
        { id: 'vdoc-1', label: 'B.Tech Provisional Certificate.pdf', sharedWithApplied: true, uploadedAt: '2026-11-01' },
      ],
    },
    resumes: [
      {
        id: 'res-1',
        name: 'Karthikeya_Varma_Resume_2026.pdf',
        sizeKb: 184,
        uploadedAt: '2026-12-01',
        isDefault: true,
        templateId: 'modern-blue',
        data: {
          fullName: 'Karthikeya Varma',
          phone: '+91 90000 11223',
          email: 'karthik.seeker@jobznext.com',
          district: 'Hyderabad, Telangana',
          headline: 'Frontend Developer & Operations Graduate',
          summary: 'Motivated graduate with hands-on React, TypeScript, and SQL project experience looking for entry-level roles in Hyderabad or Vijayawada.',
          experience: [
            { role: 'Web Intern', company: 'Deccan TechLabs', duration: 'May 2026 – Aug 2026', details: 'Built responsive dashboards and internal search tools.' },
          ],
          education: [
            { degree: 'B.Tech CSE', institution: 'JNTUH Affiliated College, Hyderabad', year: '2026' },
          ],
          skills: ['React', 'TypeScript', 'SQL', 'Tailwind CSS', 'Telugu', 'English'],
          languages: ['Telugu (Native)', 'English (Fluent)', 'Hindi'],
          sectionOrder: ['summary', 'experience', 'education', 'skills', 'languages'],
        },
      },
    ],
    savedJobIds: ['job-1', 'job-4', 'job-10'],
    recentlyViewedJobIds: ['job-1', 'job-2'],
    followedCompanyIds: ['comp-1', 'comp-3'],
  },
  {
    id: 'user-employer-1',
    name: 'Sailaja Rao (HR Lead)',
    email: 'hr@deccantechlabs.jobznext.com',
    phone: '+91 90000 22334',
    role: 'employer',
    employerTeamRole: 'owner',
    companyId: 'comp-1',
    avatarInitials: 'SR',
    avatarColor: '#0F766E',
    emailVerified: true,
    twoFactorEnabled: false,
    blocked: false,
    createdAt: '2026-07-01T09:00:00Z',
    consent: { termsAcceptedAt: '2026-07-01T09:00:00Z', privacyAcceptedAt: '2026-07-01T09:00:00Z', marketingOptIn: false },
    sessions: [
      { id: 'esess-1', device: 'Chrome on MacBook', location: 'Hyderabad, TS', lastActiveAt: '2026-12-19T09:45:00Z', current: true },
    ],
  },
  {
    id: 'user-agency-1',
    name: 'Krishnaiah G (Job Poster / Staffing)',
    email: 'poster@jobznext.com',
    phone: '+91 90000 22445',
    role: 'agency',
    employerTeamRole: 'recruiter',
    companyId: 'comp-2',
    avatarInitials: 'KG',
    avatarColor: '#D97706',
    emailVerified: true,
    twoFactorEnabled: false,
    blocked: false,
    createdAt: '2026-07-15T09:00:00Z',
    consent: { termsAcceptedAt: '2026-07-15T09:00:00Z', privacyAcceptedAt: '2026-07-15T09:00:00Z', marketingOptIn: false },
    sessions: [
      { id: 'asess-agency-1', device: 'Edge on Windows Desktop', location: 'Visakhapatnam, AP', lastActiveAt: '2026-12-19T09:30:00Z', current: true },
    ],
  },
  ...(['super_admin', 'moderator', 'content_editor', 'support_agent', 'finance', 'sales_manager'] as AdminSubRole[]).map(
    (subRole, idx): User => ({
      id: `user-admin-${subRole}`,
      name: {
        super_admin: 'Prabhakar Reddy (Super Admin)',
        moderator: 'Swathi K (Moderator)',
        content_editor: 'Harish G (Content Editor)',
        support_agent: 'Divya P (Support Agent)',
        finance: 'Naresh M (Finance Lead)',
        sales_manager: 'Bhaskar T (Sales Manager)',
      }[subRole],
      email: `${subRole}@jobznext.com`,
      phone: `+91 90000 3300${idx}`,
      role: 'admin',
      adminSubRole: subRole,
      avatarInitials: subRole.slice(0, 2).toUpperCase(),
      avatarColor: PALETTES[idx % PALETTES.length],
      emailVerified: true,
      twoFactorEnabled: true,
      blocked: false,
      createdAt: '2026-06-01T08:00:00Z',
      consent: { termsAcceptedAt: '2026-06-01T08:00:00Z', privacyAcceptedAt: '2026-06-01T08:00:00Z', marketingOptIn: false },
      sessions: [
        { id: `asess-${idx}`, device: 'Admin Console Desktop', location: 'Hyderabad HQ', lastActiveAt: '2026-12-19T10:00:00Z', current: true },
      ],
    })
  ),
];

export const DEFAULT_LOGIN_ACCOUNTS = [
  {
    roleLabel: 'Job Seeker',
    name: 'Karthikeya Varma',
    email: 'karthik.seeker@jobznext.com',
    aliasEmail: 'seeker@jobznext.com',
    phone: '+91 90000 11223',
    password: 'demo1234',
    otpOr2Fa: 'OTP: 123456',
  },
  {
    roleLabel: 'Employer / Job Poster',
    name: 'Sailaja Rao (Deccan TechLabs)',
    email: 'hr@deccantechlabs.jobznext.com',
    aliasEmail: 'employer@jobznext.com',
    phone: '+91 90000 22334',
    password: 'demo1234',
    otpOr2Fa: 'OTP: 123456',
  },
  {
    roleLabel: 'Staffing Job Poster',
    name: 'Krishnaiah G (Godavari Capital)',
    email: 'poster@jobznext.com',
    aliasEmail: 'jobposter@jobznext.com',
    phone: '+91 90000 22445',
    password: 'demo1234',
    otpOr2Fa: 'OTP: 123456',
  },
  {
    roleLabel: 'Super Admin',
    name: 'Prabhakar Reddy',
    email: 'super_admin@jobznext.com',
    aliasEmail: 'admin@jobznext.com',
    phone: '+91 90000 33000',
    password: 'admin1234',
    otpOr2Fa: '2FA: 654321',
  },
] as const;

export function generateSeedApplications(): Application[] {
  const now = Date.now();
  return [
    {
      id: 'app-1',
      jobId: 'job-1',
      jobTitle: 'Frontend React Developer',
      companyId: 'comp-1',
      companyName: 'Deccan TechLabs Pvt Ltd',
      seekerId: 'user-seeker-1',
      seekerName: 'Karthikeya Varma',
      seekerPhone: '+91 90000 11223',
      seekerDistrict: 'Hyderabad',
      seekerSkills: ['React', 'TypeScript', 'SQL'],
      resumeId: 'res-1',
      resumeName: 'Karthikeya_Varma_Resume_2026.pdf',
      coverNote: 'Available immediately in HITEC City.',
      screeningAnswers: { 'sq-1': 'Yes', 'sq-2': 'Immediate' },
      matchScore: 92,
      status: 'interview',
      employerNotes: 'Strong React portfolio.',
      employerTags: ['Shortlisted', 'Local'],
      interviewSlot: {
        date: '2026-12-22',
        time: '11:30 AM',
        mode: 'Video',
        locationOrLink: 'https://meet.jobznext.example/deccan-react',
      },
      timeline: [
        { status: 'applied', label: 'Application Submitted', at: new Date(now - 4 * 86400000).toISOString() },
        { status: 'viewed', label: 'Resume Viewed by HR', at: new Date(now - 3 * 86400000).toISOString() },
        { status: 'shortlisted', label: 'Shortlisted for Technical Round', at: new Date(now - 2 * 86400000).toISOString() },
        { status: 'interview', label: 'Interview Scheduled (22 Dec, 11:30 AM)', at: new Date(now - 86400000).toISOString() },
      ],
      appliedAt: new Date(now - 4 * 86400000).toISOString(),
      updatedAt: new Date(now - 86400000).toISOString(),
    },
    {
      id: 'app-2',
      jobId: 'job-17',
      jobTitle: 'Java Backend Engineer',
      companyId: 'comp-1',
      companyName: 'Deccan TechLabs Pvt Ltd',
      seekerId: 'user-seeker-2',
      seekerName: 'Sravani Devi',
      seekerPhone: '+91 90000 55441',
      seekerDistrict: 'NTR (Vijayawada)',
      seekerSkills: ['Java', 'Spring Boot', 'SQL'],
      resumeId: 'res-sravani',
      resumeName: 'Sravani_Java_2Yr.pdf',
      screeningAnswers: { 'sq-1': 'Yes', 'sq-2': '15 Days' },
      matchScore: 88,
      status: 'applied',
      timeline: [{ status: 'applied', label: 'Application Submitted', at: new Date(now - 86400000).toISOString() }],
      appliedAt: new Date(now - 86400000).toISOString(),
      updatedAt: new Date(now - 86400000).toISOString(),
    },
    {
      id: 'app-3',
      jobId: 'job-1',
      jobTitle: 'Frontend React Developer',
      companyId: 'comp-1',
      companyName: 'Deccan TechLabs Pvt Ltd',
      seekerId: 'user-seeker-3',
      seekerName: 'Mahesh Babu P',
      seekerPhone: '+91 90000 66778',
      seekerDistrict: 'Warangal',
      seekerSkills: ['React', 'Tailwind CSS', 'Git'],
      resumeId: 'res-mahesh',
      resumeName: 'Mahesh_Frontend.pdf',
      screeningAnswers: { 'sq-1': 'Yes', 'sq-2': 'Immediate' },
      matchScore: 84,
      status: 'shortlisted',
      timeline: [
        { status: 'applied', label: 'Application Submitted', at: new Date(now - 2 * 86400000).toISOString() },
        { status: 'shortlisted', label: 'Shortlisted', at: new Date(now - 86400000).toISOString() },
      ],
      appliedAt: new Date(now - 2 * 86400000).toISOString(),
      updatedAt: new Date(now - 86400000).toISOString(),
    },
    {
      id: 'app-4',
      jobId: 'job-2',
      jobTitle: 'Branch Relationship Officer',
      companyId: 'comp-2',
      companyName: 'Godavari Capital Trust',
      seekerId: 'user-seeker-1',
      seekerName: 'Karthikeya Varma',
      seekerPhone: '+91 90000 11223',
      seekerDistrict: 'Hyderabad',
      seekerSkills: ['English Communication', 'Telugu'],
      resumeId: 'res-1',
      resumeName: 'Karthikeya_Varma_Resume_2026.pdf',
      screeningAnswers: { 'sq-1': 'Yes', 'sq-2': 'Immediate' },
      matchScore: 76,
      status: 'viewed',
      timeline: [
        { status: 'applied', label: 'Application Submitted', at: new Date(now - 5 * 86400000).toISOString() },
        { status: 'viewed', label: 'Viewed by Recruiter', at: new Date(now - 3 * 86400000).toISOString() },
      ],
      appliedAt: new Date(now - 5 * 86400000).toISOString(),
      updatedAt: new Date(now - 3 * 86400000).toISOString(),
    },
    {
      id: 'app-5',
      jobId: 'job-8',
      jobTitle: 'Telugu Voice Support Executive',
      companyId: 'comp-8',
      companyName: 'Vindhya VoiceConnect BPO',
      seekerId: 'user-seeker-1',
      seekerName: 'Karthikeya Varma',
      seekerPhone: '+91 90000 11223',
      seekerDistrict: 'Hyderabad',
      seekerSkills: ['Telugu', 'English Communication'],
      resumeId: 'res-1',
      resumeName: 'Karthikeya_Varma_Resume_2026.pdf',
      screeningAnswers: { 'sq-1': 'Yes', 'sq-2': 'Immediate' },
      matchScore: 89,
      status: 'selected',
      timeline: [
        { status: 'applied', label: 'Application Submitted', at: new Date(now - 10 * 86400000).toISOString() },
        { status: 'shortlisted', label: 'Shortlisted', at: new Date(now - 8 * 86400000).toISOString() },
        { status: 'interview', label: 'HR Interview Completed', at: new Date(now - 6 * 86400000).toISOString() },
        { status: 'selected', label: 'Offer Extended', at: new Date(now - 2 * 86400000).toISOString() },
      ],
      appliedAt: new Date(now - 10 * 86400000).toISOString(),
      updatedAt: new Date(now - 2 * 86400000).toISOString(),
    },
    {
      id: 'app-6',
      jobId: 'job-6',
      jobTitle: 'CNC Machine Operator',
      companyId: 'comp-6',
      companyName: 'Amaravati AutoComp Industries',
      seekerId: 'user-seeker-1',
      seekerName: 'Karthikeya Varma',
      seekerPhone: '+91 90000 11223',
      seekerDistrict: 'Hyderabad',
      seekerSkills: ['SQL'],
      resumeId: 'res-1',
      resumeName: 'Karthikeya_Varma_Resume_2026.pdf',
      screeningAnswers: { 'sq-1': 'No', 'sq-2': '30 Days' },
      matchScore: 48,
      status: 'rejected',
      timeline: [
        { status: 'applied', label: 'Application Submitted', at: new Date(now - 9 * 86400000).toISOString() },
        { status: 'rejected', label: 'Position requires ITI Mechanical/CNC trade', at: new Date(now - 7 * 86400000).toISOString() },
      ],
      appliedAt: new Date(now - 9 * 86400000).toISOString(),
      updatedAt: new Date(now - 7 * 86400000).toISOString(),
    },
  ];
}

export const SEED_ALERTS: JobAlert[] = [
  {
    id: 'alert-1',
    userId: 'user-seeker-1',
    title: 'React & Software Jobs in Hyderabad',
    keywords: 'React, Frontend, SQL',
    district: 'Hyderabad',
    sector: 'it-software',
    frequency: 'daily',
    channels: { email: true, inApp: true, sms: false, whatsapp: true },
    active: true,
    createdAt: '2026-11-20T09:00:00Z',
  },
  {
    id: 'alert-2',
    userId: 'user-seeker-1',
    title: 'APPSC / TSPSC Govt Updates',
    keywords: 'APPSC, TSPSC',
    sector: 'government',
    frequency: 'instant',
    channels: { email: true, inApp: true, sms: true, whatsapp: false },
    active: true,
    createdAt: '2026-12-01T11:00:00Z',
  },
];

export const SEED_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'notif-1',
    userId: 'user-seeker-1',
    title: 'Interview scheduled with Deccan TechLabs',
    body: 'Your video interview for Frontend React Developer is scheduled for 22 Dec at 11:30 AM.',
    type: 'interview',
    link: '/dashboard/applications',
    read: false,
    createdAt: '2026-12-19T08:30:00Z',
  },
  {
    id: 'notif-2',
    userId: 'user-seeker-1',
    title: '14 new jobs match your Hyderabad alert',
    body: 'Fresh openings in IT & Software and BPO & KPO near HITEC City.',
    type: 'alert',
    link: '/jobs?district=Hyderabad',
    read: false,
    createdAt: '2026-12-18T17:00:00Z',
  },
  {
    id: 'notif-3',
    userId: 'user-seeker-1',
    title: 'Safety Reminder: Never Pay for Interviews',
    body: 'Verified employers on JobzNext never charge candidates any registration or deposit fee.',
    type: 'system',
    link: '/fraud-alert',
    read: true,
    createdAt: '2026-12-15T10:00:00Z',
  },
];

export const SEED_THREADS: MessageThread[] = [
  {
    id: 'thread-1',
    jobId: 'job-1',
    jobTitle: 'Frontend React Developer',
    employerUserId: 'user-employer-1',
    employerName: 'Sailaja Rao (HR Lead)',
    companyName: 'Deccan TechLabs Pvt Ltd',
    seekerId: 'user-seeker-1',
    seekerName: 'Karthikeya Varma',
    blocked: false,
    messages: [
      {
        id: 'm-1',
        senderId: 'user-employer-1',
        senderRole: 'employer',
        text: 'Hi Karthikeya, we shortlisted your profile for Frontend React Developer. Are you comfortable with 22 Dec 11:30 AM video interview?',
        sentAt: '2026-12-18T14:20:00Z',
      },
      {
        id: 'm-2',
        senderId: 'user-seeker-1',
        senderRole: 'jobseeker',
        text: 'Yes ma’am, thank you! I am available at 11:30 AM on 22 Dec.',
        sentAt: '2026-12-18T14:35:00Z',
      },
    ],
  },
];

export const SEED_REVIEWS: CompanyReview[] = [
  {
    id: 'rev-1',
    companyId: 'comp-1',
    authorName: 'Praveen K.',
    role: 'Software Engineer',
    rating: 4.5,
    pros: 'Transparent pay, helpful senior mentors, zero overtime pressure.',
    cons: 'Limited parking near HITEC City campus.',
    createdAt: '2026-11-28',
  },
  {
    id: 'rev-2',
    companyId: 'comp-3',
    authorName: 'Sireesha M.',
    role: 'QA Executive',
    rating: 4.2,
    pros: 'Clean lab facilities, timely PF/ESI, safe transport for women.',
    cons: 'Rotational shifts during audit months.',
    createdAt: '2026-12-03',
  },
];

export const SEED_INTERVIEW_EXPERIENCES: InterviewExperience[] = [
  {
    id: 'ie-1',
    companyName: 'Deccan TechLabs Pvt Ltd',
    role: 'Frontend React Developer',
    difficulty: 'Moderate',
    outcome: 'Selected',
    roundsSummary: 'Round 1: 20-min JS/React fundamentals + live form state task. Round 2: HR & Hyderabad location alignment.',
    tips: 'Focus on clean component structure and practical array/object questions.',
    status: 'approved',
    createdAt: '2026-12-05',
  },
  {
    id: 'ie-2',
    companyName: 'Amaravati AutoComp Industries',
    role: 'ITI Fitter & CNC Operator',
    difficulty: 'Easy',
    outcome: 'Selected',
    roundsSummary: 'Practical Vernier Caliper measurement test + safety rules interview in Telugu.',
    tips: 'Bring original ITI trade certificate and Aadhaar copy for verification.',
    status: 'approved',
    createdAt: '2026-12-08',
  },
];

export const DEFAULT_CMS_SECTIONS: CmsSectionConfig[] = [
  { id: 'hero', label: 'Hero Search & Quick Chips', visible: true, order: 1 },
  { id: 'quick_actions', label: 'I Want To... Quick Cards', visible: true, order: 2 },
  { id: 'sponsored_banner', label: 'Sponsored Campaign Banner', visible: true, order: 3 },
  { id: 'featured_jobs', label: 'Featured & Latest Jobs', visible: true, order: 4 },
  { id: 'sectors', label: 'Browse by 16 Sectors', visible: true, order: 5 },
  { id: 'districts', label: 'Browse by AP & TS Districts', visible: true, order: 6 },
  { id: 'walkins', label: 'Walk-ins & Campus Drives', visible: true, order: 7 },
  { id: 'govt_jobs', label: 'Government Jobs & Notifications', visible: true, order: 8 },
  { id: 'top_companies', label: 'Top Hiring Companies', visible: true, order: 9 },
  { id: 'prepare', label: 'Prepare (Quizzes, Roles, Contests, Resume)', visible: true, order: 10 },
  { id: 'blogs', label: 'Career Guidance Blog', visible: true, order: 11 },
  { id: 'employer_strip', label: 'Employer Hiring Strip & Fraud Banner', visible: true, order: 12 },
];

export const DEFAULT_BANNERS: PromoBannerConfig[] = [
  {
    id: 'banner-strip-1',
    placement: 'top_strip',
    titleEn: 'AP & Telangana Mega Walk-In Week: 1,200+ Verified ITI, Degree & IT Openings — Free Registration',
    titleTe: 'ఏపీ & తెలంగాణ మెగా వాక్-ఇన్ వారం: 1,200+ ధృవీకరించబడిన ఉద్యోగాలు — ఉచిత నమోదు',
    ctaTextEn: 'View details',
    ctaTextTe: 'వివరాలు చూడండి',
    ctaLink: '/walk-ins',
    active: true,
    impressions: 24800,
    clicks: 3190,
  },
  {
    id: 'banner-hero-1',
    placement: 'hero_sponsored',
    titleEn: 'Sri City & Hyderabad Skill Drive 2026 — Verified Employers Hiring Freshers & Diploma Trades',
    titleTe: 'శ్రీ సిటీ & హైదరాబాద్ స్కిల్ డ్రైవ్ 2026 — ఫ్రెషర్లు & డిప్లొమా అభ్యర్థులకు ఉపాధి',
    ctaTextEn: 'Explore Drives',
    ctaTextTe: 'డ్రైవ్‌లు చూడండి',
    ctaLink: '/walk-ins',
    deadlineText: 'Closes 31 Dec 2026',
    active: true,
    impressions: 18420,
    clicks: 2410,
  },
];

export const DEFAULT_FEATURE_FLAGS: FeatureFlags = {
  prepareSection: true,
  aiTools: true,
  overseasJobs: true,
  walkIns: true,
  dailyWageHub: true,
  referralProgram: true,
  maintenanceMode: false,
  liteModeDefault: false,
  paidPlans: false,
};

export const SEED_TICKETS: SupportTicket[] = [
  {
    id: 'tkt-1',
    email: 'ramesh.guntur@example.com',
    category: 'abuse_report',
    subject: 'External recruiter asked ₹1,500 uniform fee via WhatsApp',
    description: 'Received call claiming fee for warehouse helper role. Reported number for blacklist.',
    status: 'investigating',
    createdAt: '2026-12-18T11:20:00Z',
  },
  {
    id: 'tkt-2',
    email: 'hr@kakativatech.example.com',
    category: 'support',
    subject: 'GSTIN verification pending review',
    description: 'Uploaded incorporation and GST certificate yesterday.',
    status: 'open',
    createdAt: '2026-12-19T07:10:00Z',
  },
];

export const SEED_TRANSACTIONS: TransactionRecord[] = [
  {
    id: 'txn-101',
    companyId: 'comp-1',
    companyName: 'Deccan TechLabs Pvt Ltd',
    planName: 'Growth Hiring Plan (Monthly)',
    amountInr: 4999,
    cgst: 450,
    sgst: 450,
    igst: 0,
    totalInr: 5899,
    gstin: '36AABCU1000R1Z5',
    status: 'paid',
    createdAt: '2026-12-01T10:00:00Z',
  },
  {
    id: 'txn-102',
    companyId: 'comp-5',
    companyName: 'Vizag InfraTech Engg',
    planName: 'Enterprise Bulk + Resume Credits',
    amountInr: 14999,
    cgst: 1350,
    sgst: 1350,
    igst: 0,
    totalInr: 17699,
    gstin: '37AABCU2004R1Z2',
    status: 'paid',
    createdAt: '2026-12-10T14:30:00Z',
  },
];

export const SEED_CRM_LEADS: CrmLead[] = [
  {
    id: 'lead-1',
    companyName: 'Sri City EV Components Ltd',
    contactName: 'Venkat Narayana',
    phone: '+91 90000 88771',
    city: 'Tirupati',
    stage: 'Proposal',
    estimatedValueInr: 45000,
    notes: 'Needs 150 ITI & Diploma hires in Q1 2027.',
  },
  {
    id: 'lead-2',
    companyName: 'MedLife Regional Diagnostics',
    contactName: 'Anitha Chowdary',
    phone: '+91 90000 88772',
    city: 'NTR (Vijayawada)',
    stage: 'Contacted',
    estimatedValueInr: 18000,
    notes: 'Interested in Growth plan for lab technicians.',
  },
  {
    id: 'lead-3',
    companyName: 'Kakatiya Engineering College Placement Cell',
    contactName: 'Prof. Madhusudan',
    phone: '+91 90000 88773',
    city: 'Warangal',
    stage: 'Won',
    estimatedValueInr: 25000,
    notes: 'College campus drive partnership signed.',
  },
];

export const SEED_BLACKLIST: BlacklistEntry[] = [
  { id: 'bl-1', type: 'keyword', value: 'registration fee', reason: 'Candidate fee scam signal', addedAt: '2026-09-01' },
  { id: 'bl-2', type: 'keyword', value: 'pay to join', reason: 'Candidate fee scam signal', addedAt: '2026-09-01' },
  { id: 'bl-3', type: 'phone', value: '+91 90000 99999', reason: 'Reported impersonating recruiter', addedAt: '2026-11-12' },
];

export const SEED_AUDIT_LOGS: AuditLogEntry[] = [
  {
    id: 'aud-1',
    actorEmail: 'super_admin@jobznext.com',
    actorRole: 'super_admin',
    action: 'APPROVE_COMPANY_VERIFICATION',
    target: 'comp-1 (Deccan TechLabs Pvt Ltd)',
    beforeSummary: 'status: pending',
    afterSummary: 'status: approved, verified: true',
    at: '2026-12-18T16:10:00Z',
  },
  {
    id: 'aud-2',
    actorEmail: 'moderator@jobznext.com',
    actorRole: 'moderator',
    action: 'ADD_BLACKLIST_KEYWORD',
    target: 'registration fee',
    afterSummary: 'Auto-flag enabled on job postings',
    at: '2026-12-17T12:00:00Z',
  },
];
