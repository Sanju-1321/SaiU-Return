import test from 'node:test';
import assert from 'node:assert/strict';
import { describeUrlProblem } from '../lib/db';

const HOST = 'aws-0-ap-south-1.pooler.supabase.com:6543';
const REF = 'postgres.eyuedurzdrgnyjzukulj';

test('a correct pooler string passes', () => {
  assert.equal(
    describeUrlProblem(`postgresql://${REF}:S3cretPass@${HOST}/postgres?sslmode=require`),
    null,
  );
  assert.equal(
    describeUrlProblem(`postgresql://${REF}:p%40ss%23word@${HOST}/postgres?sslmode=require`),
    null,
    'percent-encoded password characters are fine',
  );
});

test('the placeholder is named, not just rejected', () => {
  const problem = describeUrlProblem(`postgresql://${REF}:[YOUR-DATABASE-PASSWORD]@${HOST}/postgres`);
  assert.match(problem ?? '', /placeholder/);
});

test('a raw @ in the password is caught', () => {
  const problem = describeUrlProblem(`postgresql://${REF}:p@ss@${HOST}/postgres`);
  assert.match(problem ?? '', /%40/);
});

test('a raw # is caught', () => {
  const problem = describeUrlProblem(`postgresql://${REF}:se#cret@${HOST}/postgres`);
  assert.match(problem ?? '', /%23/);
});

test('quotes are caught, a trailing newline is tolerated', () => {
  assert.match(describeUrlProblem(`"postgresql://${REF}:x@${HOST}/postgres"`) ?? '', /quote/);
  // A trailing newline from copy-paste is harmless: it is trimmed, not rejected.
  assert.equal(describeUrlProblem(`postgresql://${REF}:x@${HOST}/postgres\n`), null);
  // A space inside the string is not harmless.
  assert.match(describeUrlProblem(`postgresql://${REF}:x y@${HOST}/postgres`) ?? '', /space|line break/);
});

test('a missing scheme is caught', () => {
  assert.match(describeUrlProblem(`${REF}:x@${HOST}/postgres`) ?? '', /postgresql:\/\//);
});

test('an empty password or username is caught', () => {
  assert.match(describeUrlProblem(`postgresql://${REF}:@${HOST}/postgres`) ?? '', /password part is empty/);
  assert.match(describeUrlProblem(`postgresql://:x@${HOST}/postgres`) ?? '', /username part is empty/);
});

test('invalid percent-encoding is caught', () => {
  assert.match(describeUrlProblem(`postgresql://${REF}:pa%zzss@${HOST}/postgres`) ?? '', /percent-encoding/);
});
