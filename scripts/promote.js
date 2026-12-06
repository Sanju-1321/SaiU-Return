'use strict';

/**
 * Make someone desk staff. Staff see verification answers and decide claims,
 * so this is deliberately a command a human runs, never a button in the UI.
 *
 *   npm run promote -- security.desk@saiuniversity.edu.in
 */

const { db, nowIso } = require('../src/db');

const email = String(process.argv[2] || '').trim().toLowerCase();
if (!email || !email.includes('@')) {
  console.error('Usage: npm run promote -- <university email>');
  process.exit(1);
}

const database = db();
const user = database.get('SELECT * FROM users WHERE email = ?', [email]);
if (user) {
  database.run("UPDATE users SET role = 'staff' WHERE id = ?", [user.id]);
  console.log(`${email} is now staff. They must sign in again for it to take effect.`);
} else {
  database.run(
    "INSERT INTO users (email, name, role, created_at) VALUES (?, '', 'staff', ?)",
    [email, nowIso()],
  );
  console.log(`${email} created as staff. Add it to STAFF_EMAILS so future sign-ins keep the role.`);
}
database.close();
