import test from 'node:test';
import assert from 'node:assert/strict';
import { retention, RETENTION_ROWS } from '../lib/retention';

test('every retention constant appears on the published page', () => {
  const page = RETENTION_ROWS.map((r) => `${r.label} ${r.value}`).join(' ');
  for (const value of [retention.listingDays, retention.expiredGraceDays, retention.photoAfterRecoveryDays, retention.unclaimedItemDays, retention.sessionDays, retention.eventDays, retention.unmatchedLostReportDays]) {
    assert.ok(page.includes(String(value)), `retention page is missing ${value}`);
  }
});

test('retention windows are ordered sensibly', () => {
  assert.ok(retention.expiredGraceDays < retention.listingDays);
  assert.ok(retention.otpMinutes < 60);
  assert.ok(retention.photoAfterRecoveryDays <= retention.unclaimedItemDays);
});
