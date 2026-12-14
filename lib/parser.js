/**
 * Google Sheets jadvalini (CSV) tuzilgan JSON'ga aylantiruvchi parser.
 *
 * Varaq tuzilmasi:
 *   0-qator: kun nomlari (Monday, Tuesday, ... — birlashtirilgan kataklar, keyingilari bo'sh)
 *   1-qator: "Class" | "1. 08:00 - 09:20" | "2. 09:30 - 10:50" | ...
 *   Keyin har bir guruh uchun 4 qator:
 *     guruh nomi | fan nomi
 *                | o'qituvchi
 *                | xona
 *                | birga o'qiydigan guruhlar ("24-309 (EN), 24-310 (EN)")
 *
 * Node (API va build skripti) va brauzer uchun bir xil ishlaydi.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TimetableParser = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const SHEET_ID = '15WaaKu0J5bfssa3Z5whWSCl1tJ7HeQlz3xa6AgyM0ic';

  const COURSES = [
    { id: 1, name: '1-kurs', gid: '121259130' },
    { id: 2, name: '2-kurs', gid: '1454027058' },
    { id: 3, name: '3-kurs', gid: '1515179202' },
    { id: 4, name: '4-kurs', gid: '1864354632' }
  ];

  const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

  function csvUrl(gid) {
    return `https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=csv&gid=${gid}`;
  }

  /** RFC 4180 CSV parser (qo'shtirnoq ichidagi vergul va yangi qatorlarni qo'llaydi). */
  function parseCsv(text) {
    const rows = [];
    let row = [];
    let field = '';
    let inQuotes = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (inQuotes) {
        if (ch === '"') {
          if (text[i + 1] === '"') { field += '"'; i++; }
          else inQuotes = false;
        } else field += ch;
      } else if (ch === '"') inQuotes = true;
      else if (ch === ',') { row.push(field); field = ''; }
      else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && text[i + 1] === '\n') i++;
        row.push(field); rows.push(row); row = []; field = '';
      } else field += ch;
    }
    if (field !== '' || row.length) { row.push(field); rows.push(row); }
    return rows;
  }

  const clean = (s) => (s || '').replace(/\s+/g, ' ').trim();

  /** "24-310 (EN)" -> "24-310" */
  function groupCode(name) {
    const m = /\d{2}-\d{3}/.exec(name);
    return m ? m[0] : clean(name);
  }

  function detectType(rawSubject, groupCount) {
    if (/\b(practice|amaliy|lab|seminar)\b/i.test(rawSubject)) return 'Practice';
    if (/\b(lecture|ma'ruza)\b/i.test(rawSubject)) return 'Lecture';
    // Turi yozilmagan bo'lsa: bir nechta guruh birga bo'lsa odatda ma'ruza
    return groupCount > 1 ? 'Lecture' : 'Practice';
  }

  function cleanSubject(rawSubject) {
    return clean(rawSubject.replace(/\((lecture|practice|lab|seminar)\)/gi, ' '));
  }

  /** Bitta kurs varag'ini darslar ro'yxatiga aylantiradi. */
  function parseCourseSheet(csvText, course) {
    const rows = parseCsv(csvText);
    if (rows.length < 3) return { groups: [], lessons: [], slots: [] };

    const dayRow = rows[0];
    const slotRow = rows[1];
    const columns = {};
    const slotsMap = {};
    let currentDay = '';

    for (let c = 1; c < slotRow.length; c++) {
      const d = clean(dayRow[c]);
      if (d && DAYS.includes(d)) currentDay = d;
      const m = /^(\d+)\.\s*(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})/.exec(clean(slotRow[c]));
      if (!m || !currentDay) continue;
      const pad = (t) => t.padStart(5, '0');
      columns[c] = { day: currentDay, slot: Number(m[1]), start: pad(m[2]), end: pad(m[3]) };
      slotsMap[m[1]] = { num: Number(m[1]), start: pad(m[2]), end: pad(m[3]) };
    }

    const groups = [];
    const lessons = [];

    for (let r = 2; r < rows.length; r++) {
      const name = clean(rows[r][0]);
      if (!name || !/\d{2}-\d{3}/.test(name)) continue;
      const subjRow = rows[r] || [];
      const teacherRow = rows[r + 1] || [];
      const roomRow = rows[r + 2] || [];
      const groupsRow = rows[r + 3] || [];
      const lang = /\(UZ\)/i.test(name) ? 'UZ' : 'EN';
      groups.push({ name, code: groupCode(name), course: course.id, lang });

      for (const c in columns) {
        const raw = clean(subjRow[c]);
        if (!raw) continue;
        const col = columns[c];
        let together = clean(groupsRow[c]).split(',').map(clean).filter(Boolean);
        if (!together.includes(name)) together = [name, ...together];
        lessons.push({
          id: `${groupCode(name)}-${col.day.slice(0, 3).toLowerCase()}-${col.slot}`,
          group: name,
          course: course.id,
          day: col.day,
          slot: col.slot,
          start: col.start,
          end: col.end,
          rawSubject: raw,
          subject: cleanSubject(raw),
          type: detectType(raw, together.length),
          teacher: clean(teacherRow[c]),
          room: clean(roomRow[c]),
          groups: together
        });
      }
      r += 3;
    }

    const slots = Object.values(slotsMap).sort((a, b) => a.num - b.num);
    return { groups, lessons, slots };
  }

  /** Barcha kurslarni birlashtiradi. fetchText(url) => Promise<string> */
  async function loadAll(fetchText) {
    const results = await Promise.all(
      COURSES.map(async (course) => {
        const text = await fetchText(csvUrl(course.gid));
        return { course, ...parseCourseSheet(text, course) };
      })
    );
    const slotsMap = {};
    results.forEach((r) => r.slots.forEach((s) => { slotsMap[s.num] = s; }));
    return {
      source: `https://docs.google.com/spreadsheets/d/${SHEET_ID}`,
      updatedAt: new Date().toISOString(),
      courses: results.map((r) => ({ id: r.course.id, name: r.course.name, gid: r.course.gid })),
      slots: Object.values(slotsMap).sort((a, b) => a.num - b.num),
      groups: results.flatMap((r) => r.groups),
      lessons: results.flatMap((r) => r.lessons)
    };
  }

  return { SHEET_ID, COURSES, DAYS, csvUrl, parseCsv, parseCourseSheet, loadAll, groupCode };
});
