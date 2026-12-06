import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';

type DbModule = typeof import('../lib/db');
type PublicModule = typeof import('../lib/public-item');

let db: DbModule;
let pub: PublicModule;

before(async () => {
  process.env.PGLITE_DIR = 'memory';
  delete process.env.DATABASE_URL;

  db = await import('../lib/db');
  pub = await import('../lib/public-item');

  const root = process.cwd();
  await db.exec(readFileSync(path.join(root, 'supabase/schema.sql'), 'utf8'));
  await db.exec(readFileSync(path.join(root, 'supabase/seed.sql'), 'utf8'));
});

test('the seed loads and the board is searchable', async () => {
  const total = await db.one<{ n: string }>('select count(*)::int as n from items');
  assert.equal(Number(total?.n), 24);

  const result = await pub.browse({ q: 'airpods', type: '', category: '', zone: '', from: '', to: '', sort: 'match', page: 1 });
  assert.ok(result.items.length >= 1, 'synonym search finds the earbuds by a word in the description');
  assert.ok(result.items.every((i) => ['available', 'claim_pending', 'claim_approved'].includes(i.status)));
});

test('quarantined and expired items are hidden from the public board', async () => {
  const result = await pub.browse({ q: '', type: '', category: '', zone: '', from: '', to: '', sort: 'newest', page: 1 });
  const titles = result.items.map((i) => i.title);
  assert.equal(titles.some((t) => t.includes('ID card')), false);
  assert.equal(titles.some((t) => t.includes('Umbrella')), false);
});

test('a public item carries no private fields', async () => {
  const item = await pub.getPublicItem('LF-2026-0005');
  assert.ok(item);
  const json = JSON.stringify(item);
  assert.equal(json.includes('B-14'), false, 'the verification answer must not be in the public item');
  assert.equal(json.includes('@'), false);
  assert.equal(item.verificationQuestion, 'What number is on the tag?');
});

test('the reference sequence stays ahead of seeded rows', async () => {
  const row = await db.one<{ id: string; ref_code: string }>(
    `insert into items (ref_code, type, status, title, category, zone, event_date, public_description, custody_label)
     values ('LF-' || extract(year from now())::int || '-' || lpad(nextval('item_ref_seq')::text, 4, '0'),
             'found','available','Sequence test item','other','Main Gate', current_date,
             'A test item created by the suite.','Main Security Desk')
     returning id, ref_code`,
  );
  assert.match(row!.ref_code, /^LF-\d{4}-\d{3,}$/);
  assert.ok(Number(row!.ref_code.split('-')[2]) >= 100);
});

test('viewer state knows who may claim', async () => {
  const owner = '11111111-1111-1111-1111-111111111101';
  const stranger = '11111111-1111-1111-1111-111111111103';

  const own = await pub.viewerState('LF-2026-0005', owner);
  assert.equal(own.isOwn, true);
  assert.equal(own.canClaim, false);

  const claimable = await pub.viewerState('LF-2026-0006', stranger);
  assert.equal(claimable.canClaim, true);

  const anonymous = await pub.viewerState('LF-2026-0006', null);
  assert.equal(anonymous.canClaim, false);
});

test('a claim already under review blocks a second one', async () => {
  const claimant = '11111111-1111-1111-1111-111111111102';
  const state = await pub.viewerState('LF-2026-0004', claimant);
  assert.equal(state.existingClaim?.status, 'submitted');
  assert.equal(state.canClaim, false);
});

test('the sensitive item has no photo rows reachable', async () => {
  const row = await db.one<{ sensitive_hidden_photo: boolean }>(
    "select sensitive_hidden_photo from items where ref_code = 'LF-2026-0016'",
  );
  assert.equal(row?.sensitive_hidden_photo, true);
  const raw = await db.one('select * from items where ref_code = $1', ['LF-2026-0016']);
  const item = pub.toPublicItem(raw as any, [{ id: 'x', alt_text: 'should not appear' }]);
  assert.deepEqual(item.photoIds, []);
});

test('events stay aggregate: a PII prop is refused', async () => {
  const { emit } = await import('../lib/events');
  await assert.rejects(() => emit('test_event', { props: { email: 'a@b.c' } }), /personal data/);
  await emit('test_event', { props: { resultCount: 3 } });
  const count = await db.q("select count(*)::int as n from events where name = 'test_event'");
  assert.equal(Number((count[0] as any).n), 1);
});
