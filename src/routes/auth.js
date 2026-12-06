'use strict';

const express = require('express');
const config = require('../config');
const auth = require('../auth');

function safeNext(value) {
  const next = String(value || '/');
  // Only same-site paths: an open redirect on a sign-in screen is a phishing tool.
  return next.startsWith('/') && !next.startsWith('//') ? next : '/';
}

module.exports = (database) => {
  const router = express.Router();

  router.get('/signin', (req, res) => {
    res.render('signin', {
      title: 'Sign in — SaiU Return',
      email: String(req.query.email || ''),
      next: safeNext(req.query.next),
      error: null,
      domains: config.allowedEmailDomains,
    });
  });

  router.post('/signin', async (req, res) => {
    const email = String(req.body.email || '');
    const next = safeNext(req.body.next);
    const result = await auth.requestOtp(database, { email, ip: req.ip });
    if (!result.ok) {
      return res.status(422).render('signin', {
        title: 'Sign in — SaiU Return',
        email,
        next,
        error: result.error,
        domains: config.allowedEmailDomains,
      });
    }
    return res.redirect(`/auth/verify?email=${encodeURIComponent(result.email)}&next=${encodeURIComponent(next)}`);
  });

  router.get('/verify', (req, res) => {
    const email = String(req.query.email || '');
    let devCode = null;
    if (config.devOtp && email) {
      const row = database.get(
        'SELECT dev_code FROM otp_codes WHERE email = ? AND consumed_at IS NULL ORDER BY id DESC LIMIT 1',
        [email],
      );
      devCode = row ? row.dev_code : null;
    }
    res.render('verify', {
      title: 'Enter your code — SaiU Return',
      email,
      next: safeNext(req.query.next),
      error: null,
      devCode,
      minutes: config.otpMinutes,
    });
  });

  router.post('/verify', (req, res) => {
    const email = String(req.body.email || '');
    const next = safeNext(req.body.next);
    const result = auth.verifyOtp(database, { email, code: req.body.code });
    if (!result.ok) {
      let devCode = null;
      if (config.devOtp) {
        const row = database.get(
          'SELECT dev_code FROM otp_codes WHERE email = ? AND consumed_at IS NULL ORDER BY id DESC LIMIT 1',
          [email],
        );
        devCode = row ? row.dev_code : null;
      }
      return res.status(422).render('verify', {
        title: 'Enter your code — SaiU Return',
        email,
        next,
        error: result.error,
        devCode,
        minutes: config.otpMinutes,
      });
    }
    const session = auth.createSession(database, result.user.id);
    auth.setCookie(res, session.token);
    return res.redirect(next);
  });

  router.post('/signout', (req, res) => {
    if (auth.validCsrf(req)) auth.destroySession(database, req.sessionToken);
    auth.clearCookie(res);
    res.redirect('/');
  });

  return router;
};
