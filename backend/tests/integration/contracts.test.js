const { describe, test, before, beforeEach, after } = require('node:test');
const expect = require('../expect');
const { setup, reset, teardown, makeUser, api, sampleContract } = require('../helpers');
const contractService = require('../../src/services/contract.service');

before(setup);
beforeEach(reset);
after(teardown);

let admin;
let alice;
let bob;

beforeEach(async () => {
  admin = await makeUser({ role: 'admin', email: 'admin@test.com', name: 'Admin' });
  alice = await makeUser({ email: 'alice@test.com', name: 'Alice' });
  bob = await makeUser({ email: 'bob@test.com', name: 'Bob' });
});

const createAs = async (who, over) => {
  const res = await api(who.token).post('/api/contracts', sampleContract(over));
  expect(res.status).toBe(201);
  return res.body.data;
};

describe('create', () => {
  test('creates a draft with version 1 and an audit log', async () => {
    const c = await createAs(alice);
    expect(c).toMatchObject({ status: 'Draft', version: 1, title: 'Website Redesign Agreement' });
    expect(c.permissions.canEdit).toBe(true);

    const versions = await api(alice.token).get(`/api/contracts/${c.id}/versions`);
    expect(versions.body.data).toHaveLength(1);

    const log = await api(alice.token).get(`/api/contracts/${c.id}/activity`);
    expect(log.body.data[0].action).toBe('CREATED');
  });

  test('validates dates and required fields', async () => {
    const res = await api(alice.token).post('/api/contracts', sampleContract({ startDate: '2027-01-01', endDate: '2026-01-01' }));
    expect(res.status).toBe(400);
    expect(res.body.error.details[0].field).toBe('endDate');

    const noParties = await api(alice.token).post('/api/contracts', sampleContract({ parties: [] }));
    expect(noParties.status).toBe(400);
  });

  test('cannot create directly as Executed', async () => {
    const res = await api(alice.token).post('/api/contracts', sampleContract({ status: 'Executed' }));
    expect(res.status).toBe(400);
  });

  test('active needs two parties and both dates', async () => {
    const res = await api(alice.token).post(
      '/api/contracts',
      sampleContract({ status: 'Active', parties: [{ name: 'Solo' }] })
    );
    expect(res.status).toBe(422);
  });

  test('strips html from text', async () => {
    const c = await createAs(alice, { title: '<img src=x onerror=alert(1)>NDA with Acme' });
    expect(c.title).toBe('NDA with Acme');
  });
});

describe('update and versions', () => {
  test('update bumps version, saves a snapshot and can be compared', async () => {
    const c = await createAs(alice);
    const res = await api(alice.token).patch(`/api/contracts/${c.id}`, {
      version: 1,
      title: 'Website Redesign v2',
      parties: [...c.parties, { name: 'Initech' }],
    });
    expect(res.status).toBe(200);
    expect(res.body.data.version).toBe(2);

    const cmp = await api(alice.token).get(`/api/contracts/${c.id}/versions/compare?from=1&to=2`);
    expect(cmp.status).toBe(200);
    const fields = cmp.body.data.changes.map((x) => x.field);
    expect(fields).toEqual(['title', 'parties']);

    const v1 = await api(alice.token).get(`/api/contracts/${c.id}/versions/1`);
    expect(v1.body.data.snapshot.title).toBe('Website Redesign Agreement');
  });

  test('saving with no changes does not create a version', async () => {
    const c = await createAs(alice);
    const res = await api(alice.token).patch(`/api/contracts/${c.id}`, { version: 1, title: c.title });
    expect(res.body.data.version).toBe(1);
  });

  test('stale version gets 409', async () => {
    const c = await createAs(alice);
    await api(alice.token).patch(`/api/contracts/${c.id}`, { version: 1, title: 'First save' });
    const res = await api(alice.token).patch(`/api/contracts/${c.id}`, { version: 1, title: 'Second save' });
    expect(res.status).toBe(409);
  });

  test('two saves at the same time: only one wins', async () => {
    const c = await createAs(alice);
    const results = await Promise.all([
      api(alice.token).patch(`/api/contracts/${c.id}`, { version: 1, title: 'Save A' }),
      api(admin.token).patch(`/api/contracts/${c.id}`, { version: 1, title: 'Save B' }),
    ]);
    const codes = results.map((r) => r.status).sort();
    expect(codes).toEqual([200, 409]);

    const versions = await api(alice.token).get(`/api/contracts/${c.id}/versions`);
    expect(versions.body.data).toHaveLength(2);
  });
});

describe('status transitions', () => {
  test('follows Draft -> Active -> Executed -> Expired', async () => {
    const c = await createAs(alice);
    const a = await api(alice.token).patch(`/api/contracts/${c.id}/status`, { status: 'Active', version: 1 });
    expect(a.status).toBe(200);
    const e = await api(alice.token).patch(`/api/contracts/${c.id}/status`, { status: 'Executed', version: 2 });
    expect(e.status).toBe(200);
    expect(e.body.data.allowedTransitions).toEqual(['Expired']);

    const log = await api(alice.token).get(`/api/contracts/${c.id}/activity`);
    expect(log.body.data[0]).toMatchObject({ action: 'STATUS_CHANGED' });
  });

  test('rejects invalid jump', async () => {
    const c = await createAs(alice);
    const res = await api(alice.token).patch(`/api/contracts/${c.id}/status`, { status: 'Executed', version: 1 });
    expect(res.status).toBe(422);
  });

  test('executed contracts are locked for editing', async () => {
    const c = await createAs(alice, { status: 'Active' });
    await api(alice.token).patch(`/api/contracts/${c.id}/status`, { status: 'Executed', version: 1 });
    const res = await api(alice.token).patch(`/api/contracts/${c.id}`, { version: 2, title: 'Changed later' });
    expect(res.status).toBe(422);
  });

  test('expiry job expires overdue active contracts', async () => {
    const c = await createAs(alice, { status: 'Active', startDate: '2020-01-01', endDate: '2020-06-01' });
    const count = await contractService.expireOverdue();
    expect(count).toBe(1);
    const res = await api(alice.token).get(`/api/contracts/${c.id}`);
    expect(res.body.data.status).toBe('Expired');
  });
});

describe('access control', () => {
  test("users can't see other users' contracts", async () => {
    const c = await createAs(alice);
    expect((await api(bob.token).get(`/api/contracts/${c.id}`)).status).toBe(404);
    expect((await api(bob.token).patch(`/api/contracts/${c.id}`, { version: 1, title: 'hack' })).status).toBe(404);
    const list = await api(bob.token).get('/api/contracts');
    expect(list.body.pagination.total).toBe(0);
  });

  test('a party can view but not edit', async () => {
    const c = await createAs(alice, { parties: [{ name: 'Bob', email: 'bob@test.com' }, { name: 'Acme' }] });
    const view = await api(bob.token).get(`/api/contracts/${c.id}`);
    expect(view.status).toBe(200);
    expect(view.body.data.permissions.canEdit).toBe(false);
    expect((await api(bob.token).patch(`/api/contracts/${c.id}`, { version: 1, title: 'nope nope' })).status).toBe(403);
    expect((await api(bob.token).del(`/api/contracts/${c.id}`)).status).toBe(403);
  });

  test('admin sees everything and can edit', async () => {
    await createAs(alice);
    await createAs(bob);
    const list = await api(admin.token).get('/api/contracts');
    expect(list.body.pagination.total).toBe(2);
  });

  test('user admin endpoints are admin only', async () => {
    expect((await api(alice.token).get('/api/users')).status).toBe(403);
    expect((await api(admin.token).get('/api/users')).status).toBe(200);
  });

  test('last admin cannot be demoted', async () => {
    const res = await api(admin.token).patch(`/api/users/${admin.user._id}`, { role: 'user' });
    expect(res.status).toBe(422);
  });
});

describe('soft delete', () => {
  test('delete hides it, admin can see trash and restore', async () => {
    const c = await createAs(alice);
    expect((await api(alice.token).del(`/api/contracts/${c.id}`)).status).toBe(204);
    expect((await api(alice.token).get(`/api/contracts/${c.id}`)).status).toBe(404);

    expect((await api(alice.token).get('/api/contracts?deleted=only')).status).toBe(403);
    const trash = await api(admin.token).get('/api/contracts?deleted=only');
    expect(trash.body.data).toHaveLength(1);

    const restored = await api(admin.token).post(`/api/contracts/${c.id}/restore`);
    expect(restored.status).toBe(200);
    expect((await api(alice.token).get(`/api/contracts/${c.id}`)).status).toBe(200);
  });
});

describe('list', () => {
  beforeEach(async () => {
    await createAs(alice, { title: 'NDA with Globex', parties: [{ name: 'Globex' }] });
    await createAs(alice, { title: 'Office Lease', parties: [{ name: 'Landlord Inc' }], startDate: '2025-03-01', endDate: '2025-12-01' });
    await createAs(alice, { title: 'Cloud Hosting', status: 'Active' });
  });

  test('paginates', async () => {
    const res = await api(alice.token).get('/api/contracts?limit=2&page=2');
    expect(res.body.data).toHaveLength(1);
    expect(res.body.pagination).toMatchObject({ total: 3, totalPages: 2, page: 2 });
  });

  test('searches title and party name', async () => {
    const byTitle = await api(alice.token).get('/api/contracts?search=lease');
    expect(byTitle.body.data.map((c) => c.title)).toEqual(['Office Lease']);
    const byParty = await api(alice.token).get('/api/contracts?search=globex');
    expect(byParty.body.data).toHaveLength(1);
  });

  test('regex chars in search are safe', async () => {
    const res = await api(alice.token).get('/api/contracts?search=' + encodeURIComponent('.*'));
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(0);
  });

  test('filters by status and date range', async () => {
    const active = await api(alice.token).get('/api/contracts?status=Active');
    expect(active.body.data).toHaveLength(1);
    const range = await api(alice.token).get('/api/contracts?dateField=startDate&from=2025-01-01&to=2025-06-30');
    expect(range.body.data.map((c) => c.title)).toEqual(['Office Lease']);
  });

  test('sorts by title asc', async () => {
    const res = await api(alice.token).get('/api/contracts?sortBy=title&order=asc');
    expect(res.body.data.map((c) => c.title)).toEqual(['Cloud Hosting', 'NDA with Globex', 'Office Lease']);
  });

  test('bad filters give 400', async () => {
    expect((await api(alice.token).get('/api/contracts?status=Nope')).status).toBe(400);
    expect((await api(alice.token).get('/api/contracts?limit=1000')).status).toBe(400);
    expect((await api(alice.token).get('/api/contracts/not-an-id')).status).toBe(400);
  });

  test('list cache is cleared after a write', async () => {
    const before = await api(alice.token).get('/api/contracts');
    await createAs(alice, { title: 'Brand New' });
    const after = await api(alice.token).get('/api/contracts');
    expect(after.body.pagination.total).toBe(before.body.pagination.total + 1);
  });

  test('stats and csv export', async () => {
    const stats = await api(alice.token).get('/api/contracts/stats');
    expect(stats.body.data).toMatchObject({ total: 3, byStatus: { Draft: 2, Active: 1 } });

    const csv = await api(alice.token).get('/api/contracts/export/csv?status=Draft');
    expect(csv.headers['content-type']).toMatch(/text\/csv/);
    expect(csv.text.trim().split('\n')).toHaveLength(3);
  });
});
