import request from 'supertest';
import { createApp } from '../../src/app.js';
import { Company, Contact, Lead } from '../../src/models/index.js';
import { useTestDatabase } from '../helpers/db.js';
import { bearer, createUserWithToken } from '../helpers/auth.js';
import { companyData } from '../helpers/factories.js';

useTestDatabase();
const app = createApp();

let admin;
let manager;
let rep;
let marketing;
let mine; // company assigned to rep
let theirs; // company assigned to nobody
let archived;
let priya; // contact at mine
let arjun; // contact at theirs

const ids = (res) => res.body.data.map((c) => c._id);
const idOf = (doc) => doc._id.toString();

beforeEach(async () => {
  admin = await createUserWithToken('admin');
  manager = await createUserWithToken('sales_manager');
  rep = await createUserWithToken('sales_rep', { manager: manager.user._id });
  marketing = await createUserWithToken('marketing_manager');

  [mine, theirs, archived] = await Company.create([
    companyData({ name: 'Mine Co', website: 'mine.example', assignedTo: rep.user._id }),
    companyData({ name: 'Theirs Co', website: 'theirs.example' }),
    companyData({
      name: 'Gone Co',
      website: 'gone.example',
      assignedTo: rep.user._id,
      isArchived: true,
    }),
  ]);
  [priya, arjun] = await Contact.create([
    {
      firstName: 'Priya',
      lastName: 'Shah',
      email: 'priya@mine.example',
      designation: 'CEO',
      company: mine._id,
    },
    { firstName: 'Arjun', lastName: 'Mehta', email: 'arjun@theirs.example', company: theirs._id },
  ]);
});

const newContact = (overrides = {}) => ({
  firstName: 'Neha',
  lastName: 'Kapoor',
  email: 'Neha@Mine.example',
  phone: '+91 98765 43210',
  designation: 'Procurement Head',
  company: mine._id.toString(),
  ...overrides,
});

describe('GET /api/contacts', () => {
  it('lists every contact for Admin and Marketing Manager, sorted by last name, with company names', async () => {
    for (const user of [admin, marketing]) {
      const res = await request(app).get('/api/contacts').set(bearer(user.token));
      expect(res.status).toBe(200);
      expect(ids(res)).toEqual([idOf(arjun), idOf(priya)]);
      expect(res.body.data[1].company).toMatchObject({ name: 'Mine Co' });
      expect(res.body.meta).toEqual({ page: 1, limit: 20, total: 2, totalPages: 1 });
    }
  });

  it('gives a Sales Rep only contacts of assigned companies, even when asking for another', async () => {
    const own = await request(app).get('/api/contacts').set(bearer(rep.token));
    expect(ids(own)).toEqual([idOf(priya)]);
    const other = await request(app)
      .get(`/api/contacts?companyId=${theirs._id}`)
      .set(bearer(rep.token));
    expect(other.body.data).toEqual([]);
  });

  it('filters by company', async () => {
    const res = await request(app)
      .get(`/api/contacts?companyId=${theirs._id}`)
      .set(bearer(admin.token));
    expect(ids(res)).toEqual([idOf(arjun)]);
  });

  it.each([
    ['pri', 'first name'],
    ['SHA', 'last name'],
    ['priya@', 'email'],
  ])('searches by prefix (%s matches the %s)', async (search) => {
    const res = await request(app)
      .get(`/api/contacts?search=${encodeURIComponent(search)}`)
      .set(bearer(admin.token));
    expect(ids(res)).toEqual([idOf(priya)]);
  });

  it('does not match mid-word or treat regex characters specially', async () => {
    for (const search of ['riya', '.*']) {
      const res = await request(app)
        .get(`/api/contacts?search=${encodeURIComponent(search)}`)
        .set(bearer(admin.token));
      expect(res.body.data).toEqual([]);
    }
  });

  it('rejects a bad company id or sort, and requires a token', async () => {
    for (const query of ['companyId=abc', 'sort=email']) {
      const res = await request(app).get(`/api/contacts?${query}`).set(bearer(admin.token));
      expect(res.status).toBe(400);
    }
    expect((await request(app).get('/api/contacts')).status).toBe(401);
  });
});

describe('GET /api/contacts/:id', () => {
  it('returns a contact in scope and 404 otherwise', async () => {
    const res = await request(app).get(`/api/contacts/${priya._id}`).set(bearer(rep.token));
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ firstName: 'Priya', company: { name: 'Mine Co' } });

    const hidden = await request(app).get(`/api/contacts/${arjun._id}`).set(bearer(rep.token));
    expect(hidden.status).toBe(404);
  });
});

describe('POST /api/contacts', () => {
  it('lets a Sales Rep add a contact to an assigned company (email stored lower-case)', async () => {
    const res = await request(app).post('/api/contacts').set(bearer(rep.token)).send(newContact());
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      email: 'neha@mine.example',
      company: { name: 'Mine Co' },
    });

    const list = await request(app)
      .get(`/api/contacts?companyId=${mine._id}&search=neha`)
      .set(bearer(rep.token));
    expect(list.body.meta.total).toBe(1);
  });

  it('refuses a company the rep is not assigned, or an archived company (400)', async () => {
    for (const company of [theirs, archived]) {
      const res = await request(app)
        .post('/api/contacts')
        .set(bearer(rep.token))
        .send(newContact({ company: idOf(company) }));
      expect(res.status).toBe(400);
      expect(res.body.error.details).toEqual([expect.objectContaining({ field: 'company' })]);
    }
  });

  it('rejects a duplicate email at the same company, but allows it at another', async () => {
    const dup = await request(app)
      .post('/api/contacts')
      .set(bearer(manager.token))
      .send(newContact({ email: 'PRIYA@mine.example' }));
    expect(dup.status).toBe(409);
    expect(dup.body.error.details).toEqual([expect.objectContaining({ field: 'email' })]);

    const elsewhere = await request(app)
      .post('/api/contacts')
      .set(bearer(manager.token))
      .send(newContact({ email: 'priya@mine.example', company: idOf(theirs) }));
    expect(elsewhere.status).toBe(201);
  });

  it('forbids a Marketing Manager and validates fields', async () => {
    const forbidden = await request(app)
      .post('/api/contacts')
      .set(bearer(marketing.token))
      .send(newContact());
    expect(forbidden.status).toBe(403);

    const bad = await request(app)
      .post('/api/contacts')
      .set(bearer(admin.token))
      .send({ firstName: '', lastName: 'X', email: 'nope', company: 'abc', role: 'boss' });
    expect(bad.status).toBe(400);
    expect(bad.body.error.details.map((d) => d.field).sort()).toEqual([
      'company',
      'email',
      'firstName',
      'role',
    ]);
  });
});

describe('PUT /api/contacts/:id', () => {
  it('lets a rep edit a contact of an assigned company, but not move it to another company', async () => {
    const res = await request(app)
      .put(`/api/contacts/${priya._id}`)
      .set(bearer(rep.token))
      .send({ designation: 'Owner', phone: null });
    expect(res.status).toBe(200);
    expect(res.body.data.designation).toBe('Owner');

    const move = await request(app)
      .put(`/api/contacts/${priya._id}`)
      .set(bearer(admin.token))
      .send({ company: idOf(theirs) });
    expect(move.status).toBe(400);
  });

  it('returns 404 for a contact out of scope and 409 for a duplicate email', async () => {
    const hidden = await request(app)
      .put(`/api/contacts/${arjun._id}`)
      .set(bearer(rep.token))
      .send({ designation: 'CFO' });
    expect(hidden.status).toBe(404);

    await Contact.create({
      firstName: 'Kavya',
      lastName: 'Nair',
      email: 'kavya@mine.example',
      company: mine._id,
    });
    const dup = await request(app)
      .put(`/api/contacts/${priya._id}`)
      .set(bearer(admin.token))
      .send({ email: 'kavya@mine.example' });
    expect(dup.status).toBe(409);
  });
});

describe('DELETE /api/contacts/:id', () => {
  it('lets a Sales Manager delete a contact and keeps its leads, unlinked', async () => {
    const lead = await Lead.create({
      title: 'ERP for Mine Co',
      company: mine._id,
      contact: priya._id,
      estimatedValue: 100_000,
    });
    const res = await request(app).delete(`/api/contacts/${priya._id}`).set(bearer(manager.token));
    expect(res.status).toBe(200);
    expect(await Contact.exists({ _id: priya._id })).toBeNull();
    expect((await Lead.findById(lead._id)).contact).toBeNull();
  });

  it('forbids Sales Reps and Marketing Managers', async () => {
    for (const user of [rep, marketing]) {
      const res = await request(app).delete(`/api/contacts/${priya._id}`).set(bearer(user.token));
      expect(res.status).toBe(403);
    }
  });
});
