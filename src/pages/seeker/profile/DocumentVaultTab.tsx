import React, { useEffect, useState } from 'react';
import { Download, Edit2, Eye, FileText, Shield, Trash2, Upload } from 'lucide-react';
import type { CandidateDocumentItem } from '../../../types';
import { candidateService } from '../../../services/api';
import { useApp } from '../../../store/AppContext';
import {
  AlertBox,
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  Select,
  Skeleton,
} from '../../../components/ui';

const CATEGORIES: { value: CandidateDocumentItem['category']; label: string }[] = [
  { value: 'identity', label: 'Identity Documents' },
  { value: 'education', label: 'Educational Certificates' },
  { value: 'employment', label: 'Employment Documents' },
  { value: 'certification', label: 'Professional Certifications' },
  { value: 'licence', label: 'Licences' },
  { value: 'resume', label: 'Resumes' },
  { value: 'other', label: 'Other Documents' },
];

export function DocumentVaultTab() {
  const { showToast, refreshSession } = useApp();
  const [docs, setDocs] = useState<CandidateDocumentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterCat, setFilterCat] = useState<string>('all');

  // Upload form
  const [category, setCategory] = useState<CandidateDocumentItem['category']>('education');
  const [expiryDate, setExpiryDate] = useState('');
  const [sharedWithApplied, setSharedWithApplied] = useState(false);
  const [uploading, setUploading] = useState(false);

  // Rename & Preview
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameVal, setRenameVal] = useState('');
  const [previewDoc, setPreviewDoc] = useState<{
    name: string;
    mimeType: string;
    url: string;
    expiresAt: string;
  } | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      setDocs(await candidateService.listDocuments());
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load documents', 'danger');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['application/pdf', 'image/jpeg', 'image/jpg', 'image/png'].includes(file.type)) {
      showToast('Only PDF, JPG, and PNG files are allowed.', 'warning');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showToast('Maximum file size is 5 MB.', 'warning');
      return;
    }
    setUploading(true);
    try {
      const dataBase64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Could not read file'));
        reader.readAsDataURL(file);
      });
      await candidateService.uploadDocument({
        name: file.name,
        category,
        mimeType: file.type,
        dataBase64,
        expiryDate: expiryDate || undefined,
        sharedWithApplied,
      });
      setExpiryDate('');
      showToast(`Uploaded ${file.name} securely`, 'success');
      if (category === 'resume') await refreshSession();
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload failed', 'danger');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handlePreview = async (doc: CandidateDocumentItem) => {
    try {
      const { url, expiresAt } = await candidateService.getSignedDownloadUrl(doc.id);
      setPreviewDoc({ name: doc.name, mimeType: doc.mimeType, url, expiresAt });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not generate signed URL', 'danger');
    }
  };

  const handleDownload = async (doc: CandidateDocumentItem) => {
    try {
      const { url } = await candidateService.getSignedDownloadUrl(doc.id);
      const res = await fetch(`${url}&download=1`, { credentials: 'include' });
      if (!res.ok) {
        throw new Error(`Download failed (${res.status})`);
      }
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = doc.name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 10_000);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Download failed', 'danger');
    }
  };

  const filtered = filterCat === 'all' ? docs : docs.filter((d) => d.category === filterCat);

  return (
    <div className="space-y-5">
      <Card className="p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-[var(--primary)]" />
            <div>
              <h2 className="text-base font-bold text-[var(--text)]">Secure Document Vault</h2>
              <p className="text-xs text-[var(--muted)]">
                Private by default · Access via short-lived (5-minute) HMAC-signed URLs only.
              </p>
            </div>
          </div>
        </div>

        <AlertBox tone="info">
          Upload PDF, JPG, or PNG files (max 5 MB). Employers cannot view or download any document unless you explicitly enable sharing.
        </AlertBox>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4 items-end rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4">
          <Select
            label="Document Category"
            value={category}
            onChange={(e) => setCategory(e.target.value as CandidateDocumentItem['category'])}
          >
            {CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>{c.label}</option>
            ))}
          </Select>
          <Input
            label="Expiry Date (If applicable)"
            type="date"
            value={expiryDate}
            onChange={(e) => setExpiryDate(e.target.value)}
          />
          <label className="flex items-center gap-2 text-xs pb-2 cursor-pointer">
            <input
              type="checkbox"
              checked={sharedWithApplied}
              onChange={(e) => setSharedWithApplied(e.target.checked)}
            />
            <span>Share with applied employers</span>
          </label>
          <label className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-4 py-2.5 text-xs font-bold text-white hover:opacity-95">
            <Upload className="h-3.5 w-3.5" />
            <span>{uploading ? 'Uploading...' : 'Upload PDF / JPG / PNG'}</span>
            <input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
              onChange={handleUpload}
              disabled={uploading}
              className="hidden"
            />
          </label>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <Button size="sm" variant={filterCat === 'all' ? 'primary' : 'outline'} onClick={() => setFilterCat('all')}>
            All ({docs.length})
          </Button>
          {CATEGORIES.map((c) => (
            <Button
              key={c.value}
              size="sm"
              variant={filterCat === c.value ? 'primary' : 'outline'}
              onClick={() => setFilterCat(c.value)}
            >
              {c.label}
            </Button>
          ))}
        </div>

        {loading ? (
          <Skeleton className="h-36" />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No documents in this category"
            description="Upload your certificates, licences, or identity documents securely."
          />
        ) : (
          <div className="space-y-2.5">
            {filtered.map((doc) => (
              <div
                key={doc.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] p-3.5 text-xs"
              >
                <div className="flex items-start gap-3">
                  <FileText className="h-5 w-5 text-[var(--primary)] mt-0.5 shrink-0" />
                  <div>
                    {renamingId === doc.id ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          value={renameVal}
                          onChange={(e) => setRenameVal(e.target.value)}
                          className="rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 text-xs"
                        />
                        <Button
                          size="sm"
                          onClick={async () => {
                            await candidateService.updateDocument(doc.id, { name: renameVal });
                            setRenamingId(null);
                            showToast('Document renamed', 'success');
                            await load();
                          }}
                        >
                          Save
                        </Button>
                      </div>
                    ) : (
                      <p className="text-sm font-bold text-[var(--text)]">{doc.name}</p>
                    )}
                    <p className="text-[var(--muted)]">
                      {CATEGORIES.find((c) => c.value === doc.category)?.label} · {doc.sizeKb} KB · Uploaded{' '}
                      {new Date(doc.uploadedAt).toLocaleDateString()}
                      {doc.expiryDate ? ` · Expires ${doc.expiryDate}` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge tone={doc.verificationStatus === 'verified' ? 'success' : 'neutral'}>
                    {doc.verificationStatus}
                  </Badge>
                  <Button
                    size="sm"
                    variant={doc.sharedWithApplied ? 'soft' : 'outline'}
                    onClick={async () => {
                      await candidateService.updateDocument(doc.id, {
                        sharedWithApplied: !doc.sharedWithApplied,
                      });
                      await load();
                    }}
                  >
                    {doc.sharedWithApplied ? 'Shared with Applied' : 'Private'}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => handlePreview(doc)}>
                    <Eye className="h-3.5 w-3.5" />
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => handleDownload(doc)}>
                    <Download className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setRenamingId(doc.id);
                      setRenameVal(doc.name);
                    }}
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={async () => {
                      await candidateService.deleteDocument(doc.id);
                      showToast('Document deleted', 'info');
                      await load();
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-[var(--danger)]" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Modal
        open={Boolean(previewDoc)}
        onClose={() => setPreviewDoc(null)}
        title={previewDoc ? `Preview: ${previewDoc.name}` : 'Preview'}
      >
        {previewDoc && (
          <div className="space-y-3">
            <p className="text-[11px] text-[var(--muted)]">
              Signed URL expires at {new Date(previewDoc.expiresAt).toLocaleTimeString()}
            </p>
            {previewDoc.mimeType === 'application/pdf' ? (
              <iframe
                src={previewDoc.url}
                title={previewDoc.name}
                className="h-[65vh] w-full rounded-lg border border-[var(--border)]"
              />
            ) : (
              <img
                src={previewDoc.url}
                alt={previewDoc.name}
                className="max-h-[65vh] w-full rounded-lg object-contain border border-[var(--border)]"
              />
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}

