/**
 * Vercel funksiya: xona kamerasidan surat (Hikvision ISAPI snapshot).
 *
 *   GET /api/camera?status=1          -> { configured, requiresKey, rooms: ["227", "133", ...] }
 *   GET /api/camera?room=227          -> image/jpeg  (sarlavha: X-Camera-Key: <kalit>)
 *
 * Hozircha hech narsa sozlanmagan bo'lsa, status "configured: false" qaytaradi va
 * saytda "Kamera hali ulanmagan" ko'rinishi chiqadi. Ulash uchun Vercel → Settings →
 * Environment Variables bo'limiga quyidagilarni kiriting (kodga HECH QACHON yozmang):
 *
 *   HIK_HOST          https://cam.university.uz:8443   (NVR yoki kamera manzili)
 *   HIK_USER          viewer                           (faqat ko'rish huquqli foydalanuvchi!)
 *   HIK_PASS          ********
 *   CAMERA_MAP        {"227":"101","133":"201","234":{"host":"https://10.0.0.5","channel":"101"}}
 *                     xona raqami -> NVR kanal ID (101 = 1-kanal asosiy oqim) yoki alohida kamera
 *   CAMERA_ACCESS_KEY uzun tasodifiy kalit — faqat ruxsatli xodimlarga beriladi
 *   HIK_INSECURE_TLS  1  (kamerada o'zi imzolagan sertifikat bo'lsa)
 */
const http = require('http');
const https = require('https');
const crypto = require('crypto');

const env = (k) => (process.env[k] || '').trim();

function readConfig() {
  let map = {};
  try { map = JSON.parse(env('CAMERA_MAP') || '{}'); } catch (e) { map = {}; }
  const configured = Boolean(env('HIK_USER') && env('HIK_PASS') && Object.keys(map).length && (env('HIK_HOST') || Object.values(map).some((v) => v && v.host)));
  return { map, configured, accessKey: env('CAMERA_ACCESS_KEY') };
}

const roomKey = (room) => (/\d{2,4}/.exec(String(room || '')) || [])[0] || '';

function safeEqual(a, b) {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

function request(url, headers = {}) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const lib = u.protocol === 'https:' ? https : http;
    const req = lib.request(u, {
      method: 'GET',
      headers,
      timeout: 8000,
      rejectUnauthorized: env('HIK_INSECURE_TLS') !== '1'
    }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
    });
    req.on('timeout', () => req.destroy(new Error('Kamera javob bermadi (timeout)')));
    req.on('error', reject);
    req.end();
  });
}

/** HTTP Digest (Hikvision standarti), kerak bo'lsa Basic. */
async function fetchWithAuth(url, user, pass) {
  const first = await request(url);
  if (first.status !== 401) return first;
  const header = String(first.headers['www-authenticate'] || '');
  if (/^basic/i.test(header)) {
    return request(url, { Authorization: `Basic ${Buffer.from(`${user}:${pass}`).toString('base64')}` });
  }
  const params = {};
  const re = /(\w+)=(?:"([^"]*)"|([^,\s]*))/g;
  const digest = header.replace(/^Digest\s+/i, '');
  let m;
  while ((m = re.exec(digest)) !== null) params[m[1]] = m[2] !== undefined ? m[2] : m[3];
  const md5 = (s) => crypto.createHash('md5').update(s).digest('hex');
  const u = new URL(url);
  const uri = u.pathname + u.search;
  const nc = '00000001';
  const cnonce = crypto.randomBytes(8).toString('hex');
  const ha1 = md5(`${user}:${params.realm}:${pass}`);
  const ha2 = md5(`GET:${uri}`);
  const qop = (params.qop || '').split(',').map((s) => s.trim()).includes('auth') ? 'auth' : '';
  const response = qop ? md5(`${ha1}:${params.nonce}:${nc}:${cnonce}:${qop}:${ha2}`) : md5(`${ha1}:${params.nonce}:${ha2}`);
  let auth = `Digest username="${user}", realm="${params.realm}", nonce="${params.nonce}", uri="${uri}", response="${response}"`;
  if (params.opaque) auth += `, opaque="${params.opaque}"`;
  if (qop) auth += `, qop=${qop}, nc=${nc}, cnonce="${cnonce}"`;
  return request(url, { Authorization: auth });
}

module.exports = async (req, res) => {
  const cfg = readConfig();
  const q = req.query || Object.fromEntries(new URL(req.url, 'http://x').searchParams);
  res.setHeader('Cache-Control', 'no-store');

  if (q.status) {
    return res.status(200).json({
      configured: cfg.configured,
      requiresKey: Boolean(cfg.accessKey),
      rooms: cfg.configured ? Object.keys(cfg.map) : []
    });
  }

  if (!cfg.configured) return res.status(503).json({ error: 'not_configured' });
  // Kalit o'rnatilmagan bo'lsa ham tasvirni ochiq qoldirmaymiz
  if (!cfg.accessKey) return res.status(503).json({ error: 'access_key_missing' });
  if (!safeEqual(req.headers['x-camera-key'] || '', cfg.accessKey)) return res.status(401).json({ error: 'unauthorized' });

  const key = roomKey(q.room);
  const entry = cfg.map[key];
  if (!entry) return res.status(404).json({ error: 'room_not_connected' });

  const host = (typeof entry === 'object' && entry.host) || env('HIK_HOST');
  const channel = (typeof entry === 'object' ? entry.channel : entry) || '101';
  const url = `${host.replace(/\/$/, '')}/ISAPI/Streaming/channels/${encodeURIComponent(channel)}/picture`;

  try {
    const r = await fetchWithAuth(url, env('HIK_USER'), env('HIK_PASS'));
    if (r.status !== 200 || !String(r.headers['content-type'] || '').startsWith('image/')) {
      return res.status(502).json({ error: 'camera_error', status: r.status });
    }
    res.setHeader('Content-Type', r.headers['content-type']);
    return res.status(200).send(r.body);
  } catch (err) {
    return res.status(504).json({ error: 'camera_unreachable' });
  }
};
