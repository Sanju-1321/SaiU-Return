'use strict';

const express = require('express');
const { getPublicItem, viewerState } = require('../public-item');
const { expand } = require('../search');
const { EVENTS, emit } = require('../events');
const retention = require('../retention');
const { CATEGORIES, ZONES } = require('../copy');

const PAGE_SIZE = 12;
const PUBLIC_STATUSES = "('available','claim_pending','claim_approved')";

function one(value) {
  return Array.isArray(value) ? value[0] : value;
}

function buildFilters(query) {
  return {
    q: String(one(query.q) || '').slice(0, 80),
    type: ['lost', 'found'].includes(one(query.type)) ? one(query.type) : '',
    category: CATEGORIES.some((c) => c.value === one(query.category)) ? one(query.category) : '',
    zone: ZONES.includes(one(query.zone)) ? one(query.zone) : '',
    from: /^\d{4}-\d{2}-\d{2}$/.test(one(query.from) || '') ? one(query.from) : '',
    to: /^\d{4}-\d{2}-\d{2}$/.test(one(query.to) || '') ? one(query.to) : '',
    sort: one(query.sort) === 'newest' ? 'newest' : 'match',
    page: Math.max(1, Math.min(200, Number(one(query.page) || 1) || 1)),
  };
}

function whereClause(filters) {
  const where = [`status IN ${PUBLIC_STATUSES}`];
  const params = [];
  if (filters.type) { where.push('type = ?'); params.push(filters.type); }
  if (filters.category) { where.push('category = ?'); params.push(filters.category); }
  if (filters.zone) { where.push('zone = ?'); params.push(filters.zone); }
  if (filters.from) { where.push('event_date >= ?'); params.push(filters.from); }
  if (filters.to) { where.push('event_date <= ?'); params.push(filters.to); }

  for (const group of expand(filters.q)) {
    const clause = group
      .map(() => "(LOWER(title) LIKE ? OR LOWER(public_description) LIKE ? OR LOWER(category) LIKE ? OR LOWER(zone) LIKE ? OR LOWER(COALESCE(spot,'')) LIKE ?)")
      .join(' OR ');
    where.push(`(${clause})`);
    for (const term of group) {
      const like = `%${term.toLowerCase()}%`;
      params.push(like, like, like, like, like);
    }
  }
  return { sql: where.join(' AND '), params };
}

module.exports = (database) => {
  const router = express.Router();

  router.get('/', (req, res) => {
    const recent = database.all(
      `SELECT * FROM items WHERE status IN ${PUBLIC_STATUSES} ORDER BY created_at DESC LIMIT 6`,
    );
    const items = recent.map((row) => getPublicItem(database, row.ref_code));
    const recovered = database.get(
      "SELECT COUNT(*) AS n FROM items WHERE type = 'found' AND recovered_at IS NOT NULL",
    );
    res.render('index', {
      title: 'SaiU Return — lost and found at Sai University',
      items,
      recoveredCount: recovered ? recovered.n : 0,
      posted: req.query.posted === '1',
    });
  });

  router.get('/browse', (req, res) => {
    const filters = buildFilters(req.query);
    const { sql, params } = whereClause(filters);
    const totalRow = database.get(`SELECT COUNT(*) AS n FROM items WHERE ${sql}`, params);
    const total = totalRow ? totalRow.n : 0;
    const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    const page = Math.min(filters.page, pages);
    const rows = database.all(
      `SELECT * FROM items WHERE ${sql} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
      [...params, PAGE_SIZE, (page - 1) * PAGE_SIZE],
    );
    const items = rows.map((row) => getPublicItem(database, row.ref_code));

    // Aggregate only: the raw string a person typed is never stored, because
    // people type their phone number into search boxes.
    emit(database, EVENTS.searchPerformed, {
      props: { resultCount: total, filterCount: Object.values(filters).filter((v) => v && v !== 1 && v !== 'match').length },
    });

    res.render('browse', {
      title: filters.q ? `Search: ${filters.q} — SaiU Return` : 'Browse — SaiU Return',
      items,
      filters,
      total,
      page,
      pages,
      hasFilters: Boolean(filters.q || filters.type || filters.category || filters.zone || filters.from || filters.to),
    });
  });

  router.get('/items/:ref', (req, res, next) => {
    const item = getPublicItem(database, req.params.ref);
    if (!item || item.status === 'pending_moderation' || item.status === 'quarantined') return next();

    const row = database.get('SELECT id FROM items WHERE ref_code = ?', [item.refCode]);
    const state = viewerState(database, item.refCode, req.user ? req.user.id : null);
    emit(database, EVENTS.itemViewed, { itemId: row ? row.id : null, actorId: req.user ? req.user.id : null });
    return res.render('item', {
      title: `${item.title} — SaiU Return`,
      item,
      state,
      posted: req.query.posted === '1',
      claimErrors: {},
      claimValues: {},
    });
  });

  router.get('/legal/privacy', (req, res) => {
    res.render('privacy', { title: 'Privacy notice — SaiU Return', retention });
  });

  router.get('/legal/retention', (req, res) => {
    res.render('retention', { title: 'Retention — SaiU Return', retention });
  });

  router.get('/healthz', (req, res) => {
    const row = database.get('SELECT COUNT(*) AS n FROM items');
    res.json({ ok: true, items: row ? row.n : 0, version: require('../version').version });
  });

  return router;
};
