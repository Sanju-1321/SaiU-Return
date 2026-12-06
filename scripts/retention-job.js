'use strict';

/**
 * The deletion job the published retention page promises. Run it daily:
 *
 *   0 3 * * *  cd /srv/saiu-return && npm run retention
 */

const fs = require('node:fs');
const path = require('node:path');
const config = require('../src/config');
const { db, nowIso } = require('../src/db');
const retention = require('../src/retention');
const { EVENTS, emit } = require('../src/events');

const database = db();
const now = Date.now();
const iso = (ms) => new Date(ms).toISOString();
const cut = (days) => iso(now - days * 86400000);

const summary = { expired: 0, hidden: 0, photosDeleted: 0, deleted: 0, lostReportsDeleted: 0, sessions: 0, codes: 0, events: 0 };

// 1. Live listings past their window expire.
const toExpire = database.all(
  "SELECT id, ref_code FROM items WHERE status IN ('available','claim_pending') AND expires_at < ?",
  [nowIso()],
);
for (const row of toExpire) {
  database.run("UPDATE items SET status = 'expired' WHERE id = ?", [row.id]);
  emit(database, EVENTS.itemExpired, { itemId: row.id, props: {} });
  summary.expired += 1;
}

// 2. Expired listings leave the board after the grace period.
const toDelete = database.all(
  "SELECT id FROM items WHERE status = 'expired' AND expires_at < ?",
  [cut(retention.expiredGraceDays)],
);
for (const row of toDelete) {
  const photos = database.all('SELECT file_name FROM item_photos WHERE item_id = ?', [row.id]);
  for (const p of photos) {
    try { fs.unlinkSync(path.join(path.resolve(config.uploadDir), p.file_name)); } catch { /* already gone */ }
  }
  database.run('DELETE FROM items WHERE id = ?', [row.id]);
  summary.deleted += 1;
}

// 3. Photos of recovered items go, the claim record stays.
const photoRows = database.all(
  `SELECT p.id, p.file_name FROM item_photos p JOIN items i ON i.id = p.item_id
    WHERE i.recovered_at IS NOT NULL AND i.recovered_at < ?`,
  [cut(retention.photoAfterRecoveryDays)],
);
for (const p of photoRows) {
  try { fs.unlinkSync(path.join(path.resolve(config.uploadDir), p.file_name)); } catch { /* already gone */ }
  database.run('DELETE FROM item_photos WHERE id = ?', [p.id]);
  summary.photosDeleted += 1;
}

// 4. Lost reports that never matched are deleted.
const lostRows = database.all(
  "SELECT id FROM items WHERE type = 'lost' AND status = 'available' AND created_at < ?",
  [cut(retention.unmatchedLostReportDays)],
);
for (const row of lostRows) {
  database.run('DELETE FROM items WHERE id = ?', [row.id]);
  summary.lostReportsDeleted += 1;
}

// 5. Sessions, codes and aggregate events.
summary.sessions = database.run('DELETE FROM sessions WHERE expires_at < ?', [nowIso()]).changes;
summary.codes = database.run('DELETE FROM otp_codes WHERE created_at < ?', [cut(1)]).changes;
summary.events = database.run('DELETE FROM events WHERE created_at < ?', [cut(retention.eventDays)]).changes;

console.log('Retention run', nowIso(), summary);
database.close();
