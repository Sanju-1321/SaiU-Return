'use strict';

const { nowIso } = require('./db');

/**
 * Server-side events only. Nothing here may carry a person's contact details,
 * a search string or a verification answer — the whole point of the funnel is
 * that you can compute recovery rate without holding anything sensitive.
 */
const EVENTS = Object.freeze({
  itemReportedFound: 'item_reported_found',
  itemReportedLost: 'item_reported_lost',
  searchPerformed: 'search_performed',
  itemViewed: 'item_viewed',
  claimSubmitted: 'claim_submitted',
  claimDecided: 'claim_decided',
  handoverConfirmed: 'handover_confirmed',
  itemExpired: 'item_expired',
  otpRequested: 'otp_requested',
  listingFlagged: 'listing_flagged',
});

const PII_KEY = /email|phone|contact|answer|address|name|serial|token/i;

function assertClean(props) {
  for (const key of Object.keys(props || {})) {
    if (PII_KEY.test(key)) {
      throw new Error(`event prop "${key}" looks like personal data; events must stay aggregate`);
    }
  }
}

function emit(database, name, { itemId = null, claimId = null, actorId = null, props = {} } = {}) {
  assertClean(props);
  database.run(
    'INSERT INTO events (name, item_id, claim_id, actor_id, props, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    [name, itemId, claimId, actorId, JSON.stringify(props), nowIso()],
  );
}

function count(database, name, sinceIso) {
  const row = database.get(
    'SELECT COUNT(*) AS n FROM events WHERE name = ? AND created_at >= ?',
    [name, sinceIso],
  );
  return row ? row.n : 0;
}

module.exports = { EVENTS, emit, count };
