// Copy the web-ready data into static/data so the site serves it.
import fs from 'node:fs';
fs.rmSync('static/data', { recursive: true, force: true });
fs.cpSync('data/processed/web', 'static/data', { recursive: true });
console.log('copied data/processed/web -> static/data');
