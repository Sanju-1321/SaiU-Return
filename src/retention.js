'use strict';

/**
 * Retention constants. The published /legal/retention page reads these numbers,
 * and scripts/retention-job.js enforces them. A test asserts the page and this
 * file agree — if you change one without the other, the build fails.
 */
const retention = {
  // How long a listing stays live and searchable before it expires.
  listingDays: 60,
  // How long an expired listing stays visible with its "expired" state.
  expiredGraceDays: 14,
  // After a confirmed handover, claim records keep the proof, but the photo goes.
  photoAfterRecoveryDays: 30,
  // Unclaimed items held at the desk are handed to the institution after this.
  unclaimedItemDays: 90,
  // Sign-in codes and sessions.
  otpMinutes: 10,
  sessionDays: 14,
  // Server-side event rows carry no personal data; kept for one academic year.
  eventDays: 365,
  // Lost reports that were never matched.
  unmatchedLostReportDays: 90,
};

module.exports = retention;
