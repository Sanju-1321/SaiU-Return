/**
 * Retention constants. The /legal/retention page prints these numbers and
 * /api/cron/retention enforces them; tests assert the two agree.
 */
export const retention = {
  listingDays: 60,
  expiredGraceDays: 14,
  photoAfterRecoveryDays: 30,
  unclaimedItemDays: 90,
  otpMinutes: 10,
  sessionDays: 14,
  eventDays: 365,
  unmatchedLostReportDays: 90,
} as const;

export const RETENTION_ROWS: { label: string; value: string }[] = [
  { label: 'A listing (found or lost)', value: `${retention.listingDays} days, then it expires` },
  { label: 'An expired listing', value: `${retention.expiredGraceDays} more days with its expired state, then it is removed` },
  { label: 'Photos after a confirmed handover', value: `Deleted after ${retention.photoAfterRecoveryDays} days; the claim record stays` },
  { label: 'Unclaimed items at the desk', value: `Handed to the institution after ${retention.unclaimedItemDays} days` },
  { label: 'Sign-in codes', value: `${retention.otpMinutes} minutes, single use` },
  { label: 'Sign-in sessions', value: `${retention.sessionDays} days, or until you sign out` },
  { label: 'Aggregate events', value: `${retention.eventDays} days — counts only, no personal data` },
  { label: 'Lost reports that never matched', value: `${retention.unmatchedLostReportDays} days, then deleted` },
];
