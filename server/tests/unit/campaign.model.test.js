import { Campaign, CampaignAccount } from '../../src/models/index.js';
import { useTestDatabase } from '../helpers/db.js';
import { expectDuplicateKey, expectValidationError, objectId } from '../helpers/factories.js';

useTestDatabase();

const campaignData = (overrides = {}) => ({
  name: 'Jewellery Q1 push',
  targetIndustries: ['Jewellery'],
  targetSizes: ['Medium', 'Large'],
  startDate: new Date('2027-01-01'),
  endDate: new Date('2027-03-31'),
  createdBy: objectId(),
  ...overrides,
});

describe('Campaign model', () => {
  it('requires name, dates and creator', async () => {
    await expectValidationError(new Campaign({}).validate(), [
      'name',
      'startDate',
      'endDate',
      'createdBy',
    ]);
  });

  it('defaults to Draft, not archived, min intent 0', async () => {
    const campaign = await Campaign.create(campaignData());
    expect(campaign).toMatchObject({ status: 'Draft', isArchived: false, minIntentScore: 0 });
  });

  it('rejects an end date before the start date', async () => {
    await expectValidationError(
      new Campaign(campaignData({ endDate: new Date('2026-12-31') })).validate(),
      ['endDate'],
    );
  });

  it('allows a one-day campaign', async () => {
    const day = new Date('2027-01-01');
    await expect(
      new Campaign(campaignData({ startDate: day, endDate: day })).validate(),
    ).resolves.toBeUndefined();
  });

  it('rejects unknown sizes/status and an out-of-range intent score', async () => {
    await expectValidationError(
      new Campaign(
        campaignData({ targetSizes: ['Huge'], status: 'Paused', minIntentScore: 150 }),
      ).validate(),
      ['targetSizes.0', 'status', 'minIntentScore'],
    );
  });
});

describe('CampaignAccount model', () => {
  it('requires campaign, company and addedBy', async () => {
    await expectValidationError(new CampaignAccount({}).validate(), [
      'campaign',
      'company',
      'addedBy',
    ]);
  });

  it('rejects the same company twice in one campaign', async () => {
    const link = { campaign: objectId(), company: objectId(), addedBy: objectId() };
    await CampaignAccount.create(link);
    await expectDuplicateKey(CampaignAccount.create({ ...link, addedBy: objectId() }));
  });
});
