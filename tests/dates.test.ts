import test from 'node:test';
import assert from 'node:assert/strict';
import { fmtDate, fmtDateTime, todayIso } from '../lib/format';

test('a date-only value is not shifted by a timezone', () => {
  assert.equal(fmtDate('2026-12-06'), '06/12/2026');
});

test('timestamps are shown in IST', () => {
  // 2026-12-06T20:30:00Z is 07/12/2026, 02:00 IST.
  assert.equal(fmtDateTime('2026-12-06T20:30:00.000Z'), '07/12/2026, 02:00 IST');
  assert.equal(fmtDateTime('2026-12-06T09:05:00.000Z'), '06/12/2026, 14:35 IST');
});

test("today is India's calendar date, not UTC", () => {
  const ist = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
  assert.equal(todayIso(), ist);
});

test('bad input does not throw', () => {
  assert.equal(fmtDate('not-a-date'), '');
  assert.equal(fmtDateTime(undefined), '');
});
