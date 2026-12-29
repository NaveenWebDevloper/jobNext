import { GoogleGenAI, type ContentListUnion } from '@google/genai';
import { Router } from 'express';
import { rateLimit, ipKeyGenerator } from 'express-rate-limit';
import { isDbConnected } from '../../core/db';
import { env } from '../../core/env';
import { optionalAuth } from '../../core/middleware/auth';
import { auditService } from '../audit/audit.service';

export const aiRouter = Router();

const aiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  validate: false,
  keyGenerator: (req) => {
    const authUserId = req.auth?.userId;
    if (authUserId) return `user:${authUserId}`;
    const rawIp =
      req.ip ||
      (Array.isArray(req.headers['x-forwarded-for'])
        ? req.headers['x-forwarded-for'][0]
        : req.headers['x-forwarded-for']) ||
      req.socket?.remoteAddress;
    return rawIp ? ipKeyGenerator(rawIp) : 'unknown';
  },
  message: { error: 'Too many AI requests. Please wait a moment and try again.', code: 'RATE_LIMITED' },
});

aiRouter.use(optionalAuth, aiLimiter, async (_req, res, next) => {
  try {
    if (isDbConnected()) {
      const settings = await auditService.getSettings();
      if (settings && settings.aiEnabled === false) {
        res.status(503).json({ error: 'AI features are temporarily disabled by the administrator.', code: 'AI_DISABLED' });
        return;
      }
    }
    next();
  } catch {
    next();
  }
});

const GEMINI_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-flash-lite-latest',
  'gemini-3.1-flash-lite',
] as const;

function getGeminiClient() {
  const apiKey = env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    // Google AI enforces >= 10s deadline; fail fast on retries (attempts: 1) so model fallback runs immediately.
    httpOptions: {
      timeout: 15000,
      retryOptions: { attempts: 1 },
    },
  });
}

function parseJsonSafe<T>(raw: string | undefined): T {
  const cleaned = (raw || '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(cleaned || '{}') as T;
}

async function generateGeminiText(
  ai: GoogleGenAI,
  contents: ContentListUnion,
  systemInstruction?: string
): Promise<string> {
  let lastErr: unknown;
  for (const model of GEMINI_MODELS) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents,
        config: systemInstruction ? { systemInstruction } : undefined,
      });
      const text = (response.text || '').trim();
      if (text) return text;
      throw new Error(`Empty response from ${model}`);
    } catch (err) {
      lastErr = err;
      console.warn(`[AI] ${model} failed:`, err instanceof Error ? err.message : err);
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('All Gemini models failed');
}

async function generateGeminiJson<T>(
  ai: GoogleGenAI,
  contents: ContentListUnion,
  responseJsonSchema: Record<string, unknown>,
  systemInstruction?: string
): Promise<T> {
  let lastErr: unknown;
  for (const model of GEMINI_MODELS) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents,
        config: {
          responseMimeType: 'application/json',
          responseJsonSchema,
          ...(systemInstruction ? { systemInstruction } : {}),
        },
      });
      return parseJsonSafe<T>(response.text);
    } catch (err) {
      lastErr = err;
      console.warn(`[AI JSON] ${model} failed:`, err instanceof Error ? err.message : err);
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('All Gemini JSON models failed');
}

interface StructuredJdFields {
  overview: string;
  responsibilities: string[];
  requirements: string[];
  benefits: string[];
  safetyNote: string;
}

function cleanBullet(line: string): string {
  return line.replace(/^[\s•*\-–—]+/, '').trim();
}

function formatStructuredJd(fields: StructuredJdFields, language?: string): string {
  const isTe = language === 'te';
  const parts: string[] = [];
  if (fields.overview.trim()) {
    parts.push(fields.overview.trim());
  }
  const resp = fields.responsibilities.map(cleanBullet).filter(Boolean);
  if (resp.length > 0) {
    parts.push(
      `${isTe ? 'ప్రధాన బాధ్యతలు:' : 'Key Responsibilities:'}\n${resp.map((r) => `• ${r}`).join('\n')}`
    );
  }
  const reqs = fields.requirements.map(cleanBullet).filter(Boolean);
  if (reqs.length > 0) {
    parts.push(
      `${isTe ? 'అవసరమైన అర్హతలు & నైపుణ్యాలు:' : 'Requirements & Qualifications:'}\n${reqs.map((r) => `• ${r}`).join('\n')}`
    );
  }
  const bens = fields.benefits.map(cleanBullet).filter(Boolean);
  if (bens.length > 0) {
    parts.push(
      `${isTe ? 'ప్రయోజనాలు & సౌకర్యాలు:' : 'Perks & Benefits:'}\n${bens.map((b) => `• ${b}`).join('\n')}`
    );
  }
  if (fields.safetyNote.trim()) {
    parts.push(`${isTe ? 'ముఖ్య గమనిక:' : 'Important Note:'}\n${fields.safetyNote.trim()}`);
  }
  return parts.join('\n\n');
}

function buildFallbackStructuredJd(params: {
  title: string;
  sector?: string;
  district?: string;
  experience?: string;
  salary?: string;
  qualification?: string;
  workMode?: string;
  jobType?: string;
  language?: string;
}): { structured: StructuredJdFields; skills: string[] } {
  const {
    title,
    sector = 'General',
    district = 'Hyderabad',
    experience = '0-3 years',
    salary = 'Competitive monthly package',
    qualification = 'Relevant degree, diploma, or trade certification',
    workMode = 'onsite',
    jobType = 'full-time',
    language,
  } = params;

  if (language === 'te') {
    return {
      structured: {
        overview: `${district} ప్రాంతంలో ${sector} విభాగంలో ${title} (${jobType}, ${workMode}) ఉద్యోగానికి అభ్యర్థులను ఆహ్వానిస్తున్నాము. అనుభవం: ${experience}. జీతం: ${salary}.`,
        responsibilities: [
          `${title} కు సంబంధించిన రోజువారీ పనులను నాణ్యతతో నిర్వహించడం`,
          'టీమ్ సభ్యులు మరియు సూపర్‌వైజర్లతో సమన్వయం చేసుకోవడం',
          'పని పురోగతి మరియు రికార్డులను సమయానికి అప్‌డేట్ చేయడం',
          'భద్రత మరియు సంస్థ నియమాలను పాటించడం',
        ],
        requirements: [
          `${experience} అనుభవం (ఫ్రెషర్లు కూడా దరఖాస్తు చేసుకోవచ్చు)`,
          `విద్యార్హత: ${qualification}`,
          'తెలుగు మరియు ప్రాథమిక ఇంగ్లీష్ భాషా పరిజ్ఞానం',
          'సమయపాలన మరియు టీమ్‌వర్క్ నైపుణ్యాలు',
        ],
        benefits: [
          'ప్రతి నెల సమయానికి జీతం చెల్లింపు',
          'శిక్షణ మరియు కెరీర్ ఎదుగుదలకు అవకాశం',
        ],
        safetyNote:
          'JobzNext మరియు సంస్థ నియామక ప్రక్రియలో ఎలాంటి రిజిస్ట్రేషన్ లేదా ప్లేస్‌మెంట్ రుసుము వసూలు చేయవు.',
      },
      skills: ['Communication', 'Time Management', 'Domain Knowledge', 'Teamwork'],
    };
  }

  return {
    structured: {
      overview: `We are hiring a dedicated ${title} (${jobType}, ${workMode}) in the ${sector} sector to join our team in ${district}. Compensation: ${salary} for candidates with ${experience} of experience.`,
      responsibilities: [
        `Execute core ${title} duties with high quality, accuracy, and accountability`,
        'Collaborate closely with cross-functional team members and local leads',
        'Follow operational workflows, quality benchmarks, and safety guidelines',
        'Troubleshoot daily issues proactively and report progress on schedule',
      ],
      requirements: [
        `${experience} of relevant hands-on or practical experience`,
        `Minimum qualification: ${qualification}`,
        'Strong problem-solving ability, reliability, and clear communication skills',
        'Willingness to work from the specified location and collaborate in a team',
      ],
      benefits: [
        `Transparent compensation package (${salary}) paid on time`,
        'Structured onboarding, skill development, and growth opportunities',
      ],
      safetyNote:
        'JobzNext and the hiring employer do not charge any fee at any stage of the recruitment process. Do not pay anyone for registration, interviews, or job placement.',
    },
    skills: ['Communication', 'Time Management', 'Domain Knowledge', 'Teamwork'],
  };
}

aiRouter.post('/job-description', async (req, res) => {
  const { title, sector, district, experience, salary, qualification, workMode, jobType, language } =
    req.body || {};
  if (!title) {
    res.status(400).json({ error: 'Job title is required.' });
    return;
  }

  const fallback = buildFallbackStructuredJd({
    title: String(title),
    sector: sector ? String(sector) : undefined,
    district: district ? String(district) : undefined,
    experience: experience ? String(experience) : undefined,
    salary: salary ? String(salary) : undefined,
    qualification: qualification ? String(qualification) : undefined,
    workMode: workMode ? String(workMode) : undefined,
    jobType: jobType ? String(jobType) : undefined,
    language: language ? String(language) : undefined,
  });

  const ai = getGeminiClient();
  if (!ai) {
    res.json({
      source: 'mock',
      description: formatStructuredJd(fallback.structured, language),
      structured: fallback.structured,
      skills: fallback.skills,
    });
    return;
  }

  try {
    const prompt = `Write a clear, structured, trustworthy job description for a regional Andhra Pradesh / Telangana job portal (JobzNext) in ${language === 'te' ? 'Telugu' : 'English'}.
Role: ${title}
Sector: ${sector || 'General'}
Location: ${district || 'Hyderabad'}, AP/TS
Job Type: ${jobType || 'full-time'} (${workMode || 'onsite'})
Qualification: ${qualification || 'Relevant qualification'}
Experience: ${experience || '0-3 years'}
Salary: ${salary || 'Market standard'}
Return JSON with:
- "overview": 2 concise sentences introducing the role, location, experience, and salary.
- "responsibilities": 4-6 concise action-oriented bullet strings (no bullet symbol prefixes).
- "requirements": 4-6 clear qualification, skill, and experience bullet strings (no bullet symbol prefixes).
- "benefits": 2-3 practical perks or growth benefits (no bullet symbol prefixes).
- "skills": 4-6 short skill keywords.`;

    const parsed = await generateGeminiJson<Partial<StructuredJdFields> & { skills?: string[] }>(
      ai,
      prompt,
      {
        type: 'object',
        properties: {
          overview: { type: 'string' },
          responsibilities: { type: 'array', items: { type: 'string' } },
          requirements: { type: 'array', items: { type: 'string' } },
          benefits: { type: 'array', items: { type: 'string' } },
          skills: { type: 'array', items: { type: 'string' } },
        },
        required: ['overview', 'responsibilities', 'requirements', 'skills'],
      }
    );
    const structured: StructuredJdFields = {
      overview:
        typeof parsed.overview === 'string' && parsed.overview.trim()
          ? parsed.overview.trim()
          : fallback.structured.overview,
      responsibilities:
        Array.isArray(parsed.responsibilities) && parsed.responsibilities.length > 0
          ? parsed.responsibilities.map(String)
          : fallback.structured.responsibilities,
      requirements:
        Array.isArray(parsed.requirements) && parsed.requirements.length > 0
          ? parsed.requirements.map(String)
          : fallback.structured.requirements,
      benefits:
        Array.isArray(parsed.benefits) && parsed.benefits.length > 0
          ? parsed.benefits.map(String)
          : fallback.structured.benefits,
      safetyNote: fallback.structured.safetyNote,
    };
    const skills =
      Array.isArray(parsed.skills) && parsed.skills.length > 0
        ? parsed.skills.map(String)
        : fallback.skills;

    res.json({
      source: 'gemini',
      description: formatStructuredJd(structured, language),
      structured,
      skills,
    });
  } catch (err) {
    res.json({
      source: 'mock',
      fallbackReason: err instanceof Error ? err.message : 'Gemini unavailable',
      description: formatStructuredJd(fallback.structured, language),
      structured: fallback.structured,
      skills: fallback.skills,
    });
  }
});

aiRouter.post('/resume-parse', async (req, res) => {
  const { text } = req.body || {};
  if (!text || typeof text !== 'string') {
    res.status(400).json({ error: 'Resume text is required.' });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
    res.json({
      source: 'mock',
      fullName: lines[0]?.slice(0, 48) || 'Ramesh Kumar',
      headline: lines[1]?.slice(0, 80) || 'Job Seeker from Andhra Pradesh / Telangana',
      skills: ['Communication', 'MS Office', 'Customer Support', 'Telugu', 'English'],
      experienceYears: text.toLowerCase().includes('fresher') ? 0 : 2,
      summary: text.slice(0, 220),
    });
    return;
  }

  try {
    const parsed = await generateGeminiJson<Record<string, unknown>>(
      ai,
      `Extract structured resume fields from this text:\n\n${text.slice(0, 4000)}`,
      {
        type: 'object',
        properties: {
          fullName: { type: 'string' },
          headline: { type: 'string' },
          skills: { type: 'array', items: { type: 'string' } },
          experienceYears: { type: 'number' },
          summary: { type: 'string' },
        },
        required: ['fullName', 'headline', 'skills', 'experienceYears', 'summary'],
      }
    );
    res.json({ source: 'gemini', ...parsed });
  } catch (err) {
    console.warn('[AI /resume-parse] fallback:', err instanceof Error ? err.message : err);
    res.json({
      source: 'mock',
      fullName: 'Candidate Profile',
      headline: 'Extracted Candidate Summary',
      skills: ['Communication', 'Problem Solving', 'Telugu', 'English'],
      experienceYears: 1,
      summary: text.slice(0, 200),
    });
  }
});

aiRouter.post('/scam-check', async (req, res) => {
  const { message } = req.body || {};
  if (!message || typeof message !== 'string') {
    res.status(400).json({ error: 'Job message or URL is required.' });
    return;
  }

  const lower = message.toLowerCase();
  const redFlags: string[] = [];
  if (/registration fee|deposit|pay to join|security money|uniform charge|training fee|upi|gpay|phonepe/.test(lower)) {
    redFlags.push('Requests upfront payment, deposit, or UPI transfer');
  }
  if (/guaranteed visa|100% job guarantee|pay after visa|whatsapp only/.test(lower)) {
    redFlags.push('Uses unrealistic guarantee promises or unverified informal channels');
  }
  if (/aadhaar|otp|bank pin|cvv/.test(lower)) {
    redFlags.push('Asks for sensitive banking OTP or identity credentials prematurely');
  }

  const ai = getGeminiClient();
  if (!ai) {
    const verdict = redFlags.length >= 2 ? 'Likely scam' : redFlags.length === 1 ? 'Be careful' : 'Safe';
    res.json({
      source: 'mock',
      verdict,
      reasons:
        redFlags.length > 0
          ? redFlags
          : ['No common fee-demand or credential-phishing keywords detected. Still verify the employer badge on JobzNext before sharing documents.'],
    });
    return;
  }

  try {
    const parsed = await generateGeminiJson<Record<string, unknown>>(
      ai,
      `Analyze this job offer message/link for recruitment scam risks in India (Andhra Pradesh / Telangana context). Never pay money for a job. Classify verdict strictly as "Safe", "Be careful", or "Likely scam", and provide 2-4 crisp bullet reasons.\n\nInput:\n${message.slice(0, 3000)}`,
      {
        type: 'object',
        properties: {
          verdict: { type: 'string' },
          reasons: { type: 'array', items: { type: 'string' } },
        },
        required: ['verdict', 'reasons'],
      }
    );
    res.json({ source: 'gemini', ...parsed });
  } catch (err) {
    console.warn('[AI /scam-check] fallback:', err instanceof Error ? err.message : err);
    const verdict = redFlags.length >= 2 ? 'Likely scam' : redFlags.length === 1 ? 'Be careful' : 'Safe';
    res.json({
      source: 'mock',
      verdict,
      reasons: redFlags.length > 0 ? redFlags : ['No obvious scam markers found; verify employer GST/CIN badge before attending.'],
    });
  }
});

aiRouter.post('/guide', async (req, res) => {
  const { query, language, contextSummary } = req.body || {};
  if (!query) {
    res.status(400).json({ error: 'Query is required.' });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.json({
      source: 'mock',
      reply:
        language === 'te'
          ? `JobzNext గైడ్: "${query}" కోసం మీరు ఉద్యోగాల పేజీలో జిల్లా (ఉదా. హైదరాబాద్, విజయవాడ, విశాఖపట్నం) మరియు రంగాన్ని ఎంచుకోవచ్చు. ఏ ఉద్యోగానికైనా డబ్బులు చెల్లించవద్దు.`
          : `JobzNext Guide: For "${query}", browse /jobs using our AP & Telangana district filters, check Walk-ins today, or build a free resume in your Dashboard. Remember: verified employers on JobzNext never charge candidate fees.`,
    });
    return;
  }

  try {
    const reply = await generateGeminiText(
      ai,
      `User question (${language === 'te' ? 'respond in natural Telugu' : 'respond in clear English'}): ${query}\n\nApp context: ${contextSummary || 'JobzNext regional portal for AP & Telangana across 16 sectors.'}`,
      'You are JobzNext Guide, a helpful career assistant for job seekers in Andhra Pradesh and Telangana. Only reference real features of JobzNext (Jobs search, Walk-ins, Govt Jobs, Resume Builder, Daily Quiz, Scam Checker) and never invent specific unverified job listings or salaries.'
    );
    res.json({ source: 'gemini', reply: reply || 'Please explore our Jobs and Prepare sections.' });
  } catch (err) {
    console.warn('[AI /guide] fallback:', err instanceof Error ? err.message : err);
    res.json({
      source: 'mock',
      reply:
        language === 'te'
          ? 'JobzNext లో మీ జిల్లా మరియు నైపుణ్యాలకు తగిన ఉద్యోగాలను సులభంగా వెతకండి.'
          : 'Explore verified jobs across 26 AP and 33 Telangana districts on JobzNext, or run our Job Scam Checker before responding to external messages.',
    });
  }
});

aiRouter.post('/cover-note', async (req, res) => {
  const { jobTitle, companyName, skills, experience } = req.body || {};
  const ai = getGeminiClient();
  if (!ai) {
    res.json({
      source: 'mock',
      note: `Dear ${companyName || 'Hiring Team'}, I am excited to apply for the ${jobTitle || 'open'} position. With ${experience || 'hands-on'} experience and skills in ${(skills || ['teamwork', 'execution']).slice(0, 3).join(', ')}, I am ready to contribute immediately.`,
    });
    return;
  }
  try {
    const note = await generateGeminiText(
      ai,
      `Write a concise, genuine 3-sentence cover note for ${jobTitle} at ${companyName}. Candidate skills: ${(skills || []).join(', ')}. Experience: ${experience || 'Fresher'}.`
    );
    res.json({ source: 'gemini', note });
  } catch (err) {
    console.warn('[AI /cover-note] fallback:', err instanceof Error ? err.message : err);
    res.json({
      source: 'mock',
      note: `Dear ${companyName || 'Hiring Team'}, I am applying for ${jobTitle || 'this role'} and bring strong motivation and relevant skills.`,
    });
  }
});

aiRouter.post('/spoken-english', async (req, res) => {
  const { transcript, promptTopic, audioBase64, mimeType } = req.body || {};
  const ai = getGeminiClient();
  if (!ai) {
    const words = (transcript || 'I am a motivated graduate looking for opportunities in Hyderabad.').trim().split(/\s+/).length;
    const score = Math.min(92, Math.max(62, 55 + words * 2));
    res.json({
      source: 'mock',
      transcript: transcript || 'Sample spoken response recorded.',
      overallScore: score,
      percentile: Math.min(96, score + 4),
      fluency: Math.min(95, score + 2),
      clarity: Math.min(94, score - 1),
      grammar: Math.min(90, score - 3),
      feedback: 'Clear pacing and polite tone. Practice structuring your answer in 3 parts: Present role/education, key project or strength, and why this company.',
    });
    return;
  }

  try {
    const contents: ContentListUnion = audioBase64
      ? [
          { inlineData: { mimeType: mimeType || 'audio/webm', data: audioBase64 } },
          {
            text: `Transcribe and evaluate this spoken English practice answer for topic "${promptTopic || 'Introduce yourself'}". Give constructive feedback for an Indian job seeker.`,
          },
        ]
      : `Evaluate this spoken English transcript for topic "${promptTopic || 'Introduce yourself'}":\n"${transcript}"`;

    const parsed = await generateGeminiJson<Record<string, unknown>>(ai, contents, {
      type: 'object',
      properties: {
        transcript: { type: 'string' },
        overallScore: { type: 'number' },
        percentile: { type: 'number' },
        fluency: { type: 'number' },
        clarity: { type: 'number' },
        grammar: { type: 'number' },
        feedback: { type: 'string' },
      },
      required: ['transcript', 'overallScore', 'percentile', 'fluency', 'clarity', 'grammar', 'feedback'],
    });
    res.json({ source: 'gemini', ...parsed });
  } catch (err) {
    console.warn('[AI /spoken-english] fallback:', err instanceof Error ? err.message : err);
    res.json({
      source: 'mock',
      transcript: transcript || 'Audio processed in offline practice mode.',
      overallScore: 76,
      percentile: 79,
      fluency: 78,
      clarity: 77,
      grammar: 74,
      feedback: 'Good clarity and confidence. Keep sentences crisp and include one concrete achievement.',
    });
  }
});

aiRouter.post('/tell-me-about-yourself', async (req, res) => {
  const { name, education, skills, targetRole } = req.body || {};
  const ai = getGeminiClient();
  if (!ai) {
    res.json({
      source: 'mock',
      script: `Good morning! I am ${name || 'a dedicated candidate'} with a background in ${education || 'my field'}. I specialize in ${(skills || ['problem solving', 'communication']).slice(0, 3).join(', ')}, and I am excited to bring my energy to the ${targetRole || 'open'} role.`,
    });
    return;
  }
  try {
    const script = await generateGeminiText(
      ai,
      `Create a natural, confident 60-second "Tell me about yourself" interview script for ${name || 'a candidate'} (${education || 'Graduate'}) targeting ${targetRole || 'Software / Operations'} with skills: ${(skills || []).join(', ')}.`
    );
    res.json({ source: 'gemini', script });
  } catch (err) {
    console.warn('[AI /tell-me-about-yourself] fallback:', err instanceof Error ? err.message : err);
    res.json({
      source: 'mock',
      script: `Hello, I am ${name || 'an aspiring professional'} focusing on ${targetRole || 'this role'} with strengths in ${(skills || ['communication']).join(', ')}.`,
    });
  }
});

// Contextual Candidate Profile AI Assist (no fabricated mock data; requires GEMINI_API_KEY)
aiRouter.post('/profile-assist', async (req, res) => {
  const { task, context } = req.body || {};
  if (!task || !context) {
    res.status(400).json({ error: 'Task and candidate context are required.' });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error: 'Gemini AI is not configured. Set GEMINI_API_KEY in .env to use AI profile assistance.',
      code: 'AI_NOT_CONFIGURED',
    });
    return;
  }

  try {
    const promptMap: Record<string, string> = {
      improve_headline: `Improve this candidate's career headline for an Indian job portal (concise, impactful, under 90 chars). Never invent experience or skills not present.\nContext: ${JSON.stringify(context)}`,
      generate_summary: `Write a concise, genuine 3-sentence professional summary using ONLY the candidate's real details below. Never invent roles, degrees, or skills.\nContext: ${JSON.stringify(context)}`,
      improve_experience: `Rewrite these job responsibilities and achievements into 3-4 crisp, action-oriented bullet points using ONLY facts from the input.\nContext: ${JSON.stringify(context)}`,
      suggest_skills: `Based on this candidate's headline, role, and existing skills, suggest 5-8 complementary skills relevant in India. Return JSON with key "skills" (array of strings).\nContext: ${JSON.stringify(context)}`,
      project_description: `Write a clear 2-3 sentence project description highlighting impact and technologies used, using ONLY the provided project details.\nContext: ${JSON.stringify(context)}`,
    };

    const prompt = promptMap[task];
    if (!prompt) {
      res.status(400).json({ error: 'Unsupported AI task.' });
      return;
    }

    if (task === 'suggest_skills') {
      const parsed = await generateGeminiJson<{ skills: string[] }>(ai, prompt, {
        type: 'object',
        properties: { skills: { type: 'array', items: { type: 'string' } } },
        required: ['skills'],
      });
      res.json({ source: 'gemini', ...parsed });
      return;
    }

    const text = await generateGeminiText(ai, prompt);
    res.json({ source: 'gemini', text });
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'AI service request failed',
    });
  }
});

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'have', 'will', 'your', 'are', 'you',
  'our', 'not', 'but', 'can', 'all', 'any', 'use', 'using', 'work', 'role', 'team', 'good',
  'must', 'should', 'able', 'years', 'year', 'experience', 'required', 'skills', 'knowledge',
  'job', 'location', 'hyderabad', 'salary', 'apply', 'looking', 'candidate', 'candidates',
]);

function extractJdKeywords(jdText: string): string[] {
  const knownTech = [
    'React', 'TypeScript', 'JavaScript', 'Node.js', 'Express', 'MongoDB', 'SQL', 'Python', 'Java',
    'HTML', 'CSS', 'Tailwind', 'Git', 'Docker', 'AWS', 'REST API', 'Next.js', 'Redux', 'Figma',
    'Excel', 'Tally', 'GST', 'Accounting', 'AutoCAD', 'CNC', 'PLC', 'Wiring', 'Maintenance',
    'QA', 'QC', 'GMP', 'Pharma', 'Nursing', 'Patient Care', 'Sales', 'CRM', 'Customer Support',
    'Telugu', 'English', 'Hindi', 'Communication', 'Leadership', 'Agile', 'Testing',
  ];
  const lower = jdText.toLowerCase();
  const matchedKnown = knownTech.filter((k) => lower.includes(k.toLowerCase()));
  const freq = new Map<string, number>();
  (jdText.match(/[A-Za-z][A-Za-z0-9.+#/-]{2,}/g) || []).forEach((tok) => {
    const clean = tok.replace(/[.,;:/()]+$/, '');
    const l = clean.toLowerCase();
    if (clean.length >= 3 && !STOP_WORDS.has(l)) {
      freq.set(clean, (freq.get(clean) || 0) + 1);
    }
  });
  const topTokens = Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([w]) => w);
  return Array.from(new Set([...matchedKnown, ...topTokens])).slice(0, 15);
}

function runHeuristicAts(
  resumeData: Record<string, unknown>,
  jobDescription?: string,
  jobTitle?: string,
  mode?: string
) {
  const fullName = String(resumeData.fullName || '').trim();
  const headline = String(resumeData.headline || '').trim();
  const summary = String(resumeData.summary || '').trim();
  const phone = String(resumeData.phone || '').trim();
  const email = String(resumeData.email || '').trim();
  const skills = Array.isArray(resumeData.skills) ? resumeData.skills.map(String) : [];
  const experience = Array.isArray(resumeData.experience) ? (resumeData.experience as Record<string, unknown>[]) : [];
  const education = Array.isArray(resumeData.education) ? (resumeData.education as Record<string, unknown>[]) : [];
  const projects = Array.isArray(resumeData.projects) ? (resumeData.projects as Record<string, unknown>[]) : [];

  const resumeCorpus = JSON.stringify(resumeData).toLowerCase();
  const jdKeywords = jobDescription ? extractJdKeywords(jobDescription) : [];
  const matchedKeywords = jdKeywords.length
    ? jdKeywords.filter((k) => resumeCorpus.includes(k.toLowerCase()))
    : skills.slice(0, 8);
  const missingKeywords = jdKeywords.filter((k) => !resumeCorpus.includes(k.toLowerCase()));

  const keywordScore = jdKeywords.length
    ? Math.round((matchedKeywords.length / Math.max(1, jdKeywords.length)) * 100)
    : Math.min(100, skills.length * 12);

  const expText = experience.map((e) => String(e.details || '')).join(' ');
  const hasMetrics = /\d+%|\d+\+|\₹|\$|hrs|hours|days|users|clients|revenue/i.test(`${summary} ${expText}`);
  const hasActionVerbs = /\b(built|developed|led|managed|designed|implemented|improved|reduced|increased|operated|maintained|delivered|coordinated)\b/i.test(`${summary} ${expText}`);
  const impactScore = Math.min(
    100,
    (summary.length >= 60 ? 35 : summary.length >= 20 ? 20 : 5) +
      (hasMetrics ? 35 : 0) +
      (hasActionVerbs ? 30 : 10)
  );

  let compPoints = 0;
  if (fullName) compPoints += 15;
  if (phone && email) compPoints += 15;
  if (headline && !headline.toLowerCase().includes('job seeker from')) compPoints += 15;
  if (summary.length >= 50) compPoints += 15;
  if (experience.length > 0 || projects.length > 0) compPoints += 20;
  if (education.length > 0) compPoints += 10;
  if (skills.length >= 4) compPoints += 10;

  const formattingScore = Math.min(100, 65 + (skills.length >= 3 ? 15 : 0) + (education.length > 0 ? 10 : 0) + (summary.length > 0 ? 10 : 0));
  const atsScore = Math.round(keywordScore * 0.35 + impactScore * 0.25 + compPoints * 0.25 + formattingScore * 0.15);

  const strengths: string[] = [];
  const improvements: string[] = [];
  if (phone && email) strengths.push('Contact details (phone & email) are present for ATS parsing.');
  if (skills.length >= 5) strengths.push(`Strong skill coverage (${skills.length} skills listed).`);
  if (hasMetrics) strengths.push('Includes measurable numbers/metrics that stand out to recruiters.');
  if (experience.length > 0) strengths.push(`${experience.length} work experience entries documented.`);

  if (summary.length < 50) improvements.push('Expand your Professional Summary to 2–3 crisp sentences highlighting role focus & strengths.');
  if (!hasMetrics) improvements.push('Add measurable impact to your bullets (e.g., "Reduced turnaround by 20%" or "Handled 40+ daily tickets").');
  if (experience.length === 0 && projects.length === 0) improvements.push('Add work experience, internships, or hands-on projects to strengthen credibility.');
  if (education.length === 0) improvements.push('Add at least one Education / ITI / Diploma qualification.');
  if (missingKeywords.length > 0) improvements.push(`Consider adding genuine JD keywords you know: ${missingKeywords.slice(0, 5).join(', ')}.`);

  if (mode === 'tailor') {
    const prioritizedSkills = [
      ...skills.filter((s) => matchedKeywords.some((m) => m.toLowerCase() === s.toLowerCase())),
      ...skills.filter((s) => !matchedKeywords.some((m) => m.toLowerCase() === s.toLowerCase())),
    ];
    const targetLabel = jobTitle || 'Target Role';
    const tailoredHeadline = headline && !headline.toLowerCase().includes('job seeker')
      ? `${headline} | ${targetLabel}`
      : `${targetLabel} — ${prioritizedSkills.slice(0, 3).join(' · ') || 'Ready to Contribute'}`;
    const tailoredSummary =
      summary.length >= 30
        ? `${summary.replace(/\.$/, '')}. Aligned for ${targetLabel} with hands-on capability in ${matchedKeywords.slice(0, 4).join(', ') || prioritizedSkills.slice(0, 4).join(', ')}.`
        : `Motivated ${targetLabel} candidate with practical strengths in ${prioritizedSkills.slice(0, 5).join(', ') || 'execution and teamwork'}. Ready to deliver reliable results from day one.`;

    return {
      source: 'heuristic',
      atsScore,
      categoryScores: {
        keywords: keywordScore,
        impact: impactScore,
        completeness: compPoints,
        formatting: formattingScore,
      },
      headline: tailoredHeadline.slice(0, 100),
      summary: tailoredSummary,
      matchedSkills: prioritizedSkills,
      missingSkills: missingKeywords.slice(0, 8),
      matchedKeywords,
      missingKeywords: missingKeywords.slice(0, 8),
      strengths,
      improvements,
    };
  }

  return {
    source: 'heuristic',
    atsScore,
    categoryScores: {
      keywords: keywordScore,
      impact: impactScore,
      completeness: compPoints,
      formatting: formattingScore,
    },
    strengths,
    improvements,
    matchedKeywords,
    missingKeywords: missingKeywords.slice(0, 8),
  };
}

function runHeuristicEnhance(
  task: string,
  input: unknown,
  context: Record<string, unknown>
): Record<string, unknown> | null {
  const skills = Array.isArray(context.skills) ? context.skills.map(String) : [];
  const role = String(context.role || context.headline || 'Professional');
  if (task === 'headline') {
    return {
      source: 'heuristic',
      text: `${role}${skills.length ? ` | ${skills.slice(0, 3).join(' · ')}` : ''}`.slice(0, 95),
    };
  }
  if (task === 'summary') {
    const years = Number(context.experienceCount || 0);
    return {
      source: 'heuristic',
      text: `Results-oriented ${role} with ${years > 0 ? 'hands-on industry experience' : 'strong foundational training'} in ${skills.slice(0, 4).join(', ') || 'core operations and teamwork'}. Proven ability to deliver accurate, timely outcomes while collaborating smoothly across teams.`,
    };
  }
  if (task === 'bullets') {
    const raw = String(input || '').trim();
    const parts = raw
      ? raw.split(/[.\n;]+/).map((s) => s.trim()).filter(Boolean)
      : [`Executed day-to-day ${role} deliverables with high quality and zero defects`];
    const verbs = ['Delivered', 'Streamlined', 'Collaborated on', 'Maintained'];
    const bullets = parts.slice(0, 4).map((p, idx) => {
      const clean = p.replace(/^[•\-*]\s*/, '');
      const startsWithVerb = /^[A-Z][a-z]+ed\b/.test(clean);
      return `• ${startsWithVerb ? clean : `${verbs[idx % verbs.length]} ${clean.charAt(0).toLowerCase()}${clean.slice(1)}`}`;
    });
    return { source: 'heuristic', text: bullets.join('\n') };
  }
  if (task === 'project') {
    const title = String(context.title || 'Project');
    const techs = Array.isArray(context.technologies) ? context.technologies.map(String) : [];
    return {
      source: 'heuristic',
      text: `Built ${title}${techs.length ? ` using ${techs.join(', ')}` : ''}, focusing on clean architecture, reliability, and measurable user outcomes.`,
    };
  }
  if (task === 'extract_keywords') {
    return { source: 'heuristic', skills: extractJdKeywords(String(input || '')) };
  }
  return null;
}

// Inline AI Resume Copilot (headline, summary, impact bullets, project polish, JD skill extraction)
aiRouter.post('/resume-enhance', async (req, res) => {
  const { task, input, context } = req.body || {};
  if (!task) {
    res.status(400).json({ error: 'Task is required.' });
    return;
  }

  const ctx = (context || {}) as Record<string, unknown>;
  const ai = getGeminiClient();
  if (!ai) {
    const fallback = runHeuristicEnhance(String(task), input, ctx);
    if (!fallback) {
      res.status(400).json({ error: 'Unsupported resume enhancement task.' });
      return;
    }
    res.json(fallback);
    return;
  }

  try {
    const prompts: Record<string, string> = {
      headline: `Polish this resume headline to be crisp, recruiter-friendly, and under 95 chars using ONLY genuine facts:\nInput: ${input || ''}\nContext: ${JSON.stringify(ctx)}`,
      summary: `Write a strong 3-sentence professional resume summary using ONLY the candidate's genuine details (never invent roles or skills):\nDraft: ${input || ''}\nContext: ${JSON.stringify(ctx)}`,
      bullets: `Rewrite these work responsibilities into 3-4 punchy ATS resume bullet points starting with strong action verbs (each line prefixed with "• "), using ONLY facts provided:\nInput: ${input || ''}\nRole: ${String(ctx.role || '')}`,
      project: `Polish this resume project description into 2 concise impact-focused sentences using ONLY provided facts:\nInput: ${input || ''}\nContext: ${JSON.stringify(ctx)}`,
      extract_keywords: `Extract the top 8-12 technical skills, tools, or domain competencies from this Job Description. Return JSON { "skills": string[] }:\n${String(input || '').slice(0, 3000)}`,
    };
    const prompt = prompts[String(task)];
    if (!prompt) {
      res.status(400).json({ error: 'Unsupported resume enhancement task.' });
      return;
    }

    if (task === 'extract_keywords') {
      const parsed = await generateGeminiJson<{ skills: string[] }>(ai, prompt, {
        type: 'object',
        properties: { skills: { type: 'array', items: { type: 'string' } } },
        required: ['skills'],
      });
      res.json({ source: 'gemini', ...parsed });
      return;
    }

    const text = await generateGeminiText(ai, prompt);
    res.json({ source: 'gemini', text });
  } catch (err) {
    console.warn('[AI /resume-enhance] fallback:', err instanceof Error ? err.message : err);
    const fallback = runHeuristicEnhance(String(task), input, ctx);
    if (fallback) {
      res.json(fallback);
      return;
    }
    res.status(400).json({ error: 'Unsupported resume enhancement task.' });
  }
});

// ATS Compatibility, Skill Gaps & Job-Specific Resume Tailoring (Gemini + deterministic heuristic fallback)
aiRouter.post('/resume-ats', async (req, res) => {
  const { mode, resumeData, candidateProfile, jobDescription, jobTitle } = req.body || {};
  const ai = getGeminiClient();
  if (!ai) {
    res.json(runHeuristicAts((resumeData || {}) as Record<string, unknown>, jobDescription, jobTitle, mode));
    return;
  }

  try {
    if (mode === 'tailor') {
      const parsed = await generateGeminiJson<Record<string, unknown>>(
        ai,
        `You are an expert ATS resume writer. Tailor this candidate's resume for the target job "${jobTitle || 'Target Role'}".
CRITICAL RULE: Never invent, fabricate, or add any work experience, education, or skills that are NOT in the candidate's genuine profile/resume below. Only rephrase and prioritize existing genuine facts.
Job Description:
${String(jobDescription || '').slice(0, 3000)}

Candidate Profile & Resume:
${JSON.stringify({ resumeData, candidateProfile }).slice(0, 4000)}

Return JSON with keys: "headline" (string), "summary" (string), "matchedSkills" (array of strings from candidate's real skills), "missingSkills" (array of strings), "atsScore" (number 0-100), "strengths" (array of strings), "improvements" (array of strings), "categoryScores" ({ "keywords": 0-100, "impact": 0-100, "completeness": 0-100, "formatting": 0-100 }).`,
        {
          type: 'object',
          properties: {
            headline: { type: 'string' },
            summary: { type: 'string' },
            matchedSkills: { type: 'array', items: { type: 'string' } },
            missingSkills: { type: 'array', items: { type: 'string' } },
            atsScore: { type: 'number' },
            strengths: { type: 'array', items: { type: 'string' } },
            improvements: { type: 'array', items: { type: 'string' } },
            categoryScores: {
              type: 'object',
              properties: {
                keywords: { type: 'number' },
                impact: { type: 'number' },
                completeness: { type: 'number' },
                formatting: { type: 'number' },
              },
              required: ['keywords', 'impact', 'completeness', 'formatting'],
            },
          },
          required: ['headline', 'summary', 'matchedSkills', 'missingSkills', 'atsScore'],
        }
      );
      res.json({ source: 'gemini', ...parsed });
      return;
    }

    const parsed = await generateGeminiJson<Record<string, unknown>>(
      ai,
      `Analyze this resume for ATS compatibility${jobDescription ? ' against the provided job description' : ''}.
Resume:
${JSON.stringify(resumeData).slice(0, 3500)}
${jobDescription ? `\nJob Description:\n${String(jobDescription).slice(0, 2500)}` : ''}

Return JSON with keys: "atsScore" (number 0-100), "categoryScores" ({ "keywords": 0-100, "impact": 0-100, "completeness": 0-100, "formatting": 0-100 }), "strengths" (array of strings), "improvements" (array of strings), "matchedKeywords" (array of strings), "missingKeywords" (array of strings).`,
      {
        type: 'object',
        properties: {
          atsScore: { type: 'number' },
          categoryScores: {
            type: 'object',
            properties: {
              keywords: { type: 'number' },
              impact: { type: 'number' },
              completeness: { type: 'number' },
              formatting: { type: 'number' },
            },
            required: ['keywords', 'impact', 'completeness', 'formatting'],
          },
          strengths: { type: 'array', items: { type: 'string' } },
          improvements: { type: 'array', items: { type: 'string' } },
          matchedKeywords: { type: 'array', items: { type: 'string' } },
          missingKeywords: { type: 'array', items: { type: 'string' } },
        },
        required: ['atsScore', 'categoryScores', 'strengths', 'improvements', 'matchedKeywords', 'missingKeywords'],
      }
    );
    res.json({ source: 'gemini', ...parsed });
  } catch (err) {
    console.warn('[AI /resume-ats] fallback:', err instanceof Error ? err.message : err);
    res.json(runHeuristicAts((resumeData || {}) as Record<string, unknown>, jobDescription, jobTitle, mode));
  }
});

// Full Paired Cover Letter Studio (matches Resume & Target JD)
aiRouter.post('/cover-letter', async (req, res) => {
  const { resumeData, jobTitle, companyName, jobDescription } = req.body || {};
  const d = (resumeData || {}) as Record<string, unknown>;
  const name = String(d.fullName || 'Candidate');
  const headline = String(d.headline || 'Professional');
  const skills = Array.isArray(d.skills) ? d.skills.slice(0, 5).map(String).join(', ') : 'core domain skills';
  const role = String(jobTitle || 'Open Position');
  const company = String(companyName || 'Hiring Team');

  const ai = getGeminiClient();
  if (!ai) {
    res.json({
      source: 'heuristic',
      subject: `Application for ${role} — ${name}`,
      salutation: `Dear ${company} Hiring Team,`,
      body: `I am writing to express my strong interest in the ${role} opportunity at ${company}. As a ${headline} with hands-on capability in ${skills}, I am confident in my ability to add immediate value to your team.\n\nIn my recent work, I have focused on delivering reliable, high-quality outcomes while collaborating effectively across cross-functional teams. My background aligns closely with your requirements${jobDescription ? ' outlined in the job description' : ''}, and I am eager to bring this dedication to ${company}.\n\nThank you for considering my application. I would welcome the opportunity to discuss how my skills and experience can contribute to your goals.`,
      signOff: `Sincerely,\n${name}`,
    });
    return;
  }

  try {
    const parsed = await generateGeminiJson<Record<string, unknown>>(
      ai,
      `Write a crisp, formal 3-paragraph cover letter for "${role}" at "${company}" using ONLY genuine facts from this resume. Never invent companies or degrees.
Resume: ${JSON.stringify({ fullName: d.fullName, headline: d.headline, summary: d.summary, skills: d.skills, experience: d.experience }).slice(0, 3000)}
Job Description: ${String(jobDescription || '').slice(0, 2000)}
Return JSON with keys: "subject", "salutation", "body", "signOff".`,
      {
        type: 'object',
        properties: {
          subject: { type: 'string' },
          salutation: { type: 'string' },
          body: { type: 'string' },
          signOff: { type: 'string' },
        },
        required: ['subject', 'salutation', 'body', 'signOff'],
      }
    );
    res.json({ source: 'gemini', ...parsed });
  } catch (err) {
    console.warn('[AI /cover-letter] fallback:', err instanceof Error ? err.message : err);
    res.json({
      source: 'heuristic',
      subject: `Application for ${role} — ${name}`,
      salutation: `Dear ${company} Hiring Team,`,
      body: `I am excited to apply for the ${role} position at ${company}. With my background as ${headline} and strengths in ${skills}, I am ready to contribute from day one.\n\nThank you for your time and consideration.`,
      signOff: `Sincerely,\n${name}`,
    });
  }
});

