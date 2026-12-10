import mongoose from 'mongoose';
import { CampaignAccount, Company } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { buildMeta, parsePagination } from '../utils/pagination.js';

// Campaign audience (Spec Module 6): which companies match a campaign's target criteria, and the
// campaign accounts (companies added to it).

const { trusted } = mongoose;

const COMPANY_FIELDS =
  'name domain industry location employeeCount size status intentScore intentLevel assignedTo';

/**
 * Companies matching every non-empty criterion of the campaign; an empty criterion matches all.
 * Operators are wrapped in trusted() because sanitizeFilter would strip them (config/db.js).
 */
export function buildAudienceFilter(campaign) {
  const filter = { isArchived: false };
  const lists = {
    industry: campaign.targetIndustries,
    location: campaign.targetLocations,
    size: campaign.targetSizes,
  };
  for (const [field, values] of Object.entries(lists)) {
    if (values?.length) filter[field] = trusted({ $in: [...values] });
  }
  if (campaign.minIntentScore > 0) filter.intentScore = trusted({ $gte: campaign.minIntentScore });
  return filter;
}

/** Ids (as strings) of the given companies that are already in the campaign. */
async function addedIds(campaignId, companyIds) {
  const ids = await CampaignAccount.distinct('company', {
    campaign: campaignId,
    company: trusted({ $in: companyIds }),
  });
  return new Set(ids.map(String));
}

/** Matching companies, highest intent first, each with an `alreadyAdded` flag. */
export async function findMatchingCompanies(campaign, query = {}) {
  const filter = buildAudienceFilter(campaign);
  const { page, limit, skip } = parsePagination(query);
  const [companies, total] = await Promise.all([
    Company.find(filter)
      .select(COMPANY_FIELDS)
      .populate('assignedTo', 'name')
      .sort({ intentScore: -1, name: 1, _id: 1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Company.countDocuments(filter),
  ]);
  const added = await addedIds(
    campaign._id,
    companies.map((c) => c._id),
  );
  return {
    companies: companies.map((c) => ({ ...c, alreadyAdded: added.has(String(c._id)) })),
    meta: buildMeta(total, page, limit),
  };
}

/**
 * Adds companies to the campaign. Companies already in it are left alone, so adding twice keeps
 * one account. Unknown or archived companies reject the whole request.
 * @returns {Promise<{ added: number, alreadyAdded: number }>}
 */
export async function addAccounts(campaign, companyIds, actor) {
  const found = await Company.distinct('_id', {
    _id: trusted({ $in: companyIds }),
    isArchived: false,
  });
  if (found.length !== companyIds.length) {
    throw ApiError.validation([
      { field: 'companyIds', message: 'every company must exist and not be archived' },
    ]);
  }
  // Upserts on the unique (campaign, company) index: concurrent adds cannot create a duplicate.
  const result = await CampaignAccount.bulkWrite(
    found.map((company) => ({
      updateOne: {
        filter: { campaign: campaign._id, company },
        update: { $setOnInsert: { addedBy: actor._id } },
        upsert: true,
      },
    })),
    { ordered: false },
  );
  const added = result.upsertedCount;
  return { added, alreadyAdded: found.length - added };
}

export async function removeAccount(campaign, companyId) {
  const { deletedCount } = await CampaignAccount.deleteOne({
    campaign: campaign._id,
    company: companyId,
  });
  if (deletedCount === 0) throw ApiError.notFound('Company is not in this campaign');
}

/** Companies in the campaign, most recently added first. */
export async function listAccounts(campaign, query = {}) {
  const filter = { campaign: campaign._id };
  const { page, limit, skip } = parsePagination(query);
  const [accounts, total] = await Promise.all([
    CampaignAccount.find(filter)
      .select('company addedBy createdAt')
      .populate({
        path: 'company',
        select: `${COMPANY_FIELDS} isArchived`,
        populate: { path: 'assignedTo', select: 'name' },
      })
      .populate('addedBy', 'name')
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    CampaignAccount.countDocuments(filter),
  ]);
  return { accounts, meta: buildMeta(total, page, limit) };
}
