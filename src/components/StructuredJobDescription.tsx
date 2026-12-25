import React from 'react';

interface SectionBlock {
  heading?: string;
  paragraphs: string[];
  bullets: string[];
}

const HEADING_PATTERNS = [
  'Key Responsibilities:',
  'Responsibilities:',
  'Requirements & Qualifications:',
  'Requirements:',
  'Qualifications:',
  'Perks & Benefits:',
  'Benefits:',
  'Important Note:',
  'ప్రధాన బాధ్యతలు:',
  'అవసరమైన అర్హతలు & నైపుణ్యాలు:',
  'ప్రయోజనాలు & సౌకర్యాలు:',
  'ముఖ్య గమనిక:',
];

const BULLET_LINE_RE = /^\s*[•*\-–—]\s+/;

function normalizeLegacyParagraphs(raw: string): string {
  let text = raw.replace(/\r\n/g, '\n').trim();
  for (const h of HEADING_PATTERNS) {
    const escaped = h.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    // Break inline " ... Responsibilities: ... " into separate sections
    text = text.replace(new RegExp(`([^\\n])\\s+(${escaped})`, 'g'), '$1\n\n$2\n');
    // Put heading body on next line when heading is followed directly by text on same line
    text = text.replace(new RegExp(`^(${escaped})\\s+([^\\n]+)`, 'gm'), '$1\n$2');
  }
  return text;
}

function parseJobDescriptionSections(raw: string): SectionBlock[] {
  const normalized = normalizeLegacyParagraphs(raw);
  if (!normalized) return [];

  const lines = normalized.split('\n');
  const sections: SectionBlock[] = [];
  let current: SectionBlock = { paragraphs: [], bullets: [] };

  const flush = () => {
    if (current.heading || current.paragraphs.length > 0 || current.bullets.length > 0) {
      sections.push(current);
      current = { paragraphs: [], bullets: [] };
    }
  };

  for (const lineRaw of lines) {
    const line = lineRaw.trim();
    if (!line) {
      if (current.heading && current.paragraphs.length === 0 && current.bullets.length === 0) {
        continue;
      }
      flush();
      continue;
    }

    const isHeading =
      HEADING_PATTERNS.some((h) => h.toLowerCase() === line.toLowerCase()) ||
      (/^[A-Z][A-Za-z &/]{2,40}:$/.test(line) && line.length <= 45);

    if (isHeading) {
      flush();
      current.heading = line.replace(/:$/, '');
      continue;
    }

    if (BULLET_LINE_RE.test(line)) {
      current.bullets.push(line.replace(BULLET_LINE_RE, '').trim());
      continue;
    }

    // If a flat legacy Responsibilities/Requirements section has 2+ sentences without bullets, split into bullets
    const isListSection =
      current.heading &&
      /responsibilit|requirement|qualification|perk|benefit|బాధ్యతలు|అర్హతలు/i.test(current.heading);
    if (isListSection) {
      const sentenceCandidates = line
        .split(/(?<=\.)\s+(?=[A-Z0-9])/)
        .map((s) => s.trim())
        .filter(Boolean);
      if (sentenceCandidates.length >= 2) {
        current.bullets.push(...sentenceCandidates);
        continue;
      }
    }

    current.paragraphs.push(line);
  }

  flush();
  return sections;
}

export function StructuredJobDescription({
  text,
  compact = false,
}: {
  text?: string;
  compact?: boolean;
}) {
  if (!text || !text.trim()) {
    return (
      <p className={`${compact ? 'text-xs' : 'text-sm'} text-[var(--muted)] italic`}>
        No job description provided yet.
      </p>
    );
  }

  const sections = parseJobDescriptionSections(text);

  return (
    <div className={`space-y-3.5 ${compact ? 'text-xs' : 'text-sm'} leading-relaxed text-[var(--text)]`}>
      {sections.map((sec, idx) => {
        const isNote = Boolean(sec.heading && /important note|ముఖ్య గమనిక/i.test(sec.heading));
        return (
          <div
            key={`${sec.heading || 'intro'}-${idx}`}
            className={
              isNote
                ? 'rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/60 px-3.5 py-2.5'
                : undefined
            }
          >
            {sec.heading && (
              <h3
                className={`font-bold text-[var(--text)] ${
                  compact ? 'text-xs' : 'text-sm'
                } ${sec.paragraphs.length > 0 || sec.bullets.length > 0 ? 'mb-1.5' : ''}`}
              >
                {sec.heading}
              </h3>
            )}
            {sec.paragraphs.map((p, pIdx) => (
              <p
                key={pIdx}
                className={`${isNote ? 'text-[var(--muted)]' : 'text-[var(--text)]'} ${
                  pIdx > 0 ? 'mt-2' : ''
                }`}
              >
                {p}
              </p>
            ))}
            {sec.bullets.length > 0 && (
              <ul className="list-disc pl-5 space-y-1 text-[var(--text)] marker:text-[var(--primary)]">
                {sec.bullets.map((b, bIdx) => (
                  <li key={bIdx}>{b}</li>
                ))}
              </ul>
            )}
          </div>
        );
      })}
    </div>
  );
}

