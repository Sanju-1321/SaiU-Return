'use strict';

/**
 * Strip metadata from an uploaded photo before it is written to disk.
 *
 * A phone photo carries GPS coordinates, the device serial and the capture
 * time. On a lost-and-found board that is the finder's home address or the
 * owner's, so the original bytes are never stored: the buffer is rebuilt
 * without the metadata blocks and only the rebuilt copy is saved.
 *
 * Pure JS on purpose — no image library, no native build, no re-encode loss.
 */

const JPEG_STANDALONE = new Set([0xd8, 0xd9, 0x01, 0xd0, 0xd1, 0xd2, 0xd3, 0xd4, 0xd5, 0xd6, 0xd7]);
// APP1 = EXIF/XMP, APP2 = ICC (safe but bulky), APP13 = Photoshop, COM = free text.
const JPEG_DROP = new Set([0xe1, 0xe2, 0xed, 0xfe]);

function stripJpeg(buf) {
  const out = [Buffer.from([0xff, 0xd8])];
  let i = 2;
  while (i < buf.length - 1) {
    if (buf[i] !== 0xff) throw new Error('not a valid JPEG');
    const marker = buf[i + 1];
    if (JPEG_STANDALONE.has(marker)) {
      out.push(Buffer.from([0xff, marker]));
      i += 2;
      continue;
    }
    if (i + 4 > buf.length) throw new Error('truncated JPEG');
    const len = buf.readUInt16BE(i + 2);
    if (len < 2 || i + 2 + len > buf.length) throw new Error('truncated JPEG');
    if (!JPEG_DROP.has(marker)) out.push(buf.subarray(i, i + 2 + len));
    i += 2 + len;
    if (marker === 0xda) {
      // Start of scan: everything after this is image data, keep it verbatim.
      out.push(buf.subarray(i));
      i = buf.length;
      break;
    }
  }
  return Buffer.concat(out);
}

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const PNG_DROP = new Set(['tEXt', 'zTXt', 'iTXt', 'eXIf', 'tIME']);

function stripPng(buf) {
  if (!buf.subarray(0, 8).equals(PNG_SIGNATURE)) throw new Error('not a valid PNG');
  const parts = [PNG_SIGNATURE];
  let i = 8;
  while (i + 8 <= buf.length) {
    const len = buf.readUInt32BE(i);
    const type = buf.toString('ascii', i + 4, i + 8);
    const total = 12 + len;
    if (i + total > buf.length) throw new Error('truncated PNG');
    if (!PNG_DROP.has(type)) parts.push(buf.subarray(i, i + total));
    i += total;
    if (type === 'IEND') break;
  }
  return Buffer.concat(parts);
}

const WEBP_DROP = new Set(['EXIF', 'XMP ']);

function stripWebp(buf) {
  if (buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WEBP') {
    throw new Error('not a valid WebP');
  }
  const parts = [];
  let i = 12;
  while (i + 8 <= buf.length) {
    const fourcc = buf.toString('ascii', i, i + 4);
    const size = buf.readUInt32LE(i + 4);
    const total = 8 + size + (size % 2);
    if (i + total > buf.length) throw new Error('truncated WebP');
    if (!WEBP_DROP.has(fourcc)) parts.push(buf.subarray(i, i + total));
    i += total;
  }
  const body = Buffer.concat(parts);
  const header = Buffer.alloc(12);
  header.write('RIFF', 0, 'ascii');
  header.writeUInt32LE(body.length + 4, 4);
  header.write('WEBP', 8, 'ascii');
  return Buffer.concat([header, body]);
}

const SUPPORTED = {
  'image/jpeg': stripJpeg,
  'image/jpg': stripJpeg,
  'image/png': stripPng,
  'image/webp': stripWebp,
};

/** @returns {{buffer: Buffer, mime: string, extension: string}} */
function sanitizePhoto(buffer, mime) {
  const fn = SUPPORTED[String(mime || '').toLowerCase()];
  if (!fn) throw new Error('UNSUPPORTED_TYPE');
  const cleaned = fn(buffer);
  const extension = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
  return { buffer: cleaned, mime, extension };
}

module.exports = { sanitizePhoto, stripJpeg, stripPng, stripWebp, SUPPORTED_MIME: Object.keys(SUPPORTED) };
