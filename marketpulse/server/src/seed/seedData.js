import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import {
  Activity,
  Campaign,
  CampaignAccount,
  Company,
  Contact,
  Lead,
  Notification,
  Task,
  User,
} from '../models/index.js';
import { EVENT_TYPES, LEAD_STATUSES, ROLES } from '../utils/constants.js';
import { password as passwordPolicy } from '../validators/common.validator.js';

// Demo dataset for local development and the project demo. All names, emails and websites are
// fictional; websites use the reserved ".example" domain so they can never belong to a real company.

const DAY = 24 * 60 * 60 * 1000;
const EMAIL_DOMAIN = 'marketpulse.test';

const INDUSTRIES = [
  'Jewellery',
  'Manufacturing',
  'Retail',
  'Healthcare',
  'IT Services',
  'Logistics',
];
const LOCATIONS = ['Mumbai', 'Delhi', 'Bengaluru', 'Jaipur', 'Surat', 'Pune', 'Hyderabad'];
const NAME_PARTS = {
  first: ['Asha', 'Rohan', 'Priya', 'Vikram', 'Neha', 'Arjun', 'Kavya', 'Sameer', 'Isha', 'Dev'],
  last: ['Rao', 'Mehta', 'Shah', 'Iyer', 'Kapoor', 'Nair', 'Gupta', 'Das', 'Joshi', 'Menon'],
  designation: ['CEO', 'Procurement Head', 'Operations Manager', 'CFO', 'Marketing Lead', 'Owner'],
  companyPrefix: ['Apex', 'Blue Lotus', 'Crescent', 'Delta', 'Evergreen', 'Falcon', 'Golden Leaf'],
  companySuffix: ['Jewels', 'Works', 'Traders', 'Health', 'Systems', 'Logistics', 'Industries'],
};

/** Small deterministic PRNG (mulberry32) so every seed run produces the same dataset. */
function createRandom(seed) {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (min, max) => min + Math.floor(next() * (max - min + 1));
  const pick = (list) => list[Math.floor(next() * list.length)];
  return { next, int, pick };
}

const slug = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-');

const COLLECTIONS = [
  Notification,
  Task,
  CampaignAccount,
  Campaign,
  Activity,
  Lead,
  Contact,
  Company,
  User,
];

async function clearCollections() {
  await Promise.all(COLLECTIONS.map((Model) => Model.deleteMany({})));
}

async function createUsers(password) {
  const make = (name, role, extra = {}) => ({
    name,
    email: `${slug(name.split(' ')[0])}@${EMAIL_DOMAIN}`,
    password,
    role,
    ...extra,
  });

  // User.create runs the save hook, so every password is bcrypt-hashed.
  const [admin, salesManager, marketingManager] = await User.create([
    make('Admin User', ROLES.ADMIN),
    make('Meera Kulkarni', ROLES.SALES_MANAGER),
    make('Farhan Ali', ROLES.MARKETING_MANAGER),
  ]);
  const reps = await User.create(
    ['Rahul Verma', 'Sneha Pillai', 'Karan Bose'].map((name) =>
      make(name, ROLES.SALES_REP, { manager: salesManager._id }),
    ),
  );
  return { admin, salesManager, marketingManager, reps };
}

async function createCompanies(random, reps) {
  const docs = [];
  for (let i = 0; i < 30; i += 1) {
    // 7 prefixes × 7 suffixes gives unique names (and so unique domains) for up to 49 companies.
    const name = `${NAME_PARTS.companyPrefix[i % 7]} ${NAME_PARTS.companySuffix[Math.floor(i / 7)]}`;
    const employeeCount = random.pick([12, 25, 40, 60, 120, 180, 240, 300, 650, 1200]);
    docs.push({
      name,
      website: `https://www.${slug(name)}.example`,
      industry: i < 8 ? 'Jewellery' : random.pick(INDUSTRIES),
      location: random.pick(LOCATIONS),
      employeeCount,
      annualRevenue: employeeCount * random.int(8, 40) * 100_000,
      status: random.pick(['Prospect', 'Prospect', 'Prospect', 'Customer', 'Inactive']),
      // Two companies stay unassigned so the "assign company" flow has something to do.
      assignedTo: i < 28 ? reps[i % reps.length]._id : null,
    });
  }
  return Company.create(docs);
}

async function createContacts(random, companies) {
  const docs = [];
  for (const company of companies) {
    const count = random.int(2, 4);
    for (let j = 0; j < count; j += 1) {
      const firstName = random.pick(NAME_PARTS.first);
      const lastName = random.pick(NAME_PARTS.last);
      docs.push({
        firstName,
        lastName,
        email: `${slug(firstName)}.${slug(lastName)}${j}@${company.domain}`,
        phone: `+91 98${random.int(10_000_000, 99_999_999)}`,
        designation: random.pick(NAME_PARTS.designation),
        company: company._id,
      });
    }
  }
  return Contact.create(docs);
}

async function createLeads(random, companies, contacts, now) {
  const contactsByCompany = Map.groupBy(contacts, (c) => c.company.toString());
  const docs = [];
  for (let i = 0; i < 40; i += 1) {
    const company = companies[i % companies.length];
    // Spread creation dates over the last 12 months for the monthly chart.
    const createdAt = new Date(now - random.int(0, 364) * DAY);
    // Cycle through every status so each pipeline stage has data.
    const status = LEAD_STATUSES[i % LEAD_STATUSES.length];
    const companyContacts = contactsByCompany.get(company._id.toString()) ?? [];
    const author = company.assignedTo;
    docs.push({
      title: `${company.industry} solution for ${company.name}`,
      company: company._id,
      contact: companyContacts.length ? random.pick(companyContacts)._id : null,
      assignedTo: company.assignedTo,
      status,
      estimatedValue: random.int(2, 60) * 50_000,
      source: i % 5 === 0 ? 'website_enquiry' : 'manual',
      notes:
        author && status !== 'New'
          ? [{ text: 'Intro call done; requirements shared.', author, createdAt }]
          : [],
      nextFollowUpAt: ['Converted', 'Lost'].includes(status)
        ? null
        : new Date(now + random.int(1, 21) * DAY),
      convertedAt:
        status === 'Converted'
          ? new Date(Math.min(now, createdAt.getTime() + random.int(10, 60) * DAY))
          : null,
      createdAt,
      updatedAt: createdAt,
    });
  }
  // Explicit createdAt values are kept because Mongoose only fills timestamps that are missing.
  return Lead.create(docs);
}

async function createActivities(random, companies, now) {
  const pages = {
    [EVENT_TYPES.HOMEPAGE_VISIT]: '/',
    [EVENT_TYPES.PRODUCT_PAGE_VISIT]: '/product.html',
    [EVENT_TYPES.PRICING_PAGE_VISIT]: '/pricing.html',
    [EVENT_TYPES.BROCHURE_DOWNLOAD]: '/product.html',
    [EVENT_TYPES.CONTACT_FORM_SUBMISSION]: '/contact.html',
  };
  const journeys = [
    [EVENT_TYPES.HOMEPAGE_VISIT],
    [EVENT_TYPES.HOMEPAGE_VISIT, EVENT_TYPES.PRODUCT_PAGE_VISIT],
    [EVENT_TYPES.HOMEPAGE_VISIT, EVENT_TYPES.PRODUCT_PAGE_VISIT, EVENT_TYPES.PRICING_PAGE_VISIT],
    [EVENT_TYPES.PRODUCT_PAGE_VISIT, EVENT_TYPES.BROCHURE_DOWNLOAD],
    [EVENT_TYPES.PRICING_PAGE_VISIT, EVENT_TYPES.CONTACT_FORM_SUBMISSION],
  ];

  const docs = [];
  // Two thirds of companies have visited the demo site; some return in later sessions.
  for (const company of companies.slice(0, 20)) {
    const visitorId = `seed-visitor-${company.domain}`;
    const sessions = random.int(1, 4);
    for (let s = 0; s < sessions; s += 1) {
      const sessionId = `seed-session-${company.domain}-${s}`;
      let at = now - random.int(0, 29) * DAY - random.int(0, 23) * 60 * 60 * 1000;
      // The server adds repeat_visit for a returning visitor's new session (Spec Module 5).
      const events = [...(s > 0 ? [EVENT_TYPES.REPEAT_VISIT] : []), ...random.pick(journeys)];
      for (const eventType of events) {
        at += random.int(1, 5) * 60 * 1000;
        docs.push({
          eventId: randomUUID(),
          company: company._id,
          visitorId,
          sessionId,
          eventType,
          page: pages[eventType] ?? '/',
          occurredAt: new Date(at),
        });
      }
    }
  }
  return Activity.insertMany(docs);
}

async function createCampaigns(companies, marketingManager, now) {
  const [active, draft] = await Campaign.create([
    {
      name: 'Jewellery mid-market push',
      description: 'Medium and large jewellery businesses showing interest in our products.',
      targetIndustries: ['Jewellery'],
      targetSizes: ['Medium', 'Large'],
      minIntentScore: 0,
      startDate: new Date(now - 30 * DAY),
      endDate: new Date(now + 60 * DAY),
      status: 'Active',
      targetConversions: 3,
      createdBy: marketingManager._id,
    },
    {
      name: 'Healthcare in Bengaluru',
      description: 'Planned outreach to healthcare providers in Bengaluru.',
      targetIndustries: ['Healthcare'],
      targetLocations: ['Bengaluru'],
      startDate: new Date(now + 30 * DAY),
      endDate: new Date(now + 120 * DAY),
      status: 'Draft',
      createdBy: marketingManager._id,
    },
  ]);

  const audience = companies.filter(
    (c) => c.industry === 'Jewellery' && ['Medium', 'Large'].includes(c.size),
  );
  const accounts = await CampaignAccount.insertMany(
    audience.map((company) => ({
      campaign: active._id,
      company: company._id,
      addedBy: marketingManager._id,
    })),
  );
  return { campaigns: [active, draft], accounts };
}

async function createTasks(random, leads, salesManager, now) {
  const openLeads = leads.filter((l) => l.assignedTo && !['Converted', 'Lost'].includes(l.status));
  const plans = [
    ...Array(4).fill({ status: 'Pending', due: () => random.int(2, 10) }),
    ...Array(2).fill({ status: 'Pending', due: () => 0.5 }), // due within 24 h
    ...Array(3).fill({ status: 'In Progress', due: () => random.int(1, 7) }),
    ...Array(3).fill({ status: 'Overdue', due: () => -random.int(1, 5) }),
    ...Array(3).fill({ status: 'Completed', due: () => -random.int(1, 20) }),
  ];
  const docs = plans.map((plan, i) => {
    const lead = openLeads[i % openLeads.length];
    const dueDate = new Date(now + plan.due() * DAY);
    return {
      title: random.pick(['Follow-up call', 'Send proposal', 'Share brochure', 'Schedule demo']),
      description: `Regarding: ${lead.title}`,
      assignedTo: lead.assignedTo,
      createdBy: salesManager._id,
      company: lead.company,
      lead: lead._id,
      dueDate,
      status: plan.status,
      completedAt: plan.status === 'Completed' ? dueDate : null,
    };
  });
  return Task.create(docs);
}

/**
 * Replaces all data in the connected database with the demo dataset and returns the counts.
 * Destructive: callers must make sure they are not pointed at production (see seed.js).
 */
export async function seedDatabase({ password, now = Date.now(), randomSeed = 20261209 }) {
  // Same policy as registration, so seeded users can later change their password normally.
  const check = passwordPolicy.safeParse(password);
  if (!check.success) {
    const problem = password === undefined ? 'is required' : check.error.issues[0].message;
    throw new Error(`SEED_DEFAULT_PASSWORD ${problem}`);
  }
  if (mongoose.connection.readyState !== 1) throw new Error('Database is not connected');

  const random = createRandom(randomSeed);
  await clearCollections();

  const { admin, salesManager, marketingManager, reps } = await createUsers(password);
  const companies = await createCompanies(random, reps);
  const contacts = await createContacts(random, companies);
  const leads = await createLeads(random, companies, contacts, now);
  const activities = await createActivities(random, companies, now);
  const { campaigns, accounts } = await createCampaigns(companies, marketingManager, now);
  const tasks = await createTasks(random, leads, salesManager, now);

  // TODO(Task 08): recalculate intent scores for every company that has activities, e.g.
  //   await recalculateAllScores();
  // Until then companies keep intentScore 0 / intentLevel "Low".

  return {
    users: 3 + reps.length,
    companies: companies.length,
    contacts: contacts.length,
    leads: leads.length,
    activities: activities.length,
    campaigns: campaigns.length,
    campaignAccounts: accounts.length,
    tasks: tasks.length,
    notifications: 0,
    loginEmails: [admin, salesManager, marketingManager, ...reps].map(
      (u) => `${u.email} (${u.role})`,
    ),
  };
}
