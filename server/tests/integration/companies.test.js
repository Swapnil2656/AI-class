import request from 'supertest';
import { createApp } from '../../src/app.js';
import { Company } from '../../src/models/index.js';
import { useTestDatabase } from '../helpers/db.js';
import { bearer, createUserWithToken } from '../helpers/auth.js';
import { companyData } from '../helpers/factories.js';

useTestDatabase();
const app = createApp();

let admin;
let manager;
let rep;
let otherRep;
let marketing;
let acme; // assigned to rep
let beta; // assigned to otherRep
let gamma; // unassigned
let archived;

const ids = (res) => res.body.data.map((c) => c._id);
const idOf = (company) => company._id.toString();

beforeEach(async () => {
  admin = await createUserWithToken('admin');
  manager = await createUserWithToken('sales_manager');
  rep = await createUserWithToken('sales_rep', { manager: manager.user._id });
  otherRep = await createUserWithToken('sales_rep');
  marketing = await createUserWithToken('marketing_manager');

  [acme, beta, gamma, archived] = await Company.create([
    companyData({
      name: 'Acme Corp',
      website: 'acme.example',
      industry: 'Jewellery',
      location: 'Mumbai',
      employeeCount: 300, // Large
      annualRevenue: 50_000_000,
      status: 'Customer',
      intentScore: 80,
      intentLevel: 'High',
      intentBreakdown: {
        pricing_page_visit: { count: 2, weight: 20, points: 40 },
        homepage_visit: { count: 8, weight: 5, points: 40 },
      },
      assignedTo: rep.user._id,
    }),
    companyData({
      name: 'Beta Textiles',
      website: 'beta.example',
      industry: 'Textiles',
      location: 'Surat',
      employeeCount: 100, // Medium
      annualRevenue: 10_000_000,
      status: 'Prospect',
      intentScore: 50,
      intentLevel: 'Medium',
      assignedTo: otherRep.user._id,
    }),
    companyData({
      name: 'Gamma (Gold) Works',
      website: 'gamma.example',
      industry: 'Jewellery',
      location: 'Jaipur',
      employeeCount: 10, // Small
      annualRevenue: 90_000_000,
      status: 'Inactive',
      intentScore: 5,
      intentLevel: 'Low',
    }),
    companyData({
      name: 'Acme Archived',
      website: 'archived.example',
      industry: 'Retail',
      location: 'Delhi',
      isArchived: true,
    }),
  ]);
});

describe('GET /api/companies', () => {
  it('lists non-archived companies by intent score, highest first, with meta', async () => {
    const res = await request(app).get('/api/companies').set(bearer(admin.token));
    expect(res.status).toBe(200);
    expect(ids(res)).toEqual([idOf(acme), idOf(beta), idOf(gamma)]);
    expect(res.body.meta).toEqual({ page: 1, limit: 20, total: 3, totalPages: 1 });
    expect(res.body.data[0].assignedTo).toMatchObject({ name: rep.user.name });
    expect(res.body.data[0]).not.toHaveProperty('intentBreakdown');
  });

  it.each([
    ['industry=Jewellery', () => [acme, gamma]],
    ['location=Surat', () => [beta]],
    ['size=Small', () => [gamma]],
    ['status=Customer', () => [acme]],
    ['intentLevel=Medium', () => [beta]],
    ['industry=Jewellery&size=Large', () => [acme]],
  ])('filters by %s', async (query, expected) => {
    const res = await request(app).get(`/api/companies?${query}`).set(bearer(admin.token));
    expect(res.status).toBe(200);
    expect(ids(res)).toEqual(expected().map(idOf));
  });

  it('filters by assigned rep', async () => {
    const res = await request(app)
      .get(`/api/companies?assignedTo=${otherRep.user._id}`)
      .set(bearer(manager.token));
    expect(ids(res)).toEqual([idOf(beta)]);
  });

  it('searches names by case-insensitive prefix, never mid-word', async () => {
    const prefix = await request(app).get('/api/companies?search=acm').set(bearer(admin.token));
    expect(ids(prefix)).toEqual([idOf(acme)]); // the archived "Acme Archived" stays hidden
    const middle = await request(app).get('/api/companies?search=corp').set(bearer(admin.token));
    expect(middle.body.data).toEqual([]);
  });

  it('treats regex characters in the search as plain text', async () => {
    const res = await request(app)
      .get(`/api/companies?search=${encodeURIComponent('Gamma (Gold')}`)
      .set(bearer(admin.token));
    expect(ids(res)).toEqual([idOf(gamma)]);
    const wildcard = await request(app).get('/api/companies?search=.*').set(bearer(admin.token));
    expect(wildcard.body.data).toEqual([]);
  });

  it.each([
    ['intentScore', () => [gamma, beta, acme]],
    ['-intentScore', () => [acme, beta, gamma]],
    ['annualRevenue', () => [beta, acme, gamma]],
    ['-annualRevenue', () => [gamma, acme, beta]],
    ['name', () => [acme, beta, gamma]],
  ])('sorts by %s', async (sort, expected) => {
    const res = await request(app).get(`/api/companies?sort=${sort}`).set(bearer(admin.token));
    expect(ids(res)).toEqual(expected().map(idOf));
  });

  it('paginates on the server', async () => {
    const res = await request(app)
      .get('/api/companies?sort=name&page=2&limit=2')
      .set(bearer(admin.token));
    expect(ids(res)).toEqual([idOf(gamma)]);
    expect(res.body.meta).toEqual({ page: 2, limit: 2, total: 3, totalPages: 2 });
  });

  it('gives a Sales Rep only their assigned companies, even when asking for another rep', async () => {
    const own = await request(app).get('/api/companies').set(bearer(rep.token));
    expect(ids(own)).toEqual([idOf(acme)]);
    const widened = await request(app)
      .get(`/api/companies?assignedTo=${otherRep.user._id}`)
      .set(bearer(rep.token));
    expect(ids(widened)).toEqual([idOf(acme)]);
  });

  it('lets a Marketing Manager read every company', async () => {
    const res = await request(app).get('/api/companies').set(bearer(marketing.token));
    expect(res.body.meta.total).toBe(3);
  });

  it('rejects an unknown sort, size or page and requires a token', async () => {
    for (const query of ['sort=domain', 'size=Huge', 'page=0', 'limit=500', 'assignedTo=abc']) {
      const res = await request(app).get(`/api/companies?${query}`).set(bearer(admin.token));
      expect(res.status).toBe(400);
    }
    expect((await request(app).get('/api/companies')).status).toBe(401);
  });
});

describe('GET /api/companies/filters', () => {
  it('returns sorted distinct industries and locations of visible companies', async () => {
    const res = await request(app).get('/api/companies/filters').set(bearer(admin.token));
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({
      industries: ['Jewellery', 'Textiles'],
      locations: ['Jaipur', 'Mumbai', 'Surat'],
    });
  });

  it('only shows a Sales Rep values from their own companies', async () => {
    const res = await request(app).get('/api/companies/filters').set(bearer(rep.token));
    expect(res.body.data).toEqual({ industries: ['Jewellery'], locations: ['Mumbai'] });
  });
});

describe('GET /api/companies/:id', () => {
  it('returns details including the intent breakdown', async () => {
    const res = await request(app).get(`/api/companies/${acme._id}`).set(bearer(rep.token));
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      name: 'Acme Corp',
      domain: 'acme.example',
      size: 'Large',
      intentBreakdown: {
        pricing_page_visit: { count: 2, weight: 20, points: 40 },
        homepage_visit: { count: 8, weight: 5, points: 40 },
      },
      assignedTo: { _id: rep.user._id.toString(), name: rep.user.name },
    });
  });

  it('hides another rep’s, archived and missing companies behind 404', async () => {
    const otherRepsCompany = await request(app)
      .get(`/api/companies/${beta._id}`)
      .set(bearer(rep.token));
    expect(otherRepsCompany.status).toBe(404);
    const gone = await request(app).get(`/api/companies/${archived._id}`).set(bearer(admin.token));
    expect(gone.status).toBe(404);
    const missing = await request(app)
      .get('/api/companies/000000000000000000000000')
      .set(bearer(admin.token));
    expect(missing.status).toBe(404);
  });

  it('rejects an invalid id', async () => {
    const res = await request(app).get('/api/companies/not-an-id').set(bearer(admin.token));
    expect(res.status).toBe(400);
  });
});

const newCompany = (overrides = {}) => ({
  name: 'Delta Diamonds',
  website: 'https://www.delta-diamonds.example/about',
  industry: 'Jewellery',
  location: 'Mumbai',
  employeeCount: 60,
  annualRevenue: 12_500_000,
  ...overrides,
});

describe('POST /api/companies', () => {
  it('lets a Sales Manager create a company that is listed immediately', async () => {
    const res = await request(app)
      .post('/api/companies')
      .set(bearer(manager.token))
      .send(newCompany({ assignedTo: rep.user._id.toString() }));
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      domain: 'delta-diamonds.example',
      size: 'Medium',
      status: 'Prospect',
      intentScore: 0,
      intentLevel: 'Low',
      assignedTo: { name: rep.user.name },
    });

    const list = await request(app).get('/api/companies?search=delta').set(bearer(rep.token));
    expect(ids(list)).toEqual([res.body.data._id]);
  });

  it('lets an Admin create a company', async () => {
    const res = await request(app)
      .post('/api/companies')
      .set(bearer(admin.token))
      .send(newCompany());
    expect(res.status).toBe(201);
  });

  it('forbids Sales Reps and Marketing Managers', async () => {
    for (const user of [rep, marketing]) {
      const res = await request(app)
        .post('/api/companies')
        .set(bearer(user.token))
        .send(newCompany());
      expect(res.status).toBe(403);
    }
  });

  it('rejects a duplicate domain, including one held by an archived company', async () => {
    for (const website of ['http://ACME.example/contact', 'www.archived.example']) {
      const res = await request(app)
        .post('/api/companies')
        .set(bearer(admin.token))
        .send(newCompany({ website }));
      expect(res.status).toBe(409);
      expect(res.body.error.details).toEqual([expect.objectContaining({ field: 'website' })]);
    }
  });

  it('only assigns to active Sales Reps', async () => {
    const inactive = await createUserWithToken('sales_rep', { isActive: false });
    for (const user of [manager, inactive]) {
      const res = await request(app)
        .post('/api/companies')
        .set(bearer(admin.token))
        .send(newCompany({ assignedTo: user.user._id.toString() }));
      expect(res.status).toBe(400);
      expect(res.body.error.details).toEqual([expect.objectContaining({ field: 'assignedTo' })]);
    }
  });

  it('validates fields and refuses server-derived ones', async () => {
    const res = await request(app).post('/api/companies').set(bearer(admin.token)).send({
      name: 'X',
      website: 'not a site',
      industry: 'Jewellery',
      location: 'Mumbai',
      employeeCount: 1.5,
      annualRevenue: -1,
      intentScore: 99,
    });
    expect(res.status).toBe(400);
    const fields = res.body.error.details.map((d) => d.field).sort();
    expect(fields).toEqual(['annualRevenue', 'employeeCount', 'intentScore', 'name', 'website']);
  });
});

describe('PUT /api/companies/:id', () => {
  it('lets a Sales Manager update fields and reassign, re-deriving size and domain', async () => {
    const res = await request(app)
      .put(`/api/companies/${gamma._id}`)
      .set(bearer(manager.token))
      .send({
        employeeCount: 75,
        website: 'gamma-gold.example',
        assignedTo: rep.user._id.toString(),
      });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      size: 'Medium',
      domain: 'gamma-gold.example',
      assignedTo: { name: rep.user.name },
    });
  });

  it('allows keeping the same website and unassigning', async () => {
    const res = await request(app)
      .put(`/api/companies/${acme._id}`)
      .set(bearer(admin.token))
      .send({ website: 'https://acme.example', assignedTo: null });
    expect(res.status).toBe(200);
    expect(res.body.data.assignedTo).toBeNull();
  });

  it('rejects another company’s domain', async () => {
    const res = await request(app)
      .put(`/api/companies/${acme._id}`)
      .set(bearer(admin.token))
      .send({ website: 'beta.example' });
    expect(res.status).toBe(409);
  });

  it('forbids Sales Reps and Marketing Managers', async () => {
    for (const user of [rep, marketing]) {
      const res = await request(app)
        .put(`/api/companies/${acme._id}`)
        .set(bearer(user.token))
        .send({ name: 'Renamed' });
      expect(res.status).toBe(403);
    }
  });

  it('rejects an empty update and returns 404 for an archived company', async () => {
    const empty = await request(app)
      .put(`/api/companies/${acme._id}`)
      .set(bearer(admin.token))
      .send({});
    expect(empty.status).toBe(400);
    const gone = await request(app)
      .put(`/api/companies/${archived._id}`)
      .set(bearer(admin.token))
      .send({ name: 'Back again' });
    expect(gone.status).toBe(404);
  });
});

describe('DELETE /api/companies/:id', () => {
  it('lets an Admin archive a company, which then disappears from lists and details', async () => {
    const res = await request(app).delete(`/api/companies/${beta._id}`).set(bearer(admin.token));
    expect(res.status).toBe(200);
    expect(res.body.data.isArchived).toBe(true);
    expect(await Company.exists({ _id: beta._id })).toBeTruthy(); // kept, not deleted

    const list = await request(app).get('/api/companies').set(bearer(admin.token));
    expect(ids(list)).not.toContain(idOf(beta));
    const again = await request(app).delete(`/api/companies/${beta._id}`).set(bearer(admin.token));
    expect(again.status).toBe(404);
  });

  it('forbids every other role (decisions.md Q-06)', async () => {
    for (const user of [manager, rep, marketing]) {
      const res = await request(app).delete(`/api/companies/${acme._id}`).set(bearer(user.token));
      expect(res.status).toBe(403);
    }
  });
});
