import mongoose from 'mongoose';
import { Activity, Campaign, CampaignAccount, Contact, Lead } from '../models/index.js';
import { EVENT_TYPES } from '../utils/constants.js';
import { notify } from './notification.service.js';

// Campaign performance (Spec Module 6, architecture §9.4, decisions.md A-04, A-05, Q-05).
// An enquiry or conversion counts for a campaign when it comes from a company in the campaign
// and happens between its start date and the end of its end date (UTC days).

const { trusted } = mongoose;
const DAY = 24 * 60 * 60 * 1000;
const WEEK = 7 * DAY;
const MAX_TREND_WEEKS = 52;

/** [from, to) — the end date is a whole day. */
export function campaignWindow(campaign) {
  return { from: campaign.startDate, to: new Date(campaign.endDate.getTime() + DAY) };
}

const weekOf = (field) => ({
  $dateTrunc: { date: field, unit: 'week', startOfWeek: 'monday', timezone: 'UTC' },
});

/** Monday 00:00 UTC of the week containing `date`. */
function mondayOf(date) {
  const midnight = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  const daysSinceMonday = (new Date(midnight).getUTCDay() + 6) % 7;
  return new Date(midnight - daysSinceMonday * DAY);
}

/** One row per week from the campaign start until now (or its end), latest 52 weeks at most. */
function buildTrend(window, now, enquiryWeeks, conversionWeeks) {
  const last = new Date(Math.min(window.to.getTime() - 1, now.getTime()));
  if (last < window.from) return [];
  const byWeek = (rows) => new Map(rows.map((r) => [r._id.getTime(), r.count]));
  const enquiries = byWeek(enquiryWeeks);
  const conversions = byWeek(conversionWeeks);
  const weeks = [];
  for (let t = mondayOf(window.from).getTime(); t <= last.getTime(); t += WEEK) {
    weeks.push({
      week: new Date(t).toISOString().slice(0, 10),
      enquiries: enquiries.get(t) ?? 0,
      conversions: conversions.get(t) ?? 0,
    });
  }
  return weeks.slice(-MAX_TREND_WEEKS);
}

async function countEnquiries(companyIds, window) {
  const [result] = await Activity.aggregate([
    {
      $match: {
        company: { $in: companyIds },
        eventType: EVENT_TYPES.CONTACT_FORM_SUBMISSION,
        occurredAt: { $gte: window.from, $lt: window.to },
      },
    },
    {
      $facet: {
        total: [{ $count: 'count' }],
        weeks: [{ $group: { _id: weekOf('$occurredAt'), count: { $sum: 1 } } }],
      },
    },
  ]);
  return { total: result.total[0]?.count ?? 0, weeks: result.weeks };
}

/** Q-05: a conversion is a lead marked Converted inside the window. */
async function countConversions(companyIds, window) {
  const [result] = await Lead.aggregate([
    {
      $match: {
        company: { $in: companyIds },
        status: 'Converted',
        convertedAt: { $gte: window.from, $lt: window.to },
      },
    },
    {
      $facet: {
        total: [{ $count: 'count' }],
        companies: [{ $group: { _id: '$company' } }, { $count: 'count' }],
        weeks: [{ $group: { _id: weekOf('$convertedAt'), count: { $sum: 1 } } }],
      },
    },
  ]);
  return {
    total: result.total[0]?.count ?? 0,
    companies: result.companies[0]?.count ?? 0,
    weeks: result.weeks,
  };
}

const campaignCompanyIds = (campaign) =>
  CampaignAccount.distinct('company', { campaign: campaign._id });

/** True when the campaign has a target and its converted leads have reached it. */
export function isTargetReached(campaign, convertedLeads) {
  return campaign.targetConversions != null && convertedLeads >= campaign.targetConversions;
}

/** Task 10 calls this after a lead converts, to notify the campaign's creator. */
export async function checkTargetReached(campaign) {
  if (campaign.targetConversions == null) return false;
  const companyIds = await campaignCompanyIds(campaign);
  if (companyIds.length === 0) return false;
  const { total } = await countConversions(companyIds, campaignWindow(campaign));
  return isTargetReached(campaign, total);
}

/**
 * campaign_target_reached → the campaign's creator, once per campaign (the dedupeKey makes a
 * second call a no-op). Only Active, non-archived campaigns notify.
 */
export async function notifyIfTargetReached(campaign) {
  if (campaign.isArchived || campaign.status !== 'Active') return false;
  if (!(await checkTargetReached(campaign))) return false;
  const sent = await notify({
    recipients: [campaign.createdBy?._id ?? campaign.createdBy],
    type: 'campaign_target_reached',
    title: 'Campaign reached its target',
    message: `${campaign.name} reached its target of ${campaign.targetConversions} converted leads.`,
    entityType: 'campaign',
    entityId: campaign._id,
    dedupeKey: `campaign:${campaign._id}:target`,
  });
  return sent.length > 0;
}

/** After a lead of this company converts: check every Active campaign the company is in. */
export async function notifyTargetsForCompany(companyId) {
  const campaignIds = await CampaignAccount.distinct('campaign', { company: companyId });
  if (campaignIds.length === 0) return;
  const campaigns = await Campaign.find({
    _id: trusted({ $in: campaignIds }),
    status: 'Active',
    isArchived: false,
    targetConversions: trusted({ $ne: null }),
  });
  for (const campaign of campaigns) await notifyIfTargetReached(campaign);
}

/**
 * KPI cards and the weekly trend for Campaign Details.
 * @returns {Promise<{ targetedCompanies, contactsTargeted, enquiries, convertedLeads,
 *   companiesConverted, conversionRate, targetConversions, targetReached, trend }>}
 */
export async function getCampaignAnalytics(campaign, now = new Date()) {
  const window = campaignWindow(campaign);
  const companyIds = await campaignCompanyIds(campaign);
  const empty = { total: 0, companies: 0, weeks: [] };

  const [contactsTargeted, enquiries, conversions] = companyIds.length
    ? await Promise.all([
        Contact.countDocuments({ company: trusted({ $in: companyIds }) }),
        countEnquiries(companyIds, window),
        countConversions(companyIds, window),
      ])
    : [0, empty, empty];

  // A-05: share of targeted companies with at least one converted lead, one decimal place.
  const conversionRate = companyIds.length
    ? Math.round((conversions.companies / companyIds.length) * 1000) / 10
    : 0;

  return {
    targetedCompanies: companyIds.length,
    contactsTargeted,
    enquiries: enquiries.total,
    convertedLeads: conversions.total,
    companiesConverted: conversions.companies,
    conversionRate,
    targetConversions: campaign.targetConversions ?? null,
    targetReached: isTargetReached(campaign, conversions.total),
    window: { from: window.from, to: window.to },
    trend: buildTrend(window, now, enquiries.weeks, conversions.weeks),
  };
}
