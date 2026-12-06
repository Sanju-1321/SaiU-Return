import test from 'node:test';
import assert from 'node:assert/strict';
import { safeNext } from '../lib/action-state';

test('a normal same-site path is kept', () => {
  assert.equal(safeNext('/browse'), '/browse');
  assert.equal(safeNext('/items/LF-2026-0001?posted=1'), '/items/LF-2026-0001?posted=1');
});

test('absolute URLs are refused', () => {
  for (const bad of ['https://evil.com', '//evil.com', 'http:/evil.com', 'javascript:alert(1)', 'data:text/html,x']) {
    assert.equal(safeNext(bad), '/', `${bad} must not be used as a redirect`);
  }
});

test('the backslash trick is refused', () => {
  // Browsers treat /\evil.com as //evil.com, so a single leading slash is not enough.
  assert.equal(safeNext('/\\evil.com'), '/');
  assert.equal(safeNext('/\tevil.com'), '/');
});

test('empty, null and absurd input falls back to the home page', () => {
  assert.equal(safeNext(undefined), '/');
  assert.equal(safeNext(''), '/');
  assert.equal(safeNext(`/${'a'.repeat(600)}`), '/');
});
