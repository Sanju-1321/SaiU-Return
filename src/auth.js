'use strict';

const crypto = require('node:crypto');
const config = require('./config');
const mailer = require('./mailer');
const { nowIso, addDays } = require('./db');
const { EVENTS, emit } = require('./events');

const COOKIE = 'sid';
const sha256 = (v) => crypto.createHash('sha256').update(String(v)).digest('hex');

function normaliseEmail(email) {
  return String(email || '').trim().toLowerCase();
}

function domainOf(email) {
  const at = email.lastIndexOf('@');
  return at < 0 ? '' : email.slice(at + 1);
}

function isAllowedEmail(email) {
  const domain = domainOf(normaliseEmail(email));
  return domain !== '' && config.allowedEmailDomains.includes(domain);
}

function isStaffEmail(email) {
  return config.staffEmails.includes(normaliseEmail(email));
}

function findUser(database, email) {
  return database.get('SELECT * FROM users WHERE email = ?', [normaliseEmail(email)]) || null;
}

function findOrCreateUser(database, email) {
  const clean = normaliseEmail(email);
  const existing = findUser(database, clean);
  if (existing) return existing;
  const role = isStaffEmail(clean) ? 'staff' : 'student';
  database.run(
    'INSERT INTO users (email, name, role, created_at) VALUES (?, ?, ?, ?)',
    [clean, '', role, nowIso()],
  );
  return findUser(database, clean);
}

function setDisplayName(database, userId, name) {
  const clean = String(name || '').trim().slice(0, 80);
  if (clean) database.run('UPDATE users SET name = ? WHERE id = ?', [clean, userId]);
}

/* ---------------------------------------------------------------- sign-in */

function recentCount(database, column, value, minutes = 60) {
  const since = new Date(Date.now() - minutes * 60000).toISOString();
  const row = database.get(
    `SELECT COUNT(*) AS n FROM otp_codes WHERE ${column} = ? AND created_at >= ?`,
    [value, since],
  );
  return row ? row.n : 0;
}

/**
 * Issue a sign-in code. Only allowlisted university domains get one; anything
 * else is refused before a row is written, so the board never holds a personal
 * mailbox address.
 */
async function requestOtp(database, { email, ip }) {
  const clean = normaliseEmail(email);
  if (!isAllowedEmail(clean)) {
    return {
      ok: false,
      error: `Use your university email address (${config.allowedEmailDomains.map((d) => `@${d}`).join(' or ')}).`,
    };
  }
  if (recentCount(database, 'email', clean) >= config.otpPerEmailPerHour) {
    return { ok: false, error: 'Too many codes requested for this address. Try again in an hour.' };
  }
  if (ip && recentCount(database, 'ip', ip) >= config.otpPerIpPerHour) {
    return { ok: false, error: 'Too many codes requested from this network. Try again in an hour.' };
  }

  const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
  const expiresAt = new Date(Date.now() + config.otpMinutes * 60000).toISOString();
  database.run(
    'INSERT INTO otp_codes (email, code_hash, dev_code, expires_at, ip, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    [clean, sha256(`${clean}:${code}`), config.devOtp ? code : null, expiresAt, ip || null, nowIso()],
  );
  emit(database, EVENTS.otpRequested, { props: { domain: domainOf(clean) } });

  try {
    await mailer.send({ to: clean, ...mailer.signInCode(code, config.otpMinutes) });
  } catch (err) {
    console.error('[mail] delivery failed:', err.message);
    return { ok: false, error: 'We could not send the code. Try again in a minute.' };
  }
  return { ok: true, email: clean, devCode: config.devOtp ? code : null };
}

function verifyOtp(database, { email, code }) {
  const clean = normaliseEmail(email);
  const row = database.get(
    `SELECT * FROM otp_codes
      WHERE email = ? AND consumed_at IS NULL
      ORDER BY id DESC LIMIT 1`,
    [clean],
  );
  if (!row) return { ok: false, error: 'Ask for a new code.' };
  if (row.expires_at < nowIso()) return { ok: false, error: 'That code has expired. Ask for a new one.' };
  if (row.attempts >= config.otpMaxAttempts) {
    return { ok: false, error: 'Too many wrong attempts. Ask for a new code.' };
  }
  database.run('UPDATE otp_codes SET attempts = attempts + 1 WHERE id = ?', [row.id]);
  if (sha256(`${clean}:${String(code || '').trim()}`) !== row.code_hash) {
    return { ok: false, error: 'That code does not match. Check the six digits and try again.' };
  }
  database.run('UPDATE otp_codes SET consumed_at = ? WHERE email = ? AND consumed_at IS NULL', [nowIso(), clean]);
  const user = findOrCreateUser(database, clean);
  if (user.suspended_at) {
    return { ok: false, error: 'This account is suspended. Contact the security desk.' };
  }
  database.run('UPDATE users SET verified_at = COALESCE(verified_at, ?) WHERE id = ?', [nowIso(), user.id]);
  return { ok: true, user };
}

/* --------------------------------------------------------------- sessions */

function createSession(database, userId) {
  const token = crypto.randomBytes(32).toString('base64url');
  const csrf = crypto.randomBytes(24).toString('base64url');
  const expiresAt = addDays(nowIso(), config.sessionDays);
  database.run(
    'INSERT INTO sessions (token_hash, csrf, user_id, created_at, expires_at) VALUES (?, ?, ?, ?, ?)',
    [sha256(token), csrf, userId, nowIso(), expiresAt],
  );
  return { token, csrf, expiresAt };
}

function loadSession(database, token) {
  if (!token) return null;
  const row = database.get(
    `SELECT s.*, u.email, u.name, u.role, u.suspended_at
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = ?`,
    [sha256(token)],
  );
  if (!row) return null;
  if (row.expires_at < nowIso() || row.suspended_at) {
    database.run('DELETE FROM sessions WHERE id = ?', [row.id]);
    return null;
  }
  return {
    session: { id: row.id, csrf: row.csrf, expiresAt: row.expires_at },
    user: { id: row.user_id, email: row.email, name: row.name, role: row.role },
  };
}

function destroySession(database, token) {
  if (token) database.run('DELETE FROM sessions WHERE token_hash = ?', [sha256(token)]);
}

function setCookie(res, token) {
  res.cookie(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.isProd,
    maxAge: config.sessionDays * 86400000,
    path: '/',
  });
}

function clearCookie(res) {
  res.clearCookie(COOKIE, { path: '/' });
}

/** Attaches req.user / req.session / res.locals for every request. */
function middleware(database) {
  return (req, res, next) => {
    const token = req.cookies ? req.cookies[COOKIE] : null;
    const loaded = loadSession(database, token);
    req.sessionToken = token;
    req.session = loaded ? loaded.session : null;
    req.user = loaded ? loaded.user : null;
    res.locals.user = req.user;
    res.locals.csrf = req.session ? req.session.csrf : '';
    next();
  };
}

function requireUser(req, res, next) {
  if (req.user) return next();
  const target = encodeURIComponent(req.originalUrl || '/');
  return res.redirect(`/auth/signin?next=${target}`);
}

function requireStaff(req, res, next) {
  if (!req.user) {
    return res.redirect(`/auth/signin?next=${encodeURIComponent(req.originalUrl || '/')}`);
  }
  if (req.user.role !== 'staff') {
    return res.status(403).render('error', {
      title: 'Staff only',
      message: 'This screen is for security desk staff. If you think you should have access, ask the desk to add your email.',
      status: 403,
    });
  }
  return next();
}

/** Double-submit check: the hidden field must match the session's token. */
function validCsrf(req) {
  const sent = (req.body && req.body._csrf) || '';
  return Boolean(req.session && sent) && sent === req.session.csrf;
}

module.exports = {
  COOKIE,
  normaliseEmail,
  domainOf,
  isAllowedEmail,
  isStaffEmail,
  findUser,
  findOrCreateUser,
  setDisplayName,
  requestOtp,
  verifyOtp,
  createSession,
  loadSession,
  destroySession,
  setCookie,
  clearCookie,
  middleware,
  requireUser,
  requireStaff,
  validCsrf,
};
