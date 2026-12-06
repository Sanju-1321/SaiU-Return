import test from 'node:test';
import assert from 'node:assert/strict';
import { domainAllowed, isAllowedEmail, parseDomains, domainOf } from '../lib/domains';

const LIST = ['saiuniversity.edu.in', '*.saiuniversity.edu.in'];

test('the bare domain is accepted', () => {
  assert.equal(domainAllowed('saiuniversity.edu.in', LIST), true);
  assert.equal(isAllowedEmail('aarav.menon@saiuniversity.edu.in', LIST), true);
});

test('school subdomains are accepted through the wildcard', () => {
  for (const school of ['scds', 'sol', 'sob', 'soe', 'soms']) {
    assert.equal(
      isAllowedEmail(`student@${school}.saiuniversity.edu.in`, LIST),
      true,
      `${school}.saiuniversity.edu.in should be allowed`,
    );
  }
  assert.equal(isAllowedEmail('a@b.scds.saiuniversity.edu.in', LIST), true, 'deeper subdomains too');
});

test('lookalike domains are still refused', () => {
  for (const bad of [
    'someone@gmail.com',
    'someone@saiuniversity.edu.in.evil.com',
    'someone@notsaiuniversity.edu.in',
    'someone@saiuniversity.co',
    'someone@saiuniversity.edu.in.evil.com',
    'someone@saiuniversityedu.in',
  ]) {
    assert.equal(isAllowedEmail(bad, LIST), false, `${bad} must be refused`);
  }
});

test('a wildcard does not match the bare domain', () => {
  assert.equal(domainAllowed('saiuniversity.edu.in', ['*.saiuniversity.edu.in']), false);
});

test('a bare entry does not match subdomains', () => {
  assert.equal(domainAllowed('scds.saiuniversity.edu.in', ['saiuniversity.edu.in']), false);
});

test('a pasted trailing space is trimmed, not rejected', () => {
  assert.equal(isAllowedEmail('someone@saiuniversity.edu.in ', LIST), true);
});

test('case and stray whitespace are handled', () => {
  assert.equal(isAllowedEmail('  Student@SCDS.SaiUniversity.EDU.IN ', LIST), true);
  assert.equal(domainOf('A@B.SAIUNIVERSITY.EDU.IN'), 'b.saiuniversity.edu.in');
});

test('an empty list allows nobody', () => {
  assert.equal(isAllowedEmail('a@saiuniversity.edu.in', []), false);
  assert.equal(domainAllowed('', LIST), false);
  assert.equal(domainAllowed('anything', ['']), false);
});

test('the env list parses with spaces and empty entries', () => {
  assert.deepEqual(parseDomains(' a.com , ,b.com,'), ['a.com', 'b.com']);
  assert.deepEqual(parseDomains(undefined), []);
});

test('common paste mistakes are normalised away', () => {
  // People paste "@saiuniversity.edu.in", "*.SaiUniversity.edu.in." or a quoted value.
  assert.deepEqual(parseDomains('@saiuniversity.edu.in'), ['saiuniversity.edu.in']);
  assert.deepEqual(parseDomains('"*.SaiUniversity.EDU.IN"'), ['*.saiuniversity.edu.in']);
  assert.deepEqual(parseDomains('saiuniversity.edu.in.'), ['saiuniversity.edu.in']);
});
