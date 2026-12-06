'use strict';

/**
 * The public projection — the single place a database row becomes something a
 * browser may see. Every field is listed by hand and nothing is spread, so a
 * column added next month is private until someone deliberately exposes it.
 *
 * Do not import private-item.js from here, or from anything this file is used by.
 */

const FORBIDDEN_KEYS = /answer|phone|email|serial|bin|notes|contact|token|hash/i;

const PUBLIC_FIELDS = [
  'refCode',
  'type',
  'status',
  'title',
  'category',
  'zoneLabel',
  'spot',
  'eventDate',
  'publicDescription',
  'custodyLabel',
  'photoUrls',
  'photoAlts',
  'verificationQuestion',
  'createdAt',
];

/** @typedef {import('./db').db} Database */

function photosFor(database, itemId) {
  return database
    .all('SELECT file_name, alt_text FROM item_photos WHERE item_id = ? ORDER BY id', [itemId])
    .map((p) => ({ url: `/media/${p.file_name}`, alt: p.alt_text }));
}

/**
 * @param {object} row items row
 * @param {Array<{url: string, alt: string}>} photos sanitised, public-safe photos
 * @returns {object} public item DTO
 */
function toPublicItem(row, photos = []) {
  return {
    refCode: row.ref_code,
    type: row.type,
    status: row.status,
    title: row.title,
    category: row.category,
    zoneLabel: row.zone,
    spot: row.spot || undefined,
    eventDate: row.event_date,
    publicDescription: row.public_description,
    custodyLabel: row.custody_label,
    // A sensitive item shows no photo anywhere, including cards and share previews.
    photoUrls: row.sensitive_hidden_photo ? [] : photos.map((p) => p.url),
    photoAlts: row.sensitive_hidden_photo ? [] : photos.map((p) => p.alt),
    verificationQuestion: row.verification_question || undefined,
    createdAt: row.created_at,
  };
}

/** Load one public item by reference code, or null. */
function getPublicItem(database, refCode) {
  const row = database.get('SELECT * FROM items WHERE ref_code = ?', [refCode]);
  if (!row) return null;
  const photos = row.sensitive_hidden_photo ? [] : photosFor(database, row.id);
  return toPublicItem(row, photos);
}

/**
 * What the *viewer* may do with an item. Returns booleans and the viewer's own
 * claim only — never the reporter's identity, contact or notes.
 */
function viewerState(database, refCode, userId) {
  const row = database.get('SELECT id, status, reporter_id FROM items WHERE ref_code = ?', [refCode]);
  if (!row) return { canClaim: false, isOwn: false, existingClaim: null, status: null };
  const isOwn = Boolean(userId) && row.reporter_id === userId;
  const existingClaim = userId
    ? database.get(
        `SELECT ref_code, status FROM claims
          WHERE item_id = ? AND claimant_id = ?
            AND status IN ('submitted','under_review','approved','handover_confirmed')
          ORDER BY id DESC LIMIT 1`,
        [row.id, userId],
      ) || null
    : null;
  return {
    canClaim: Boolean(userId) && !isOwn && row.status === 'available' && !existingClaim,
    isOwn,
    existingClaim,
    status: row.status,
  };
}

module.exports = { toPublicItem, getPublicItem, viewerState, PUBLIC_FIELDS, FORBIDDEN_KEYS };
