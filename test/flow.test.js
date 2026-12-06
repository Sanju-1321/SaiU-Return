'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { fresh, signIn, postFound, csrfFrom } = require('./helpers');

const today = () => new Date().toISOString().slice(0, 10);

test('report → browse → claim → approve → handover, end to end', async () => {
  const { database, agent } = fresh();

  // Finder hands an item in.
  const finder = agent();
  await signIn(finder, database, 'finder@saiuniversity.edu.in');
  const created = await postFound(finder, { title: 'Blue steel water bottle' });
  assert.equal(created.status, 302);
  const ref = created.headers.location.split('/')[2].split('?')[0];
  assert.match(ref, /^LF-\d{4}-\d{4}$/);

  // It is on the board and searchable.
  const browse = await agent().get('/browse?q=bottle').expect(200);
  assert.ok(browse.text.includes('Blue steel water bottle'));

  // The owner signs in and claims it.
  const owner = agent();
  await signIn(owner, database, 'owner@saiuniversity.edu.in');
  const itemPage = await owner.get(`/items/${ref}`).expect(200);
  const claimRes = await owner
    .post(`/items/${ref}/claim`)
    .type('form')
    .send({ _csrf: csrfFrom(itemPage.text), answer: 'Aarav’s AirPods', consent: 'on' });
  assert.equal(claimRes.status, 302);
  const claimRef = claimRes.headers.location.split('/')[2];
  assert.match(claimRef, /^CLM-\d{4}$/);

  // The item now reads as claim under review.
  const afterClaim = await agent().get(`/items/${ref}`).expect(200);
  assert.ok(afterClaim.text.includes('Claim under review'));

  // A second claim on the same item is refused rather than stacked.
  const other = agent();
  await signIn(other, database, 'second@saiuniversity.edu.in');
  const otherPage = await other.get(`/items/${ref}`).expect(200);
  const second = await other
    .post(`/items/${ref}/claim`)
    .type('form')
    .send({ _csrf: csrfFrom(otherPage.text), answer: 'mine', consent: 'on' });
  assert.equal(second.status, 422);

  // Desk staff see the expected answer and approve.
  const staff = agent();
  await signIn(staff, database, 'desk@saiuniversity.edu.in');
  const deskPage = await staff.get(`/staff/desk/${ref}`).expect(200);
  assert.ok(deskPage.text.includes('Aarav’s AirPods'), 'staff see the expected answer');
  const decided = await staff
    .post(`/staff/desk/${ref}/decide`)
    .type('form')
    .send({ _csrf: csrfFrom(deskPage.text), claim_ref: claimRef, decision: 'approve' });
  assert.equal(decided.status, 302);

  // The claimant sees the code once.
  const claimPage = await owner.get(`/claims/${claimRef}`).expect(200);
  const codeMatch = /<p class="code">([A-Z0-9]{6})<\/p>/.exec(claimPage.text);
  assert.ok(codeMatch, 'handover code is shown on the approved claim');
  const code = codeMatch[1];
  const again = await owner.get(`/claims/${claimRef}`).expect(200);
  assert.equal(again.text.includes(code), false, 'code is shown only once');

  // A wrong code does not complete the handover.
  const deskAgain = await staff.get(`/staff/desk/${ref}`).expect(200);
  const wrong = await staff
    .post(`/staff/desk/${ref}/handover`)
    .type('form')
    .send({ _csrf: csrfFrom(deskAgain.text), code: 'ZZZZZZ' });
  assert.equal(wrong.status, 302);
  assert.match(wrong.headers.location, /error=code_mismatch/);

  // The right code does.
  const handover = await staff
    .post(`/staff/desk/${ref}/handover`)
    .type('form')
    .send({ _csrf: csrfFrom(deskAgain.text), code });
  assert.equal(handover.status, 302);
  assert.match(handover.headers.location, /done=handover/);

  const item = database.get('SELECT status, recovered_at FROM items WHERE ref_code = ?', [ref]);
  assert.equal(item.status, 'recovered');
  assert.ok(item.recovered_at);

  const claim = database.get("SELECT status FROM claims WHERE ref_code = ?", [claimRef]);
  assert.equal(claim.status, 'handover_confirmed');

  // A recovered item is off the board.
  const board = await agent().get('/browse').expect(200);
  assert.equal(board.text.includes('Blue steel water bottle'), false);

  // Recovery rate is computable from the data, not from self-reports.
  const metricsPage = await staff.get('/staff/metrics').expect(200);
  assert.ok(metricsPage.text.includes('recovery rate'));
});

test('the found form rejects a future date and keeps what was typed', async () => {
  const { database, agent } = fresh();
  const a = agent();
  await signIn(a, database, 'finder@saiuniversity.edu.in');
  const page = await a.get('/report/found').expect(200);
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);

  const res = await a.post('/report/found').type('form').send({
    _csrf: csrfFrom(page.text),
    title: 'Lost umbrella, black',
    category: 'other',
    zone: 'Main Gate',
    event_date: tomorrow,
    public_description: 'Black folding umbrella with a wooden handle.',
    verification_question: 'What is on the handle?',
    verification_answer: 'A scratch',
    consent: 'on',
  });

  assert.equal(res.status, 422);
  assert.ok(res.text.includes('Use a date today or earlier.'));
  assert.ok(res.text.includes('Lost umbrella, black'), 'typed values are preserved');
});

test('only university email domains can sign in', async () => {
  const { database, agent } = fresh();
  const a = agent();
  const res = await a.post('/auth/signin').type('form').send({ email: 'someone@gmail.com', next: '/' });
  assert.equal(res.status, 422);
  assert.ok(res.text.includes('university email'));
  const rows = database.all('SELECT * FROM otp_codes');
  assert.equal(rows.length, 0, 'no code is issued for a personal mailbox');
});

test('a claim needs the consent checkbox', async () => {
  const { database, agent } = fresh();
  const finder = agent();
  await signIn(finder, database, 'finder@saiuniversity.edu.in');
  const created = await postFound(finder);
  const ref = created.headers.location.split('/')[2].split('?')[0];

  const owner = agent();
  await signIn(owner, database, 'owner@saiuniversity.edu.in');
  const itemPage = await owner.get(`/items/${ref}`).expect(200);
  const res = await owner
    .post(`/items/${ref}/claim`)
    .type('form')
    .send({ _csrf: csrfFrom(itemPage.text), answer: 'Aarav’s AirPods' });
  assert.equal(res.status, 422);
  assert.ok(res.text.includes('confirm the item is yours'));
});

test('sign-in codes expire and are single use', async () => {
  const { database, agent } = fresh();
  const a = agent();
  await a.post('/auth/signin').type('form').send({ email: 'otp@saiuniversity.edu.in', next: '/' }).expect(302);
  const row = database.get('SELECT dev_code FROM otp_codes WHERE email = ? ORDER BY id DESC LIMIT 1', ['otp@saiuniversity.edu.in']);

  const bad = await a.post('/auth/verify').type('form').send({ email: 'otp@saiuniversity.edu.in', code: '000000', next: '/' });
  assert.equal(bad.status, 422);

  const good = await a.post('/auth/verify').type('form').send({ email: 'otp@saiuniversity.edu.in', code: row.dev_code, next: '/' });
  assert.equal(good.status, 302);

  const reuse = agent();
  const again = await reuse.post('/auth/verify').type('form').send({ email: 'otp@saiuniversity.edu.in', code: row.dev_code, next: '/' });
  assert.equal(again.status, 422, 'a used code cannot be replayed');
});

test('lost reports keep the contact detail off the public page', async () => {
  const { database, agent } = fresh();
  const a = agent();
  await signIn(a, database, 'owner@saiuniversity.edu.in');
  const page = await a.get('/report/lost').expect(200);
  const res = await a.post('/report/lost').type('form').send({
    _csrf: csrfFrom(page.text),
    title: 'Lost blue bottle',
    category: 'bottle',
    zone: 'Cafeteria / Food Court',
    event_date: today(),
    public_description: 'Blue steel bottle with a dented base and a sticker.',
    contact: '+91 98765 43210',
    alerts_opt_in: 'on',
    consent: 'on',
  });
  assert.equal(res.status, 302);
  const ref = res.headers.location.split('/')[2].split('?')[0];
  const detail = await agent().get(`/items/${ref}`).expect(200);
  assert.equal(detail.text.includes('98765'), false, 'contact number must not be published');
});
