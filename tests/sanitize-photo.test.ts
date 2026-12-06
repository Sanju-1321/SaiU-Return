import test from 'node:test';
import assert from 'node:assert/strict';
import { stripJpeg, stripPng, stripWebp, sanitizePhoto } from '../lib/sanitize-photo';

function jpegWithExif() {
  const app0 = Buffer.from([0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00]);
  const payload = Buffer.from('Exif\0\0GPS 12.9716N 80.2425E serial-9f2c', 'latin1');
  const app1 = Buffer.concat([
    Buffer.from([0xff, 0xe1]),
    Buffer.from([(payload.length + 2) >> 8, (payload.length + 2) & 0xff]),
    payload,
  ]);
  const sos = Buffer.from([0xff, 0xda, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3f, 0x00]);
  const scan = Buffer.from([0x11, 0x22, 0x33, 0xff, 0x00, 0x44]);
  return Buffer.concat([Buffer.from([0xff, 0xd8]), app0, app1, sos, scan, Buffer.from([0xff, 0xd9])]);
}

test('JPEG metadata is stripped, image data kept', () => {
  const input = jpegWithExif();
  const output = stripJpeg(input);
  const text = output.toString('latin1');
  assert.equal(text.includes('GPS'), false);
  assert.equal(text.includes('serial-9f2c'), false);
  assert.equal(text.includes('JFIF'), true);
  assert.equal(output.subarray(-2).toString('hex'), 'ffd9');
});

test('PNG text and timestamp chunks are stripped', () => {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const chunk = (type: string, data: Buffer) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    return Buffer.concat([len, Buffer.from(type, 'ascii'), data, Buffer.alloc(4)]);
  };
  const input = Buffer.concat([
    sig,
    chunk('IHDR', Buffer.alloc(13)),
    chunk('tEXt', Buffer.from('Author\0Priya Rao', 'latin1')),
    chunk('IDAT', Buffer.from([1, 2, 3, 4])),
    chunk('IEND', Buffer.alloc(0)),
  ]);
  const output = stripPng(input);
  assert.equal(output.toString('latin1').includes('Priya Rao'), false);
  assert.equal(output.toString('latin1').includes('IDAT'), true);
});

test('WebP EXIF chunks are stripped and RIFF size fixed', () => {
  const chunk = (fourcc: string, data: Buffer) => {
    const head = Buffer.alloc(8);
    head.write(fourcc, 0, 'ascii');
    head.writeUInt32LE(data.length, 4);
    return Buffer.concat([head, data, data.length % 2 ? Buffer.alloc(1) : Buffer.alloc(0)]);
  };
  const body = Buffer.concat([
    Buffer.from('WEBP', 'ascii'),
    chunk('VP8 ', Buffer.from([1, 2, 3, 4, 5, 6])),
    chunk('EXIF', Buffer.from('GPS 12.9716N', 'latin1')),
  ]);
  const header = Buffer.alloc(8);
  header.write('RIFF', 0, 'ascii');
  header.writeUInt32LE(body.length, 4);
  const output = stripWebp(Buffer.concat([header, body]));
  assert.equal(output.toString('latin1').includes('GPS'), false);
  assert.equal(output.readUInt32LE(4), output.length - 8);
});

test('an unsupported type is refused', () => {
  assert.throws(() => sanitizePhoto(Buffer.from('GIF89a'), 'image/gif'), /UNSUPPORTED_TYPE/);
});
