#!/usr/bin/env node
/**
 * Google Sheets'dan jadvalni yuklab, zaxira nusxa sifatida timetable_data.json'ga yozadi.
 * Ishlatish:  node scripts/build-data.js
 * (Sayt avval /api/timetable orqali jonli ma'lumot oladi; bu fayl faqat zaxira.)
 */
const fs = require('fs');
const path = require('path');
const { loadAll } = require('../lib/parser');

async function fetchText(url) {
  const res = await fetch(url, { redirect: 'follow' });
  if (!res.ok) throw new Error(`HTTP ${res.status} — ${url}`);
  return res.text();
}

loadAll(fetchText)
  .then((data) => {
    const out = path.join(__dirname, '..', 'timetable_data.json');
    fs.writeFileSync(out, JSON.stringify(data, null, 1));
    console.log(`OK: ${data.groups.length} guruh, ${data.lessons.length} dars -> ${out}`);
  })
  .catch((err) => {
    console.error('Xato:', err.message);
    process.exit(1);
  });
