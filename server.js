'use strict';

const config = require('./src/config');
const { db } = require('./src/db');
const { createApp } = require('./src/app');

const database = db();
const app = createApp(database);

const server = app.listen(config.port, () => {
  console.log(`SaiU Return listening on http://localhost:${config.port} (${config.env})`);
  console.log(`  allowed email domains: ${config.allowedEmailDomains.map((d) => '@' + d).join(', ')}`);
  console.log(`  database: ${config.dbPath}`);
  if (!config.smtpUrl) console.log('  mail: console (no SMTP_URL set) — sign-in codes print here');
});

function shutdown(signal) {
  console.log(`\n${signal} received, closing.`);
  server.close(() => {
    try { database.close(); } catch { /* already closed */ }
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

module.exports = server;
