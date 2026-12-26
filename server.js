const express = require('express');
const path = require('path');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

const FRONT_END_DIR = path.join(__dirname, 'front-end');
const HTML_DIR = path.join(FRONT_END_DIR, 'html');

// Serve front-end assets (/css, /js, /imgs, /html/*)
app.use(express.static(FRONT_END_DIR));

// Also expose HTML pages at root (/, /index.html, /taller.html, /web.html)
app.use(express.static(HTML_DIR));

// Root route serves index.html with 200 OK
app.get('/', (_req, res) => {
  res.sendFile(path.join(HTML_DIR, 'index.html'));
});

// Fallback for clean navigation to index
app.use((_req, res) => {
  res.sendFile(path.join(HTML_DIR, 'index.html'));
});

app.listen(PORT, HOST, () => {
  console.log(`Punto Silicio server running at http://${HOST}:${PORT}`);
});
