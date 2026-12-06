'use strict';

const path = require('node:path');

function list(value, fallback) {
  const raw = (value || '').trim();
  const parts = raw ? raw.split(',') : fallback;
  return parts.map((s) => s.trim().toLowerCase()).filter(Boolean);
}

const env = process.env.NODE_ENV || 'development';
const port = Number(process.env.PORT || 3000);

const config = {
  env,
  isProd: env === 'production',
  port,
  baseUrl: process.env.BASE_URL || `http://localhost:${port}`,
  dbPath: process.env.DB_PATH || path.join(__dirname, '..', 'data', 'saiu-return.db'),
  uploadDir: process.env.UPLOAD_DIR || path.join(__dirname, '..', 'data', 'uploads'),

  // Sign-in is restricted to university mailboxes. Anything else is refused,
  // because a board of claims is only as good as the identity behind them.
  allowedEmailDomains: list(process.env.ALLOWED_EMAIL_DOMAINS, ['saiuniversity.edu.in']),
  staffEmails: list(process.env.STAFF_EMAILS, []),

  sessionDays: Number(process.env.SESSION_DAYS || 14),
  otpMinutes: Number(process.env.OTP_MINUTES || 10),
  otpMaxAttempts: 5,
  otpPerEmailPerHour: 5,
  otpPerIpPerHour: 20,

  // Outside production the code is printed to the console so the site is usable
  // without a mail server. DEV_OTP=1 additionally shows it on screen.
  devOtp: process.env.DEV_OTP === '1' || (!process.env.NODE_ENV || env !== 'production'),
  smtpUrl: process.env.SMTP_URL || '',
  mailFrom: process.env.MAIL_FROM || 'SaiU Return <no-reply@saiuniversity.edu.in>',

  deskName: process.env.DESK_NAME || 'Main Security Desk (Student Union 104)',
};

if (config.isProd && config.devOtp && process.env.DEV_OTP === '1') {
  throw new Error('DEV_OTP must not be enabled when NODE_ENV=production');
}

module.exports = config;
