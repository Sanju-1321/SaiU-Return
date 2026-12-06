'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { fresh, signIn, postFound, csrfFrom } = require('./helpers');
const { toPublicItem, PUBLIC_FIELDS, FORBIDDEN_KEYS } = require('../src/public-item');
const retention = require('../src/retention');

test('the public projection lists its fields by hand and leaks nothing', () => {
  const row = {
    ref_code: 'LF-2026-0001',
    type: 'found',
    status: 'available',
    title: 'Black earbuds',
    category: 'electronics',
    zone: 'Central Library — 2nd floor',
    spot: 'North windows',
    event_date: '2026-12-01',
    public_description: 'Matte black earbuds.',
    custody_label: 'Main Security Desk',
    sensitive_hidden_photo: 0,
    verification_question: 'What is the case name?',
    verification_answer: 'SECRET-ANSWER',
    private_notes: 'PRIVATE-NOTE',
    reporter_contact: 'someone@saiuniversity.edu.in',
    reporter_id: 7,
    created_at: '2026-12-01T10:00:00.000Z',
  };
  const item = toPublicItem(row, [{ url: '/media/x.jpg', alt: 'Black earbuds' }]);

  assert.deepEqual(Object.keys(item).sort(), [...PUBLIC_FIELDS].sort());
  const serialised = JSON.stringify(item);
  assert.equal(serialised.includes('SECRET-ANSWER'), false);
  assert.equal(serialised.includes('PRIVATE-NOTE'), false);
  assert.equal(serialised.includes('@'), false);
  for (const key of Object.keys(item)) {
    assert.equal(FORBIDDEN_KEYS.test(key), false, `public key ${key} looks private`);
  }
});

test('a sensitive item carries no photo anywhere', async () => {
  const { database, agent } = fresh();
  const a = agent();
  await signIn(a, database, 'finder@saiuniversity.edu.in');
  const res = await postFound(a, { title: 'Student ID card in a sleeve', sensitive: 'on' });
  assert.equal(res.status, 302);
  const ref = res.headers.location.split('/')[2].split('?')[0];

  const detail = await agent().get(`/items/${ref}`).expect(200);
  assert.equal(detail.text.includes('<img'), false, 'no <img> for a sensitive item');
  const dto = toPublicItem(database.get('SELECT * FROM items WHERE ref_code = ?', [ref]), [
    { url: '/media/should-not-appear.png', alt: 'x' },
  ]);
  assert.deepEqual(dto.photoUrls, []);
});

test('quarantined and in-review items are invisible to the public', async () => {
  const { database, agent } = fresh();
  const a = agent();
  await signIn(a, database, 'finder@saiuniversity.edu.in');
  const res = await postFound(a, { title: 'Grey hoodie with a tear' });
  const ref = res.headers.location.split('/')[2].split('?')[0];
  database.run("UPDATE items SET status = 'quarantined' WHERE ref_code = ?", [ref]);

  const browse = await agent().get('/browse').expect(200);
  assert.equal(browse.text.includes('Grey hoodie with a tear'), false);

  const detail = await agent().get(`/items/${ref}`);
  assert.equal(detail.status, 404);
});

test('the verification answer never reaches a public page', async () => {
  const { database, agent } = fresh();
  const a = agent();
  await signIn(a, database, 'finder@saiuniversity.edu.in');
  const res = await postFound(a, { verification_answer: 'TOP-SECRET-ANSWER' });
  const ref = res.headers.location.split('/')[2].split('?')[0];

  for (const url of ['/', '/browse', `/items/${ref}`]) {
    const page = await agent().get(url).expect(200);
    assert.equal(page.text.includes('TOP-SECRET-ANSWER'), false, `${url} leaked the answer`);
  }
});

test('staff screens redirect anonymous visitors and refuse students', async () => {
  const { database, agent } = fresh();

  const anon = await agent().get('/staff/desk');
  assert.equal(anon.status, 302);
  assert.match(anon.headers.location, /^\/auth\/signin/);

  const student = agent();
  await signIn(student, database, 'student@saiuniversity.edu.in');
  const denied = await student.get('/staff/desk');
  assert.equal(denied.status, 403);
  assert.equal(denied.text.includes('Open claims'), false);
});

test('the published retention page matches the retention constants', async () => {
  const { agent } = fresh();
  const page = await agent().get('/legal/retention').expect(200);
  for (const value of [retention.listingDays, retention.expiredGraceDays, retention.photoAfterRecoveryDays, retention.unclaimedItemDays]) {
    assert.ok(page.text.includes(String(value)), `retention page is missing ${value}`);
  }
});

test('nothing public imports the staff-only module', () => {
  const files = [
    'src/routes/public.js',
    'src/routes/claims.js',
    'src/routes/report.js',
    'src/routes/media.js',
    'src/routes/auth.js',
    'src/public-item.js',
  ];
  for (const file of files) {
    const source = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
    assert.equal(
      /require\(\s*['"]\.\.?\/.*private-item['"]\s*\)/.test(source),
      false,
      `${file} must not require private-item`,
    );
  }
});

test('the handover code is shown once and only to the claimant', async () => {
  const { database, agent } = fresh();
  const finder = agent();
  await signIn(finder, database, 'finder@saiuniversity.edu.in');
  const created = await postFound(finder);
  const ref = created.headers.location.split('/')[2].split('?')[0];

  const claimant = agent();
  await signIn(claimant, database, 'owner@saiuniversity.edu.in');
  const itemPage = await claimant.get(`/items/${ref}`).expect(200);
  const claimRes = await claimant
    .post(`/items/${ref}/claim`)
    .type('form')
    .send({
      _csrf: csrfFrom(itemPage.text),
      answer: 'Aarav’s AirPods',
      consent: 'on',
    });
  assert.equal(claimRes.status, 302);
  const claimRef = claimRes.headers.location.split('/')[2];

  const itemId = database.get('SELECT id FROM items WHERE ref_code = ?', [ref]).id;
  database.run(
    "UPDATE claims SET status = 'approved', handover_code = 'ABC123', decided_at = ? WHERE ref_code = ?",
    [new Date().toISOString(), claimRef],
  );
  database.run("UPDATE items SET status = 'claim_approved' WHERE id = ?", [itemId]);

  const first = await claimant.get(`/claims/${claimRef}`).expect(200);
  assert.equal((first.text.match(/ABC123/g) || []).length, 1, 'code must appear exactly once');

  const second = await claimant.get(`/claims/${claimRef}`).expect(200);
  assert.equal(second.text.includes('ABC123'), false, 'code must not be shown again');

  const stranger = agent();
  await signIn(stranger, database, 'stranger@saiuniversity.edu.in');
  const denied = await stranger.get(`/claims/${claimRef}`);
  assert.equal(denied.status, 404);
});

test('an unverified route does not reveal whether an email exists', async () => {
  const { database, agent } = fresh();
  const a = agent();
  const res = await a.post('/auth/signin').type('form').send({ email: 'nobody@saiuniversity.edu.in', next: '/' });
  assert.equal(res.status, 302);
  assert.match(res.headers.location, /^\/auth\/verify/);
  const row = database.get('SELECT dev_code FROM otp_codes WHERE email = ?', ['nobody@saiuniversity.edu.in']);
  assert.ok(row && row.dev_code, 'a code row is created without needing an account');
});
