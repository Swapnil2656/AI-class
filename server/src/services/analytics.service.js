import mongoose from 'mongoose';
import { Campaign, Company, Contact, Lead, User } from '../models/index.js';
import { CLOSED_LEAD_STATUSES, LEAD_STATUSES, ROLES } from '../utils/constants.js';
import { companyScope, contactScope, leadScope, teamIds } from './accessScope.service.js';
import { getCampaignAnalytics } from './campaignAnalytics.service.js';

// Dashboard (Spec Module 7, implementation.md Phase 11). Every number comes from an aggregation
// or a count on the database, and every query starts from the caller's scope filter.
//
// Role shaping (architecture §3.6): Admin sees everything; a Sales Manager sees team sales
// numbers; a Sales Rep sees personal numbers (no rep comparison, no campaigns); a Marketing
// Manager sees companies, intent and campaigns (no leads). A widget the role does not get is
// left out of the response, and the client hides it.

const { trusted } = mongoose;

export const MONTHS_SHOWN = 12;
export const TOP_INDUSTRIES = 8;
export const TOP_HIGH_INTENT = 10;
export const CAMPAIGNS_SHOWN = 6;
export const OTHER_INDUSTRIES = 'Other';

const WIDGETS = Object.freeze({
  [ROLES.ADMIN]: { leads: true, campaigns: true, reps: true },
  [ROLES.SALES_MANAGER]: { leads: true, campaigns: true, reps: true },
  [ROLES.SALES_REP]: { leads: true, campaigns: false, reps: false },
  [ROLES.MARKETING_MANAGER]: { leads: false, campaigns: true, reps: false },
});

/** One decimal place; 0 when there is nothing to divide by. */
const percent = (part, whole) => (whole ? Math.round((part / whole) * 1000) / 10 : 0);

/** First day (UTC) of the month `offset` months from the month of `date`. */
const monthStart = (date, offset = 0) =>
  new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + offset, 1));

const monthKey = (date) => date.toISOString().slice(0, 7);

/**
 * Leads grouped by status, with the value of each group: gives total and converted leads,
 * conversion rate (A-03), revenue pipeline (A-06) and the leads-by-status chart in one pipeline.
 */
async function leadTotals(scope) {
  const groups = await Lead.aggregate([
    { $match: scope },
    { $group: { _id: '$status', count: { $sum: 1 }, value: { $sum: '$estimatedValue' } } },
  ]);
  const byStatus = new Map(groups.map((g) => [g._id, g]));
  const leadsByStatus = LEAD_STATUSES.map((status) => ({
    status,
    count: byStatus.get(status)?.count ?? 0,
  }));
  const totalLeads = groups.reduce((sum, g) => sum + g.count, 0);
  const convertedLeads = byStatus.get('Converted')?.count ?? 0;
  const revenuePipeline = groups
    .filter((g) => !CLOSED_LEAD_STATUSES.includes(g._id))
    .reduce((sum, g) => sum + g.value, 0);
  return {
    metrics: {
      totalLeads,
      convertedLeads,
      conversionRate: percent(convertedLeads, totalLeads),
      revenuePipeline,
    },
    leadsByStatus,
  };
}

/** Leads created in each of the last 12 months (UTC), including the current one; empty = 0. */
async function monthlyLeads(scope, now) {
  const from = monthStart(now, -(MONTHS_SHOWN - 1));
  const rows = await Lead.aggregate([
    { $match: { ...scope, createdAt: { $gte: from } } },
    {
      $group: {
        _id: { $dateTrunc: { date: '$createdAt', unit: 'month', timezone: 'UTC' } },
        count: { $sum: 1 },
      },
    },
  ]);
  const counts = new Map(rows.map((r) => [monthKey(r._id), r.count]));
  return Array.from({ length: MONTHS_SHOWN }, (_, i) => {
    const month = monthKey(monthStart(from, i));
    return { month, count: counts.get(month) ?? 0 };
  });
}

/** Largest industries first; the rest are added up as "Other" so the chart stays readable. */
async function companiesByIndustry(scope) {
  const rows = await Company.aggregate([
    { $match: scope },
    { $group: { _id: '$industry', count: { $sum: 1 } } },
    { $sort: { count: -1, _id: 1 } },
  ]);
  const top = rows.slice(0, TOP_INDUSTRIES).map((r) => ({ industry: r._id, count: r.count }));
  const rest = rows.slice(TOP_INDUSTRIES).reduce((sum, r) => sum + r.count, 0);
  return rest ? [...top, { industry: OTHER_INDUSTRIES, count: rest }] : top;
}

function highIntentCompanies(scope) {
  return Company.find({ ...scope, intentLevel: 'High' })
    .select('name industry intentScore intentLevel')
    .sort({ intentScore: -1, name: 1 })
    .limit(TOP_HIGH_INTENT)
    .lean();
}

/** The latest Active or Completed campaigns, with the same numbers as Campaign Details. */
async function campaignPerformance(now) {
  const campaigns = await Campaign.find({
    isArchived: false,
    status: trusted({ $in: ['Active', 'Completed'] }),
  })
    .select('name status startDate endDate targetConversions')
    .sort({ startDate: -1, _id: -1 })
    .limit(CAMPAIGNS_SHOWN)
    .lean();
  return Promise.all(
    campaigns.map(async (campaign) => {
      const a = await getCampaignAnalytics(campaign, now);
      return {
        _id: campaign._id,
        name: campaign.name,
        status: campaign.status,
        targetedCompanies: a.targetedCompanies,
        enquiries: a.enquiries,
        convertedLeads: a.convertedLeads,
        conversionRate: a.conversionRate,
        targetConversions: a.targetConversions,
      };
    }),
  );
}

/**
 * Per Sales Rep: leads, converted leads, conversion rate and open pipeline value. Admin sees
 * every rep, a Sales Manager their team. Inactive reps appear only while they still hold leads.
 */
async function repPerformance(user) {
  const match = { role: ROLES.SALES_REP };
  if (user.role === ROLES.SALES_MANAGER) match._id = trusted({ $in: await teamIds(user) });
  const rows = await User.aggregate([
    { $match: match },
    {
      $lookup: {
        from: Lead.collection.name,
        localField: '_id',
        foreignField: 'assignedTo',
        pipeline: [
          {
            $group: {
              _id: null,
              totalLeads: { $sum: 1 },
              convertedLeads: { $sum: { $cond: [{ $eq: ['$status', 'Converted'] }, 1, 0] } },
              pipelineValue: {
                $sum: {
                  $cond: [{ $in: ['$status', [...CLOSED_LEAD_STATUSES]] }, 0, '$estimatedValue'],
                },
              },
            },
          },
        ],
        as: 'stats',
      },
    },
    { $set: { stats: { $first: '$stats' } } },
    { $match: { $or: [{ isActive: true }, { 'stats.totalLeads': { $gt: 0 } }] } },
    {
      $project: {
        name: 1,
        totalLeads: { $ifNull: ['$stats.totalLeads', 0] },
        convertedLeads: { $ifNull: ['$stats.convertedLeads', 0] },
        pipelineValue: { $ifNull: ['$stats.pipelineValue', 0] },
      },
    },
    { $sort: { convertedLeads: -1, pipelineValue: -1, name: 1 } },
  ]);
  return rows.map((r) => ({ ...r, conversionRate: percent(r.convertedLeads, r.totalLeads) }));
}

/**
 * Metrics and chart series for the caller's dashboard.
 * @returns {Promise<{ role, metrics: object, charts: object }>}
 */
export async function getDashboard(user, now = new Date()) {
  const show = WIDGETS[user.role];
  const [companies, contacts] = await Promise.all([companyScope(user), contactScope(user)]);
  const leads = show.leads ? await leadScope(user) : null;

  const [
    totalCompanies,
    totalContacts,
    highIntentAccounts,
    industries,
    topIntent,
    leadData,
    months,
    activeCampaigns,
    campaigns,
    reps,
  ] = await Promise.all([
    Company.countDocuments(companies),
    Contact.countDocuments(contacts),
    Company.countDocuments({ ...companies, intentLevel: 'High' }),
    companiesByIndustry(companies),
    highIntentCompanies(companies),
    show.leads ? leadTotals(leads) : null,
    show.leads ? monthlyLeads(leads, now) : null,
    show.campaigns ? Campaign.countDocuments({ status: 'Active', isArchived: false }) : null,
    show.campaigns ? campaignPerformance(now) : null,
    show.reps ? repPerformance(user) : null,
  ]);

  const metrics = { totalCompanies, totalContacts, highIntentAccounts };
  const charts = { companiesByIndustry: industries, highIntentCompanies: topIntent };
  if (leadData) {
    Object.assign(metrics, leadData.metrics);
    charts.leadsByStatus = leadData.leadsByStatus;
    charts.monthlyLeads = months;
  }
  if (show.campaigns) {
    metrics.activeCampaigns = activeCampaigns;
    charts.campaignPerformance = campaigns;
  }
  if (reps) charts.repPerformance = reps;

  return { role: user.role, metrics, charts };
}
