import { GoogleGenAI } from '@google/genai';
import { Router } from 'express';
import { env } from '../../core/env';

export const aiRouter = Router();

function getGeminiClient() {
  const apiKey = env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

aiRouter.post('/job-description', async (req, res) => {
  const { title, sector, district, experience, salary, language } = req.body || {};
  if (!title) {
    res.status(400).json({ error: 'Job title is required.' });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.json({
      source: 'mock',
      description:
        language === 'te'
          ? `${title} (${sector || 'Multi-sector'}) ఉద్యోగం ${district || 'హైదరాబాద్'}లో అందుబాటులో ఉంది. అనుభవం: ${experience || '0-3 సంవత్సరాలు'}. జీతం: ${salary || '₹18,000 - ₹32,000/నెల'}. దరఖాస్తు చేయడానికి ఎలాంటి రుసుము లేదు.`
          : `We are hiring a dedicated ${title} for our ${sector || 'growing'} team in ${district || 'Hyderabad'}. Experience: ${experience || '0-3 years'}. Compensation: ${salary || 'Competitive monthly package'}.\n\nKey Responsibilities:\n• Handle day-to-day operations with quality and safety standards\n• Collaborate with local supervisors and cross-functional teams\n• Maintain accurate records and timely delivery\n\nNote: JobzNext employers never charge candidates any registration or placement fee.`,
      skills: ['Communication', 'Time Management', 'Domain Knowledge', 'Teamwork'],
    });
    return;
  }

  try {
    const prompt = `Write a clear, trustworthy job description for a regional Andhra Pradesh / Telangana job portal (JobzNext) in ${language === 'te' ? 'Telugu' : 'English'}.
Role: ${title}
Sector: ${sector || 'General'}
Location: ${district || 'Hyderabad'}
Experience: ${experience || '0-3 years'}
Salary: ${salary || 'Market standard'}
Include responsibilities, requirements, and a brief note that no fee is charged. Return JSON with keys "description" (string) and "skills" (array of 4-6 short skill strings).`;

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            description: { type: 'string' },
            skills: { type: 'array', items: { type: 'string' } },
          },
          required: ['description', 'skills'],
        },
      },
    });
    const parsed = JSON.parse(interaction.output_text || '{}');
    res.json({ source: 'gemini', ...parsed });
  } catch (err) {
    res.json({
      source: 'mock',
      fallbackReason: err instanceof Error ? err.message : 'Gemini unavailable',
      description: `Role: ${title} in ${district || 'Hyderabad'} (${sector || 'General'}). Experience: ${experience || '0-3 yrs'}. Competitive pay (${salary || 'As per industry'}). Apply directly without any fees.`,
      skills: ['Domain Expertise', 'Telugu/English', 'Teamwork', 'Reliability'],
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
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: `Extract structured resume fields from this text:\n\n${text.slice(0, 4000)}`,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            fullName: { type: 'string' },
            headline: { type: 'string' },
            skills: { type: 'array', items: { type: 'string' } },
            experienceYears: { type: 'number' },
            summary: { type: 'string' },
          },
          required: ['fullName', 'headline', 'skills', 'experienceYears', 'summary'],
        },
      },
    });
    const parsed = JSON.parse(interaction.output_text || '{}');
    res.json({ source: 'gemini', ...parsed });
  } catch {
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
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: `Analyze this job offer message/link for recruitment scam risks in India (Andhra Pradesh / Telangana context). Never pay money for a job. Classify verdict strictly as "Safe", "Be careful", or "Likely scam", and provide 2-4 crisp bullet reasons.\n\nInput:\n${message.slice(0, 3000)}`,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            verdict: { type: 'string' },
            reasons: { type: 'array', items: { type: 'string' } },
          },
          required: ['verdict', 'reasons'],
        },
      },
    });
    const parsed = JSON.parse(interaction.output_text || '{}');
    res.json({ source: 'gemini', ...parsed });
  } catch {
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
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: `User question (${language === 'te' ? 'respond in natural Telugu' : 'respond in clear English'}): ${query}\n\nApp context: ${contextSummary || 'JobzNext regional portal for AP & Telangana across 16 sectors.'}`,
      system_instruction:
        'You are JobzNext Guide, a helpful career assistant for job seekers in Andhra Pradesh and Telangana. Only reference real features of JobzNext (Jobs search, Walk-ins, Govt Jobs, Resume Builder, Daily Quiz, Scam Checker) and never invent specific unverified job listings or salaries.',
      store: false,
    });
    res.json({ source: 'gemini', reply: interaction.output_text || 'Please explore our Jobs and Prepare sections.' });
  } catch {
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
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: `Write a concise, genuine 3-sentence cover note for ${jobTitle} at ${companyName}. Candidate skills: ${(skills || []).join(', ')}. Experience: ${experience || 'Fresher'}.`,
      store: false,
    });
    res.json({ source: 'gemini', note: interaction.output_text || '' });
  } catch {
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
    const inputPayload = audioBase64
      ? [
          { type: 'audio' as const, mime_type: mimeType || 'audio/webm', data: audioBase64 },
          {
            type: 'text' as const,
            text: `Transcribe and evaluate this spoken English practice answer for topic "${promptTopic || 'Introduce yourself'}". Give constructive feedback for an Indian job seeker.`,
          },
        ]
      : `Evaluate this spoken English transcript for topic "${promptTopic || 'Introduce yourself'}":\n"${transcript}"`;

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: inputPayload,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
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
        },
      },
    });
    const parsed = JSON.parse(interaction.output_text || '{}');
    res.json({ source: 'gemini', ...parsed });
  } catch {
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
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: `Create a natural, confident 60-second "Tell me about yourself" interview script for ${name || 'a candidate'} (${education || 'Graduate'}) targeting ${targetRole || 'Software / Operations'} with skills: ${(skills || []).join(', ')}.`,
      store: false,
    });
    res.json({ source: 'gemini', script: interaction.output_text || '' });
  } catch {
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
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: { skills: { type: 'array', items: { type: 'string' } } },
            required: ['skills'],
          },
        },
      });
      const parsed = JSON.parse(interaction.output_text || '{}');
      res.json({ source: 'gemini', ...parsed });
      return;
    }

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      store: false,
    });
    res.json({ source: 'gemini', text: (interaction.output_text || '').trim() });
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'AI service request failed',
    });
  }
});

// ATS Compatibility, Skill Gaps & Job-Specific Resume Tailoring (uses ONLY genuine candidate data)
aiRouter.post('/resume-ats', async (req, res) => {
  const { mode, resumeData, candidateProfile, jobDescription, jobTitle } = req.body || {};
  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error: 'Gemini AI is not configured. Set GEMINI_API_KEY in .env to run ATS & JD optimization.',
      code: 'AI_NOT_CONFIGURED',
    });
    return;
  }

  try {
    if (mode === 'tailor') {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: `You are an expert ATS resume writer. Tailor this candidate's resume for the target job "${jobTitle || 'Target Role'}".
CRITICAL RULE: Never invent, fabricate, or add any work experience, education, or skills that are NOT in the candidate's genuine profile/resume below. Only rephrase and prioritize existing genuine facts.
Job Description:
${String(jobDescription || '').slice(0, 3000)}

Candidate Profile & Resume:
${JSON.stringify({ resumeData, candidateProfile }).slice(0, 4000)}

Return JSON with keys: "headline" (string), "summary" (string), "matchedSkills" (array of strings from candidate's real skills), "missingSkills" (array of strings), "atsScore" (number 0-100).`,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              headline: { type: 'string' },
              summary: { type: 'string' },
              matchedSkills: { type: 'array', items: { type: 'string' } },
              missingSkills: { type: 'array', items: { type: 'string' } },
              atsScore: { type: 'number' },
            },
            required: ['headline', 'summary', 'matchedSkills', 'missingSkills', 'atsScore'],
          },
        },
      });
      const parsed = JSON.parse(interaction.output_text || '{}');
      res.json({ source: 'gemini', ...parsed });
      return;
    }

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: `Analyze this resume for ATS compatibility${jobDescription ? ' against the provided job description' : ''}.
Resume:
${JSON.stringify(resumeData).slice(0, 3500)}
${jobDescription ? `\nJob Description:\n${String(jobDescription).slice(0, 2500)}` : ''}

Return JSON with keys: "atsScore" (number 0-100), "strengths" (array of strings), "improvements" (array of strings), "matchedKeywords" (array of strings), "missingKeywords" (array of strings).`,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            atsScore: { type: 'number' },
            strengths: { type: 'array', items: { type: 'string' } },
            improvements: { type: 'array', items: { type: 'string' } },
            matchedKeywords: { type: 'array', items: { type: 'string' } },
            missingKeywords: { type: 'array', items: { type: 'string' } },
          },
          required: ['atsScore', 'strengths', 'improvements', 'matchedKeywords', 'missingKeywords'],
        },
      },
    });
    const parsed = JSON.parse(interaction.output_text || '{}');
    res.json({ source: 'gemini', ...parsed });
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'ATS analysis failed',
    });
  }
});

