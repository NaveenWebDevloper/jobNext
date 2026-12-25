import bcrypt from 'bcryptjs';
import { env } from './env';
import {
  ALL_DISTRICTS,
  POPULAR_SKILLS,
  SECTORS,
} from '../../src/data/masters';
import {
  DEFAULT_CMS_SECTIONS,
  DEFAULT_FEATURE_FLAGS,
} from '../../src/data/seedData';
import { PlatformSettingsModel } from '../modules/audit/audit.model';
import { CmsSectionModel } from '../modules/cms/cms.model';
import { MasterItemModel } from '../modules/masters/master.model';
import { UserModel } from '../modules/users/user.model';

async function ensureSuperAdmin(syncCredentials = false) {
  const adminEmail = env.DEFAULT_USERS.ADMIN_EMAIL.toLowerCase();
  const adminHash = await bcrypt.hash(env.DEFAULT_USERS.ADMIN_PASSWORD, 10);
  const existingAdmin = await UserModel.findOne({ role: 'admin', adminSubRole: 'super_admin' }).lean();

  if (!existingAdmin) {
    await UserModel.create({
      id: 'user-admin-1',
      name: 'Super Admin',
      email: adminEmail,
      phone: '',
      passwordHash: adminHash,
      authProvider: 'local',
      role: 'admin',
      adminSubRole: 'super_admin',
      avatarInitials: 'SA',
      avatarColor: '#0052CC',
      emailVerified: true,
      verified: true,
      blocked: false,
      twoFactorEnabled: false,
      createdAt: new Date().toISOString(),
    });
    return;
  }

  if (syncCredentials) {
    await UserModel.updateOne(
      { role: 'admin', adminSubRole: 'super_admin' },
      { $set: { email: adminEmail, passwordHash: adminHash } }
    );
  }
}

export async function seedIfEmpty(syncCredentials = false) {
  await ensureSuperAdmin(syncCredentials);

  const [masterCount, cmsCount, settingsCount] = await Promise.all([
    MasterItemModel.countDocuments(),
    CmsSectionModel.countDocuments(),
    PlatformSettingsModel.countDocuments(),
  ]);

  if (masterCount === 0) {
    const masterDocs = [
      ...ALL_DISTRICTS.map((d, idx) => ({
        id: `mst-dist-${d.id}`,
        type: 'district',
        key: d.id,
        nameEn: d.nameEn,
        nameTe: d.nameTe,
        state: d.state,
        mandals: d.mandals,
        order: idx,
        active: true,
      })),
      ...SECTORS.map((s, idx) => ({
        id: `mst-sec-${s.id}`,
        type: 'sector',
        key: s.id,
        nameEn: s.nameEn,
        nameTe: s.nameTe,
        iconName: s.iconName,
        colorClass: s.colorClass,
        descriptionEn: s.descriptionEn,
        descriptionTe: s.descriptionTe,
        order: idx,
        active: true,
      })),
      ...POPULAR_SKILLS.map((sk, idx) => ({
        id: `mst-skill-${idx + 1}`,
        type: 'skill',
        key: sk.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        nameEn: sk,
        nameTe: sk,
        order: idx,
        active: true,
      })),
      ...['10th', 'Intermediate', 'ITI', 'Diploma', 'Degree', 'PG'].map((q, idx) => ({
        id: `mst-qual-${idx + 1}`,
        type: 'qualification',
        key: q.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        nameEn: q,
        nameTe: q,
        order: idx,
        active: true,
      })),
      {
        id: 'mst-plan-starter',
        type: 'plan',
        key: 'starter',
        nameEn: 'Starter Hiring',
        nameTe: 'స్టార్టర్ ప్లాన్',
        order: 1,
        active: true,
        metadata: { priceInr: 1999, credits: 5, validityDays: 30 },
      },
      {
        id: 'mst-plan-growth',
        type: 'plan',
        key: 'growth',
        nameEn: 'Growth Hiring',
        nameTe: 'గ్రోత్ ప్లాన్',
        order: 2,
        active: true,
        metadata: { priceInr: 4999, credits: 20, validityDays: 60 },
      },
      {
        id: 'mst-plan-enterprise',
        type: 'plan',
        key: 'enterprise',
        nameEn: 'Enterprise Unlimited',
        nameTe: 'ఎంటర్‌ప్రైజ్ ప్లాన్',
        order: 3,
        active: true,
        metadata: { priceInr: 14999, credits: 100, validityDays: 90 },
      },
    ];
    await MasterItemModel.insertMany(masterDocs).catch(() => {});
  }

  if (cmsCount === 0) {
    await CmsSectionModel.insertMany(
      DEFAULT_CMS_SECTIONS.map((s) => ({ ...s, key: s.id, titleEn: s.label }))
    ).catch(() => {});
  }

  if (settingsCount === 0) {
    await PlatformSettingsModel.create({
      id: 'singleton',
      featureFlags: DEFAULT_FEATURE_FLAGS,
    });
  }
}
