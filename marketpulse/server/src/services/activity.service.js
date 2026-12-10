import mongoose from 'mongoose';
import { Activity, Company } from '../models/index.js';
import { EVENT_TYPES, FREE_EMAIL_DOMAINS } from '../utils/constants.js';
import { normalizeDomain } from '../utils/domain.js';
import { logger } from '../utils/logger.js';
import { buildMeta, parsePagination } from '../utils/pagination.js';
import { activityScope } from './accessScope.service.js';
import { recalculate } from './intentScoring.service.js';
import { createFromEnquiry } from './lead.service.js';

const { trusted } = mongoose;
const isDuplicateKey = (error) => error?.code === 11000;

// Fields an auto-created Prospect cannot know yet; a rep fills them in (decisions.md Q-04).
const UNKNOWN = 'Unknown';

const findCompanyByDomain = (domain) =>
  domain ? Company.findOne({ domain }).select('name domain assignedTo isArchived') : null;

/**
 * Q-04: an enquiry from a work-email domain that matches no company creates a Prospect named
 * after the form's company name (or the domain). Free-mail domains never create a company.
 */
async function findOrCreateEnquiryCompany(domain, companyName) {
  const existing = await findCompanyByDomain(domain);
  if (existing) {
    // A company that writes to us again is active again.
    if (existing.isArchived) {
      existing.isArchived = false;
      await existing.save();
    }
    return existing;
  }
  try {
    return await Company.create({
      name: companyName || domain,
      website: domain,
      industry: UNKNOWN,
      location: UNKNOWN,
      employeeCount: 0,
      annualRevenue: 0,
      status: 'Prospect',
    });
  } catch (error) {
    if (isDuplicateKey(error)) return findCompanyByDomain(domain); // created concurrently
    throw error;
  }
}

/**
 * Which company an event belongs to (architecture §3.4), most specific first:
 * 1. a contact form's work-email domain (found or auto-created, Q-04);
 * 2. the domain the tracker was identified as (sent with each event);
 * 3. the company of this visitor's most recent attributed activity.
 * Otherwise the event stays unattributed (company null) until identify back-fills it.
 */
async function resolveCompany(payload) {
  if (payload.eventType === EVENT_TYPES.CONTACT_FORM_SUBMISSION) {
    const emailDomain = normalizeDomain(payload.metadata.email);
    if (emailDomain && !FREE_EMAIL_DOMAINS.includes(emailDomain)) {
      return findOrCreateEnquiryCompany(emailDomain, payload.metadata.companyName);
    }
  }
  const hinted = await findCompanyByDomain(normalizeDomain(payload.domain ?? ''));
  if (hinted) return hinted;

  const last = await Activity.findOne({
    visitorId: payload.visitorId,
    company: trusted({ $ne: null }),
  })
    .sort({ occurredAt: -1, _id: -1 })
    .select('company');
  return last ? Company.findById(last.company).select('name domain assignedTo isArchived') : null;
}

async function touchCompany(companyId, at) {
  // Keeps the latest time only, so out-of-order events never move it backwards.
  await Company.updateOne(
    { _id: companyId, lastActivityAt: trusted({ $not: { $gte: at } }) },
    { lastActivityAt: at },
  );
}

/**
 * Server-derived repeat_visit (Spec Module 5): the first event of a returning visitor's new
 * session adds one. Its eventId is derived from the session, so the unique index stores it once
 * even when several events of that session arrive together.
 */
async function addRepeatVisit({ visitorId, sessionId, page }, companyId, occurredAt) {
  const returning = await Activity.exists({
    visitorId,
    sessionId: trusted({ $ne: sessionId }),
    occurredAt: trusted({ $lt: occurredAt }),
  });
  if (!returning) return false;
  try {
    await Activity.create({
      eventId: `repeat_visit:${sessionId}`,
      company: companyId,
      visitorId,
      sessionId,
      eventType: EVENT_TYPES.REPEAT_VISIT,
      page,
      // Just before the event that revealed it, so the timeline reads "returned, then visited".
      occurredAt: new Date(occurredAt.getTime() - 1),
    });
    return true;
  } catch (error) {
    if (isDuplicateKey(error)) return false; // this session already has one
    throw error;
  }
}

/**
 * POST /api/activities (Task 07 requirement 6). A repeated eventId is a retry: it is reported
 * as a duplicate and nothing else happens (no repeat_visit, no rescoring, no second lead).
 * @returns {{ eventId, duplicate: boolean }}
 */
export async function record(payload) {
  const company = await resolveCompany(payload);
  const occurredAt = new Date();
  const companyId = company?._id ?? null;

  try {
    await Activity.create({
      eventId: payload.eventId,
      company: companyId,
      visitorId: payload.visitorId,
      sessionId: payload.sessionId,
      eventType: payload.eventType,
      page: payload.page,
      metadata: payload.metadata ?? {},
      occurredAt,
    });
  } catch (error) {
    if (isDuplicateKey(error)) return { eventId: payload.eventId, duplicate: true };
    throw error;
  }

  await addRepeatVisit(payload, companyId, occurredAt);

  if (companyId) {
    await touchCompany(companyId, occurredAt);
    await recalculate(companyId);
    if (payload.eventType === EVENT_TYPES.CONTACT_FORM_SUBMISSION) {
      const { lead, created } = await createFromEnquiry(company, payload.metadata);
      logger.info(
        `Website enquiry for ${company.domain}: ${created ? 'created' : 'updated'} lead ${lead._id}`,
      );
    }
  }
  return { eventId: payload.eventId, duplicate: false };
}

/**
 * POST /api/activities/identify (architecture §3.4): link a visitor to the company with this
 * domain and back-fill their earlier anonymous activities. The answer says only whether a
 * company matched — never which one — because the endpoint is public.
 * @returns {{ identified: boolean, updated: number }}
 */
export async function identify({ visitorId, domain }) {
  const company = await findCompanyByDomain(normalizeDomain(domain));
  if (!company) return { identified: false, updated: 0 };

  const { modifiedCount } = await Activity.updateMany(
    { visitorId, company: null },
    { company: company._id },
  );
  if (modifiedCount > 0) {
    const latest = await Activity.findOne({ visitorId, company: company._id })
      .sort({ occurredAt: -1 })
      .select('occurredAt');
    await touchCompany(company._id, latest.occurredAt);
    await recalculate(company._id);
  }
  return { identified: true, updated: modifiedCount };
}

/** GET /api/activities — scoped timeline, newest first. */
export async function listActivities(actor, query) {
  const filter = {};
  if (query.companyId) filter.company = query.companyId;
  if (query.eventType) filter.eventType = query.eventType;
  if (query.from || query.to) {
    filter.occurredAt = trusted({
      ...(query.from && { $gte: query.from }),
      ...(query.to && { $lte: query.to }),
    });
  }
  const scoped = { $and: [filter, await activityScope(actor)] };
  const { page, limit, skip, sort } = parsePagination(query, { defaultSort: '-occurredAt' });
  const [activities, total] = await Promise.all([
    Activity.find(scoped)
      .select('-visitorId -sessionId -updatedAt')
      .populate('company', 'name domain')
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean(),
    Activity.countDocuments(scoped),
  ]);
  return { activities, meta: buildMeta(total, page, limit) };
}
