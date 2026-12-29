import { DISTRICT_COORDS } from '../../../src/data/masters';
import { haversineKm } from '../../../src/utils/domainLogic';
import { ApplicationModel } from '../applications/application.model';
import { UserModel } from '../users/user.model';
import { JobModel } from './job.model';

function clean<T extends Record<string, unknown>>(doc: T) {
  const { _id, __v, embedding, ...rest } = doc;
  return rest;
}

function getJobCoords(job: Record<string, unknown>): { lat: number; lng: number } | null {
  const geo = job.geoLocation as { coordinates?: number[] } | undefined;
  if (geo?.coordinates && geo.coordinates.length === 2) {
    return { lat: geo.coordinates[1], lng: geo.coordinates[0] };
  }
  const d = DISTRICT_COORDS[String(job.district || '')];
  return d ? { lat: d.lat, lng: d.lng } : null;
}

export interface RecommendParams {
  userId?: string;
  lat?: number;
  lng?: number;
  radiusKm?: number;
  limit?: number;
}

export const recommendationService = {
  async getRecommendedJobs(params: RecommendParams) {
    const limit = Math.min(30, Math.max(1, params.limit || 8));
    const nowIso = new Date().toISOString();

    let user: Record<string, unknown> | null = null;
    let appliedJobIds = new Set<string>();
    if (params.userId) {
      const [uDoc, apps] = await Promise.all([
        UserModel.findOne({ id: params.userId })
          .select('profile seekerProfile savedJobIds recentlyViewedJobIds followedCompanyIds resumes.data.skills')
          .lean(),
        ApplicationModel.find({ seekerId: params.userId })
          .select('jobId')
          .sort({ appliedAt: -1 })
          .limit(500)
          .lean(),
      ]);
      user = uDoc as Record<string, unknown> | null;
      apps.forEach((a) => {
        const jid = (a as Record<string, unknown>).jobId;
        if (jid) appliedJobIds.add(String(jid));
      });
    }

    const profile = (user?.profile as Record<string, unknown>) || {};
    const jobPrefs = (profile.jobPreferences as Record<string, unknown>) || {};
    const blockedCompanyIds = new Set<string>(
      Array.isArray(profile.blockedCompanyIds) ? profile.blockedCompanyIds.map(String) : []
    );
    const followedCompanyIds = new Set<string>(
      Array.isArray(user?.followedCompanyIds) ? user.followedCompanyIds.map(String) : []
    );
    const savedJobIds = Array.isArray(user?.savedJobIds) ? user.savedJobIds.map(String) : [];
    const recentJobIds = Array.isArray(user?.recentlyViewedJobIds) ? user.recentlyViewedJobIds.map(String) : [];

    // Aggregate skills from profile + resumes
    const skillSet = new Set<string>();
    if (Array.isArray(profile.skills)) {
      profile.skills.forEach((s) => {
        const name = typeof s === 'string' ? s : (s as Record<string, unknown>).name;
        if (name) skillSet.add(String(name).toLowerCase());
      });
    }
    if (Array.isArray(user?.resumes)) {
      (user.resumes as Record<string, unknown>[]).forEach((r) => {
        const d = r.data as Record<string, unknown> | undefined;
        if (Array.isArray(d?.skills)) {
          d.skills.forEach((sk) => skillSet.add(String(sk).toLowerCase()));
        }
      });
    }

    const preferredDistricts = new Set<string>([
      ...(Array.isArray(profile.preferredDistricts) ? profile.preferredDistricts.map(String) : []),
      ...(Array.isArray(jobPrefs.preferredLocations) ? jobPrefs.preferredLocations.map(String) : []),
      ...(profile.currentDistrict ? [String(profile.currentDistrict)] : []),
    ]);

    const preferredSectors = new Set<string>([
      ...(Array.isArray(profile.preferredSectors) ? profile.preferredSectors.map(String) : []),
      ...(Array.isArray(jobPrefs.preferredIndustries) ? jobPrefs.preferredIndustries.map(String) : []),
    ]);

    // Reference GPS coordinates (explicit GPS -> profile currentDistrict centroid)
    let refCoords: { lat: number; lng: number } | null =
      params.lat !== undefined && params.lng !== undefined
        ? { lat: params.lat, lng: params.lng }
        : null;
    if (!refCoords && profile.currentDistrict) {
      const dc = DISTRICT_COORDS[String(profile.currentDistrict)];
      if (dc) refCoords = { lat: dc.lat, lng: dc.lng };
    }

    // Behavioral affinity from saved/viewed jobs
    const behaviorIds = Array.from(new Set([...savedJobIds, ...recentJobIds])).slice(0, 10);
    const behaviorSectors = new Set<string>();
    if (behaviorIds.length > 0) {
      const bJobs = await JobModel.find({ id: { $in: behaviorIds } }).select('sector').lean();
      bJobs.forEach((bj) => {
        const sec = (bj as Record<string, unknown>).sector;
        if (sec) behaviorSectors.add(String(sec));
      });
    }

    // Stage 1: Push appliedJobIds and blockedCompanyIds exclusion into MongoDB before limit
    const stage1Query: Record<string, unknown> = {
      status: 'active',
      $or: [
        { expiresAt: { $exists: false } },
        { expiresAt: '' },
        { expiresAt: null },
        { expiresAt: { $gt: nowIso } },
      ],
    };
    if (appliedJobIds.size > 0) {
      stage1Query.id = { $nin: Array.from(appliedJobIds) };
    }
    if (blockedCompanyIds.size > 0) {
      stage1Query.companyId = { $nin: Array.from(blockedCompanyIds) };
    }

    const candidates = await JobModel.find(stage1Query)
      .sort({ featured: -1, postedAt: -1 })
      .limit(200)
      .lean();

    const expYears = Number(profile.experienceYears || 0);
    const expectedSalMin = Number(profile.expectedSalaryMin || jobPrefs.expectedSalary || 0);
    const expectedSalMax = Number(profile.expectedSalaryMax || expectedSalMin || 0);

    // Stage 2: Multi-signal weighted scoring (0-100)
    const scored = candidates
      .filter((doc) => {
        const j = doc as Record<string, unknown>;
        if (appliedJobIds.has(String(j.id))) return false;
        if (blockedCompanyIds.has(String(j.companyId))) return false;
        return true;
      })
      .map((doc) => {
        const j = clean(doc as Record<string, unknown>);
        const reasons: string[] = [];

        // 1. Skills & Resume overlap (35 pts)
        const jobSkills = Array.isArray(j.skills) ? j.skills.map(String) : [];
        let matchedSkills = 0;
        if (skillSet.size > 0 && jobSkills.length > 0) {
          matchedSkills = jobSkills.filter((sk) => skillSet.has(sk.toLowerCase())).length;
        }
        const skillScore =
          skillSet.size === 0 || jobSkills.length === 0
            ? 16
            : Math.round((matchedSkills / jobSkills.length) * 35);
        if (matchedSkills > 0) {
          reasons.push(`${matchedSkills}/${jobSkills.length} skills match`);
        }

        // 2. Location proximity (25 pts)
        let distanceKm: number | undefined;
        const jCoords = getJobCoords(j);
        if (refCoords && jCoords) {
          distanceKm = haversineKm(refCoords.lat, refCoords.lng, jCoords.lat, jCoords.lng);
        }

        let locationScore = 6;
        if (j.workMode === 'remote') {
          locationScore = 22;
          reasons.push('Remote / WFH');
        } else if (distanceKm !== undefined) {
          if (distanceKm <= 15) {
            locationScore = 25;
            reasons.push(`${distanceKm} km away`);
          } else if (distanceKm <= 40) {
            locationScore = 20;
            reasons.push(`${distanceKm} km away`);
          } else if (distanceKm <= 85) {
            locationScore = 13;
            reasons.push(`${distanceKm} km away`);
          }
        } else if (preferredDistricts.has(String(j.district))) {
          locationScore = 22;
          reasons.push(`In ${j.district}`);
        }

        if (params.radiusKm && distanceKm !== undefined && distanceKm > params.radiusKm && j.workMode !== 'remote') {
          return null;
        }

        // 3. Salary & Experience fit (15 pts)
        let fitScore = 7;
        const jExpMin = Number(j.experienceMin || 0);
        const jExpMax = Number(j.experienceMax || 10);
        if (expYears >= jExpMin && expYears <= jExpMax + 1) {
          fitScore += 4;
        }
        const jSalMax = Number(j.salaryMax || 0);
        if (expectedSalMin > 0 && jSalMax >= expectedSalMin) {
          fitScore += 4;
          if (expectedSalMax > 0 && jSalMax >= expectedSalMax) {
            reasons.push('Matches salary expectation');
          }
        }

        // 4. Sector & Preferences (10 pts)
        let prefScore = 2;
        if (preferredSectors.has(String(j.sector))) {
          prefScore += 6;
          reasons.push('Preferred sector');
        }
        if (jobPrefs.workMode && jobPrefs.workMode === j.workMode) {
          prefScore += 2;
        }

        // 5. Behavioral signals (10 pts)
        let behaviorScore = 0;
        if (followedCompanyIds.has(String(j.companyId))) {
          behaviorScore += 6;
          reasons.push('Followed company');
        }
        if (behaviorSectors.has(String(j.sector))) {
          behaviorScore += 4;
        }

        // 6. Freshness & Employer Trust (5 pts)
        let trustScore = 0;
        if (j.companyVerified) {
          trustScore += 3;
          reasons.push('Verified employer');
        }
        const ageDays = j.postedAt
          ? (Date.now() - new Date(String(j.postedAt)).getTime()) / 86400000
          : 30;
        if (ageDays <= 7) trustScore += 2;

        const matchScore = Math.min(
          99,
          Math.max(40, skillScore + locationScore + fitScore + prefScore + behaviorScore + trustScore)
        );

        return {
          ...j,
          matchScore,
          distanceKm,
          matchReasons: reasons.slice(0, 3),
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => b.matchScore - a.matchScore)
      .slice(0, limit);

    return {
      items: scored,
      usedGps: Boolean(params.lat !== undefined && params.lng !== undefined),
      referenceLocation: refCoords,
    };
  },
};

