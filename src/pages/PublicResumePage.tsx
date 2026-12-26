import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Printer } from 'lucide-react';
import type { ResumeBuilderData } from '../types';
import { apiRequest } from '../services/http';
import { Button, EmptyState, Skeleton } from '../components/ui';
import { ResumeTemplateRenderer } from './seeker/profile/ResumeTemplates';

export function PublicResumePage() {
  const { slug } = useParams();
  const [loading, setLoading] = useState(true);
  const [resume, setResume] = useState<{
    name: string;
    templateId: string;
    data: ResumeBuilderData;
  } | null>(null);

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    apiRequest<{ name: string; templateId: string; data: ResumeBuilderData }>(
      `/resumes/public/${encodeURIComponent(slug)}`
    )
      .then((res) => {
        setResume(res);
        document.title = `${res.data.fullName} — Resume | JobzNext`;
      })
      .catch(() => setResume(null))
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl p-8">
        <Skeleton className="h-[720px]" />
      </div>
    );
  }

  if (!resume) {
    return (
      <div className="mx-auto max-w-xl p-10">
        <EmptyState
          title="Resume link unavailable"
          description="This resume link may have been disabled by the candidate."
          actionLabel="Browse JobzNext"
          onAction={() => (window.location.href = '/')}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 py-8 px-4">
      <div className="mx-auto max-w-[820px] space-y-4">
        <div className="no-print flex items-center justify-between rounded-xl bg-white px-4 py-3 shadow-xs">
          <Link to="/" className="text-sm font-extrabold text-[#0052CC]">
            JobzNext Resume
          </Link>
          <Button size="sm" onClick={() => window.print()}>
            <Printer className="h-3.5 w-3.5" /> Print / Save PDF
          </Button>
        </div>

        <div id="resume-print-sheet" className="overflow-x-auto rounded-xl bg-white shadow-lg">
          <div className="min-w-[680px] sm:min-w-0">
            <ResumeTemplateRenderer templateId={resume.templateId} data={resume.data} />
          </div>
        </div>
      </div>
    </div>
  );
}

