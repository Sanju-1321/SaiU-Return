'use strict';

const { EVENTS } = require('./events');

function scalar(database, sql, params = []) {
  const row = database.get(sql, params);
  return row ? row.n : 0;
}

function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * Recovery rate is the only number that matters: items with a confirmed
 * handover divided by items handed in, inside a fixed window. Everything else
 * here exists to explain why that number is what it is.
 */
function metrics(database, windowDays = 60) {
  const since = new Date(Date.now() - windowDays * 86400000).toISOString();

  const handedIn = scalar(database, "SELECT COUNT(*) n FROM items WHERE type = 'found' AND created_at >= ?", [since]);
  const recoveredRows = database.all(
    "SELECT created_at, recovered_at FROM items WHERE type = 'found' AND recovered_at IS NOT NULL AND created_at >= ?",
    [since],
  );
  const daysToRecovery = recoveredRows.map(
    (r) => (Date.parse(r.recovered_at) - Date.parse(r.created_at)) / 86400000,
  );

  const lostReports = scalar(database, "SELECT COUNT(*) n FROM items WHERE type = 'lost' AND created_at >= ?", [since]);
  const claims = scalar(database, 'SELECT COUNT(*) n FROM claims WHERE created_at >= ?', [since]);
  const approved = scalar(
    database,
    "SELECT COUNT(*) n FROM claims WHERE status IN ('approved','handover_confirmed') AND created_at >= ?",
    [since],
  );
  const rejected = scalar(database, "SELECT COUNT(*) n FROM claims WHERE status = 'rejected' AND created_at >= ?", [since]);
  const openClaims = scalar(database, "SELECT COUNT(*) n FROM claims WHERE status IN ('submitted','under_review')");

  return {
    windowDays,
    since,
    handedIn,
    recovered: recoveredRows.length,
    recoveryRate: handedIn ? recoveredRows.length / handedIn : null,
    medianDays: median(daysToRecovery),
    lostReports,
    claims,
    approved,
    rejected,
    openClaims,
    handovers: scalar(
      database,
      "SELECT COUNT(*) n FROM claims WHERE status = 'handover_confirmed' AND recovered_at >= ?",
      [since],
    ),
    available: scalar(database, "SELECT COUNT(*) n FROM items WHERE status = 'available'"),
    claimPending: scalar(database, "SELECT COUNT(*) n FROM items WHERE status = 'claim_pending'"),
    expired: scalar(database, "SELECT COUNT(*) n FROM items WHERE status = 'expired'"),
    totalItems: scalar(database, 'SELECT COUNT(*) n FROM items'),
    searches: scalar(database, 'SELECT COUNT(*) n FROM events WHERE name = ? AND created_at >= ?', [
      EVENTS.searchPerformed,
      since,
    ]),
    // A funnel you cannot read is a liability: these four numbers say where
    // recovery is lost — few hand-ins, no claims, claims rejected, or approved
    // claims never collected.
    funnel: [
      { label: 'Items handed in', value: handedIn },
      { label: 'Claims started', value: claims },
      { label: 'Claims approved', value: approved },
      { label: 'Handovers confirmed', value: scalar(database, 'SELECT COUNT(*) n FROM claims WHERE status = ? AND recovered_at >= ?', ['handover_confirmed', since]) },
    ],
  };
}

module.exports = { metrics, median };
