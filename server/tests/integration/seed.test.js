import mongoose from 'mongoose';
import { Activity, CampaignAccount, Company, Lead, Task, User } from '../../src/models/index.js';
import { seedDatabase } from '../../src/seed/seedData.js';
import { ROLE_VALUES, LEAD_STATUSES } from '../../src/utils/constants.js';
import { useTestDatabase } from '../helpers/db.js';

useTestDatabase();

const NOW = new Date('2026-12-09T10:00:00Z').getTime();
const PASSWORD = 'seed-test-password-1';

describe('seedDatabase', () => {
  it('refuses to run without a usable password', async () => {
    await expect(seedDatabase({ password: undefined })).rejects.toThrow(
      /SEED_DEFAULT_PASSWORD is required/,
    );
    await expect(seedDatabase({ password: 'short1' })).rejects.toThrow(/at least 8/);
    await expect(seedDatabase({ password: 'no-digits-here' })).rejects.toThrow(/contain a number/);
  });

  it('creates a complete demo dataset and can be run twice', async () => {
    await seedDatabase({ password: PASSWORD, now: NOW });
    const counts = await seedDatabase({ password: PASSWORD, now: NOW });

    expect(counts).toMatchObject({ users: 6, companies: 30, leads: 40, campaigns: 2 });
    expect(counts.contacts).toBeGreaterThanOrEqual(60);
    expect(counts.activities).toBeGreaterThan(0);
    expect(counts.tasks).toBeGreaterThan(0);
    // The second run replaced the data instead of adding to it.
    expect(await Company.countDocuments()).toBe(30);
    expect(await CampaignAccount.countDocuments()).toBe(counts.campaignAccounts);
  });

  it('creates users of every role with hashed, working passwords', async () => {
    await seedDatabase({ password: PASSWORD, now: NOW });

    expect((await User.distinct('role')).sort()).toEqual([...ROLE_VALUES].sort());
    const rep = await User.findOne({ role: 'sales_rep' }).select('+password');
    expect(rep.password).not.toBe(PASSWORD);
    expect(await rep.comparePassword(PASSWORD)).toBe(true);
    expect(rep.manager).not.toBeNull();
  });

  it('covers every lead status, spreads leads over 12 months, and includes repeat visits', async () => {
    await seedDatabase({ password: PASSWORD, now: NOW });

    expect((await Lead.distinct('status')).sort()).toEqual([...LEAD_STATUSES].sort());
    const oldest = await Lead.findOne().sort({ createdAt: 1 });
    expect(NOW - oldest.createdAt.getTime()).toBeGreaterThan(180 * 24 * 60 * 60 * 1000);
    expect(await Lead.countDocuments({ status: 'Converted', convertedAt: null })).toBe(0);

    expect(await Activity.countDocuments({ eventType: 'repeat_visit' })).toBeGreaterThan(0);
    expect(await Task.countDocuments({ status: 'Overdue' })).toBeGreaterThan(0);
  });

  it('scores companies from their seeded activities', async () => {
    await seedDatabase({ password: PASSWORD, now: NOW });

    const visited = await Activity.distinct('company');
    const scored = await Company.find({ intentScore: mongoose.trusted({ $gt: 0 }) });
    expect(scored.length).toBe(visited.length);
    for (const company of scored) {
      expect(company.lastActivityAt).not.toBeNull();
      const points = Object.values(company.intentBreakdown).reduce((sum, b) => sum + b.points, 0);
      expect(company.intentScore).toBe(Math.min(100, points));
    }
    expect(await Company.countDocuments({ intentScore: 0, lastActivityAt: null })).toBe(
      30 - visited.length,
    );
  });
});
