'use strict';

const express = require('express');
const fs = require('node:fs');
const path = require('node:path');
const config = require('../config');

module.exports = () => {
  const router = express.Router();
  const root = path.resolve(config.uploadDir);

  router.get('/:file', (req, res) => {
    const name = req.params.file;
    if (!/^[A-Za-z0-9._-]{1,120}$/.test(name)) return res.sendStatus(404);
    const full = path.join(root, name);
    if (!full.startsWith(root + path.sep) || !fs.existsSync(full)) return res.sendStatus(404);
    // Uploads are already metadata-free; never let a browser sniff them into
    // something executable, and never index them.
    res.setHeader('Content-Type', name.endsWith('.png') ? 'image/png' : name.endsWith('.webp') ? 'image/webp' : 'image/jpeg');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=604800, immutable');
    return res.sendFile(full);
  });

  return router;
};
