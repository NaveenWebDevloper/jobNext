import React, { useState } from 'react';
import type { CandidateJobPreferences, SeekerProfile, User } from '../../../types';
import { ALL_DISTRICTS } from '../../../data/masters';
import { candidateService } from '../../../services/api';
import { useApp } from '../../../store/AppContext';
import { Badge, Button, Card, Input, Select } from '../../../components/ui';

export function JobPreferencesSection({
  user,
  onDirtyChange,
}: {
  user: User;
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const { refreshSession, showToast } = useApp();
  const p = user.profile;
  const jp = p?.jobPreferences || {};

  const [category, setCategory] = useState<SeekerProfile['seekerCategory']>(
    p?.seekerCategory || 'fresher'
  );
  const [roles, setRoles] = useState<string[]>(jp.preferredRoles || []);
  const [roleInput, setRoleInput] = useState('');
  const [industries, setIndustries] = useState<string[]>(jp.preferredIndustries || []);
  const [industryInput, setIndustryInput] = useState('');
  const [locations, setLocations] = useState<string[]>(
    jp.preferredLocations || p?.preferredDistricts || ['Hyderabad']
  );
  const [locSelect, setLocSelect] = useState('Hyderabad');
  const [workMode, setWorkMode] = useState<NonNullable<CandidateJobPreferences['workMode']>>(
    jp.workMode || 'onsite'
  );
  const [expectedSalary, setExpectedSalary] = useState(
    jp.expectedSalary || p?.expectedSalaryMin || 20000
  );
  const [salaryPeriod, setSalaryPeriod] = useState<
    NonNullable<CandidateJobPreferences['salaryPeriod']>
  >(jp.salaryPeriod || 'monthly');
  const [willingToRelocate, setWillingToRelocate] = useState(jp.willingToRelocate ?? true);
  const [preferredShift, setPreferredShift] = useState<
    NonNullable<CandidateJobPreferences['preferredShift']>
  >(jp.preferredShift || 'day');
  const [jobSearchStatus, setJobSearchStatus] = useState<
    NonNullable<CandidateJobPreferences['jobSearchStatus']>
  >(jp.jobSearchStatus || 'actively_looking');

  // Blue-collar conditional fields
  const [trade, setTrade] = useState(jp.trade || p?.trade || '');
  const [hasLicence, setHasLicence] = useState(jp.hasDrivingLicence ?? p?.hasDrivingLicence ?? false);
  const [vehicleAvailable, setVehicleAvailable] = useState(jp.vehicleAvailable ?? false);
  const [saving, setSaving] = useState(false);

  const isBlueCollar = category === 'blue_collar';

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await candidateService.saveSection({
        seekerCategory: category,
        trade: isBlueCollar ? trade : p?.trade,
        preferredDistricts: locations,
        expectedSalaryMin: Number(expectedSalary),
        hasDrivingLicence: hasLicence,
        jobPreferences: {
          preferredRoles: roles,
          preferredIndustries: industries,
          preferredLocations: locations,
          workMode,
          expectedSalary: Number(expectedSalary),
          salaryPeriod,
          willingToRelocate,
          preferredShift,
          jobSearchStatus,
          ...(isBlueCollar ? { trade, hasDrivingLicence: hasLicence, vehicleAvailable } : {}),
        },
      });
      await refreshSession();
      onDirtyChange?.(false);
      showToast('Job preferences saved', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Save failed', 'danger');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="p-5 sm:p-6">
      <div className="mb-4 border-b border-[var(--border)] pb-3">
        <h3 className="text-base font-bold text-[var(--text)]">Job Preferences</h3>
        <p className="text-xs text-[var(--muted)]">
          Used for personalized job recommendations and recruiter search matching.
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Select
            label="Candidate Track"
            value={category}
            onChange={(e) => { setCategory(e.target.value as SeekerProfile['seekerCategory']); onDirtyChange?.(true); }}
          >
            <option value="fresher">Fresher / Graduate</option>
            <option value="experienced">Experienced Professional</option>
            <option value="blue_collar">Blue-Collar / ITI / Trade</option>
            <option value="returning">Returning After Break</option>
          </Select>

          <Select
            label="Job Search Status"
            value={jobSearchStatus}
            onChange={(e) => { setJobSearchStatus(e.target.value as typeof jobSearchStatus); onDirtyChange?.(true); }}
          >
            <option value="actively_looking">Actively Looking</option>
            <option value="open_to_offers">Open to Offers</option>
            <option value="not_looking">Not Looking Currently</option>
          </Select>

          <Select
            label="Preferred Work Mode"
            value={workMode}
            onChange={(e) => { setWorkMode(e.target.value as typeof workMode); onDirtyChange?.(true); }}
          >
            <option value="onsite">On-site</option>
            <option value="hybrid">Hybrid</option>
            <option value="remote">Remote / WFH</option>
          </Select>

          <Input
            label="Expected Compensation (₹)"
            type="number"
            min={0}
            value={expectedSalary}
            onChange={(e) => { setExpectedSalary(Number(e.target.value)); onDirtyChange?.(true); }}
          />

          <Select
            label="Salary Period"
            value={salaryPeriod}
            onChange={(e) => { setSalaryPeriod(e.target.value as typeof salaryPeriod); onDirtyChange?.(true); }}
          >
            <option value="hourly">Hourly</option>
            <option value="daily">Daily</option>
            <option value="monthly">Monthly</option>
            <option value="annual">Annual</option>
          </Select>

          <Select
            label="Preferred Shift"
            value={preferredShift}
            onChange={(e) => { setPreferredShift(e.target.value as typeof preferredShift); onDirtyChange?.(true); }}
          >
            <option value="day">Day Shift</option>
            <option value="night">Night Shift</option>
            <option value="flexible">Flexible / Rotational</option>
          </Select>
        </div>

        {/* Preferred Roles */}
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-[var(--text)]">Preferred Job Roles</label>
          <div className="flex flex-wrap gap-1.5">
            {roles.map((r) => (
              <Badge key={r} tone="primary">
                {r}
                <button type="button" onClick={() => { setRoles(roles.filter((x) => x !== r)); onDirtyChange?.(true); }} className="ml-1 font-bold cursor-pointer">×</button>
              </Badge>
            ))}
          </div>
          <div className="flex gap-2 max-w-md">
            <input
              type="text"
              value={roleInput}
              onChange={(e) => setRoleInput(e.target.value)}
              placeholder="e.g. Software Engineer, Accountant, Electrician"
              className="flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs"
            />
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                if (roleInput.trim() && !roles.includes(roleInput.trim())) {
                  setRoles([...roles, roleInput.trim()]);
                  onDirtyChange?.(true);
                }
                setRoleInput('');
              }}
            >
              Add
            </Button>
          </div>
        </div>

        {/* Preferred Industries */}
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-[var(--text)]">Preferred Industries</label>
          <div className="flex flex-wrap gap-1.5">
            {industries.map((ind) => (
              <Badge key={ind} tone="info">
                {ind}
                <button type="button" onClick={() => { setIndustries(industries.filter((x) => x !== ind)); onDirtyChange?.(true); }} className="ml-1 font-bold cursor-pointer">×</button>
              </Badge>
            ))}
          </div>
          <div className="flex gap-2 max-w-md">
            <input
              type="text"
              value={industryInput}
              onChange={(e) => setIndustryInput(e.target.value)}
              placeholder="e.g. IT & Software, Manufacturing, Pharma"
              className="flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs"
            />
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                if (industryInput.trim() && !industries.includes(industryInput.trim())) {
                  setIndustries([...industries, industryInput.trim()]);
                  onDirtyChange?.(true);
                }
                setIndustryInput('');
              }}
            >
              Add
            </Button>
          </div>
        </div>

        {/* Preferred Locations */}
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-[var(--text)]">Preferred Districts / Cities</label>
          <div className="flex flex-wrap gap-1.5">
            {locations.map((loc) => (
              <Badge key={loc} tone="success">
                {loc}
                <button type="button" onClick={() => { setLocations(locations.filter((x) => x !== loc)); onDirtyChange?.(true); }} className="ml-1 font-bold cursor-pointer">×</button>
              </Badge>
            ))}
          </div>
          <div className="flex gap-2 max-w-md">
            <select
              value={locSelect}
              onChange={(e) => setLocSelect(e.target.value)}
              className="flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs"
            >
              {ALL_DISTRICTS.map((d) => (
                <option key={d.id} value={d.nameEn}>{d.nameEn} ({d.state})</option>
              ))}
            </select>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                if (!locations.includes(locSelect)) {
                  setLocations([...locations, locSelect]);
                  onDirtyChange?.(true);
                }
              }}
            >
              Add
            </Button>
          </div>
        </div>

        {/* Conditional Blue-Collar Fields */}
        {isBlueCollar && (
          <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4 space-y-3">
            <p className="text-xs font-bold text-[var(--text)]">Blue-Collar & Trade Details</p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                label="Preferred Trade"
                placeholder="e.g. Electrician, CNC Operator, Delivery Rider"
                value={trade}
                onChange={(e) => { setTrade(e.target.value); onDirtyChange?.(true); }}
              />
            </div>
            <div className="flex flex-wrap gap-5 text-xs">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={hasLicence} onChange={(e) => { setHasLicence(e.target.checked); onDirtyChange?.(true); }} />
                <span>Valid Driving Licence</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={vehicleAvailable} onChange={(e) => { setVehicleAvailable(e.target.checked); onDirtyChange?.(true); }} />
                <span>Own Two-Wheeler / Vehicle Available</span>
              </label>
            </div>
          </div>
        )}

        <label className="flex items-center gap-2 text-xs cursor-pointer">
          <input
            type="checkbox"
            checked={willingToRelocate}
            onChange={(e) => { setWillingToRelocate(e.target.checked); onDirtyChange?.(true); }}
          />
          <span>Willing to relocate across Andhra Pradesh & Telangana</span>
        </label>

        <div className="flex justify-end pt-2">
          <Button type="submit" size="sm" disabled={saving}>
            {saving ? 'Saving...' : 'Save Job Preferences'}
          </Button>
        </div>
      </form>
    </Card>
  );
}

