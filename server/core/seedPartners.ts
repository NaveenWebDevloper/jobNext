import bcrypt from 'bcryptjs';
import { pathToFileURL } from 'node:url';
import { ttlCache } from './cache';
import { connectDb } from './db';
import { PromoBannerModel } from '../modules/cms/cms.model';
import { CompanyModel } from '../modules/companies/company.model';
import { JobModel, WalkInEventModel } from '../modules/jobs/job.model';
import { UserModel } from '../modules/users/user.model';

export const PARTNER_DEFAULT_PASSWORD = 'Partner@2026';

interface PartnerSeedSpec {
  company: {
    id: string;
    name: string;
    sector: string;
    size: string;
    state: 'AP' | 'TS';
    district: string;
    address: string;
    website: string;
    tagline: string;
    services: string[];
    description: string;
    perks: string[];
    logoInitials: string;
    logoColor: string;
    logoUrl: string;
    rating: number;
    reviewCount: number;
    gstin: string;
    cin: string;
    pan: string;
    featuredOrder: number;
    trustScore: number;
    officeLat: number;
    officeLng: number;
  };
  accounts: {
    id: string;
    name: string;
    email: string;
    phone: string;
    role: 'employer' | 'recruiter';
    employerTeamRole: 'owner' | 'recruiter';
    avatarInitials: string;
  }[];
  banner: {
    id: string;
    titleEn: string;
    titleTe: string;
    subtitleEn: string;
    subtitleTe: string;
    ctaLabel: string;
    ctaLink: string;
    bgColor: string;
    deadlineText: string;
    placement: 'partner_spotlight' | 'hero_sponsored' | 'top_strip' | 'public_inline';
  };
  jobs: {
    id: string;
    slug: string;
    title: string;
    titleTe: string;
    mandal: string;
    jobType: string;
    workMode: string;
    experienceMin: number;
    experienceMax: number;
    salaryMin: number;
    salaryMax: number;
    qualification: string;
    skills: string[];
    description: string;
    responsibilities: string[];
    openings: number;
    womenFriendly: boolean;
    screeningQuestions: { id: string; question: string; type: 'yes_no' | 'text'; mustHaveAnswer?: string }[];
  }[];
  walkIn: {
    id: string;
    title: string;
    titleTe: string;
    type: 'walk-in' | 'campus-drive' | 'job-fair';
    venue: string;
    date: string;
    time: string;
    roles: string[];
    qualification: string;
    salaryRange: string;
    contactPhone: string;
  };
}

export const PARTNER_SPECS: PartnerSeedSpec[] = [
  {
    company: {
      id: 'comp-partner-timecode',
      name: 'TimeCode Global',
      sector: 'it-software',
      size: '201-1000',
      state: 'TS',
      district: 'Hyderabad',
      address: 'Jain Sadguru Capital Park, 501-D, VIP Hills, Silicon Valley, Madhapur, Hyderabad, Telangana 500081',
      website: 'https://www.timecodeglobal.com/',
      tagline: 'IT Services, Cloud, Data/AI & Enterprise Staffing Partner',
      services: ['Custom Software & Cloud', 'Data Transformation & Databricks', 'Generative AI & LLMs', 'IT Staffing & Hire-Train-Deploy'],
      description:
        'TimeCode Global (TimeCode Technologies Pvt. Ltd.) delivers end-to-end IT services, digital transformation, Cloud & Cybersecurity solutions, Data/AI engineering on Databricks, and nationwide IT staffing & Hire-Train-Deploy workforce programs from Madhapur, Hyderabad.',
      perks: ['Hybrid Work', 'Health Insurance', 'Upskilling & Certifications', 'Zero Candidate Fee'],
      logoInitials: 'TC',
      logoColor: '#0F4C81',
      logoUrl: '/assets/partners/timecodeglobal-icon.png',
      rating: 4.7,
      reviewCount: 48,
      gstin: '36AAACT4821M1Z5',
      cin: 'U72900TG2020PTC140001',
      pan: 'AAACT4821M',
      featuredOrder: 300,
      trustScore: 96,
      officeLat: 17.4483,
      officeLng: 78.3915,
    },
    accounts: [
      {
        id: 'user-emp-timecode',
        name: 'TimeCode Global Hiring Lead',
        email: 'employer@timecodeglobal.com',
        phone: '+919000100101',
        role: 'employer',
        employerTeamRole: 'owner',
        avatarInitials: 'TC',
      },
      {
        id: 'user-rec-timecode',
        name: 'TimeCode Global Recruiter',
        email: 'recruiter@timecodeglobal.com',
        phone: '+919000100102',
        role: 'recruiter',
        employerTeamRole: 'recruiter',
        avatarInitials: 'TR',
      },
    ],
    banner: {
      id: 'banner-partner-timecode',
      titleEn: 'TimeCode Global — Cloud, Data & AI Careers in Hyderabad',
      titleTe: 'టైమ్‌కోడ్ గ్లోబల్ — హైదరాబాద్‌లో క్లౌడ్, డేటా & AI ఉద్యోగాలు',
      subtitleEn: 'Hiring Full-Stack Engineers, Databricks Specialists & IT Consultants via Hire-Train-Deploy & direct roles.',
      subtitleTe: 'ఫుల్-స్టాక్ ఇంజనీర్లు మరియు డేటాబ్రిక్స్ నిపుణుల నియామకాలు.',
      ctaLabel: 'Explore TimeCode Global',
      ctaLink: 'https://www.timecodeglobal.com/',
      bgColor: '#0F4C81',
      deadlineText: 'Sponsored Partner',
      placement: 'partner_spotlight',
    },
    jobs: [
      {
        id: 'job-partner-timecode-1',
        slug: 'full-stack-cloud-react-engineer-hyderabad-timecode-1',
        title: 'Full-Stack Cloud & React Engineer',
        titleTe: 'ఫుల్-స్టాక్ క్లౌడ్ & రియాక్ట్ ఇంజనీర్',
        mandal: 'Madhapur',
        jobType: 'full-time',
        workMode: 'hybrid',
        experienceMin: 1,
        experienceMax: 4,
        salaryMin: 55000,
        salaryMax: 95000,
        qualification: 'Degree',
        skills: ['React', 'TypeScript', 'Node.js', 'AWS'],
        description:
          'Overview:\nJoin TimeCode Global in Madhapur, Hyderabad to build enterprise cloud web applications and digital transformation platforms for global clients.\n\nKey Responsibilities:\n- Architect responsive React + TypeScript frontends and scalable Node.js microservices.\n- Deploy containerized workloads on AWS with CI/CD pipelines and automated testing.\n\nRequirements:\n- 1–4 years of hands-on experience in React, TypeScript, Node.js, and REST APIs.\n- Strong problem-solving and agile collaboration skills.\n\nBenefits & Zero-Fee Note:\nHybrid flexibility, medical insurance, certification support, and strictly zero fee to candidates.',
        responsibilities: [
          'Architect responsive React + TypeScript interfaces and Node.js APIs',
          'Deploy cloud workloads on AWS with CI/CD automation',
          'Collaborate with product and QA teams in agile sprints',
        ],
        openings: 4,
        womenFriendly: true,
        screeningQuestions: [
          { id: 'sq-tc-1', question: 'Do you have at least 1 year of production React & TypeScript experience?', type: 'yes_no', mustHaveAnswer: 'Yes' },
        ],
      },
      {
        id: 'job-partner-timecode-2',
        slug: 'data-databricks-engineer-hyderabad-timecode-2',
        title: 'Data & Databricks Engineer (AI Analytics)',
        titleTe: 'డేటా & డేటాబ్రిక్స్ ఇంజనీర్ (AI అనలిటిక్స్)',
        mandal: 'Madhapur',
        jobType: 'full-time',
        workMode: 'onsite',
        experienceMin: 2,
        experienceMax: 5,
        salaryMin: 70000,
        salaryMax: 120000,
        qualification: 'Degree',
        skills: ['Python', 'Databricks', 'Spark', 'SQL'],
        description:
          'Overview:\nBuild next-generation lakehouse pipelines, BI data marts, and LLM-ready feature stores at TimeCode Global, Madhapur.\n\nKey Responsibilities:\n- Design ETL/ELT pipelines in Python, Apache Spark, and Databricks.\n- Optimize SQL data warehouses and ensure enterprise data governance.\n\nRequirements:\n- 2–5 years in Data Engineering with Python, Spark, SQL, and Databricks.\n\nBenefits & Zero-Fee Note:\nCompetitive monthly compensation, health cover, and zero recruitment fees.',
        responsibilities: [
          'Build scalable ETL/ELT pipelines on Databricks and Spark',
          'Optimize SQL analytical queries and lakehouse governance',
        ],
        openings: 3,
        womenFriendly: true,
        screeningQuestions: [
          { id: 'sq-tc-2', question: 'Are you experienced with Apache Spark or Databricks lakehouse pipelines?', type: 'yes_no', mustHaveAnswer: 'Yes' },
        ],
      },
    ],
    walkIn: {
      id: 'walkin-partner-timecode',
      title: 'TimeCode Global — Cloud, React & Data Engineering Walk-In Drive',
      titleTe: 'టైమ్‌కోడ్ గ్లోబల్ — క్లౌడ్ & రియాక్ట్ వాక్-ఇన్ డ్రైవ్',
      type: 'walk-in',
      venue: 'Jain Sadguru Capital Park, 501-D, VIP Hills, Madhapur, Hyderabad',
      date: '2027-01-09',
      time: '10:00 AM – 04:00 PM',
      roles: ['Full-Stack React Engineer', 'Databricks Data Engineer', 'Cloud Support Trainee'],
      qualification: 'B.Tech / B.Sc / MCA / Degree',
      salaryRange: '₹45,000 – ₹1,10,000/mo',
      contactPhone: '+919000100101',
    },
  },
  {
    company: {
      id: 'comp-partner-kotsonit',
      name: 'KotsonIT',
      sector: 'it-software',
      size: '51-200',
      state: 'TS',
      district: 'Hyderabad',
      address: 'Madhapur Tech Corridor, Hyderabad, Telangana 500081',
      website: 'https://www.kotsonit.com/',
      tagline: 'IT Staffing, Semiconductors, Cloud Ops & Corporate Training',
      services: ['IT Staff Augmentation', 'Semiconductors & Embedded Systems', 'Managed Cloud Services', 'Corporate Training & Grooming'],
      description:
        'KotsonIT (Kotson IT Solutions Pvt. Ltd.) is a global IT staffing, technology consulting, and corporate training partner delivering talent across Software, Cloud Operations, Semiconductors & Embedded Systems (VLSI/SoC/Firmware), and Finance/HR operations across India, US, UK, UAE, and APAC.',
      perks: ['Global Client Exposure', 'Structured Technical Grooming', 'Medical Cover', 'Zero Candidate Fee'],
      logoInitials: 'KI',
      logoColor: '#0B6E4F',
      logoUrl: '/assets/partners/kotsonit-logo.png',
      rating: 4.6,
      reviewCount: 34,
      gstin: '36AAACK5912N1Z8',
      cin: 'U72200TG2019PTC135002',
      pan: 'AAACK5912N',
      featuredOrder: 290,
      trustScore: 94,
      officeLat: 17.4412,
      officeLng: 78.3821,
    },
    accounts: [
      {
        id: 'user-emp-kotsonit',
        name: 'KotsonIT Hiring Director',
        email: 'employer@kotsonit.com',
        phone: '+919000200201',
        role: 'employer',
        employerTeamRole: 'owner',
        avatarInitials: 'KI',
      },
      {
        id: 'user-rec-kotsonit',
        name: 'KotsonIT Talent Specialist',
        email: 'recruiter@kotsonit.com',
        phone: '+919000200202',
        role: 'recruiter',
        employerTeamRole: 'recruiter',
        avatarInitials: 'KR',
      },
    ],
    banner: {
      id: 'banner-partner-kotsonit',
      titleEn: 'KotsonIT — Semiconductors, Cloud & IT Staffing Opportunities',
      titleTe: 'కోట్సన్‌ఐటీ — సెమీకండక్టర్స్, క్లౌడ్ & ఐటీ స్టాఫింగ్ అవకాశాలు',
      subtitleEn: 'Global delivery roles in VLSI/Embedded validation, 24/7 Cloud Operations, and structured corporate training tracks.',
      subtitleTe: 'VLSI, ఎంబెడెడ్ సిస్టమ్స్ మరియు క్లౌడ్ ఆపరేషన్స్ ఉద్యోగాలు.',
      ctaLabel: 'Visit KotsonIT',
      ctaLink: 'https://www.kotsonit.com/',
      bgColor: '#0B6E4F',
      deadlineText: 'Sponsored Partner',
      placement: 'partner_spotlight',
    },
    jobs: [
      {
        id: 'job-partner-kotsonit-1',
        slug: 'vlsi-embedded-validation-engineer-hyderabad-kotsonit-1',
        title: 'VLSI / Embedded Validation Engineer',
        titleTe: 'VLSI / ఎంబెడెడ్ వాలిడేషన్ ఇంజనీర్',
        mandal: 'Madhapur',
        jobType: 'full-time',
        workMode: 'onsite',
        experienceMin: 1,
        experienceMax: 4,
        salaryMin: 45000,
        salaryMax: 85000,
        qualification: 'Degree',
        skills: ['Embedded C', 'SystemVerilog', 'VLSI', 'Linux'],
        description:
          'Overview:\nWork with KotsonIT semiconductor & embedded client teams in Hyderabad on SoC validation, firmware testing, and board bring-up.\n\nKey Responsibilities:\n- Develop validation testbenches using SystemVerilog / Embedded C.\n- Debug hardware-software interfaces and maintain regression reports.\n\nRequirements:\n- Degree in ECE/EEE/CSE with 1–4 years in Embedded C, SystemVerilog, or Linux device testing.\n\nBenefits & Zero-Fee Note:\nMentored grooming programs, global client projects, and zero candidate charges.',
        responsibilities: [
          'Write and execute SoC / firmware validation test suites',
          'Debug board bring-up and peripheral driver issues on Linux',
        ],
        openings: 5,
        womenFriendly: true,
        screeningQuestions: [
          { id: 'sq-ki-1', question: 'Do you have hands-on experience with Embedded C or SystemVerilog?', type: 'yes_no', mustHaveAnswer: 'Yes' },
        ],
      },
      {
        id: 'job-partner-kotsonit-2',
        slug: 'cloud-devops-support-specialist-hyderabad-kotsonit-2',
        title: 'Cloud & DevOps Support Specialist',
        titleTe: 'క్లౌడ్ & డెవ్‌ఆప్స్ సపోర్ట్ స్పెషలిస్ట్',
        mandal: 'Miyapur',
        jobType: 'full-time',
        workMode: 'hybrid',
        experienceMin: 0,
        experienceMax: 3,
        salaryMin: 35000,
        salaryMax: 65000,
        qualification: 'Degree',
        skills: ['Linux', 'Docker', 'AWS', 'Kubernetes'],
        description:
          'Overview:\nSupport 24/7 managed cloud operations, monitoring, and container deployments for global clients at KotsonIT.\n\nKey Responsibilities:\n- Monitor cloud infrastructure health, resolve L1/L2 incidents, and automate runbooks.\n- Maintain Docker/Kubernetes deployments and AWS IAM security baselines.\n\nRequirements:\n- Freshers with strong Linux/AWS training or up to 3 years of Cloud Ops experience.\n\nBenefits & Zero-Fee Note:\nShift allowances, skill upskilling, and zero placement fees.',
        responsibilities: [
          'Manage 24/7 cloud monitoring, incident triage, and SLA reporting',
          'Support Docker and Kubernetes deployments on AWS',
        ],
        openings: 6,
        womenFriendly: true,
        screeningQuestions: [
          { id: 'sq-ki-2', question: 'Are you comfortable working in rotational cloud operations shifts?', type: 'yes_no', mustHaveAnswer: 'Yes' },
        ],
      },
    ],
    walkIn: {
      id: 'walkin-partner-kotsonit',
      title: 'KotsonIT — Embedded Systems, Cloud & IT Support Walk-In',
      titleTe: 'కోట్సన్‌ఐటీ — ఎంబెడెడ్, క్లౌడ్ & ఐటీ సపోర్ట్ వాక్-ఇన్',
      type: 'walk-in',
      venue: 'KotsonIT Operations Hub, Madhapur Main Road, Hyderabad',
      date: '2027-01-11',
      time: '09:30 AM – 03:30 PM',
      roles: ['Embedded Validation Engineer', 'Cloud Support Associate', 'Technical Trainee'],
      qualification: 'B.Tech (ECE/CSE/IT) / B.Sc / Diploma',
      salaryRange: '₹35,000 – ₹80,000/mo',
      contactPhone: '+919000200201',
    },
  },
  {
    company: {
      id: 'comp-partner-talentjoin',
      name: 'TalentJoin',
      sector: 'it-software',
      size: '51-200',
      state: 'TS',
      district: 'Hyderabad',
      address: 'Vasavi Sky City, 7th Floor, Gachibowli Circle, Telecom Nagar, Gachibowli, Hyderabad, Telangana 500081',
      website: 'https://www.talentjoin.com/',
      tagline: 'AI/ML & Data Engineering Talent Platform & Consulting',
      services: ['AI/ML Talent Screening', 'Data Engineering Hiring', 'AI Role Design & Salary Benchmarks', 'Enterprise AI Upskilling'],
      description:
        'TalentJoin is a specialized AI/ML and Data Engineering talent platform and consulting firm with US headquarters in Rocky Hill, CT and its India Delivery Centre in Gachibowli, Hyderabad—connecting pre-vetted AI engineers with top product teams through structured technical assessments and upskilling.',
      perks: ['AI-First Engineering Culture', 'Remote & Hybrid Options', 'Fast-Track AI Screening', 'Zero Candidate Fee'],
      logoInitials: 'TJ',
      logoColor: '#5B21B6',
      logoUrl: '/assets/partners/talentjoin-logo.svg',
      rating: 4.8,
      reviewCount: 29,
      gstin: '36AAACT6734P1Z2',
      cin: 'U72900TG2021PTC150003',
      pan: 'AAACT6734P',
      featuredOrder: 280,
      trustScore: 97,
      officeLat: 17.4401,
      officeLng: 78.3489,
    },
    accounts: [
      {
        id: 'user-emp-talentjoin',
        name: 'TalentJoin India Head',
        email: 'employer@talentjoin.com',
        phone: '+919000300301',
        role: 'employer',
        employerTeamRole: 'owner',
        avatarInitials: 'TJ',
      },
      {
        id: 'user-rec-talentjoin',
        name: 'TalentJoin AI Recruiter',
        email: 'recruiter@talentjoin.com',
        phone: '+919000300302',
        role: 'recruiter',
        employerTeamRole: 'recruiter',
        avatarInitials: 'TR',
      },
    ],
    banner: {
      id: 'banner-partner-talentjoin',
      titleEn: 'TalentJoin — Fast-Track AI/ML & Data Engineering Roles',
      titleTe: 'టాలెంట్‌జాయిన్ — AI/ML & డేటా ఇంజనీరింగ్ ఉద్యోగ అవకాశాలు',
      subtitleEn: 'Join pre-vetted LLM, Applied AI, and Data Engineering teams from our Gachibowli Delivery Centre.',
      subtitleTe: 'గచ్చిబౌలి డెలివరీ సెంటర్‌లో AI/ML మరియు డేటా ఇంజనీర్ నియామకాలు.',
      ctaLabel: 'Explore TalentJoin',
      ctaLink: 'https://www.talentjoin.com/',
      bgColor: '#5B21B6',
      deadlineText: 'Sponsored Partner',
      placement: 'partner_spotlight',
    },
    jobs: [
      {
        id: 'job-partner-talentjoin-1',
        slug: 'applied-ai-ml-engineer-llm-rag-hyderabad-talentjoin-1',
        title: 'Applied AI / ML Engineer (LLM & RAG)',
        titleTe: 'అప్లైడ్ AI / ML ఇంజనీర్ (LLM & RAG)',
        mandal: 'Gachibowli',
        jobType: 'full-time',
        workMode: 'hybrid',
        experienceMin: 1,
        experienceMax: 4,
        salaryMin: 80000,
        salaryMax: 145000,
        qualification: 'Degree',
        skills: ['Python', 'PyTorch', 'LangChain', 'Vector DBs'],
        description:
          'Overview:\nBuild production RAG pipelines, evaluation harnesses, and multi-agent workflows at TalentJoin’s Gachibowli AI Delivery Centre.\n\nKey Responsibilities:\n- Architect retrieval-augmented generation systems using Python, LangChain, and vector databases.\n- Design automated evaluation rubrics and latency/accuracy benchmarks.\n\nRequirements:\n- 1–4 years building Python ML/LLM applications with strong evaluation rigor.\n\nBenefits & Zero-Fee Note:\nTop-decile AI compensation, global engineering teams, and zero candidate fees.',
        responsibilities: [
          'Build production RAG & agentic AI pipelines in Python',
          'Implement automated LLM evaluation and latency optimizations',
        ],
        openings: 4,
        womenFriendly: true,
        screeningQuestions: [
          { id: 'sq-tj-1', question: 'Have you deployed an LLM or RAG system in production or staging?', type: 'yes_no', mustHaveAnswer: 'Yes' },
        ],
      },
      {
        id: 'job-partner-talentjoin-2',
        slug: 'senior-data-engineer-spark-snowflake-hyderabad-talentjoin-2',
        title: 'Senior Data Engineer (Spark & Snowflake)',
        titleTe: 'సీనియర్ డేటా ఇంజనీర్ (స్పార్క్ & స్నోఫ్లేక్)',
        mandal: 'Gachibowli',
        jobType: 'full-time',
        workMode: 'remote',
        experienceMin: 2,
        experienceMax: 6,
        salaryMin: 75000,
        salaryMax: 135000,
        qualification: 'Degree',
        skills: ['Python', 'SQL', 'Snowflake', 'Airflow'],
        description:
          'Overview:\nDesign high-throughput cloud data platforms powering AI analytics for TalentJoin partner enterprises.\n\nKey Responsibilities:\n- Build orchestrated Airflow DAGs, Snowflake models, and PySpark transformations.\n- Partner with ML engineers to serve reliable training and inference datasets.\n\nRequirements:\n- 2–6 years in Python, SQL, Snowflake, and Airflow.\n\nBenefits & Zero-Fee Note:\nRemote-first flexibility, benchmarked pay, and zero fees to candidates.',
        responsibilities: [
          'Own Snowflake warehouse modeling and Airflow orchestration',
          'Ensure SLAs and data quality checks for ML feature pipelines',
        ],
        openings: 3,
        womenFriendly: true,
        screeningQuestions: [
          { id: 'sq-tj-2', question: 'Do you have 2+ years of production Snowflake or Airflow experience?', type: 'yes_no', mustHaveAnswer: 'Yes' },
        ],
      },
    ],
    walkIn: {
      id: 'walkin-partner-talentjoin',
      title: 'TalentJoin — AI/ML & Data Engineering Talent Showcase',
      titleTe: 'టాలెంట్‌జాయిన్ — AI/ML & డేటా ఇంజనీరింగ్ డ్రైవ్',
      type: 'campus-drive',
      venue: 'Vasavi Sky City, 7th Floor, Gachibowli Circle, Hyderabad',
      date: '2027-01-14',
      time: '10:30 AM – 04:30 PM',
      roles: ['Applied AI Engineer', 'Data Engineer', 'ML Evaluation Analyst'],
      qualification: 'B.Tech / M.Tech / MS / Data Science Graduates',
      salaryRange: '₹70,000 – ₹1,45,000/mo',
      contactPhone: '+919000300301',
    },
  },
];

export async function seedPartnerCompaniesAndContent() {
  const now = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 45 * 24 * 60 * 60 * 1000).toISOString();
  const passwordHash = await bcrypt.hash(PARTNER_DEFAULT_PASSWORD, 10);

  for (const spec of PARTNER_SPECS) {
    const c = spec.company;
    const ownerAcc = spec.accounts.find((a) => a.role === 'employer') || spec.accounts[0];

    // 1. Upsert Employer & Recruiter accounts
    for (const acc of spec.accounts) {
      await UserModel.findOneAndUpdate(
        { email: acc.email.toLowerCase() },
        {
          $set: {
            name: acc.name,
            phone: acc.phone,
            email: acc.email.toLowerCase(),
            authProvider: 'local',
            role: acc.role,
            employerTeamRole: acc.employerTeamRole,
            companyId: c.id,
            avatarInitials: acc.avatarInitials,
            avatarColor: c.logoColor,
            emailVerified: true,
            verified: true,
            blocked: false,
            twoFactorEnabled: false,
          },
          $setOnInsert: {
            id: acc.id,
            passwordHash,
            createdAt: now,
            consent: { marketingOptIn: true },
          },
        },
        { upsert: true, new: true }
      );
    }

    // 2. Upsert Verified Featured Company Profile
    await CompanyModel.findOneAndUpdate(
      { id: c.id },
      {
        $set: {
          id: c.id,
          name: c.name,
          sector: c.sector,
          size: c.size,
          state: c.state,
          district: c.district,
          address: c.address,
          website: c.website,
          tagline: c.tagline,
          services: c.services,
          description: c.description,
          perks: c.perks,
          logoInitials: c.logoInitials,
          logoColor: c.logoColor,
          logoUrl: c.logoUrl,
          rating: c.rating,
          reviewCount: c.reviewCount,
          verificationStatus: 'approved',
          onboardingSubmitted: true,
          onboardingSubmittedAt: now,
          gstin: c.gstin,
          cin: c.cin,
          pan: c.pan,
          planName: 'Enterprise Unlimited',
          jobCreditsRemaining: 100,
          isFeatured: true,
          featuredOrder: c.featuredOrder,
          trustScore: c.trustScore,
          womenSafeWorkplace: true,
          officeLat: c.officeLat,
          officeLng: c.officeLng,
          geoLocation: { type: 'Point', coordinates: [c.officeLng, c.officeLat] },
          teamMembers: spec.accounts.map((a) => ({
            userId: a.id,
            name: a.name,
            email: a.email.toLowerCase(),
            role: a.employerTeamRole,
          })),
        },
      },
      { upsert: true, new: true }
    );

    // 3. Upsert Branding Ad Banner (preserving live impressions & clicks)
    const b = spec.banner;
    await PromoBannerModel.findOneAndUpdate(
      { id: b.id },
      {
        $set: {
          id: b.id,
          titleEn: b.titleEn,
          titleTe: b.titleTe,
          subtitleEn: b.subtitleEn,
          subtitleTe: b.subtitleTe,
          ctaLabel: b.ctaLabel,
          ctaTextEn: b.ctaLabel,
          ctaTextTe: b.ctaLabel,
          ctaLink: b.ctaLink,
          deadlineText: b.deadlineText,
          placement: b.placement,
          active: true,
          bgColor: b.bgColor,
          logoUrl: c.logoUrl,
          isAdvertisement: true,
          advertiserName: c.name,
          targetCompanyId: c.id,
        },
        $setOnInsert: {
          impressions: 0,
          clicks: 0,
        },
      },
      { upsert: true, new: true }
    );

    // 4. Upsert Production-Ready Demo Jobs
    for (const j of spec.jobs) {
      await JobModel.findOneAndUpdate(
        { id: j.id },
        {
          $set: {
            id: j.id,
            slug: j.slug,
            title: j.title,
            companyId: c.id,
            companyName: c.name,
            companyVerified: true,
            companyLogoUrl: c.logoUrl,
            companyLogoInitials: c.logoInitials,
            companyLogoColor: c.logoColor,
            sector: c.sector,
            state: c.state,
            district: c.district,
            mandal: j.mandal,
            jobType: j.jobType,
            workMode: j.workMode,
            experienceMin: j.experienceMin,
            experienceMax: j.experienceMax,
            salaryMin: j.salaryMin,
            salaryMax: j.salaryMax,
            salaryPeriod: 'monthly',
            salaryDisclosed: true,
            qualification: j.qualification,
            skills: j.skills,
            description: j.description,
            responsibilities: j.responsibilities,
            openings: j.openings,
            womenFriendly: j.womenFriendly,
            isWalkIn: false,
            isGovt: false,
            isOverseas: false,
            featured: true,
            status: 'active',
            expiresAt,
            geoLocation: { type: 'Point', coordinates: [c.officeLng, c.officeLat] },
            screeningQuestions: j.screeningQuestions,
            employerUserId: ownerAcc.id,
          },
          $setOnInsert: {
            postedAt: now,
            viewsCount: 12,
            applicationsCount: 0,
            savedCount: 0,
          },
        },
        { upsert: true, new: true }
      );
    }

    // 5. Upsert Upcoming Walk-In Drive
    const w = spec.walkIn;
    await WalkInEventModel.findOneAndUpdate(
      { id: w.id },
      {
        $set: {
          id: w.id,
          title: w.title,
          titleTe: w.titleTe,
          companyId: c.id,
          companyName: c.name,
          verified: true,
          type: w.type,
          district: c.district,
          state: c.state,
          venue: w.venue,
          date: w.date,
          time: w.time,
          dateLabel: w.date,
          timeLabel: w.time,
          roles: w.roles,
          qualification: w.qualification,
          salaryRange: w.salaryRange,
          sector: c.sector,
          salaryLabel: w.salaryRange,
          contactPhone: w.contactPhone,
          status: 'approved',
          active: true,
        },
      },
      { upsert: true, new: true }
    );
  }

  ttlCache.clear();
}

const isDirectRun =
  typeof process !== 'undefined' &&
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) {
  connectDb()
    .then(() => seedPartnerCompaniesAndContent())
    .then(() => {
      console.log('[Seed Partners] TimeCode Global, KotsonIT, and TalentJoin synced successfully.');
      process.exit(0);
    })
    .catch((err) => {
      console.error('[Seed Partners] Failed:', err);
      process.exit(1);
    });
}

