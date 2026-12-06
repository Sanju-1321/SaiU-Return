import test from 'node:test';
import assert from 'node:assert/strict';
import { toPublicItem, PUBLIC_ITEM_FIELDS, FORBIDDEN_KEY, type ItemRow } from '../lib/public-item';

const row: ItemRow = {
  id: 'x', ref_code: 'LF-2026-0001', type: 'found', status: 'available',
  title: 'Black earbuds', category: 'electronics', zone: 'Central Library — 2nd floor',
  spot: 'North windows', event_date: '2026-12-01', public_description: 'Matte black earbuds.',
  verification_question: 'What is the case name?', verification_answer: 'SECRET-ANSWER',
  private_notes: 'PRIVATE-NOTE', sensitive_hidden_photo: false,
  custody_label: 'Main Security Desk', reporter_id: 'user-1',
  reporter_contact: 'someone@saiuniversity.edu.in', alerts_opt_in: false,
  created_at: '2026-12-01T10:00:00Z', expires_at: '2027-01-30T10:00:00Z', recovered_at: null,
};

test('the public projection lists its fields by hand', () => {
  const item = toPublicItem(row, [{ id: 'p1', alt_text: 'Black earbuds in a case' }]);
  assert.deepEqual(Object.keys(item).sort(), [...PUBLIC_ITEM_FIELDS].sort());
  for (const key of Object.keys(item)) {
    assert.equal(FORBIDDEN_KEY.test(key), false, `public key ${key} looks private`);
  }
});

test('no private value survives serialisation', () => {
  const json = JSON.stringify(toPublicItem(row, [{ id: 'p1', alt_text: 'alt' }]));
  assert.equal(json.includes('SECRET-ANSWER'), false);
  assert.equal(json.includes('PRIVATE-NOTE'), false);
  assert.equal(json.includes('@'), false);
  assert.equal(json.includes('user-1'), false);
});

test('a sensitive item carries no photo anywhere', () => {
  const item = toPublicItem({ ...row, sensitive_hidden_photo: true }, [
    { id: 'p1', alt_text: 'a photo' },
    { id: 'p2', alt_text: 'another' },
  ]);
  assert.deepEqual(item.photoIds, []);
  assert.deepEqual(item.photoAlts, []);
  assert.equal(item.verificationQuestion, 'What is the case name?', 'the question stays public');
});
