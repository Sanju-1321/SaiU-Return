'use strict';

const express = require('express');
const fs = require('node:fs');
const path = require('node:path');
const multer = require('multer');

const config = require('../config');
const auth = require('../auth');
const { nowIso, addDays } = require('../db');
const { itemRef } = require('../codes');
const { sanitizePhoto } = require('../sanitize-photo');
const { validateFound, validateLost, today } = require('../validate');
const { EVENTS, emit } = require('../events');
const retention = require('../retention');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
});

function uploadMiddleware(req, res, next) {
  upload.single('photo')(req, res, (err) => {
    if (err) {
      req.uploadError = err.code === 'LIMIT_FILE_SIZE'
        ? 'That photo is larger than 5 MB. Take a smaller one, or hand the item in without a photo.'
        : 'That file could not be read. Use a JPEG, PNG or WebP photo under 5 MB.';
    }
    next();
  });
}

module.exports = (database) => {
  const router = express.Router();

  /* ------------------------------------------------------- found (finder) */

  router.get('/found', auth.requireUser, (req, res) => {
    res.render('report-found', {
      title: 'I found something — SaiU Return',
      values: {},
      errors: {},
      today: today(),
      posted: false,
    });
  });

  router.post('/found', auth.requireUser, uploadMiddleware, (req, res) => {
    if (!auth.validCsrf(req)) return res.status(403).send('That form expired. Reload the page and try again.');
    const { values, errors, ok } = validateFound(req.body);
    if (req.uploadError) errors.photo = req.uploadError;

    let cleaned = null;
    if (req.file && !req.uploadError) {
      try {
        cleaned = sanitizePhoto(req.file.buffer, req.file.mimetype);
      } catch (err) {
        errors.photo = err.message === 'UNSUPPORTED_TYPE'
          ? 'Use a JPEG, PNG or WebP photo.'
          : 'That photo could not be read. Try another one, or hand the item in without a photo.';
      }
    }

    if (!ok || Object.keys(errors).length > 0) {
      return res.status(422).render('report-found', {
        title: 'I found something — SaiU Return',
        values,
        errors,
        today: today(),
        posted: false,
      });
    }

    const ref = itemRef(database);
    const createdAt = nowIso();
    database.run(
      `INSERT INTO items (ref_code, type, status, title, category, zone, spot, event_date,
                          public_description, verification_question, verification_answer,
                          private_notes, sensitive_hidden_photo, custody_label, reporter_id,
                          reporter_contact, alerts_opt_in, created_at, expires_at)
       VALUES (?, 'found', 'available', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
      [
        ref,
        values.title,
        values.category,
        values.zone,
        values.spot || null,
        values.event_date,
        values.public_description,
        values.verification_question,
        values.verification_answer, // private: staff only
        values.private_notes || null,
        values.sensitive ? 1 : 0,
        config.deskName,
        req.user.id,
        req.user.email,
        createdAt,
        addDays(createdAt, retention.listingDays),
      ],
    );

    const itemRow = database.get('SELECT id FROM items WHERE ref_code = ?', [ref]);
    if (cleaned) {
      const fileName = `${ref.toLowerCase()}-1.${cleaned.extension}`;
      fs.mkdirSync(path.resolve(config.uploadDir), { recursive: true });
      fs.writeFileSync(path.join(path.resolve(config.uploadDir), fileName), cleaned.buffer);
      database.run(
        'INSERT INTO item_photos (item_id, file_name, alt_text, created_at) VALUES (?, ?, ?, ?)',
        [itemRow.id, fileName, `Photo of ${values.title}`, createdAt],
      );
    }

    emit(database, EVENTS.itemReportedFound, {
      itemId: itemRow.id,
      actorId: req.user.id,
      props: { category: values.category, zone: values.zone, hasPhoto: Boolean(cleaned) },
    });

    return res.redirect(`/items/${ref}?posted=1`);
  });

  /* --------------------------------------------------------- lost (owner) */

  router.get('/lost', auth.requireUser, (req, res) => {
    res.render('report-lost', {
      title: 'I lost something — SaiU Return',
      values: {},
      errors: {},
      today: today(),
    });
  });

  router.post('/lost', auth.requireUser, (req, res) => {
    if (!auth.validCsrf(req)) return res.status(403).send('That form expired. Reload the page and try again.');
    const { values, errors, ok } = validateLost(req.body);
    if (!ok) {
      return res.status(422).render('report-lost', {
        title: 'I lost something — SaiU Return',
        values,
        errors,
        today: today(),
      });
    }

    const ref = itemRef(database);
    const createdAt = nowIso();
    database.run(
      `INSERT INTO items (ref_code, type, status, title, category, zone, spot, event_date,
                          public_description, verification_question, verification_answer,
                          private_notes, sensitive_hidden_photo, custody_label, reporter_id,
                          reporter_contact, alerts_opt_in, created_at, expires_at)
       VALUES (?, 'lost', 'available', ?, ?, ?, NULL, ?, ?, NULL, NULL, NULL, 0, ?, ?, ?, ?, ?, ?)`,
      [
        ref,
        values.title,
        values.category,
        values.zone,
        values.event_date,
        values.public_description,
        'Reported lost — not held at a desk',
        req.user.id,
        values.contact || req.user.email, // private
        values.alerts_opt_in ? 1 : 0,
        createdAt,
        addDays(createdAt, retention.listingDays),
      ],
    );
    const itemRow = database.get('SELECT id FROM items WHERE ref_code = ?', [ref]);
    emit(database, EVENTS.itemReportedLost, {
      itemId: itemRow.id,
      actorId: req.user.id,
      props: { category: values.category, zone: values.zone, alertsOptIn: values.alerts_opt_in },
    });

    return res.redirect(`/items/${ref}?posted=1`);
  });

  return router;
};
