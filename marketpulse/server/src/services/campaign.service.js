import { Campaign, CampaignAccount } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { ROLES } from '../utils/constants.js';
import { buildMeta, parsePagination } from '../utils/pagination.js';
import { getCampaignAnalytics, notifyIfTargetReached } from './campaignAnalytics.service.js';
import * as targeting from './campaignTargeting.service.js';

// Campaigns (Spec Module 6). Route guards decide which roles may read or write; this service adds
// the ownership rule: only the campaign's creator or an Admin may change it or its audience.

const CREATOR_FIELDS = 'name email';

async function findOr404(id) {
  const campaign = await Campaign.findOne({ _id: id, isArchived: false });
  if (!campaign) throw ApiError.notFound('Campaign not found');
  return campaign;
}

function assertCanChange(actor, campaign) {
  if (actor.role === ROLES.ADMIN || campaign.createdBy.equals(actor._id)) return;
  throw ApiError.forbidden("Only the campaign's creator or an Admin can change it");
}

/** The campaign, after checking the actor may change it. */
async function findChangeable(actor, id) {
  const campaign = await findOr404(id);
  assertCanChange(actor, campaign);
  return campaign;
}

export async function listCampaigns(query) {
  const filter = { isArchived: false };
  if (query.status) filter.status = query.status;
  const { page, limit, skip } = parsePagination(query);
  const [campaigns, total] = await Promise.all([
    Campaign.find(filter)
      .select('-description -isArchived')
      .populate('createdBy', CREATOR_FIELDS)
      .sort({ startDate: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Campaign.countDocuments(filter),
  ]);
  const counts = await CampaignAccount.aggregate([
    { $match: { campaign: { $in: campaigns.map((c) => c._id) } } },
    { $group: { _id: '$campaign', count: { $sum: 1 } } },
  ]);
  const targeted = new Map(counts.map((row) => [String(row._id), row.count]));
  return {
    campaigns: campaigns.map((c) => ({
      ...c,
      targetedCompanies: targeted.get(String(c._id)) ?? 0,
    })),
    meta: buildMeta(total, page, limit),
  };
}

/** Details with analytics (KPI cards, weekly trend) and whether the actor may change it. */
export async function getCampaign(actor, id) {
  const campaign = await findOr404(id);
  const canEdit =
    actor.role === ROLES.ADMIN ||
    (actor.role === ROLES.MARKETING_MANAGER && campaign.createdBy.equals(actor._id));
  const analytics = await getCampaignAnalytics(campaign);
  await campaign.populate('createdBy', CREATOR_FIELDS);
  return { ...campaign.toJSON(), analytics, canEdit };
}

export async function createCampaign(actor, data) {
  const campaign = await Campaign.create({ ...data, createdBy: actor._id });
  return campaign.populate('createdBy', CREATOR_FIELDS);
}

export async function updateCampaign(actor, id, changes) {
  const campaign = await findChangeable(actor, id);
  campaign.set(changes);
  await campaign.save(); // the model rejects an end date before the start date
  // A new target, dates or status can mean the target is already reached.
  await notifyIfTargetReached(campaign);
  return campaign.populate('createdBy', CREATOR_FIELDS);
}

/** "Delete" archives; the campaign's accounts stay for history. */
export async function archiveCampaign(actor, id) {
  const campaign = await findChangeable(actor, id);
  campaign.isArchived = true;
  await campaign.save();
  return campaign;
}

export async function listMatchingCompanies(id, query) {
  return targeting.findMatchingCompanies(await findOr404(id), query);
}

export async function listAccounts(id, query) {
  return targeting.listAccounts(await findOr404(id), query);
}

export async function addAccounts(actor, id, companyIds) {
  const campaign = await findChangeable(actor, id);
  const result = await targeting.addAccounts(campaign, companyIds, actor);
  // Added companies may bring converted leads with them.
  await notifyIfTargetReached(campaign);
  return result;
}

export async function removeAccount(actor, id, companyId) {
  const campaign = await findChangeable(actor, id);
  await targeting.removeAccount(campaign, companyId);
  return { removed: true };
}
