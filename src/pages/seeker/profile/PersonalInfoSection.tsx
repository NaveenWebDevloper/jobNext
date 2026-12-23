import React, { useEffect, useState } from 'react';
import { CheckCircle2, Lock } from 'lucide-react';
import type { User } from '../../../types';
import { ALL_DISTRICTS } from '../../../data/masters';
import { candidateService } from '../../../services/api';
import { useApp } from '../../../store/AppContext';
import { Badge, Button, Card, Input, Select } from '../../../components/ui';

export function PersonalInfoSection({
  user,
  onDirtyChange,
}: {
  user: User;
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const { refreshSession, showToast } = useApp();
  const p = user.profile;
  const pi = p?.personalInfo || {};

  const [fullName, setFullName] = useState(user.name || '');
  const [phone, setPhone] = useState(user.phone || '');
  const [dob, setDob] = useState(pi.dob || '');
  const [gender, setGender] = useState(pi.gender || '');
  const [alternatePhone, setAlternatePhone] = useState(pi.alternatePhone || '');
  const [currentCity, setCurrentCity] = useState(pi.currentCity || p?.currentDistrict || 'Hyderabad');
  const [state, setState] = useState(pi.state || 'TS');
  const [district, setDistrict] = useState(pi.district || p?.currentDistrict || 'Hyderabad');
  const [pincode, setPincode] = useState(pi.pincode || '');
  const [address, setAddress] = useState(pi.address || '');
  const [hideAddress, setHideAddress] = useState(pi.hideAddress ?? true);
  const [languages, setLanguages] = useState<string[]>(p?.languages || ['Telugu', 'English']);
  const [langInput, setLangInput] = useState('');
  const [saving, setSaving] = useState(false);

  const resetForm = () => {
    setFullName(user.name || '');
    setPhone(user.phone || '');
    setDob(pi.dob || '');
    setGender(pi.gender || '');
    setAlternatePhone(pi.alternatePhone || '');
    setCurrentCity(pi.currentCity || p?.currentDistrict || 'Hyderabad');
    setState(pi.state || 'TS');
    setDistrict(pi.district || p?.currentDistrict || 'Hyderabad');
    setPincode(pi.pincode || '');
    setAddress(pi.address || '');
    setHideAddress(pi.hideAddress ?? true);
    setLanguages(p?.languages || ['Telugu', 'English']);
    onDirtyChange?.(false);
  };

  useEffect(() => {
    onDirtyChange?.(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.profile?.updatedAt]);

  const markDirty = () => onDirtyChange?.(true);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (fullName.trim().length < 2) {
      showToast('Full name must be at least 2 characters.', 'warning');
      return;
    }
    if (pincode && !/^\d{6}$/.test(pincode.trim())) {
      showToast('Please enter a valid 6-digit pincode.', 'warning');
      return;
    }
    setSaving(true);
    try {
      await candidateService.saveSection(
        {
          currentDistrict: district,
          languages,
          personalInfo: {
            dob,
            gender,
            alternatePhone,
            currentCity,
            state,
            district,
            pincode,
            address,
            hideAddress,
          },
        },
        { name: fullName.trim(), phone: phone.trim() }
      );
      await refreshSession();
      onDirtyChange?.(false);
      showToast('Personal information saved', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save personal info', 'danger');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="p-5 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
        <div>
          <h3 className="text-base font-bold text-[var(--text)]">Personal Information</h3>
          <p className="text-xs text-[var(--muted)]">
            Basic contact & location details. Sensitive fields like full address remain private.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <Badge tone={user.emailVerified ? 'success' : 'warning'}>
            <CheckCircle2 className="h-3 w-3" /> Email {user.emailVerified ? 'Verified' : 'Unverified'}
          </Badge>
          <Badge tone={user.phone ? 'success' : 'neutral'}>
            Mobile {user.phone ? 'Added' : 'Pending'}
          </Badge>
        </div>
      </div>

      <form onSubmit={handleSave} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Input
            label="Full Name *"
            value={fullName}
            onChange={(e) => { setFullName(e.target.value); markDirty(); }}
            required
          />
          <Input
            label="Email Address"
            value={user.email}
            disabled
            title="Email is tied to your login account"
          />
          <Input
            label="Mobile Number"
            value={phone}
            placeholder="+91 98765 43210"
            onChange={(e) => { setPhone(e.target.value); markDirty(); }}
          />
          <Input
            label="Alternate Phone"
            value={alternatePhone}
            placeholder="Optional backup number"
            onChange={(e) => { setAlternatePhone(e.target.value); markDirty(); }}
          />
          <Input
            label="Date of Birth"
            type="date"
            value={dob}
            onChange={(e) => { setDob(e.target.value); markDirty(); }}
          />
          <Select
            label="Gender (Optional)"
            value={gender}
            onChange={(e) => { setGender(e.target.value); markDirty(); }}
          >
            <option value="">Prefer not to say</option>
            <option value="Male">Male</option>
            <option value="Female">Female</option>
            <option value="Other">Other</option>
          </Select>
          <Select
            label="State"
            value={state}
            onChange={(e) => { setState(e.target.value); markDirty(); }}
          >
            <option value="TS">Telangana (TS)</option>
            <option value="AP">Andhra Pradesh (AP)</option>
            <option value="Other">Other</option>
          </Select>
          <Select
            label="District"
            value={district}
            onChange={(e) => { setDistrict(e.target.value); markDirty(); }}
          >
            {ALL_DISTRICTS.map((d) => (
              <option key={d.id} value={d.nameEn}>
                {d.nameEn} ({d.state})
              </option>
            ))}
          </Select>
          <Input
            label="Current City / Town"
            value={currentCity}
            onChange={(e) => { setCurrentCity(e.target.value); markDirty(); }}
          />
          <Input
            label="Pincode"
            maxLength={6}
            placeholder="500081"
            value={pincode}
            onChange={(e) => { setPincode(e.target.value); markDirty(); }}
          />
          <div className="sm:col-span-2">
            <Input
              label="Residential Address (Optional — Private by Default)"
              placeholder="Door No, Street, Locality"
              value={address}
              onChange={(e) => { setAddress(e.target.value); markDirty(); }}
            />
          </div>
        </div>

        {/* Languages Known */}
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-[var(--text)]">Languages Known</label>
          <div className="flex flex-wrap gap-2">
            {languages.map((l) => (
              <Badge key={l} tone="primary">
                {l}
                <button
                  type="button"
                  onClick={() => { setLanguages(languages.filter((x) => x !== l)); markDirty(); }}
                  className="ml-1 font-bold cursor-pointer"
                >
                  ×
                </button>
              </Badge>
            ))}
          </div>
          <div className="flex gap-2 max-w-md">
            <input
              type="text"
              value={langInput}
              onChange={(e) => setLangInput(e.target.value)}
              placeholder="Add language (e.g. Telugu, Hindi, English)"
              className="flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs"
            />
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                const clean = langInput.trim();
                if (clean && !languages.some((x) => x.toLowerCase() === clean.toLowerCase())) {
                  setLanguages([...languages, clean]);
                  markDirty();
                }
                setLangInput('');
              }}
            >
              Add
            </Button>
          </div>
        </div>

        <label className="flex items-center gap-2 text-xs text-[var(--muted)] cursor-pointer">
          <input
            type="checkbox"
            checked={hideAddress}
            onChange={(e) => { setHideAddress(e.target.checked); markDirty(); }}
          />
          <Lock className="h-3.5 w-3.5" />
          Never expose my full residential address to recruiters
        </label>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" size="sm" onClick={resetForm}>
            Cancel
          </Button>
          <Button type="submit" size="sm" disabled={saving}>
            {saving ? 'Saving...' : 'Save Personal Info'}
          </Button>
        </div>
      </form>
    </Card>
  );
}

