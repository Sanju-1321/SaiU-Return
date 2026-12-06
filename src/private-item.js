'use strict';

/**
 * Staff-only reads. Everything in here may include the verification answer,
 * reporter contact and internal notes.
 *
 * GUARDRAIL: nothing under src/routes/public.js, src/routes/claims.js or the
 * public views may require this module. test/guardrails.test.js enforces it.
 */

function getPrivateItem(database, refCode) {
  return database.get('SELECT * FROM items WHERE ref_code = ?', [refCode]) || null;
}

function claimsForItem(database, itemId) {
  return database.all(
    `SELECT c.*, u.email AS claimant_email, u.name AS claimant_name
       FROM claims c JOIN users u ON u.id = c.claimant_id
      WHERE c.item_id = ?
      ORDER BY CASE c.status WHEN 'submitted' THEN 0 WHEN 'under_review' THEN 1 ELSE 2 END,
               c.created_at`,
    [itemId],
  );
}

function itemWithPhotos(database, refCode) {
  const row = getPrivateItem(database, refCode);
  if (!row) return null;
  row.photos = database.all('SELECT * FROM item_photos WHERE item_id = ? ORDER BY id', [row.id]);
  return row;
}

module.exports = { getPrivateItem, claimsForItem, itemWithPhotos };
