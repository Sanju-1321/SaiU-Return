'use strict';

/**
 * Seed the board. An empty board is worse than no site, so this fills it with
 * the kind of backlog a real campus desk already has in a drawer — plus a few
 * claims in every state so the desk and metrics screens are not empty.
 *
 *   npm run seed            # only if the board is empty
 *   npm run seed -- --force # wipe demo rows and reseed
 */

const fs = require('node:fs');
const path = require('node:path');
const config = require('../src/config');
const { db, nowIso, addDays } = require('../src/db');
const retention = require('../src/retention');
const { EVENTS, emit } = require('../src/events');

const database = db();
const force = process.argv.includes('--force');

const existing = database.get('SELECT COUNT(*) AS n FROM items').n;
if (existing > 0 && !force) {
  console.log(`Board already has ${existing} items. Use "npm run seed -- --force" to wipe and reseed.`);
  process.exit(0);
}
if (force) {
  database.exec('DELETE FROM events; DELETE FROM audit_log; DELETE FROM claims; DELETE FROM item_photos; DELETE FROM items; DELETE FROM sessions; DELETE FROM otp_codes; DELETE FROM users;');
  console.log('Cleared demo data.');
}

const daysAgo = (n, hour = 11) => {
  const d = new Date(Date.now() - n * 86400000);
  d.setUTCHours(hour, 20, 0, 0);
  return d.toISOString();
};

function user(email, name, role = 'student') {
  const existingUser = database.get('SELECT * FROM users WHERE email = ?', [email]);
  if (existingUser) return existingUser;
  database.run(
    'INSERT INTO users (email, name, role, verified_at, created_at) VALUES (?, ?, ?, ?, ?)',
    [email, name, role, nowIso(), nowIso()],
  );
  return database.get('SELECT * FROM users WHERE email = ?', [email]);
}

const aarav = user('aarav.menon@saiuniversity.edu.in', 'Aarav Menon');
const priya = user('priya.rao@saiuniversity.edu.in', 'Priya Rao');
const desk = user('security.desk@saiuniversity.edu.in', 'Security Desk', 'staff');
const karan = user('karan.iyer@saiuniversity.edu.in', 'Karan Iyer');

const ZONES = [
  'Central Library — ground floor', 'Central Library — 2nd floor', 'Academic Block A',
  'Academic Block B', 'Lecture Hall Complex', 'Cafeteria / Food Court', 'Hostel Block C',
  'Hostel Block D', 'Sports Complex', 'Main Gate', 'Shuttle stop',
];

// [title, category, zone, spot, days ago, description, question, answer, reporter]
const FOUND = [
  ['Black wireless earbuds in a charging case', 'electronics', ZONES[1], 'Quiet study desks by the north windows', 12, 'Matte black earbuds in an open case. Small sticker on the back of the case.', 'What is the custom Bluetooth name of the case?', 'Aarav’s AirPods', aarav],
  ['Blue steel water bottle with a dented base', 'bottle', ZONES[5], 'Table near the juice counter', 9, 'One-litre steel bottle, dark blue, a dent on the base and a faded sticker.', 'What is written on the sticker?', 'Chess club 2025', priya],
  ['Student ID card in a clear sleeve', 'other', ZONES[2], 'Room A-204, back bench', 7, 'Card in a clear plastic sleeve with a lanyard. Held at the desk — collect in person with another photo ID.', 'What is the name on the card?', 'Handed to desk, verified in person', desk],
  ['Grey hoodie, size M', 'clothing', ZONES[8], 'Bleachers, east side', 6, 'Plain grey hoodie, drawstring missing on the left side. Smells faintly of chlorine.', 'What is printed inside the collar?', 'SaiU Sports 2024', karan],
  ['Bunch of three keys with a red tag', 'keys', ZONES[4], 'Lecture Hall 2, third row', 5, 'Three keys on a steel ring, red plastic tag with a number written in marker.', 'What number is on the tag?', 'B-14', aarav],
  ['Samsung phone, black, cracked corner', 'phone', ZONES[6], 'Common room sofa', 4, 'Black phone with a cracked top-right corner and a transparent case. Screen locked.', 'What is the lock screen wallpaper?', 'A photo of a black labrador', priya],
  ['Brown leather wallet, no cash inside', 'other', ZONES[9], 'Near the visitor register', 4, 'Brown bi-fold wallet. Cards and cash were removed at the desk and logged separately.', 'What is embossed on the inside flap?', 'Initials A.M.', desk],
  ['Prescription glasses in a hard case', 'other', ZONES[0], 'Reference section, table 4', 3, 'Black rectangular frames in a dark blue hard case with a cleaning cloth.', 'What is the power written on the left arm?', '-2.25', karan],
  ['Casio digital watch, black strap', 'jewellery', ZONES[7], 'Washroom sink, first floor', 3, 'Black resin strap, digital display, small scratch on the glass.', 'What time is the alarm set to?', '06:30', priya],
  ['Notebook with handwritten physics notes', 'books', ZONES[3], 'Room B-101', 2, 'Spiral notebook, blue cover, filled with derivations and a name written inside.', 'What is the name written inside the front cover?', 'Aarav M.', aarav],
  ['Navy blue backpack, broken zip pull', 'bag', ZONES[5], 'Chair by the west window', 2, 'Navy backpack, one zip pull missing, a bottle pocket on the side.', 'What is inside the front pocket?', 'A red pen and a bus pass', karan],
  ['Badminton racket in a black cover', 'sports', ZONES[8], 'Court 2, near the net', 1, 'Yonex racket, black cover, grip tape worn at the top.', 'What colour is the grip tape?', 'Yellow', priya],
  ['White USB-C charger with a frayed cable', 'electronics', ZONES[2], 'Seminar hall, front row', 1, 'White 65 W charger, cable frayed near the connector.', 'What is the wattage printed on it?', '65W', aarav],
  ['Steel tiffin box, three tiers', 'other', ZONES[5], 'Cleaning counter', 1, 'Three-tier steel tiffin with a blue rubber band around it.', 'What is in the bottom tier?', 'Nothing, it was empty', karan],
  ['Pair of blue flip-flops, size 8', 'clothing', ZONES[6], 'Outside the shower block', 0, 'Blue rubber flip-flops, size 8, one strap repaired with tape.', 'What colour is the tape?', 'White', priya],
  ['Scientific calculator, Casio fx-991', 'electronics', ZONES[4], 'Lecture Hall 1, last bench', 0, 'Grey Casio calculator with a name scratched on the back.', 'What is scratched on the back?', 'P. Rao', aarav],
];

// [title, category, zone, days ago, description, contact, reporter]
const LOST = [
  ['Lost: black wireless earbuds, case with a sticker', 'electronics', ZONES[1], 11, 'Lost somewhere between the library and the cafeteria on Tuesday evening. Case has a small sticker on the back.', '+91 90000 00001', priya],
  ['Lost: blue steel water bottle', 'bottle', ZONES[5], 8, 'One-litre blue bottle, dented base, chess club sticker. Last seen at lunch.', '', aarav],
  ['Lost: grey hoodie after sports', 'clothing', ZONES[8], 6, 'Left on the bleachers after the evening match. Plain grey, size M.', '+91 90000 00002', karan],
  ['Lost: bunch of keys with a red tag', 'keys', ZONES[4], 5, 'Three keys, red tag, lost during the 11 am lecture.', '', priya],
  ['Lost: prescription glasses, black frames', 'other', ZONES[0], 3, 'Left on a table in the reference section. Black rectangular frames.', '', aarav],
];

const itemSql = `INSERT INTO items (ref_code, type, status, title, category, zone, spot, event_date,
  public_description, verification_question, verification_answer, private_notes, sensitive_hidden_photo,
  custody_label, reporter_id, reporter_contact, alerts_opt_in, created_at, expires_at, recovered_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

let seq = 0;
function nextRef(createdAt) {
  seq += 1;
  return `LF-${new Date(createdAt).getFullYear()}-${String(seq).padStart(4, '0')}`;
}

function insertItem(row) {
  database.run(itemSql, [
    row.ref, row.type, row.status, row.title, row.category, row.zone, row.spot || null,
    row.eventDate, row.description, row.question || null, row.answer || null, row.notes || null,
    row.sensitive ? 1 : 0, row.custody, row.reporterId, row.contact || null,
    row.alerts ? 1 : 0, row.createdAt, addDays(row.createdAt, retention.listingDays), row.recoveredAt || null,
  ]);
  const id = database.get('SELECT id FROM items WHERE ref_code = ?', [row.ref]).id;
  emit(database, row.type === 'found' ? EVENTS.itemReportedFound : EVENTS.itemReportedLost, {
    itemId: id,
    actorId: row.reporterId,
    props: { category: row.category, zone: row.zone, hasPhoto: false },
  });
  return id;
}

/* ---------------------------------------------------------------- found */

const foundIds = [];
FOUND.forEach((f, i) => {
  const [title, category, zone, spot, ago, description, question, answer, reporter] = f;
  const createdAt = daysAgo(ago);
  const ref = nextRef(createdAt);
  const sensitive = title.startsWith('Student ID');
  // A realistic board has a few items already collected, and a couple waiting.
  const status = i === 0 ? 'recovered' : i === 1 ? 'recovered' : i === 2 ? 'quarantined' : i === 3 ? 'expired' : 'available';
  const recoveredAt = status === 'recovered' ? addDays(createdAt, 2) : null;
  const id = insertItem({
    ref, type: 'found', status, title, category, zone, spot,
    eventDate: createdAt.slice(0, 10), description, question, answer,
    notes: sensitive ? 'ID document — verified in person, not photographed.' : null,
    sensitive, custody: config.deskName, reporterId: reporter.id,
    contact: reporter.email, createdAt, recoveredAt,
  });
  foundIds.push({ id, ref, status, createdAt });
});

/* ----------------------------------------------------------------- lost */

LOST.forEach((l) => {
  const [title, category, zone, ago, description, contact, reporter] = l;
  const createdAt = daysAgo(ago);
  const ref = nextRef(createdAt);
  insertItem({
    ref, type: 'lost', status: 'available', title, category, zone,
    eventDate: createdAt.slice(0, 10), description,
    custody: 'Reported lost — not held at a desk', reporterId: reporter.id,
    contact: contact || reporter.email, alerts: true, createdAt,
  });
});

/* ---------------------------------------------------------------- claims */

function claim(ref, itemId, claimant, status, answer, opts = {}) {
  const createdAt = opts.createdAt || daysAgo(2);
  const refCode = `CLM-${String(database.get('SELECT COUNT(*) n FROM claims').n + 1).padStart(4, '0')}`;
  database.run(
    `INSERT INTO claims (ref_code, item_id, claimant_id, answer, extra_proof, status, reason_code,
      handover_code, handover_code_seen_at, created_at, decided_at, decided_by, recovered_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [refCode, itemId, claimant.id, answer, opts.extraProof || null, status, opts.reason || null,
      opts.handoverCode || null, opts.seen ? createdAt : null, createdAt,
      opts.decidedAt || null, opts.decidedBy || null, opts.recoveredAt || null],
  );
  emit(database, EVENTS.claimSubmitted, { itemId, claimId: database.get('SELECT id FROM claims WHERE ref_code = ?', [refCode]).id, actorId: claimant.id, props: {} });
  return refCode;
}

// Two recovered items with confirmed handovers (this is what makes the recovery rate real).
claim(foundIds[0].ref, foundIds[0].id, aarav, 'handover_confirmed', 'Aarav’s AirPods', {
  createdAt: daysAgo(12), decidedAt: daysAgo(11), decidedBy: desk.id, recoveredAt: daysAgo(11),
  handoverCode: 'K7M2QP', seen: true,
});
claim(foundIds[1].ref, foundIds[1].id, priya, 'handover_confirmed', 'Chess club 2025', {
  createdAt: daysAgo(9), decidedAt: daysAgo(8), decidedBy: desk.id, recoveredAt: daysAgo(8),
  handoverCode: 'R4TN8X', seen: true,
});
// One approved and not yet collected: the desk has a code to expect.
const approved = foundIds.find((f) => f.status === 'available');
if (approved) {
  database.run("UPDATE items SET status = 'claim_approved' WHERE id = ?", [approved.id]);
  claim(approved.ref, approved.id, karan, 'approved', 'SaiU Sports 2024', {
    createdAt: daysAgo(2), decidedAt: daysAgo(1), decidedBy: desk.id, handoverCode: 'B9WQ3D',
  });
}
// One in the queue, so the desk screen is not empty on day one.
const queued = foundIds.filter((f) => f.status === 'available')[1];
if (queued) {
  database.run("UPDATE items SET status = 'claim_pending' WHERE id = ?", [queued.id]);
  claim(queued.ref, queued.id, priya, 'submitted', 'Yellow', { createdAt: daysAgo(0, 9) });
}
// One rejected, with a reason the claimant can read.
const rejected = foundIds.filter((f) => f.status === 'available')[2];
if (rejected) {
  claim(rejected.ref, rejected.id, karan, 'rejected', 'Not sure, it looked like mine', {
    createdAt: daysAgo(3), decidedAt: daysAgo(2), decidedBy: desk.id, reason: 'answer_mismatch',
  });
}

// A placeholder image so the photo path, the /media route and the alt text are
// exercised without shipping a real person's photo.
const withPhoto = foundIds.find((f) => f.status === 'available');
if (withPhoto) {
  const fileName = `${withPhoto.ref.toLowerCase()}-1.png`;
  const dir = path.resolve(config.uploadDir);
  fs.mkdirSync(dir, { recursive: true });
  // 1x1 neutral PNG, no metadata by construction.
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==',
    'base64',
  );
  fs.writeFileSync(path.join(dir, fileName), png);
  database.run(
    'INSERT INTO item_photos (item_id, file_name, alt_text, created_at) VALUES (?, ?, ?, ?)',
    [withPhoto.id, fileName, 'Photo of the item as handed in', nowIso()],
  );
}

const totals = database.get(`SELECT
  (SELECT COUNT(*) FROM items) AS items,
  (SELECT COUNT(*) FROM items WHERE type = 'found') AS found,
  (SELECT COUNT(*) FROM items WHERE type = 'lost') AS lost,
  (SELECT COUNT(*) FROM claims) AS claims,
  (SELECT COUNT(*) FROM claims WHERE status = 'handover_confirmed') AS recovered`);
console.log(`Seeded ${totals.items} listings (${totals.found} found, ${totals.lost} lost), ${totals.claims} claims, ${totals.recovered} confirmed handovers.`);
console.log('Sign in as aarav.menon@saiuniversity.edu.in (student) or security.desk@saiuniversity.edu.in (staff).');
console.log('With no SMTP_URL the sign-in code prints in this terminal.');
database.close();
