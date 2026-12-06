'use strict';

const pad = (n) => String(n).padStart(2, '0');

function toDate(value) {
  if (!value) return null;
  const d = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00Z`) : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** dd/mm/yyyy, always — this is an Indian campus, not a US one. */
function fmtDate(value) {
  const d = toDate(value);
  return d ? `${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}` : '';
}

function fmtDateTime(value) {
  const d = toDate(value);
  if (!d) return '';
  return `${fmtDate(value)}, ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())} IST`;
}

module.exports = { fmtDate, fmtDateTime };
