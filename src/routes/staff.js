'use strict';

const express = require('express');
const auth = require('../auth');
const { getPrivateItem, itemWithPhotos, claimsForItem } = require('../private-item');
const { randomCode } = require('../codes');
const { nowIso } = require('../db');
const { EVENTS, emit } = require('../events');
const { metrics } = require('../metrics');
const { REASON_CODES } = require('../copy');

function audit(database, { actorId, action, target, detail = '' }) {
  database.run(
    'INSERT INTO audit_log (actor_id, action, target, detail, created_at) VALUES (?, ?, ?, ?, ?)',
    [actorId || null, action, target, detail, nowIso()],
  );
}

const normaliseCode = (code) => String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

module.exports = (database) => {
  const router = express.Router();
  router.use(auth.requireStaff);

  router.get('/desk', (req, res) => {
    const openClaims = database.all(
      `SELECT c.ref_code, c.created_at, c.status, i.ref_code AS item_ref, i.title AS item_title, i.zone
         FROM claims c JOIN items i ON i.id = c.item_id
        WHERE c.status IN ('submitted','under_review')
        ORDER BY c.created_at ASC LIMIT 25`,
    );
    const counts = {
      available: database.get("SELECT COUNT(*) n FROM items WHERE status = 'available'").n,
      pending: database.get("SELECT COUNT(*) n FROM items WHERE status = 'claim_pending'").n,
      approved: database.get("SELECT COUNT(*) n FROM items WHERE status = 'claim_approved'").n,
    };
    res.render('staff-desk', { title: 'Desk — SaiU Return', openClaims, counts });
  });

  router.get('/desk/:ref', (req, res, next) => {
    const item = itemWithPhotos(database, req.params.ref);
    if (!item) return next();
    const claims = claimsForItem(database, item.id);
    const approvedClaim = claims.find((c) => c.status === 'approved') || null;
    res.render('staff-item', {
      title: `${item.ref_code} — Desk — SaiU Return`,
      item,
      claims,
      approvedClaim,
      done: String(req.query.done || ''),
      error: String(req.query.error || ''),
      reasonCodes: REASON_CODES,
    });
  });

  router.post('/desk/:ref/decide', (req, res, next) => {
    if (!auth.validCsrf(req)) return res.status(403).send('That form expired. Reload the desk screen.');
    const item = getPrivateItem(database, req.params.ref);
    if (!item) return next();

    const claim = database.get('SELECT * FROM claims WHERE ref_code = ? AND item_id = ?', [
      String(req.body.claim_ref || ''),
      item.id,
    ]);
    if (!claim) return res.redirect(`/staff/desk/${item.ref_code}?error=claim_not_found`);
    if (!['submitted', 'under_review'].includes(claim.status)) {
      return res.redirect(`/staff/desk/${item.ref_code}?error=claim_closed`);
    }

    const decision = String(req.body.decision || '');
    if (decision === 'approve') {
      const code = randomCode(6);
      database.run(
        "UPDATE claims SET status = 'approved', decided_at = ?, decided_by = ?, handover_code = ? WHERE id = ?",
        [nowIso(), req.user.id, code, claim.id],
      );
      // Every other open claim on this item is closed with a reason, so nobody
      // is left waiting on an item that has already gone.
      database.run(
        `UPDATE claims SET status = 'rejected', decided_at = ?, decided_by = ?, reason_code = 'already_claimed'
          WHERE item_id = ? AND id != ? AND status IN ('submitted','under_review')`,
        [nowIso(), req.user.id, item.id, claim.id],
      );
      database.run("UPDATE items SET status = 'claim_approved' WHERE id = ?", [item.id]);
      emit(database, EVENTS.claimDecided, {
        itemId: item.id,
        claimId: claim.id,
        actorId: req.user.id,
        props: { decision: 'approved' },
      });
      audit(database, {
        actorId: req.user.id,
        action: 'claim_approved',
        target: `${item.ref_code}/${claim.ref_code}`,
        detail: 'handover code issued',
      });
      return res.redirect(`/staff/desk/${item.ref_code}?done=approved`);
    }

    if (decision === 'reject') {
      const reason = Object.keys(REASON_CODES).includes(req.body.reason) ? req.body.reason : 'insufficient_proof';
      database.run(
        "UPDATE claims SET status = 'rejected', decided_at = ?, decided_by = ?, reason_code = ? WHERE id = ?",
        [nowIso(), req.user.id, reason, claim.id],
      );
      const others = database.get(
        "SELECT COUNT(*) n FROM claims WHERE item_id = ? AND status IN ('submitted','under_review','approved')",
        [item.id],
      );
      if (!others || others.n === 0) {
        database.run("UPDATE items SET status = 'available' WHERE id = ? AND status = 'claim_pending'", [item.id]);
      }
      emit(database, EVENTS.claimDecided, {
        itemId: item.id,
        claimId: claim.id,
        actorId: req.user.id,
        props: { decision: 'rejected', reason },
      });
      audit(database, {
        actorId: req.user.id,
        action: 'claim_rejected',
        target: `${item.ref_code}/${claim.ref_code}`,
        detail: reason,
      });
      return res.redirect(`/staff/desk/${item.ref_code}?done=rejected`);
    }

    return res.redirect(`/staff/desk/${item.ref_code}?error=bad_decision`);
  });

  router.post('/desk/:ref/handover', (req, res, next) => {
    if (!auth.validCsrf(req)) return res.status(403).send('That form expired. Reload the desk screen.');
    const item = getPrivateItem(database, req.params.ref);
    if (!item) return next();

    const claim = database.get(
      "SELECT * FROM claims WHERE item_id = ? AND status = 'approved' ORDER BY id DESC LIMIT 1",
      [item.id],
    );
    if (!claim) return res.redirect(`/staff/desk/${item.ref_code}?error=no_approved_claim`);

    if (normaliseCode(req.body.code) !== claim.handover_code) {
      audit(database, {
        actorId: req.user.id,
        action: 'handover_code_mismatch',
        target: `${item.ref_code}/${claim.ref_code}`,
      });
      return res.redirect(`/staff/desk/${item.ref_code}?error=code_mismatch`);
    }

    const at = nowIso();
    database.run("UPDATE claims SET status = 'handover_confirmed', recovered_at = ? WHERE id = ?", [at, claim.id]);
    database.run("UPDATE items SET status = 'recovered', recovered_at = ? WHERE id = ?", [at, item.id]);
    emit(database, EVENTS.handoverConfirmed, {
      itemId: item.id,
      claimId: claim.id,
      actorId: req.user.id,
    });
    audit(database, {
      actorId: req.user.id,
      action: 'handover_confirmed',
      target: `${item.ref_code}/${claim.ref_code}`,
    });
    return res.redirect(`/staff/desk/${item.ref_code}?done=handover`);
  });

  router.get('/metrics', (req, res) => {
    res.render('staff-metrics', { title: 'Recovery metrics — SaiU Return', m: metrics(database) });
  });

  return router;
};
