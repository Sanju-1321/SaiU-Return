'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { Database } = require('node-sqlite3-wasm');
const config = require('./config');

function ensureDir(p) {
  fs.mkdirSync(p, { recursive: true });
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  email         TEXT NOT NULL UNIQUE,
  name          TEXT NOT NULL DEFAULT '',
  role          TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student','staff')),
  verified_at   TEXT,
  suspended_at  TEXT,
  created_at    TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS otp_codes (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  email       TEXT NOT NULL,
  code_hash   TEXT NOT NULL,
  dev_code    TEXT,
  expires_at  TEXT NOT NULL,
  consumed_at TEXT,
  attempts    INTEGER NOT NULL DEFAULT 0,
  ip          TEXT,
  created_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_otp_email ON otp_codes(email, created_at);

CREATE TABLE IF NOT EXISTS sessions (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  token_hash  TEXT NOT NULL UNIQUE,
  csrf        TEXT NOT NULL,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at  TEXT NOT NULL,
  expires_at  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS items (
  id                    INTEGER PRIMARY KEY AUTOINCREMENT,
  ref_code              TEXT NOT NULL UNIQUE,
  type                  TEXT NOT NULL CHECK (type IN ('lost','found')),
  status                TEXT NOT NULL DEFAULT 'available'
                          CHECK (status IN ('pending_moderation','available','claim_pending',
                                            'claim_approved','recovered','expired','quarantined')),
  title                 TEXT NOT NULL,
  category              TEXT NOT NULL,
  zone                  TEXT NOT NULL,
  spot                  TEXT,
  event_date            TEXT NOT NULL,
  public_description    TEXT NOT NULL,
  verification_question TEXT,
  verification_answer   TEXT,          -- private: never leaves the server
  private_notes         TEXT,          -- private: never leaves the server
  sensitive_hidden_photo INTEGER NOT NULL DEFAULT 0,
  custody_label         TEXT NOT NULL,
  reporter_id           INTEGER REFERENCES users(id),
  reporter_contact      TEXT,          -- private: owner contact preference
  alerts_opt_in         INTEGER NOT NULL DEFAULT 0,
  created_at            TEXT NOT NULL,
  expires_at            TEXT NOT NULL,
  recovered_at          TEXT
);
CREATE INDEX IF NOT EXISTS idx_items_browse ON items(status, type, created_at);
CREATE INDEX IF NOT EXISTS idx_items_zone ON items(zone);

CREATE TABLE IF NOT EXISTS item_photos (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  item_id    INTEGER NOT NULL REFERENCES items(id) ON DELETE CASCADE,
  file_name  TEXT NOT NULL,
  alt_text   TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_photos_item ON item_photos(item_id);

CREATE TABLE IF NOT EXISTS claims (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  ref_code           TEXT NOT NULL UNIQUE,
  item_id            INTEGER NOT NULL REFERENCES items(id) ON DELETE CASCADE,
  claimant_id        INTEGER NOT NULL REFERENCES users(id),
  answer             TEXT NOT NULL,
  extra_proof        TEXT,
  status             TEXT NOT NULL DEFAULT 'submitted'
                       CHECK (status IN ('submitted','under_review','approved','rejected',
                                         'handover_confirmed','withdrawn')),
  reason_code        TEXT,
  handover_code      TEXT,
  handover_code_seen_at TEXT,
  created_at         TEXT NOT NULL,
  decided_at         TEXT,
  decided_by         INTEGER REFERENCES users(id),
  recovered_at       TEXT
);
CREATE INDEX IF NOT EXISTS idx_claims_item ON claims(item_id, status);
CREATE INDEX IF NOT EXISTS idx_claims_claimant ON claims(claimant_id);

CREATE TABLE IF NOT EXISTS events (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT NOT NULL,
  item_id    INTEGER,
  claim_id   INTEGER,
  actor_id   INTEGER,
  props      TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_events_name ON events(name, created_at);

CREATE TABLE IF NOT EXISTS audit_log (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_id   INTEGER,
  action     TEXT NOT NULL,
  target     TEXT NOT NULL,
  detail     TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_audit_target ON audit_log(target);
`;

let handle = null;

function open(file = config.dbPath) {
  if (file !== ':memory:') ensureDir(path.dirname(file));
  const db = new Database(file);
  db.exec('PRAGMA foreign_keys = ON');
  db.exec(SCHEMA);
  return db;
}

/** The process-wide handle. Tests call open() themselves and pass it around. */
function db() {
  if (!handle) handle = open();
  return handle;
}

function close() {
  if (handle) {
    handle.close();
    handle = null;
  }
}

/** Run fn inside a transaction; rolls back on any throw. */
function tx(fn, database = db()) {
  database.exec('BEGIN IMMEDIATE');
  try {
    const out = fn(database);
    database.exec('COMMIT');
    return out;
  } catch (err) {
    try { database.exec('ROLLBACK'); } catch { /* already rolled back */ }
    throw err;
  }
}

const nowIso = () => new Date().toISOString();
const addDays = (iso, days) => new Date(Date.parse(iso) + days * 86400000).toISOString();

module.exports = { db, open, close, tx, nowIso, addDays };
