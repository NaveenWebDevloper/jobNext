import React, { useEffect, useState } from 'react';
import { Check, Download, Eye, FileText, Trash2, Users, X } from 'lucide-react';
import type { CandidateDocumentItem, User } from '../../types';
import { adminService, resumesService } from '../../services/api';
import { useApp } from '../../store/AppContext';
import { Badge, Button, Card, Drawer, Input, Select } from '../../components/ui';
import { DataTable } from '../../components/ui/DataTable';

export function AdminCandidatesResumesPage() {
  const { showToast } = useApp();
  const [tab, setTab] = useState<'candidates' | 'resumes'>('candidates');

  // Candidates state
  const [candidates, setCandidates] = useState<User[]>([]);
  const [candQ, setCandQ] = useState('');
  const [candDistrict, setCandDistrict] = useState('');
  const [selectedCand, setSelectedCand] = useState<User | null>(null);

  // Resumes / Documents state
  const [docs, setDocs] = useState<(CandidateDocumentItem & { ownerName: string; ownerEmail: string; ownerRole: string })[]>([]);
  const [docCategory, setDocCategory] = useState('all');
  const [docStatus, setDocStatus] = useState('all');
  const [docQ, setDocQ] = useState('');
  const [docPage, setDocPage] = useState(1);
  const [docTotalPages, setDocTotalPages] = useState(1);

  const loadCandidates = async () => {
    const list = await adminService.listCandidatesAdmin({
      q: candQ.trim() || undefined,
      district: candDistrict.trim() || undefined,
    });
    setCandidates(list);
  };

  const loadResumes = async (targetPage = 1) => {
    const res = await adminService.listResumes({
      category: docCategory,
      verificationStatus: docStatus,
      q: docQ.trim() || undefined,
      page: targetPage,
      limit: 25,
    });
    setDocs(res.items);
    setDocPage(res.page);
    setDocTotalPages(res.totalPages);
  };

  useEffect(() => {
    document.title = 'Candidates & Resumes — JobzNext Admin';
    void loadCandidates();
    void loadResumes(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const candProfile = (selectedCand?.profile || (selectedCand as unknown as Record<string, unknown> | null)?.seekerProfile || {}) as Record<string, unknown>;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-extrabold">Candidate & Resume Management</h1>
        <div className="flex gap-2">
          <Button size="sm" variant={tab === 'candidates' ? 'primary' : 'outline'} onClick={() => setTab('candidates')}>
            <Users className="h-3.5 w-3.5" /> Candidates ({candidates.length})
          </Button>
          <Button size="sm" variant={tab === 'resumes' ? 'primary' : 'outline'} onClick={() => setTab('resumes')}>
            <FileText className="h-3.5 w-3.5" /> Resumes & Documents
          </Button>
        </div>
      </div>

      {tab === 'candidates' && (
        <div className="space-y-4">
          <Card className="p-4 flex flex-wrap items-end gap-3">
            <Input
              label="Search Name / Headline / Skills"
              value={candQ}
              onChange={(e) => setCandQ(e.target.value)}
              placeholder="e.g. React, Electrician..."
              className="!w-64"
            />
            <Input
              label="District"
              value={candDistrict}
              onChange={(e) => setCandDistrict(e.target.value)}
              placeholder="e.g. Hyderabad"
              className="!w-48"
            />
            <Button size="sm" onClick={() => void loadCandidates()}>Search</Button>
          </Card>

          <DataTable
            data={candidates}
            getSearchText={(c) => `${c.name} ${c.email} ${c.phone}`}
            exportFilename="admin-candidates.csv"
            columns={[
              { key: 'name', header: 'Candidate', render: (c) => <span className="font-bold">{c.name}</span>, exportValue: (c) => c.name },
              { key: 'contact', header: 'Contact', render: (c) => <span className="text-xs">{c.email} · {c.phone}</span> },
              {
                key: 'district',
                header: 'District',
                render: (c) => {
                  const p = (c.profile || (c as unknown as Record<string, unknown>).seekerProfile || {}) as Record<string, unknown>;
                  return String(p.currentDistrict || p.district || 'N/A');
                },
              },
              {
                key: 'skills',
                header: 'Skills',
                render: (c) => {
                  const p = (c.profile || (c as unknown as Record<string, unknown>).seekerProfile || {}) as Record<string, unknown>;
                  const skills = Array.isArray(p.skills) ? p.skills : [];
                  return (
                    <span className="text-xs text-[var(--muted)]">
                      {skills.slice(0, 4).map((s) => (typeof s === 'string' ? s : String((s as Record<string, unknown>).name || ''))).join(', ') || 'None'}
                    </span>
                  );
                },
              },
              {
                key: 'act',
                header: 'Profile',
                render: (c) => (
                  <Button size="sm" variant="outline" onClick={() => setSelectedCand(c)}>
                    <Eye className="h-3 w-3" /> Inspect
                  </Button>
                ),
              },
            ]}
          />

          <Drawer open={Boolean(selectedCand)} onClose={() => setSelectedCand(null)} title={selectedCand?.name || 'Candidate'}>
            {selectedCand && (
              <div className="space-y-3 text-xs">
                <p><strong>Email:</strong> {selectedCand.email}</p>
                <p><strong>Phone:</strong> {selectedCand.phone || 'Not provided'}</p>
                <p><strong>Headline:</strong> {String(candProfile.headline || 'N/A')}</p>
                <p><strong>District:</strong> {String(candProfile.currentDistrict || candProfile.district || 'N/A')}</p>
                <p><strong>Experience:</strong> {Number(candProfile.experienceYears || 0)} years</p>
                <p><strong>Qualification:</strong> {String(candProfile.qualification || 'N/A')}</p>
                <p><strong>Privacy Mode:</strong> {String(candProfile.privacyMode || 'all')}</p>
                <div>
                  <p className="font-bold mb-1">Resumes ({selectedCand.resumes?.length || 0})</p>
                  {(selectedCand.resumes || []).map((r) => (
                    <div key={r.id} className="flex items-center justify-between rounded-lg border border-[var(--border)] p-2 mb-1">
                      <span>{r.name}</span>
                      <a href={resumesService.getDownloadPath(r.id)} target="_blank" rel="noreferrer" className="text-[var(--primary)] font-semibold hover:underline">
                        Download
                      </a>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </Drawer>
        </div>
      )}

      {tab === 'resumes' && (
        <div className="space-y-4">
          <Card className="p-4 flex flex-wrap items-end gap-3">
            <Input
              label="Search Filename"
              value={docQ}
              onChange={(e) => setDocQ(e.target.value)}
              placeholder="resume.pdf..."
              className="!w-56"
            />
            <Select label="Category" value={docCategory} onChange={(e) => setDocCategory(e.target.value)} className="!w-44">
              <option value="all">All Categories</option>
              <option value="resume">Resume</option>
              <option value="identity">Identity / Company Doc</option>
              <option value="education">Education</option>
              <option value="trade_certificate">Trade Certificate</option>
            </Select>
            <Select label="Status" value={docStatus} onChange={(e) => setDocStatus(e.target.value)} className="!w-40">
              <option value="all">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="verified">Verified</option>
              <option value="rejected">Rejected</option>
            </Select>
            <Button size="sm" onClick={() => void loadResumes(1)}>Filter</Button>
          </Card>

          <DataTable
            data={docs}
            getSearchText={(d) => `${d.name} ${d.ownerName} ${d.ownerEmail} ${d.category}`}
            exportFilename="admin-resumes-documents.csv"
            columns={[
              { key: 'name', header: 'Document', render: (d) => <span className="font-bold">{d.name}</span>, exportValue: (d) => d.name },
              { key: 'owner', header: 'Owner', render: (d) => <span className="text-xs">{d.ownerName} ({d.ownerEmail})</span> },
              { key: 'cat', header: 'Category', render: (d) => <Badge tone="info">{d.category}</Badge> },
              { key: 'size', header: 'Size', render: (d) => `${d.sizeKb || 0} KB` },
              {
                key: 'status',
                header: 'Status',
                render: (d) => {
                  const st = String(d.verificationStatus || 'pending');
                  return (
                    <Badge tone={st === 'verified' ? 'success' : st === 'rejected' ? 'danger' : 'warning'}>
                      {st}
                    </Badge>
                  );
                },
              },
              {
                key: 'actions',
                header: 'Actions',
                render: (d) => (
                  <div className="flex flex-wrap gap-1.5">
                    <a
                      href={resumesService.getDownloadPath(d.id)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 py-1 text-xs font-semibold hover:border-[var(--primary)]"
                    >
                      <Download className="h-3 w-3" />
                    </a>
                    <Button
                      size="sm"
                      variant="soft"
                      onClick={async () => {
                        await adminService.verifyResume(d.id, 'verified');
                        showToast('Document verified', 'success');
                        void loadResumes(docPage);
                      }}
                    >
                      <Check className="h-3 w-3" />
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={async () => {
                        await adminService.verifyResume(d.id, 'rejected');
                        showToast('Document rejected', 'info');
                        void loadResumes(docPage);
                      }}
                    >
                      <X className="h-3 w-3" />
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={async () => {
                        await adminService.deleteResume(d.id);
                        showToast('Document deleted', 'info');
                        void loadResumes(docPage);
                      }}
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                ),
              },
            ]}
          />

          {docTotalPages > 1 && (
            <div className="flex items-center justify-center gap-3 text-xs">
              <Button size="sm" variant="outline" disabled={docPage <= 1} onClick={() => void loadResumes(docPage - 1)}>
                Previous
              </Button>
              <span className="font-semibold">Page {docPage} of {docTotalPages}</span>
              <Button size="sm" variant="outline" disabled={docPage >= docTotalPages} onClick={() => void loadResumes(docPage + 1)}>
                Next
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
