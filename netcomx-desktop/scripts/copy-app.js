/* Copies the NetcomX web app (../netcomx) into ./app so the desktop build always ships the same code as the site. */
'use strict';
const fs = require('fs');
const path = require('path');
const SRC = path.join(__dirname, '..', '..', 'netcomx');
const OUT = path.join(__dirname, '..', 'app');
const FILES = ['index.html', 'app.css', 'app.js', 'catalog.js', 'engine.js', 'basemap-my.js', 'manifest.webmanifest', 'icons/icon.svg'];
fs.rmSync(OUT, { recursive: true, force: true });
for (const f of FILES) {
  const from = path.join(SRC, f), to = path.join(OUT, f);
  if (!fs.existsSync(from)) { console.error('Missing ' + from); process.exit(1); }
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
}
fs.copyFileSync(path.join(__dirname, '..', 'build', 'icon.png'), path.join(OUT, 'icon.png')); // window/taskbar icon
console.log('Copied ' + FILES.length + ' NetcomX files into app/');
