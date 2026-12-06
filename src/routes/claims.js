'use strict';

const express = require('express');
const auth = require('../auth');
const { getPublicItem, viewerState } = require('../public-item');
const { validateClaim } = require('../validate');
const { EVENTS, emit } = require('../events');
const { claimRef } = require('../codes');
const { nowIso } = require('../db');

function claimByRef(database, ref) {
  return database.get(
    `SELECT c.*, i.ref_code AS item_ref, i.title AS item_title, i.status AS item_status,
            i.verification_question, u.email AS claimant_email, u.name AS claimant_name
       FROM claims c
       JOIN items i ON i.id = c.item_id
       JOIN users u ON u.id = c.claimant_id
      WHERE c.ref_code = ?`,
    [ref],
  ) || null;
}

function timelineFor(claim) {
  const order = ['submitted', 'under_review', 'approved', 'handover_confirmed'];
  const current = order.indexOf(claim.status);
  const rejected = claim.status === 'rejected';
  return [
    {
      key: 'submitted',
      label: 'Claim submitted',
      at: claim.created_at,
      state: 'done',
      text: 'We have your answer. Keep the claim reference handy.',
    },
    {
      key: 'review',
      label: 'Checked at the desk',
      at: claim.decided_at,
      state: current >= 1 || rejected ? 'done' : 'current',
      text: 'Security desk staff compare your answer with the item.',
    },
    {
      key: 'decision',
      label: rejected ? 'Not approved' : 'Approved',
      at: claim.decided_at,
      state: rejected ? 'done' : current >= 2 ? 'done' : 'todo',
      text: rejected
        ? 'This claim was not approved. You can start a new claim if you have more proof.'
        : 'Bring your student ID to the desk. The handover code appears on this page.',
    },
    {
      key: 'handover',
      label: 'Handed over',
      at: claim.recovered_at,
      state: claim.status === 'handover_confirmed' ? 'done' : current >= 2 && !rejected ? 'current' : 'todo',
      text: 'Show the code at the desk. Staff confirm the handover and the item is marked recovered.',
    },
  ];
}

module.exports = (database) => {
  const router = express.Router();

  /* ------------------------------------------------------ start a claim */

  router.post('/items/:ref/claim', auth.requireUser, (req, res, next) => {
    const item = getPublicItem(database, req.params.ref);
    if (!item) return next();
    if (!auth.validCsrf(req)) {
      return res.status(403).render('error', {
        title: 'That form expired',
        status: 403,
        message: 'Reload the item page and submit the claim again.',
      });
    }

    const state = viewerState(database, item.refCode, req.user.id);
    const renderWithError = (claimErrors, claimValues, status = 422) => res.status(status).render('item', {
      title: `${item.title} — SaiU Return`,
      item,
      state,
      posted: false,
      claimErrors,
      claimValues,
    });

    if (!state.canClaim) {
      const message = state.isOwn
        ? 'This is your own listing, so you cannot claim it.'
        : state.existingClaim
          ? 'You already have a claim on this item. Follow it from your claims page.'
          : 'This item is not open for claims right now.';
      return renderWithError({ form: message }, req.body);
    }

    const { values, errors, ok } = validateClaim(req.body);
    if (!ok) return renderWithError(errors, values);

    const row = database.get('SELECT id FROM items WHERE ref_code = ?', [item.refCode]);
    const ref = claimRef(database);
    const createdAt = nowIso();
    database.run(
      `INSERT INTO claims (ref_code, item_id, claimant_id, answer, extra_proof, status, created_at)
       VALUES (?, ?, ?, ?, ?, 'submitted', ?)`,
      [ref, row.id, req.user.id, values.answer, values.extra_proof || null, createdAt],
    );
    database.run("UPDATE items SET status = 'claim_pending' WHERE id = ? AND status = 'available'", [row.id]);

    const claimRow = database.get('SELECT id FROM claims WHERE ref_code = ?', [ref]);
    emit(database, EVENTS.claimSubmitted, {
      itemId: row.id,
      claimId: claimRow.id,
      actorId: req.user.id,
      props: { hasExtraProof: Boolean(values.extra_proof) },
    });

    return res.redirect(`/claims/${ref}`);
  });

  /* ------------------------------------------------------ claim statuses */

  router.get('/claims', auth.requireUser, (req, res) => {
    const claims = database.all(
      `SELECT c.*, i.ref_code AS item_ref, i.title AS item_title
         FROM claims c JOIN items i ON i.id = c.item_id
        WHERE c.claimant_id = ?
        ORDER BY c.created_at DESC`,
      [req.user.id],
    );
    res.render('claims', { title: 'Your claims — SaiU Return', claims });
  });

  router.get('/claims/:ref', auth.requireUser, (req, res, next) => {
    const claim = claimByRef(database, req.params.ref);
    if (!claim) return next();
    if (claim.claimant_id !== req.user.id && req.user.role !== 'staff') return next();

    let handoverCode = null;
    if (claim.status === 'approved' && claim.handover_code && !claim.handover_code_seen_at) {
      handoverCode = claim.handover_code;
      database.run('UPDATE claims SET handover_code_seen_at = ? WHERE id = ?', [nowIso(), claim.id]);
    }

    return res.render('claim', {
      title: `${claim.ref_code} — SaiU Return`,
      claim,
      item: getPublicItem(database, claim.item_ref),
      steps: timelineFor(claim),
      handoverCode,
      codeAlreadyShown: Boolean(claim.handover_code_seen_at),
      canWithdraw: ['submitted', 'under_review'].includes(claim.status),
    });
  });

  router.post('/claims/:ref/withdraw', auth.requireUser, (req, res, next) => {
    const claim = claimByRef(database, req.params.ref);
    if (!claim || claim.claimant_id !== req.user.id) return next();
    if (!auth.validCsrf(req)) return res.status(403).send('That form expired. Reload and try again.');

    if (['submitted', 'under_review'].includes(claim.status)) {
      database.run("UPDATE claims SET status = 'withdrawn', decided_at = ? WHERE id = ?", [nowIso(), claim.id]);
      const others = database.get(
        "SELECT COUNT(*) AS n FROM claims WHERE item_id = ? AND status IN ('submitted','under_review','approved')",
        [claim.item_id],
      );
      if (!others || others.n === 0) {
        database.run("UPDATE items SET status = 'available' WHERE id = ? AND status = 'claim_pending'", [claim.item_id]);
      }
    }
    return res.redirect(`/claims/${claim.ref_code}`);
  });

  return router;
};
