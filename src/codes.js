'use strict';

/** Reference codes are the spine of the whole product: they appear on posters,
 *  at the desk, in email and in every staff header. Short, readable, no vowels
 *  that turn into other letters when read aloud. */
const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

function randomCode(length = 6) {
  const crypto = require('node:crypto');
  let out = '';
  for (let i = 0; i < length; i += 1) out += ALPHABET[crypto.randomInt(0, ALPHABET.length)];
  return out;
}

function nextSequence(database) {
  const row = database.get("SELECT COALESCE(MAX(id), 0) + 1 AS n FROM items");
  return row ? row.n : 1;
}

function itemRef(database, date = new Date()) {
  return `LF-${date.getFullYear()}-${String(nextSequence(database)).padStart(4, '0')}`;
}

function claimRef(database) {
  const row = database.get('SELECT COALESCE(MAX(id), 0) + 1 AS n FROM claims');
  return `CLM-${String(row ? row.n : 1).padStart(4, '0')}`;
}

module.exports = { randomCode, itemRef, claimRef };
