'use strict';

const path = require('node:path');
const express = require('express');
const cookieParser = require('cookie-parser');

const config = require('./config');
const auth = require('./auth');
const version = require('./version');
const { fmtDate, fmtDateTime } = require('./format');
const {
  copy, CATEGORIES, ZONES, STATUS_LABEL, CLAIM_STATUS_LABEL, REASON_CODES,
} = require('./copy');

function createApp(database) {
  const app = express();
  app.disable('x-powered-by');
  app.set('view engine', 'ejs');
  app.set('views', path.join(__dirname, '..', 'views'));
  app.set('trust proxy', 1);

  app.use(express.urlencoded({ extended: false, limit: '200kb' }));
  app.use(cookieParser());
  app.use(
    '/static',
    express.static(path.join(__dirname, '..', 'public'), {
      maxAge: config.isProd ? '7d' : 0,
      etag: true,
    }),
  );
  app.use(auth.middleware(database));

  app.use((req, res, next) => {
    res.locals.copy = copy;
    res.locals.categories = CATEGORIES;
    res.locals.zones = ZONES;
    res.locals.statusLabel = STATUS_LABEL;
    res.locals.claimStatusLabel = CLAIM_STATUS_LABEL;
    res.locals.reasonCodes = REASON_CODES;
    res.locals.deskName = config.deskName;
    res.locals.currentPath = req.path;
    res.locals.version = version;
    res.locals.fmtDate = fmtDate;
    res.locals.fmtDateTime = fmtDateTime;
    res.locals.errors = {};
    res.locals.values = {};
    res.locals.title = copy.productName;
    next();
  });

  app.use('/', require('./routes/public')(database));
  app.use('/auth', require('./routes/auth')(database));
  app.use('/report', require('./routes/report')(database));
  app.use('/', require('./routes/claims')(database));
  app.use('/staff', require('./routes/staff')(database));
  app.use('/media', require('./routes/media')(database));

  app.use((req, res) => {
    res.status(404).render('error', {
      title: 'Page not found',
      status: 404,
      message: 'That page does not exist. The board is on the home page.',
    });
  });

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    console.error('[error]', req.method, req.originalUrl, err && err.stack ? err.stack : err);
    res.status(500).render('error', {
      title: 'Something went wrong',
      status: 500,
      message: 'The page could not be loaded. Try again in a moment — nothing you entered has been lost.',
    });
  });

  return app;
}

module.exports = { createApp };
