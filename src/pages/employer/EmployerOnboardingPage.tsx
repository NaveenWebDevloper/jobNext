import React, { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import {
  Building2,
  CheckCircle2,
  FileCheck2,
  LogOut,
  MapPin,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import type { CandidateDocumentItem, Company, SectorId } from '../../types';
import { ALL_DISTRICTS, SECTORS } from '../../data/masters';
import { useGeolocation } from '../../hooks/useGeolocation';
import { candidateService, companiesService } from '../../services/api';
import { useApp } from '../../store/AppContext';
import { resizeImageFileToDataUrl } from '../../utils/imageResize';
import { BrandLogo } from '../../components/BrandLogo';
import { NotificationBell } from '../../components/NotificationBell';
import { AlertBox, Avatar, Badge, Button, Card, Input, Select, Skeleton } from '../../components/ui';

export function EmployerOnboardingPage() {
  const { user, logout, refreshSession, showToast } = useApp();
  const navigate = useNavigate();
  const { requestLocation: detectOfficeGps, status: officeGeoStatus } = useGeolocation();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [compName, setCompName] = useState('');
  const [compSector, setCompSector] = useState<SectorId>('it-software');
  const [compSize, setCompSize] = useState('11-50');
  const [compState, setCompState] = useState<'AP' | 'TS'>('TS');
  const [compDistrict, setCompDistrict] = useState('Hyderabad');
  const [compWebsite, setCompWebsite] = useState('');
  const [compDescription, setCompDescription] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [logoInitials, setLogoInitials] = useState('CO');
  const [logoColor, setLogoColor] = useState('#0052CC');

  const [gstin, setGstin] = useState('');
  const [cin, setCin] = useState('');
  const [pan, setPan] = useState('');
  const [officeAddress, setOfficeAddress] = useState('');
  const [officeLat, setOfficeLat] = useState('');
  const [officeLng, setOfficeLng] = useState('');

  const [docType, setDocType] = useState('GST Certificate');
  const [docs, setDocs] = useState<(CandidateDocumentItem & { docType?: string })[]>([]);
  const [uploadingDoc, setUploadingDoc] = useState(false);

  useEffect(() => {
    document.title = 'Complete Employer Verification — JobzNext';
    if (!user?.companyId) {
      setLoading(false);
      return;
    }
    Promise.all([
      companiesService.getCompanyById(user.companyId),
      companiesService.listDocuments(user.companyId).catch(() => []),
    ])
      .then(([compRes, compDocs]) => {
        const c = compRes.company as (Company & Record<string, unknown>) | null;
        if (c) {
          setCompName(c.name || '');
          setCompSector((c.sector as SectorId) || 'it-software');
          setCompSize(c.size || '11-50');
          setCompState((c.state as 'AP' | 'TS') || 'TS');
          setCompDistrict(c.district || 'Hyderabad');
          setCompWebsite(c.website || '');
          setCompDescription(c.description || '');
          setLogoUrl(c.logoUrl || '');
          setLogoInitials(c.logoInitials || (c.name || 'CO').slice(0, 2).toUpperCase());
          setLogoColor(c.logoColor || '#0052CC');
          setGstin(String(c.gstin || c.gstNumber || ''));
          setCin(String(c.cin || c.cinNumber || ''));
          setPan(String(c.pan || c.panNumber || ''));
          setOfficeAddress(c.address || '');
          if (c.officeLat !== undefined) setOfficeLat(String(c.officeLat));
          if (c.officeLng !== undefined) setOfficeLng(String(c.officeLng));
        }
        setDocs(compDocs);
      })
      .finally(() => setLoading(false));
  }, [user?.companyId]);

  if (!user) return <Navigate to="/login" replace />;

  const status = user.companyStatus?.verificationStatus || 'pending';
  const submitted = Boolean(user.companyStatus?.onboardingSubmitted);

  if (status === 'approved') {
    return <Navigate to="/employer" replace />;
  }
  if (submitted && status !== 'needs_info') {
    return <Navigate to="/employer/pending-approval" replace />;
  }

  const handleUploadDoc = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      showToast('Document must be under 5 MB', 'warning');
      e.target.value = '';
      return;
    }
    setUploadingDoc(true);
    try {
      const dataBase64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read file'));
        reader.readAsDataURL(file);
      });
      const created = await candidateService.uploadDocument({
        name: `Company_${docType.replace(/\s+/g, '_')}_${file.name}`,
        category: 'identity',
        mimeType: file.type || 'application/pdf',
        dataBase64,
        companyId: user.companyId,
        docType,
      });
      setDocs((prev) => [{ ...created, docType }, ...prev]);
      showToast(`${docType} uploaded successfully`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Document upload failed', 'danger');
    } finally {
      setUploadingDoc(false);
      e.target.value = '';
    }
  };

  const handleDeleteDoc = async (docId: string) => {
    try {
      await candidateService.deleteDocument(docId);
      setDocs((prev) => prev.filter((d) => d.id !== docId));
      showToast('Document removed', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not remove document', 'danger');
    }
  };

  const validateStep1 = () => {
    if (compName.trim().length < 2) {
      showToast('Please enter your official company name (min 2 characters).', 'warning');
      return false;
    }
    return true;
  };

  const validateStep2 = () => {
    const cleanGst = gstin.trim().toUpperCase();
    const cleanCin = cin.trim().toUpperCase();
    const cleanPan = pan.trim().toUpperCase();
    if (!officeAddress.trim() || officeAddress.trim().length < 4) {
      showToast('Please enter your company office street address.', 'warning');
      return false;
    }
    if (!cleanGst && !cleanCin && !cleanPan) {
      showToast('Please provide at least one GSTIN, CIN, or Company PAN.', 'warning');
      return false;
    }
    if (cleanGst && !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(cleanGst)) {
      showToast('GSTIN must be a valid 15-character GST number (e.g. 36AABCU9603R1ZM).', 'warning');
      return false;
    }
    return true;
  };

  const handleSubmitVerification = async () => {
    if (!user.companyId) return;
    if (!validateStep1() || !validateStep2()) return;
    if (docs.length === 0) {
      showToast('Please upload at least one verification document before submitting.', 'warning');
      return;
    }
    setSubmitting(true);
    try {
      await companiesService.submitVerification(user.companyId, {
        name: compName.trim(),
        sector: compSector,
        size: compSize,
        state: compState,
        district: compDistrict,
        website: compWebsite.trim(),
        description: compDescription.trim(),
        logoUrl,
        logoInitials: logoInitials.trim() || compName.trim().slice(0, 2).toUpperCase(),
        logoColor,
        gstin: gstin.trim().toUpperCase(),
        cin: cin.trim().toUpperCase(),
        pan: pan.trim().toUpperCase(),
        address: officeAddress.trim(),
        ...(officeLat && officeLng ? { officeLat: Number(officeLat), officeLng: Number(officeLng) } : {}),
        verificationDocs: docs.map((d) => ({
          id: d.id,
          documentId: d.id,
          name: d.name,
          docType: d.docType || docType,
          uploadedAt: d.uploadedAt,
        })),
      });
      await refreshSession();
      showToast('Verification submitted!', 'success', {
        body: 'Your company details and documents are now queued for Admin approval.',
        soundCue: 'success',
      });
      navigate('/employer/pending-approval', { replace: true });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Submission failed', 'danger');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl p-8 space-y-4">
        <Skeleton className="h-12 w-64" />
        <Skeleton className="h-80 w-full" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--surface)] px-4 lg:px-6">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between gap-2 sm:gap-4">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <BrandLogo size="sm" />
            <Badge tone="warning" className="hidden sm:inline-flex">Employer Onboarding</Badge>
          </div>
          <div className="flex items-center gap-2">
            <NotificationBell />
            <Button
              variant="ghost"
              size="sm"
              onClick={async () => {
                await logout();
                navigate('/login');
              }}
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign out</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-8 space-y-6">
        <div className="space-y-2">
          <h1 className="text-2xl font-extrabold text-[var(--text)]">
            Complete Your Company Verification
          </h1>
          <p className="text-xs text-[var(--muted)]">
            To protect job seekers from fraud, every employer must complete their company profile, GSTIN/CIN/PAN, and upload verification documents before Admin approves Employer Portal access.
          </p>
        </div>

        {status === 'needs_info' && (
          <AlertBox tone="warning" title="Admin Requested Updated Information">
            {user.companyStatus?.verificationNotes ||
              'Please review your company details and re-upload clear verification documents, then resubmit.'}
          </AlertBox>
        )}

        {/* Stepper */}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {[
            { num: 1 as const, label: '1. Company Profile', icon: Building2 },
            { num: 2 as const, label: '2. GSTIN & Address', icon: ShieldCheck },
            { num: 3 as const, label: '3. Documents & Submit', icon: FileCheck2 },
          ].map((s) => {
            const Icon = s.icon;
            const active = step === s.num;
            const done = step > s.num;
            return (
              <button
                key={s.num}
                type="button"
                onClick={() => {
                  if (s.num < step) setStep(s.num);
                }}
                className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-xs font-bold transition-colors ${
                  active
                    ? 'border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary)]'
                    : done
                      ? 'border-emerald-200 bg-emerald-50/70 text-emerald-700 cursor-pointer dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300'
                      : 'border-[var(--border)] bg-[var(--surface)] text-[var(--muted)]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{s.label}</span>
              </button>
            );
          })}
        </div>

        <Card className="p-6 space-y-5">
          {step === 1 && (
            <div className="space-y-4">
              <h2 className="text-base font-bold">Step 1: Company Details & Logo</h2>
              <div className="flex flex-wrap items-center gap-4 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/50 p-3.5">
                <Avatar initials={logoInitials} color={logoColor} size="lg" src={logoUrl} alt={compName || 'Company'} />
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold">Company Logo (optional)</p>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold hover:border-[var(--primary)]">
                    <Upload className="h-3.5 w-3.5" /> Upload Logo
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        try {
                          const dataUrl = await resizeImageFileToDataUrl(file, 256);
                          setLogoUrl(dataUrl);
                          showToast('Logo attached', 'success');
                        } catch {
                          showToast('Invalid image file', 'danger');
                        } finally {
                          e.target.value = '';
                        }
                      }}
                    />
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Input
                  label="Registered Company / Organization Name *"
                  value={compName}
                  onChange={(e) => setCompName(e.target.value)}
                  placeholder="e.g. Deccan TechLabs Pvt Ltd"
                  required
                />
                <Select
                  label="Industry Sector *"
                  value={compSector}
                  onChange={(e) => setCompSector(e.target.value as SectorId)}
                >
                  {SECTORS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nameEn}
                    </option>
                  ))}
                </Select>
                <Select label="Company Size" value={compSize} onChange={(e) => setCompSize(e.target.value)}>
                  <option value="1-10">1-10 employees</option>
                  <option value="11-50">11-50 employees</option>
                  <option value="51-200">51-200 employees</option>
                  <option value="201-500">201-500 employees</option>
                  <option value="500+">500+ employees</option>
                </Select>
                <Select
                  label="District *"
                  value={compDistrict}
                  onChange={(e) => {
                    const d = ALL_DISTRICTS.find((x) => x.nameEn === e.target.value);
                    setCompDistrict(e.target.value);
                    if (d) setCompState(d.state);
                  }}
                >
                  {ALL_DISTRICTS.map((d) => (
                    <option key={d.id} value={d.nameEn}>
                      {d.nameEn} ({d.state})
                    </option>
                  ))}
                </Select>
                <Input
                  label="Company Website"
                  value={compWebsite}
                  onChange={(e) => setCompWebsite(e.target.value)}
                  placeholder="https://yourcompany.com"
                />
                <Input
                  label="Badge Initials"
                  maxLength={2}
                  value={logoInitials}
                  onChange={(e) => setLogoInitials(e.target.value.toUpperCase())}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold">About Company</label>
                <textarea
                  rows={3}
                  value={compDescription}
                  onChange={(e) => setCompDescription(e.target.value)}
                  placeholder="Describe your company business, services, and hiring focus..."
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-xs"
                />
              </div>

              <div className="flex justify-end">
                <Button
                  onClick={() => {
                    if (validateStep1()) setStep(2);
                  }}
                >
                  Next: GSTIN & Office Address →
                </Button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <h2 className="text-base font-bold">Step 2: Business Registration & Office Location</h2>
              <p className="text-xs text-[var(--muted)]">
                Provide your GSTIN (15 characters), CIN / Registration No., or Company PAN along with your official office address.
              </p>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Input
                  label="GSTIN (15-char)"
                  value={gstin}
                  onChange={(e) => setGstin(e.target.value.toUpperCase())}
                  placeholder="36AABCU9603R1ZM"
                />
                <Input
                  label="CIN / MSME Reg No."
                  value={cin}
                  onChange={(e) => setCin(e.target.value.toUpperCase())}
                  placeholder="U72200TG2020PTC..."
                />
                <Input
                  label="Company PAN"
                  value={pan}
                  onChange={(e) => setPan(e.target.value.toUpperCase())}
                  placeholder="AABCU9603R"
                />
              </div>

              <Input
                label="Official Office Street Address *"
                value={officeAddress}
                onChange={(e) => setOfficeAddress(e.target.value)}
                placeholder="Plot 42, HITEC City, Madhapur, Hyderabad - 500081"
                required
              />

              <div className="flex flex-wrap items-end gap-3">
                <div className="w-36">
                  <Input
                    label="Latitude (optional)"
                    value={officeLat}
                    onChange={(e) => setOfficeLat(e.target.value)}
                    placeholder="17.4435"
                  />
                </div>
                <div className="w-36">
                  <Input
                    label="Longitude (optional)"
                    value={officeLng}
                    onChange={(e) => setOfficeLng(e.target.value)}
                    placeholder="78.3772"
                  />
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={officeGeoStatus === 'requesting'}
                  onClick={async () => {
                    const loc = await detectOfficeGps();
                    if (loc) {
                      setOfficeLat(String(loc.lat.toFixed(5)));
                      setOfficeLng(String(loc.lng.toFixed(5)));
                      showToast('Office GPS coordinates captured', 'success');
                    } else {
                      showToast('Location permission denied', 'info');
                    }
                  }}
                >
                  <MapPin className="h-3.5 w-3.5" />
                  {officeGeoStatus === 'requesting' ? 'Detecting...' : 'Detect GPS'}
                </Button>
              </div>

              <div className="flex justify-between pt-2">
                <Button variant="outline" onClick={() => setStep(1)}>
                  ← Back
                </Button>
                <Button
                  onClick={() => {
                    if (validateStep2()) setStep(3);
                  }}
                >
                  Next: Upload Verification Documents →
                </Button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <h2 className="text-base font-bold">Step 3: Upload Verification Documents & Submit</h2>
              <p className="text-xs text-[var(--muted)]">
                Upload at least one official proof (GST Certificate, Incorporation Certificate, Company PAN, or Shop/Udyam Certificate) in PDF, JPG, or PNG format (max 5 MB).
              </p>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 items-end">
                <Select label="Document Type" value={docType} onChange={(e) => setDocType(e.target.value)}>
                  <option value="GST Certificate">GST Registration Certificate</option>
                  <option value="Incorporation Certificate">Certificate of Incorporation (CIN)</option>
                  <option value="Company PAN">Company PAN Card</option>
                  <option value="Udyam MSME">Udyam / MSME / Shop Act Certificate</option>
                  <option value="Authorized Signatory ID">Authorized Signatory ID</option>
                </Select>
                <label className="inline-flex h-[42px] cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[var(--primary)]/50 bg-[var(--primary-soft)]/40 px-4 text-xs font-bold text-[var(--primary)] hover:bg-[var(--primary-soft)]">
                  <Upload className="h-4 w-4" />
                  {uploadingDoc ? 'Uploading...' : 'Choose Document (PDF / JPG / PNG)'}
                  <input
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png"
                    disabled={uploadingDoc}
                    className="hidden"
                    onChange={handleUploadDoc}
                  />
                </label>
              </div>

              {docs.length === 0 ? (
                <AlertBox tone="warning" title="Document Required">
                  No verification documents uploaded yet. Upload at least 1 document to submit for Admin review.
                </AlertBox>
              ) : (
                <div className="space-y-2">
                  {docs.map((d) => (
                    <div
                      key={d.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/40 px-3.5 py-2.5 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                        <div className="min-w-0">
                          <p className="font-semibold truncate">{d.name}</p>
                          <p className="text-[11px] text-[var(--muted)]">
                            {d.docType || 'Business KYC'} · {d.sizeKb} KB
                          </p>
                        </div>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => void handleDeleteDoc(d.id)}
                        className="text-[var(--danger)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}

              <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4 text-xs space-y-1.5">
                <p className="font-bold text-[var(--text)]">Submission Summary</p>
                <p><strong>Company:</strong> {compName} ({compDistrict}, {compState})</p>
                <p><strong>Tax / Reg IDs:</strong> {[gstin && `GSTIN: ${gstin}`, cin && `CIN: ${cin}`, pan && `PAN: ${pan}`].filter(Boolean).join(' · ') || 'None'}</p>
                <p><strong>Address:</strong> {officeAddress}</p>
                <p><strong>Documents Attached:</strong> {docs.length}</p>
              </div>

              <div className="flex justify-between pt-2">
                <Button variant="outline" onClick={() => setStep(2)}>
                  ← Back
                </Button>
                <Button
                  variant="secondary"
                  disabled={submitting || docs.length === 0}
                  onClick={() => void handleSubmitVerification()}
                >
                  {submitting ? 'Submitting...' : 'Submit for Admin Verification'}
                </Button>
              </div>
            </div>
          )}
        </Card>
      </main>
    </div>
  );
}

