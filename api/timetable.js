/**
 * Vercel serverless funksiya: GET /api/timetable
 * Google Sheets'dan barcha kurslarni o'qib, JSON qaytaradi.
 * Vercel CDN natijani 10 daqiqa keshlaydi, so'ng fonda yangilaydi.
 */
const { loadAll } = require('../lib/parser');

async function fetchText(url) {
  const res = await fetch(url, { redirect: 'follow' });
  if (!res.ok) throw new Error(`Sheets HTTP ${res.status}`);
  const text = await res.text();
  if (text.trimStart().startsWith('<')) throw new Error('Sheets CSV o\'rniga HTML qaytardi (ruxsat yopiq bo\'lishi mumkin)');
  return text;
}

module.exports = async (req, res) => {
  try {
    const data = await loadAll(fetchText);
    if (!data.lessons.length) throw new Error('Jadvalda dars topilmadi');
    res.setHeader('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=86400');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.status(200).send(JSON.stringify(data));
  } catch (err) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(502).json({ error: err.message });
  }
};
