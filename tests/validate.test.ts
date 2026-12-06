import test from 'node:test';
import assert from 'node:assert/strict';
import { validateFound, validateLost, validateClaim, todayIso } from '../lib/validate';

const tomorrow = () => new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);

const goodFound = () => ({
  title: 'Black earbuds',
  category: 'electronics',
  zone: 'Central Library — 2nd floor',
  spot: 'North windows',
  event_date: todayIso(),
  public_description: 'Matte black earbuds in an open case with a sticker.',
  verification_question: 'What is the Bluetooth name of the case?',
  verification_answer: 'Aarav’s AirPods',
  consent: 'on',
});

test('a complete found report passes', () => {
  const result = validateFound(goodFound());
  assert.equal(result.ok, true, JSON.stringify(result.errors));
});

test('a future date is rejected', () => {
  const result = validateFound({ ...goodFound(), event_date: tomorrow() });
  assert.equal(result.ok, false);
  assert.match(result.errors.event_date, /today or earlier/);
});

test('missing consent blocks the report', () => {
  const { consent, ...withoutConsent } = goodFound();
  const result = validateFound(withoutConsent);
  assert.equal(result.ok, false);
  assert.ok(result.errors.consent);
});

test('an unknown category or zone is rejected', () => {
  const result = validateFound({ ...goodFound(), category: 'spaceship', zone: 'Mars' });
  assert.equal(result.ok, false);
  assert.ok(result.errors.category);
  assert.ok(result.errors.zone);
});

test('a too-short description is rejected with guidance', () => {
  const result = validateFound({ ...goodFound(), public_description: 'thing' });
  assert.equal(result.ok, false);
  assert.ok(result.errors.public_description);
});

test('lost reports accept an empty contact', () => {
  const result = validateLost({
    title: 'Lost bottle', category: 'bottle', zone: 'Cafeteria / Food Court',
    event_date: todayIso(), public_description: 'Blue steel bottle with a dented base.',
    contact: '', consent: 'on',
  });
  assert.equal(result.ok, true);
});

test('a claim needs an answer and the consent box', () => {
  assert.equal(validateClaim({ answer: 'Aarav’s AirPods', consent: 'on' }).ok, true);
  assert.equal(validateClaim({ answer: '', consent: 'on' }).ok, false);
  assert.equal(validateClaim({ answer: 'something', consent: '' }).ok, false);
});
