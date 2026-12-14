/**
 * TIMETABLE — APPLICATION LOGIC
 * Ma'lumot: /api/timetable (Google Sheets'dan jonli) → zaxira: /timetable_data.json → localStorage keshi.
 */
(function () {
  'use strict';

  // ==========================================================
  // Sozlamalar
  // ==========================================================
  const DEFAULT_GROUP = '24-310 (EN)';
  const SEMESTER_END = '2027-01-31';   // Taqvim (.ics) takrorlanishi shu sanada to'xtaydi — kerak bo'lsa o'zgartiring
  const NOTIFY_LEAD_MIN = 10;          // Darsdan necha daqiqa oldin eslatish
  const TZ_OFFSET_MS = 5 * 3600 * 1000; // Toshkent: UTC+5 (yozgi vaqt yo'q)
  const WEEK = 7 * 86400;
  const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const STORE = {
    data: 'tt_data_v2', group: 'tt_group', lang: 'timetable_lang',
    theme: 'timetable_theme', notify: 'tt_notify', notified: 'tt_notified', camKey: 'tt_camera_key'
  };
  const CAMERA_REFRESH_MS = 2000;     // Kamera surati necha ms'da yangilanadi

  // ==========================================================
  // Tarjimalar
  // ==========================================================
  const I18N = {
    uz: {
      navSubtext: '1-Semestr • Dars Jadvali',
      heroHeading: 'Haftalik Dars Jadvali',
      heroSub: "{g} guruhi uchun barcha ma'ruzalar, amaliy mashg'ulotlar, o'qituvchilar va auditoriyalar.",
      statLessons: 'Dars / Hafta', statDays: "O'quv kuni", statSubjects: 'Fanlar',
      courseSem: '{c} • 1-SEMESTR', langEN: 'INGLIZ GURUHI', langUZ: "O'ZBEK GURUHI",
      partnersTitle: "Birga o'qiydigan guruhlar",
      partnersNone: "Bu guruh barcha darslarni alohida o'qiydi.",
      partnersHint: "Guruhni bosing — uning jadvali ochiladi",
      lessonsN: '{n} ta dars',
      liveStatus: 'JONLI HOLAT', currentLesson: 'HOZIRGI DARS', nextLesson: 'KEYINGI DARS',
      breakNext: 'TANAFFUS • KEYINGI DARS', noLessonsAtAll: "DARS YO'Q",
      noLessonsGroup: "Bu guruh uchun jadvalda dars topilmadi.",
      untilEnd: 'TUGASHIGA', untilStart: 'BOSHLANISHIGA',
      allDays: 'Barcha kunlar', today: 'Bugun',
      cardsView: 'Kartalar', matrixView: 'Matritsa', dirView: 'Fanlar', roomsView: 'Xonalar',
      searchPlaceholder: "Fan, o'qituvchi, xona yoki guruh...",
      allFilter: 'Barchasi', lectureFilter: "Ma'ruza", practiceFilter: 'Amaliyot',
      exportIcs: 'Taqvim (.ics)', exportIcsHint: "Kalendar ilovalariga qo'shish (.ics)",
      copySchedule: 'Nusxa olish', print: 'Chop etish',
      noLessonsFound: 'Filtrga mos dars topilmadi.',
      todayFree: "Bugun {g} guruhida dars yo'q. Dam oling!",
      together: 'Birga', only: 'Faqat {g}',
      teacher: "O'qituvchi", room: 'Xona', groups: 'Guruhlar', dayTime: 'Kun va vaqt',
      modalTogether: "Birga o'qiydigan guruhlar", modalAlone: 'Faqat shu guruh',
      details: 'Batafsil', copyDetails: "Ma'lumotni nusxalash", close: 'Yopish',
      copied: 'Nusxalandi!', copyFailed: "Nusxalab bo'lmadi", icsDone: 'Taqvim fayli yuklandi (.ics)',
      para: '{n}-para', slotHeader: 'Vaqt / Para',
      days: 'Kunlar', lessonType: "Mashg'ulot turi", weekly: 'Haftalik', perWeek: '{n} marta',
      hoursMin: '{h} soat {m} daq', minutes: '{m} daqiqa',
      breakLabel: 'Tanaffus', now: 'HOZIR',
      loading: 'Jadval yuklanmoqda…',
      loadError: "Jadvalni yuklab bo'lmadi. Internet aloqasini tekshirib, sahifani yangilang.",
      updated: 'Yangilangan: {t}', srcLive: 'jonli (Google Sheets)', srcStatic: 'zaxira nusxa', srcCache: 'saqlangan nusxa (oflayn)',
      groupSelect: 'Guruhni tanlash', langToggle: "Tilni o'zgartirish (UZ / EN)", themeToggle: 'Mavzuni almashtirish',
      notifyToggle: 'Dars eslatmalari',
      notifyOn: "Eslatmalar yoqildi: darsdan {n} daqiqa oldin xabar keladi (sayt yoki ilova ochiq bo'lganda).",
      notifyOff: "Eslatmalar o'chirildi", notifyDenied: 'Brauzer bildirishnomaga ruxsat bermadi',
      notifyUnsupported: "Bu brauzer bildirishnomalarni qo'llamaydi",
      notifyTitle: '{s} — {n} daqiqadan keyin', notifyBody: '{room} • {teacher}',
      roomsDay: 'Kun', roomsSlot: 'Para', roomsBusy: 'Band xonalar', roomsFree: "Bo'sh xonalar",
      roomsHint: "Butun universitet bo'yicha: tanlangan vaqtda qaysi xonada qaysi guruh o'tiribdi.",
      conflict: "Diqqat: bu xonada bir vaqtda turli darslar yozilgan",
      yourGroup: 'Sizning guruhingiz', noneFree: "Bo'sh xona yo'q", noneBusy: 'Bu vaqtda dars yo\'q',
      dShort: 'k', footerTitle: 'Dars jadvali portali', source: 'Manba:',
      copyHeader: '🗓️ {g} — DARS JADVALI (1-semestr)', groupSwitched: '{g} jadvali ochildi',
      cameraLive: 'Xona kamerasi', camConnected: 'Ulangan', camNotConnected: 'Ulanmagan', camOffline: 'OFLAYN', camLiveBadge: 'JONLI',
      camOfflineTitle: 'Kamera hali ulanmagan',
      camOfflineText: "Bu xona kamerasi tizimga ulanganda jonli tasvir shu yerda avtomatik chiqadi.",
      camKeyTitle: 'Kirish kaliti', camKeyText: "Kamera faqat ruxsatli xodimlar uchun. Ma'muriyat bergan kalitni kiriting.",
      camKeyPh: 'Kalit', camKeySubmit: 'Kirish', camKeyWrong: "Kalit noto'g'ri", camKeyForget: 'Kalitni unutish',
      camError: "Kameraga ulanib bo'lmadi. Birozdan keyin qayta urinib ko'ring.", camLoading: 'Ulanmoqda…',
      camUpdated: 'Yangilandi: {t}', camPrivacy: "Faqat ruxsatli xodimlar uchun", camOpen: 'Kamerani ochish',
      camFullscreen: "To'liq ekran (F)", camExitFullscreen: "To'liq ekrandan chiqish (Esc)"
    },
    en: {
      navSubtext: 'Semester 1 • Timetable',
      heroHeading: 'Weekly Timetable',
      heroSub: 'All lectures, practice sessions, professors and rooms for group {g}.',
      statLessons: 'Classes / Week', statDays: 'Study days', statSubjects: 'Subjects',
      courseSem: '{c} • SEMESTER 1', langEN: 'ENGLISH GROUP', langUZ: 'UZBEK GROUP',
      partnersTitle: 'Groups studying together',
      partnersNone: 'This group takes all classes on its own.',
      partnersHint: 'Click a group to open its timetable',
      lessonsN: '{n} classes',
      liveStatus: 'LIVE STATUS', currentLesson: 'CURRENT CLASS', nextLesson: 'NEXT CLASS',
      breakNext: 'BREAK • NEXT CLASS', noLessonsAtAll: 'NO CLASSES',
      noLessonsGroup: 'No classes found for this group.',
      untilEnd: 'ENDS IN', untilStart: 'STARTS IN',
      allDays: 'All days', today: 'Today',
      cardsView: 'Cards', matrixView: 'Matrix', dirView: 'Subjects', roomsView: 'Rooms',
      searchPlaceholder: 'Subject, professor, room or group...',
      allFilter: 'All', lectureFilter: 'Lecture', practiceFilter: 'Practice',
      exportIcs: 'Calendar (.ics)', exportIcsHint: 'Add to calendar apps (.ics)',
      copySchedule: 'Copy', print: 'Print',
      noLessonsFound: 'No classes match your filters.',
      todayFree: 'No classes for {g} today. Enjoy your day!',
      together: 'With', only: '{g} only',
      teacher: 'Professor', room: 'Room', groups: 'Groups', dayTime: 'Day & time',
      modalTogether: 'Groups studying together', modalAlone: 'This group only',
      details: 'Details', copyDetails: 'Copy details', close: 'Close',
      copied: 'Copied!', copyFailed: 'Could not copy', icsDone: 'Calendar file downloaded (.ics)',
      para: 'Slot {n}', slotHeader: 'Time / Slot',
      days: 'Days', lessonType: 'Class type', weekly: 'Weekly', perWeek: '{n}×',
      hoursMin: '{h} h {m} min', minutes: '{m} min',
      breakLabel: 'Break', now: 'NOW',
      loading: 'Loading timetable…',
      loadError: 'Could not load the timetable. Check your connection and refresh.',
      updated: 'Updated: {t}', srcLive: 'live (Google Sheets)', srcStatic: 'backup copy', srcCache: 'saved copy (offline)',
      groupSelect: 'Select group', langToggle: 'Switch language (UZ / EN)', themeToggle: 'Toggle theme',
      notifyToggle: 'Class reminders',
      notifyOn: 'Reminders on: you will be notified {n} minutes before class (while the site or app is open).',
      notifyOff: 'Reminders off', notifyDenied: 'Notification permission was denied',
      notifyUnsupported: 'This browser does not support notifications',
      notifyTitle: '{s} — in {n} minutes', notifyBody: '{room} • {teacher}',
      roomsDay: 'Day', roomsSlot: 'Slot', roomsBusy: 'Occupied rooms', roomsFree: 'Free rooms',
      roomsHint: 'University-wide: which group is in which room at the selected time.',
      conflict: 'Warning: different classes are scheduled in this room at the same time',
      yourGroup: 'Your group', noneFree: 'No free rooms', noneBusy: 'No classes at this time',
      dShort: 'd', footerTitle: 'Timetable portal', source: 'Source:',
      copyHeader: '🗓️ {g} — TIMETABLE (Semester 1)', groupSwitched: 'Opened timetable for {g}',
      cameraLive: 'Room camera', camConnected: 'Connected', camNotConnected: 'Not connected', camOffline: 'OFFLINE', camLiveBadge: 'LIVE',
      camOfflineTitle: 'Camera not connected yet',
      camOfflineText: 'Once this room camera is connected, the live view will appear here automatically.',
      camKeyTitle: 'Access key', camKeyText: 'Camera access is for authorized staff only. Enter the key provided by administration.',
      camKeyPh: 'Key', camKeySubmit: 'Enter', camKeyWrong: 'Wrong key', camKeyForget: 'Forget key',
      camError: 'Could not reach the camera. Please try again shortly.', camLoading: 'Connecting…',
      camUpdated: 'Updated: {t}', camPrivacy: 'Authorized staff only', camOpen: 'Open camera',
      camFullscreen: 'Fullscreen (F)', camExitFullscreen: 'Exit fullscreen (Esc)'
    }
  };

  const DAY_NAMES = {
    uz: { Monday: 'Dushanba', Tuesday: 'Seshanba', Wednesday: 'Chorshanba', Thursday: 'Payshanba', Friday: 'Juma', Saturday: 'Shanba', Sunday: 'Yakshanba' },
    en: { Monday: 'Monday', Tuesday: 'Tuesday', Wednesday: 'Wednesday', Thursday: 'Thursday', Friday: 'Friday', Saturday: 'Saturday', Sunday: 'Sunday' }
  };

  // ==========================================================
  // Holat
  // ==========================================================
  const storage = {
    get(k, fallback = null) { try { const v = localStorage.getItem(k); return v === null ? fallback : v; } catch (e) { return fallback; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* to'lgan yoki taqiqlangan */ } }
  };

  const state = {
    data: null,
    source: null,
    group: null,
    lang: storage.get(STORE.lang) === 'en' ? 'en' : 'uz',
    theme: storage.get(STORE.theme) === 'light' ? 'light' : 'dark',
    notify: storage.get(STORE.notify) === '1',
    day: 'all',
    view: 'cards',
    type: 'all',
    search: '',
    roomsDay: null,
    roomsSlot: null,
    lastDay: null,
    lastMinute: null,
    modalLesson: null,
    modalReturnFocus: null,
    camera: { configured: false, requiresKey: false, rooms: new Set() },
    camTimer: null,
    camGen: 0,
    camObjectUrl: null,
    camError: ''
  };

  // ==========================================================
  // Yordamchi funksiyalar
  // ==========================================================
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad2 = (n) => String(n).padStart(2, '0');
  const toMin = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
  const dayIdx = (d) => DAYS.indexOf(d);
  const byTime = (a, b) => dayIdx(a.day) - dayIdx(b.day) || a.slot - b.slot;
  const t = (key, vars) => {
    let s = I18N[state.lang][key] ?? I18N.uz[key] ?? key;
    if (vars) for (const k in vars) s = s.split(`{${k}}`).join(vars[k]);
    return s;
  };
  const dayName = (d) => DAY_NAMES[state.lang][d] || d;
  const typeLabel = (type) => (type === 'Lecture' ? t('lectureFilter') : t('practiceFilter'));
  const partnersOf = (l) => l.groups.filter((g) => g !== l.group);
  const shortGroup = (g) => g.replace(/\s*\((EN|UZ)\)\s*/i, '');
  const timeRange = (l) => `${l.start} - ${l.end}`;
  const lessonStartSec = (l) => dayIdx(l.day) * 86400 + toMin(l.start) * 60;
  const lessonEndSec = (l) => dayIdx(l.day) * 86400 + toMin(l.end) * 60;

  /** Hozirgi Toshkent vaqti (brauzer qaysi vaqt zonasida bo'lishidan qat'i nazar). */
  function tkNow() {
    const d = new Date(Date.now() + TZ_OFFSET_MS);
    const di = (d.getUTCDay() + 6) % 7; // Dushanba = 0
    const h = d.getUTCHours(), mi = d.getUTCMinutes(), s = d.getUTCSeconds();
    return {
      y: d.getUTCFullYear(), mo: d.getUTCMonth() + 1, d: d.getUTCDate(),
      dayIdx: di, day: DAYS[di], h, mi, s,
      minOfDay: h * 60 + mi,
      weekSec: di * 86400 + h * 3600 + mi * 60 + s
    };
  }

  /** Dars keyingi bo'ladigan sana (bugun hali tugamagan bo'lsa — bugun). */
  function nextDateFor(lesson, now = tkNow()) {
    let diff = (dayIdx(lesson.day) - now.dayIdx + 7) % 7;
    if (diff === 0 && now.minOfDay >= toMin(lesson.end)) diff = 7;
    const dt = new Date(Date.UTC(now.y, now.mo - 1, now.d + diff));
    return `${dt.getUTCFullYear()}${pad2(dt.getUTCMonth() + 1)}${pad2(dt.getUTCDate())}`;
  }

  function fmtDuration(sec) {
    sec = Math.max(0, Math.floor(sec));
    const d = Math.floor(sec / 86400);
    const h = Math.floor((sec % 86400) / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    const hms = `${pad2(h)}:${pad2(m)}:${pad2(s)}`;
    return d > 0 ? `${d}${t('dShort')} ${hms}` : hms;
  }

  function fmtMinutes(total) {
    const h = Math.floor(total / 60), m = total % 60;
    return h > 0 ? t('hoursMin', { h, m }) : t('minutes', { m });
  }

  // ==========================================================
  // Ma'lumot tanlovlari
  // ==========================================================
  function groupInfo(name = state.group) {
    return state.data ? state.data.groups.find((g) => g.name === name) : null;
  }

  function groupLessons(name = state.group) {
    if (!state.data) return [];
    return state.data.lessons.filter((l) => l.group === name).sort(byTime);
  }

  function matchesFilters(l) {
    if (state.type !== 'all' && l.type !== state.type) return false;
    if (state.search) {
      const hay = `${l.subject} ${l.rawSubject} ${l.teacher} ${l.room} ${l.groups.join(' ')} ${typeLabel(l.type)}`.toLowerCase();
      if (!hay.includes(state.search)) return false;
    }
    return true;
  }

  function dayMatches(l) {
    if (state.day === 'all') return true;
    if (state.day === 'today') return l.day === tkNow().day;
    return l.day === state.day;
  }

  const filteredLessons = () => groupLessons().filter((l) => dayMatches(l) && matchesFilters(l));
  const groupDays = () => DAYS.filter((d) => groupLessons().some((l) => l.day === d));

  /** Tanlangan guruh bilan birga o'qiydigan guruhlar va ular bilan nechta umumiy dars. */
  function partnerStats() {
    const counts = {};
    groupLessons().forEach((l) => partnersOf(l).forEach((g) => { counts[g] = (counts[g] || 0) + 1; }));
    return Object.entries(counts).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }

  function findLiveLesson(now = tkNow()) {
    return groupLessons().find((l) => lessonStartSec(l) <= now.weekSec && now.weekSec < lessonEndSec(l)) || null;
  }

  function findNextLesson(now = tkNow()) {
    let best = null, bestDelta = Infinity;
    groupLessons().forEach((l) => {
      const delta = (lessonStartSec(l) - now.weekSec + WEEK) % WEEK || WEEK;
      if (delta < bestDelta) { best = l; bestDelta = delta; }
    });
    return best ? { lesson: best, delta: bestDelta } : null;
  }

  // ==========================================================
  // Ma'lumotni yuklash
  // ==========================================================
  function isValidData(d) {
    return d && Array.isArray(d.lessons) && Array.isArray(d.groups) && Array.isArray(d.slots) && d.groups.length > 0;
  }

  function readCache() {
    try { const d = JSON.parse(storage.get(STORE.data)); return isValidData(d) ? d : null; } catch (e) { return null; }
  }

  async function refreshData() {
    const sources = [['/api/timetable', 'live'], ['/timetable_data.json', 'static']];
    for (const [url, src] of sources) {
      try {
        const res = await fetch(url, { cache: 'no-cache' });
        if (!res.ok) throw new Error(res.status);
        const d = await res.json();
        if (!isValidData(d)) throw new Error('invalid');
        // Zaxira fayl keshdagi jonli nusxadan eski bo'lsa — keshni qoldiramiz
        if (src === 'static' && state.data && state.data.updatedAt > d.updatedAt) return;
        if (src === 'live') storage.set(STORE.data, JSON.stringify(d));
        setData(d, src);
        return;
      } catch (e) { /* keyingi manbaga o'tamiz */ }
    }
    if (!state.data) renderLoadError();
  }

  function setData(d, source) {
    state.data = d;
    state.source = source;
    const fromUrl = resolveGroupParam(new URLSearchParams(location.search).get('g'));
    const saved = storage.get(STORE.group);
    const candidates = [fromUrl, state.group, saved, DEFAULT_GROUP];
    state.group = candidates.find((g) => g && groupInfo(g)) || d.groups[0].name;
    populateGroupSelect();
    renderAll();
  }

  /** "24-310" yoki "24-310-EN" yoki "24-310 (EN)" → to'liq guruh nomi */
  function resolveGroupParam(p) {
    if (!p || !state.data) return null;
    const code = (/\d{2}-\d{3}/.exec(p) || [])[0];
    const g = state.data.groups.find((x) => x.name === p || (code && x.code === code));
    return g ? g.name : null;
  }

  // ==========================================================
  // Render: umumiy
  // ==========================================================
  function renderAll() {
    if (!state.data) return;
    if (state.day !== 'all' && state.day !== 'today' && !groupDays().includes(state.day)) state.day = 'all';
    renderHeader();
    renderPartners();
    renderDayTabs();
    renderActiveView();
    renderFooterMeta();
    state.lastMinute = null;
    tick();
  }

  function renderHeader() {
    const g = groupInfo();
    const lessons = groupLessons();
    const code = g ? g.code : '';
    $('brandLogo').textContent = code.split('-')[1] || '—';
    $('brandGroupName').textContent = state.group;
    $('brandCourseTag').textContent = g ? `${g.course}-KURS` : '';
    $('heroGroupPill').textContent = state.group;
    $('heroCoursePill').textContent = g ? t('courseSem', { c: `${g.course}-KURS` }) : '';
    $('heroLangPill').textContent = g && g.lang === 'UZ' ? t('langUZ') : t('langEN');
    $('heroSubHeading').textContent = t('heroSub', { g: state.group });
    $('statLessons').textContent = lessons.length;
    $('statDays').textContent = new Set(lessons.map((l) => l.day)).size;
    $('statSubjects').textContent = new Set(lessons.map((l) => l.subject)).size;
    $('footerGroup').textContent = state.group;
    document.title = `${state.group} TimeTable | ${state.lang === 'uz' ? 'Dars Jadvali' : 'Timetable'}`;
  }

  function renderPartners() {
    const stats = partnerStats();
    const el = $('partnersStrip');
    if (!groupLessons().length) { el.innerHTML = ''; return; }
    el.innerHTML = `
      <div class="partners-head">
        <span class="partners-title">${esc(t('partnersTitle'))}</span>
        ${stats.length ? `<span class="partners-hint">${esc(t('partnersHint'))}</span>` : ''}
      </div>
      <div class="partners-list">
        ${stats.length
          ? stats.map(([g, n]) => `
            <button class="partner-chip" data-group="${esc(g)}" title="${esc(g)}">
              <span class="partner-name">${esc(g)}</span>
              <span class="partner-count">${esc(t('lessonsN', { n }))}</span>
            </button>`).join('')
          : `<span class="partners-none">${esc(t('partnersNone'))}</span>`}
      </div>`;
  }

  function populateGroupSelect() {
    const sel = $('groupSelect');
    const byCourse = {};
    state.data.groups.forEach((g) => { (byCourse[g.course] = byCourse[g.course] || []).push(g); });
    sel.innerHTML = Object.keys(byCourse).sort().map((c) => `
      <optgroup label="${esc(c)}-kurs">
        ${byCourse[c].map((g) => `<option value="${esc(g.name)}">${esc(g.name)}</option>`).join('')}
      </optgroup>`).join('');
    sel.value = state.group;
  }

  function renderDayTabs() {
    const now = tkNow();
    const lessons = groupLessons();
    const count = (pred) => lessons.filter(pred).length;
    const tabs = [
      { key: 'all', label: t('allDays'), n: lessons.length },
      { key: 'today', label: t('today'), n: count((l) => l.day === now.day) },
      ...groupDays().map((d) => ({ key: d, label: dayName(d), n: count((l) => l.day === d), isToday: d === now.day }))
    ];
    $('dayTabsNav').innerHTML = tabs.map((tab) => `
      <button class="day-tab${state.day === tab.key ? ' active' : ''}${tab.isToday ? ' is-today' : ''}" data-day="${esc(tab.key)}" aria-pressed="${state.day === tab.key}">
        <span class="tab-name">${esc(tab.label)}</span>
        <span class="tab-count">${tab.n}</span>
      </button>`).join('');
  }

  function renderFooterMeta() {
    if (!state.data) return;
    const d = new Date(new Date(state.data.updatedAt).getTime() + TZ_OFFSET_MS);
    const stamp = `${pad2(d.getUTCDate())}.${pad2(d.getUTCMonth() + 1)}.${d.getUTCFullYear()} ${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}`;
    const src = { live: t('srcLive'), static: t('srcStatic'), cache: t('srcCache') }[state.source] || '';
    $('dataMeta').textContent = `${t('updated', { t: stamp })} • ${src}`;
  }

  function renderActiveView() {
    if (!state.data) return;
    if (state.view === 'matrix') renderMatrixView();
    else if (state.view === 'directory') renderDirectoryView();
    else if (state.view === 'rooms') renderRoomsView();
    else renderCardsView();
    markLive();
  }

  function emptyState(title, sub = '') {
    return `
      <div class="empty-day-banner">
        <div class="empty-day-icon">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="8" y1="12" x2="16" y2="12"></line></svg>
        </div>
        <h3>${esc(title)}</h3>
        ${sub ? `<p>${esc(sub)}</p>` : ''}
      </div>`;
  }

  function renderLoading() {
    $('mainContentArea').innerHTML = `<div class="loading-state"><span class="spinner"></span>${esc(t('loading'))}</div>`;
  }

  function renderLoadError() {
    $('mainContentArea').innerHTML = emptyState(t('loadError'));
    $('currentLessonTitle').textContent = t('loadError');
  }

  // ==========================================================
  // Ko'rinish 1: Kartalar
  // ==========================================================
  function renderCardsView() {
    const lessons = filteredLessons();
    const main = $('mainContentArea');
    if (!groupLessons().length) { main.innerHTML = emptyState(t('noLessonsGroup')); return; }
    if (!lessons.length) {
      const todayEmpty = state.day === 'today' && !state.search && state.type === 'all';
      main.innerHTML = todayEmpty ? emptyState(t('todayFree', { g: state.group })) : emptyState(t('noLessonsFound'));
      return;
    }
    const today = tkNow().day;
    main.innerHTML = DAYS.map((day) => {
      const dayLessons = lessons.filter((l) => l.day === day);
      if (!dayLessons.length) return '';
      let cards = '';
      dayLessons.forEach((l, i) => {
        const prev = dayLessons[i - 1];
        if (prev) {
          const gap = toMin(l.start) - toMin(prev.end);
          if (gap > 10) cards += `<div class="break-divider"><span>${esc(t('breakLabel'))} • ${esc(prev.end)}–${esc(l.start)} • ${esc(fmtMinutes(gap))}</span></div>`;
        }
        cards += lessonCardHtml(l);
      });
      return `
        <section class="day-group-section" id="daySection-${day}">
          <div class="day-group-header">
            <div class="day-group-title">
              <h2>${esc(dayName(day))}</h2>
              <span class="day-badge-counter">${esc(t('lessonsN', { n: dayLessons.length }))}</span>
              ${day === today ? `<span class="hero-pill primary today-pill">${esc(t('today').toUpperCase())}</span>` : ''}
            </div>
            <div class="day-summary-text">${esc(dayLessons[0].start)} – ${esc(dayLessons[dayLessons.length - 1].end)}</div>
          </div>
          <div class="cards-grid">${cards}</div>
        </section>`;
    }).join('');
  }

  function lessonCardHtml(l) {
    const partners = partnersOf(l);
    return `
      <article class="lesson-card" data-id="${esc(l.id)}" tabindex="0" role="button" aria-label="${esc(`${l.subject}, ${dayName(l.day)} ${timeRange(l)}, ${l.room}`)}">
        <div>
          <div class="card-header-row">
            <div class="slot-time-pill">
              <span class="slot-number">${pad2(l.slot)}</span>
              <span class="slot-clock">${esc(timeRange(l))}</span>
            </div>
            <span class="live-badge">${esc(t('now'))}</span>
            <span class="type-tag ${l.type.toLowerCase()}">${esc(typeLabel(l.type))}</span>
          </div>
          <h3 class="card-subject">${esc(l.subject)}</h3>
          <div class="card-details-list">
            <div class="detail-row">
              <svg class="detail-icon" viewBox="0 0 24 24" fill="none" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
              <span class="detail-text">${esc(t('teacher'))}: <strong>${esc(l.teacher || '—')}</strong></span>
            </div>
            <div class="detail-row">
              <svg class="detail-icon" viewBox="0 0 24 24" fill="none" stroke-width="2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path><polyline points="9 22 9 12 15 12 15 22"></polyline></svg>
              <span class="detail-text">${esc(t('room'))}: <strong>${esc(l.room || '—')}</strong></span>
            </div>
          </div>
        </div>
        <div class="card-footer-row">
          <div class="cohort-tag${partners.length ? ' is-shared' : ''}">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
            <span class="cohort-badge">${partners.length
              ? `${esc(t('together'))}: ${partners.map((g) => `<strong>${esc(shortGroup(g))}</strong>`).join(', ')}`
              : esc(t('only', { g: shortGroup(l.group) }))}</span>
          </div>
          <span class="card-action-hint">${esc(t('details'))} &rarr;</span>
        </div>
      </article>`;
  }

  // ==========================================================
  // Ko'rinish 2: Matritsa
  // ==========================================================
  function renderMatrixView() {
    const lessons = groupLessons();
    const main = $('mainContentArea');
    if (!lessons.length) { main.innerHTML = emptyState(t('noLessonsGroup')); return; }
    const now = tkNow();
    let days = groupDays();
    if (state.day === 'today') days = [now.day];
    else if (state.day !== 'all') days = [state.day];

    const usedSlots = new Set(lessons.map((l) => l.slot));
    const slots = state.data.slots.filter((s) => usedSlots.has(s.num) || s.num <= Math.max(...usedSlots));

    const rows = slots.map((slot) => {
      const cells = days.map((d) => {
        const l = lessons.find((x) => x.day === d && x.slot === slot.num);
        if (!l) return `<td class="matrix-cell-empty" data-day="${d}" data-slot="${slot.num}">—</td>`;
        const partners = partnersOf(l);
        return `
          <td data-day="${d}" data-slot="${slot.num}">
            <div class="matrix-lesson-pill${matchesFilters(l) ? '' : ' is-dimmed'}" data-id="${esc(l.id)}" tabindex="0" role="button">
              <div class="matrix-subj-name">
                <span>${esc(l.subject)}</span>
                <span class="type-tag ${l.type.toLowerCase()} type-tag-sm">${esc(typeLabel(l.type))}</span>
              </div>
              <div class="matrix-meta">
                <span><strong>${esc(l.room)}</strong></span><span>•</span><span>${esc(l.teacher)}</span>
              </div>
              ${partners.length ? `<div class="matrix-partners">+ ${partners.map((g) => esc(shortGroup(g))).join(', ')}</div>` : ''}
            </div>
          </td>`;
      }).join('');
      return `
        <tr data-slot-row="${slot.num}">
          <td class="slot-col">${esc(t('para', { n: slot.num }))}<span>${esc(slot.start)} - ${esc(slot.end)}</span></td>
          ${cells}
        </tr>`;
    }).join('');

    main.innerHTML = `
      <div class="matrix-view-container">
        <table class="matrix-table">
          <thead><tr>
            <th class="matrix-slot-head">${esc(t('slotHeader'))}</th>
            ${days.map((d) => `<th class="${d === now.day ? 'is-today' : ''}">${esc(dayName(d))}</th>`).join('')}
          </tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>`;
  }

  // ==========================================================
  // Ko'rinish 3: Fanlar
  // ==========================================================
  function renderDirectoryView() {
    const lessons = filteredLessons();
    const main = $('mainContentArea');
    if (!lessons.length) { main.innerHTML = emptyState(groupLessons().length ? t('noLessonsFound') : t('noLessonsGroup')); return; }
    const map = new Map();
    lessons.forEach((l) => {
      if (!map.has(l.subject)) map.set(l.subject, { name: l.subject, teachers: new Set(), rooms: new Set(), types: new Set(), days: new Set(), partners: new Set(), count: 0, minutes: 0 });
      const s = map.get(l.subject);
      if (l.teacher) s.teachers.add(l.teacher);
      if (l.room) s.rooms.add(l.room);
      s.types.add(typeLabel(l.type));
      s.days.add(l.day);
      partnersOf(l).forEach((g) => s.partners.add(g));
      s.count++;
      s.minutes += toMin(l.end) - toMin(l.start);
    });
    main.innerHTML = `<div class="directory-grid">${[...map.values()].map((s) => `
      <div class="directory-card">
        <div>
          <div class="directory-card-top">
            <div class="directory-card-body">
              <h3>${esc(s.name)}</h3>
              <div class="directory-prof-info">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
                <span>${esc([...s.teachers].join(', ') || '—')}</span>
              </div>
            </div>
            <div class="directory-icon">${s.count}×</div>
          </div>
          <div class="directory-facts">
            <div><strong>${esc(t('room'))}:</strong> ${esc([...s.rooms].join(', ') || '—')}</div>
            <div><strong>${esc(t('days'))}:</strong> ${esc(DAYS.filter((d) => s.days.has(d)).map(dayName).join(', '))}</div>
            <div><strong>${esc(t('together'))}:</strong> ${s.partners.size
              ? [...s.partners].map((g) => `<button class="inline-group-link" data-group="${esc(g)}">${esc(g)}</button>`).join(', ')
              : esc(t('modalAlone'))}</div>
          </div>
        </div>
        <div class="directory-stats-row">
          <div class="dir-stat">${esc(t('lessonType'))}<strong>${esc([...s.types].join(' / '))}</strong></div>
          <div class="dir-stat">${esc(t('weekly'))}<strong>${esc(fmtMinutes(s.minutes))}</strong></div>
        </div>
      </div>`).join('')}</div>`;
  }

  // ==========================================================
  // Ko'rinish 4: Xonalar (butun universitet bo'yicha)
  // ==========================================================
  function defaultRoomsSelection() {
    const now = tkNow();
    const slots = state.data.slots;
    let slot = slots.find((s) => now.minOfDay < toMin(s.end)) || slots[0];
    return { day: now.day, slot: slot.num };
  }

  function renderRoomsView() {
    const def = defaultRoomsSelection();
    const day = state.roomsDay || (DAYS.includes(state.day) ? state.day : def.day);
    const slotNum = state.roomsSlot || def.slot;
    const all = state.data.lessons;
    const allRooms = [...new Set(all.map((l) => l.room).filter(Boolean))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

    // Xona → shu vaqtdagi darslar (bir xil fan/o'qituvchi birlashtiriladi)
    const busy = new Map();
    all.filter((l) => l.day === day && l.slot === slotNum && l.room).forEach((l) => {
      if (!busy.has(l.room)) busy.set(l.room, new Map());
      const key = `${l.subject}|${l.teacher}`;
      const entry = busy.get(l.room).get(key) || { lesson: l, groups: new Set(), mine: false };
      l.groups.forEach((g) => entry.groups.add(g));
      if (l.group === state.group) { entry.mine = true; entry.lesson = l; }
      busy.get(l.room).set(key, entry);
    });

    const q = state.search;
    const roomMatches = (room, entries) => !q || room.toLowerCase().includes(q) ||
      entries.some((e) => `${e.lesson.subject} ${e.lesson.teacher} ${[...e.groups].join(' ')}`.toLowerCase().includes(q));

    const busyRooms = [...busy.keys()].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
      .filter((r) => roomMatches(r, [...busy.get(r).values()]));
    const freeRooms = allRooms.filter((r) => !busy.has(r) && (!q || r.toLowerCase().includes(q)));
    const slotInfo = state.data.slots.find((s) => s.num === slotNum);

    $('mainContentArea').innerHTML = `
      <div class="rooms-view">
        <div class="rooms-controls">
          <label>${esc(t('roomsDay'))}
            <select id="roomsDaySel">${DAYS.map((d) => `<option value="${d}"${d === day ? ' selected' : ''}>${esc(dayName(d))}</option>`).join('')}</select>
          </label>
          <label>${esc(t('roomsSlot'))}
            <select id="roomsSlotSel">${state.data.slots.map((s) => `<option value="${s.num}"${s.num === slotNum ? ' selected' : ''}>${esc(t('para', { n: s.num }))} • ${esc(s.start)}–${esc(s.end)}</option>`).join('')}</select>
          </label>
          <p class="rooms-hint">${esc(t('roomsHint'))}</p>
        </div>

        <h3 class="rooms-section-title">${esc(t('roomsBusy'))} <span class="day-badge-counter">${busyRooms.length}</span>
          <span class="rooms-when">${esc(dayName(day))}${slotInfo ? ` • ${esc(slotInfo.start)}–${esc(slotInfo.end)}` : ''}</span></h3>
        <div class="rooms-grid">
          ${busyRooms.length ? busyRooms.map((room) => {
            const entries = [...busy.get(room).values()];
            const mine = entries.some((e) => e.mine);
            return `
              <div class="room-card${mine ? ' is-mine' : ''}">
                <div class="room-card-head">
                  <span class="room-name">${esc(room)}</span>
                  <span class="room-head-actions">
                    ${mine ? `<span class="hero-pill primary type-tag-sm">${esc(t('yourGroup'))}</span>` : ''}
                    <button class="room-cam-btn${cameraAvailable(room) ? ' is-on' : ''}" data-camera-id="${esc(entries[0].lesson.id)}" title="${esc(`${t('camOpen')} — ${cameraAvailable(room) ? t('camConnected') : t('camNotConnected')}`)}" aria-label="${esc(t('camOpen'))}">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="23 7 16 12 23 17 23 7"></polygon><rect x="1" y="5" width="15" height="14" rx="2" ry="2"></rect></svg>
                    </button>
                  </span>
                </div>
                ${entries.length > 1 ? `<div class="room-conflict">⚠ ${esc(t('conflict'))}</div>` : ''}
                ${entries.map((e) => `
                  <div class="room-lesson" data-id="${esc(e.lesson.id)}" tabindex="0" role="button">
                    <div class="room-lesson-subj">${esc(e.lesson.subject)} <span class="type-tag ${e.lesson.type.toLowerCase()} type-tag-sm">${esc(typeLabel(e.lesson.type))}</span></div>
                    <div class="room-lesson-meta">${esc(e.lesson.teacher)}</div>
                    <div class="room-groups">${[...e.groups].sort().map((g) => `<button class="mini-chip${g === state.group ? ' is-active' : ''}" data-group="${esc(g)}">${esc(g)}</button>`).join('')}</div>
                  </div>`).join('')}
              </div>`;
          }).join('') : `<p class="rooms-empty">${esc(t('noneBusy'))}</p>`}
        </div>

        <h3 class="rooms-section-title">${esc(t('roomsFree'))} <span class="day-badge-counter">${freeRooms.length}</span></h3>
        <div class="free-rooms">
          ${freeRooms.length ? freeRooms.map((r) => `<span class="free-room-chip">${esc(r)}</span>`).join('') : `<p class="rooms-empty">${esc(t('noneFree'))}</p>`}
        </div>
      </div>`;
  }

  // ==========================================================
  // Jonli holat, soat, "hozir" belgisi, eslatmalar
  // ==========================================================
  function tick() {
    const now = tkNow();
    $('liveTimeDisplay').textContent = `${pad2(now.h)}:${pad2(now.mi)}:${pad2(now.s)}`;
    $('liveDayDisplay').textContent = dayName(now.day);

    if (!state.data) return;

    // Kun almashsa — tablar va ko'rinishni yangilash
    if (state.lastDay && state.lastDay !== now.day) { renderDayTabs(); renderActiveView(); }
    state.lastDay = now.day;

    const minuteKey = `${now.day}-${now.minOfDay}`;
    if (state.lastMinute !== minuteKey) { state.lastMinute = minuteKey; markLive(); }

    updateLiveBanner(now);
    checkNotifications(now);
  }

  function updateLiveBanner(now) {
    const banner = $('liveStatusBanner');
    const bar = $('liveProgressBar');
    const live = findLiveLesson(now);
    const describe = (l, withDay) => {
      const parts = [withDay ? `${dayName(l.day)}, ${timeRange(l)}` : t('para', { n: l.slot }), l.room, l.teacher].filter(Boolean);
      const p = partnersOf(l);
      if (p.length) parts.push(`${t('together')}: ${p.map(shortGroup).join(', ')}`);
      return parts.join(' • ');
    };

    if (live) {
      const start = lessonStartSec(live), end = lessonEndSec(live);
      banner.classList.add('is-active');
      $('statusLeadLabel').textContent = t('currentLesson');
      $('currentLessonTitle').textContent = live.subject;
      $('currentLessonDesc').textContent = describe(live, false);
      $('countdownLabel').textContent = t('untilEnd');
      $('countdownTimer').textContent = fmtDuration(end - now.weekSec);
      bar.style.width = `${((now.weekSec - start) / (end - start)) * 100}%`;
      return;
    }

    banner.classList.remove('is-active');
    bar.style.width = '0%';
    const next = findNextLesson(now);
    if (!next) {
      $('statusLeadLabel').textContent = t('noLessonsAtAll');
      $('currentLessonTitle').textContent = t('noLessonsGroup');
      $('currentLessonDesc').textContent = state.group;
      $('countdownLabel').textContent = '';
      $('countdownTimer').textContent = '--:--:--';
      return;
    }
    const isToday = next.lesson.day === now.day && next.delta < 86400;
    const hadLessonToday = groupLessons().some((l) => l.day === now.day && toMin(l.end) <= now.minOfDay);
    $('statusLeadLabel').textContent = isToday
      ? (hadLessonToday ? t('breakNext') : `${t('nextLesson')} • ${t('today').toUpperCase()}`)
      : `${t('nextLesson')} • ${dayName(next.lesson.day).toUpperCase()}`;
    $('currentLessonTitle').textContent = next.lesson.subject;
    $('currentLessonDesc').textContent = describe(next.lesson, !isToday);
    $('countdownLabel').textContent = t('untilStart');
    $('countdownTimer').textContent = fmtDuration(next.delta);
  }

  /** Hozir o'tayotgan darsni kartalar/matritsada belgilaydi (DOM'ni qayta chizmasdan). */
  function markLive() {
    const now = tkNow();
    const live = findLiveLesson(now);
    document.querySelectorAll('.is-live').forEach((el) => el.classList.remove('is-live'));
    document.querySelectorAll('.is-now').forEach((el) => el.classList.remove('is-now'));
    if (live) document.querySelectorAll(`[data-id="${CSS.escape(live.id)}"]`).forEach((el) => el.classList.add('is-live'));
    const slot = state.data && state.data.slots.find((s) => toMin(s.start) <= now.minOfDay && now.minOfDay < toMin(s.end));
    if (slot) {
      document.querySelectorAll(`[data-slot-row="${slot.num}"] .slot-col`).forEach((el) => el.classList.add('is-now'));
      document.querySelectorAll(`td[data-day="${now.day}"][data-slot="${slot.num}"]`).forEach((el) => el.classList.add('is-now'));
    }
  }

  function getNotified() {
    try { return JSON.parse(storage.get(STORE.notified, '[]')); } catch (e) { return []; }
  }

  function checkNotifications(now) {
    if (!state.notify || !('Notification' in window) || Notification.permission !== 'granted') return;
    const next = findNextLesson(now);
    if (!next || next.delta > NOTIFY_LEAD_MIN * 60) return;
    const key = `${state.group}|${next.lesson.id}|${nextDateFor(next.lesson, now)}`;
    const sent = getNotified();
    if (sent.includes(key)) return;
    storage.set(STORE.notified, JSON.stringify([...sent, key].slice(-50)));
    const mins = Math.max(1, Math.round(next.delta / 60));
    const title = t('notifyTitle', { s: next.lesson.subject, n: mins });
    const opts = { body: t('notifyBody', { room: next.lesson.room, teacher: next.lesson.teacher }), icon: '/icons/icon-192.png', badge: '/icons/icon-192.png', tag: key };
    const fallback = () => { try { new Notification(title, opts); } catch (e) { /* mobil brauzerlar faqat SW orqali */ } };
    if (navigator.serviceWorker && navigator.serviceWorker.controller) {
      navigator.serviceWorker.ready.then((reg) => reg.showNotification(title, opts)).catch(fallback);
    } else fallback();
  }

  async function toggleNotifications() {
    if (!('Notification' in window)) { showToast(t('notifyUnsupported')); return; }
    if (state.notify) {
      state.notify = false;
      storage.set(STORE.notify, '0');
      showToast(t('notifyOff'));
    } else {
      const perm = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
      if (perm !== 'granted') { showToast(t('notifyDenied')); return; }
      state.notify = true;
      storage.set(STORE.notify, '1');
      showToast(t('notifyOn', { n: NOTIFY_LEAD_MIN }));
    }
    updateNotifyButton();
  }

  function updateNotifyButton() {
    const btn = $('notifyToggleBtn');
    btn.classList.toggle('is-on', state.notify);
    btn.setAttribute('aria-pressed', String(state.notify));
  }

  // ==========================================================
  // Modal
  // ==========================================================
  function findLessonById(id) {
    return state.data ? state.data.lessons.find((l) => l.id === id) : null;
  }

  function openModal(lesson, { camera = false } = {}) {
    state.modalLesson = lesson;
    state.modalReturnFocus = document.activeElement;
    $('modalSubjectTitle').textContent = lesson.subject;
    $('modalTypeTag').textContent = typeLabel(lesson.type).toUpperCase();
    $('modalTypeTag').className = `type-tag ${lesson.type.toLowerCase()}`;
    $('modalSlotTag').textContent = t('para', { n: lesson.slot }).toUpperCase();
    $('modalTimeVal').textContent = `${dayName(lesson.day)}, ${timeRange(lesson)}`;
    $('modalTeacherVal').textContent = lesson.teacher || '—';
    $('modalRoomVal').textContent = lesson.room || '—';
    $('modalGroupsVal').innerHTML = `<span class="modal-group-chips">${lesson.groups.map((g) =>
      `<button class="mini-chip${g === state.group ? ' is-active' : ''}" data-group="${esc(g)}">${esc(g)}</button>`).join('')}</span>
      ${lesson.groups.length === 1 ? `<small class="modal-alone">${esc(t('modalAlone'))}</small>` : ''}`;
    $('modalGoogleCalBtn').href = googleCalendarUrl(lesson);
    resetCameraPanel(lesson);
    const backdrop = $('lessonModalBackdrop');
    backdrop.classList.add('is-open');
    backdrop.setAttribute('aria-hidden', 'false');
    $('modalCloseBtn').focus();
    if (camera) toggleCamera(true);
  }

  function closeModal() {
    const backdrop = $('lessonModalBackdrop');
    if (!backdrop.classList.contains('is-open')) return;
    backdrop.classList.remove('is-open');
    backdrop.setAttribute('aria-hidden', 'true');
    exitCameraFullscreen();
    stopCamera();
    state.modalLesson = null;
    if (state.modalReturnFocus && document.contains(state.modalReturnFocus)) state.modalReturnFocus.focus();
  }

  function trapFocus(e) {
    if (e.key !== 'Tab' || !$('lessonModalBackdrop').classList.contains('is-open')) return;
    const focusables = [...$('lessonModalContent').querySelectorAll('button, a[href], [tabindex]:not([tabindex="-1"])')];
    if (!focusables.length) return;
    const first = focusables[0], last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  function lessonText(l) {
    const p = partnersOf(l);
    return [
      `📚 ${l.subject} (${typeLabel(l.type)})`,
      `• ${t('dayTime')}: ${dayName(l.day)}, ${timeRange(l)} (${t('para', { n: l.slot })})`,
      `• ${t('room')}: ${l.room}`,
      `• ${t('teacher')}: ${l.teacher}`,
      `• ${t('groups')}: ${l.groups.join(', ')}${p.length ? '' : ` (${t('modalAlone')})`}`
    ].join('\n');
  }

  // ==========================================================
  // Xona kamerasi (/api/camera sozlanganda avtomatik ishlaydi)
  // ==========================================================
  const camRoomKey = (room) => (/\d{2,4}/.exec(String(room || '')) || [])[0] || '';
  const cameraAvailable = (room) => state.camera.configured && state.camera.rooms.has(camRoomKey(room));
  const CAM_ICON_OFF = '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M16 16v1a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2m5.66 0H14a2 2 0 0 1 2 2v3.34l1 1L23 7v10"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>';

  const FS_ICON_ENTER = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="15 3 21 3 21 9"></polyline><polyline points="9 21 3 21 3 15"></polyline><line x1="21" y1="3" x2="14" y2="10"></line><line x1="3" y1="21" x2="10" y2="14"></line></svg>';
  const FS_ICON_EXIT = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="4 14 10 14 10 20"></polyline><polyline points="20 10 14 10 14 4"></polyline><line x1="14" y1="10" x2="21" y2="3"></line><line x1="3" y1="21" x2="10" y2="14"></line></svg>';

  // ---- To'liq ekran: Fullscreen API, bo'lmasa (iPhone) CSS orqali butun ekran ----
  const cameraFrameEl = () => document.querySelector('#cameraPanel .camera-frame');
  const nativeFsElement = () => document.fullscreenElement || document.webkitFullscreenElement || null;
  const isPseudoFs = () => { const f = cameraFrameEl(); return Boolean(f && f.classList.contains('is-pseudo-fs')); };
  const isCameraFullscreen = () => { const f = cameraFrameEl(); return Boolean(f && (nativeFsElement() === f || isPseudoFs())); };

  function setPseudoFs(on) {
    const f = cameraFrameEl();
    if (f) f.classList.toggle('is-pseudo-fs', on);
    $('lessonModalBackdrop').classList.toggle('cam-fs-active', on);
    document.body.classList.toggle('no-scroll', on);
    updateFsButton();
  }

  async function enterCameraFullscreen() {
    const f = cameraFrameEl();
    if (!f) return;
    const req = f.requestFullscreen || f.webkitRequestFullscreen;
    try {
      if (!req) throw new Error('unsupported');
      await req.call(f);
      // Telefonda gorizontal holatga o'tkazishga urinish (qo'llamasa — jim o'tamiz)
      if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {});
    } catch (e) {
      setPseudoFs(true);
    }
    updateFsButton();
  }

  function exitCameraFullscreen() {
    if (isPseudoFs()) setPseudoFs(false);
    const el = nativeFsElement();
    if (el && el.classList && el.classList.contains('camera-frame')) {
      const exit = document.exitFullscreen || document.webkitExitFullscreen;
      if (exit) Promise.resolve(exit.call(document)).catch(() => {});
    }
    if (screen.orientation && screen.orientation.unlock) { try { screen.orientation.unlock(); } catch (e) { /* */ } }
    $('lessonModalBackdrop').classList.remove('cam-fs-active');
    document.body.classList.remove('no-scroll');
  }

  function toggleCameraFullscreen() {
    if (isCameraFullscreen()) exitCameraFullscreen(); else enterCameraFullscreen();
  }

  function updateFsButton() {
    const btn = $('cameraFsBtn');
    if (!btn) return;
    const on = isCameraFullscreen();
    btn.innerHTML = on ? FS_ICON_EXIT : FS_ICON_ENTER;
    const label = on ? t('camExitFullscreen') : t('camFullscreen');
    btn.title = label;
    btn.setAttribute('aria-label', label);
  }

  async function loadCameraStatus() {
    try {
      const res = await fetch('/api/camera?status=1', { cache: 'no-store' });
      if (!res.ok) throw new Error(res.status);
      const d = await res.json();
      state.camera = { configured: Boolean(d.configured), requiresKey: Boolean(d.requiresKey), rooms: new Set((d.rooms || []).map(String)) };
    } catch (e) {
      state.camera = { configured: false, requiresKey: false, rooms: new Set() };
    }
    if (state.view === 'rooms') renderActiveView();
  }

  function resetCameraPanel(lesson) {
    stopCamera();
    state.camError = '';
    const on = cameraAvailable(lesson.room);
    $('cameraStatus').classList.toggle('is-on', on);
    $('cameraStatusText').textContent = on ? t('camConnected') : t('camNotConnected');
    $('cameraToggleBtn').setAttribute('aria-expanded', 'false');
    $('cameraPanel').hidden = true;
    $('cameraPanel').innerHTML = '';
  }

  function toggleCamera(forceOpen) {
    const panel = $('cameraPanel');
    const open = forceOpen === true ? true : panel.hidden;
    panel.hidden = !open;
    $('cameraToggleBtn').setAttribute('aria-expanded', String(open));
    if (open) renderCameraPanel(); else { exitCameraFullscreen(); stopCamera(); }
  }

  function cameraFrameHtml(room, badge, inner, footer) {
    return `
      <div class="camera-frame">
        ${inner}
        <span class="cam-corner cam-tl">${esc(room)}</span>
        <span class="cam-corner cam-tr ${badge.cls}">${esc(badge.text)}</span>
        <span class="cam-corner cam-bl" id="cameraStamp">${esc(footer)}</span>
        <button type="button" class="cam-fs-btn" id="cameraFsBtn" title="${esc(t('camFullscreen'))}" aria-label="${esc(t('camFullscreen'))}">${FS_ICON_ENTER}</button>
      </div>
      <p class="camera-note">🔒 ${esc(t('camPrivacy'))}</p>`;
  }

  function renderCameraPanel() {
    const l = state.modalLesson;
    if (!l) return;
    const panel = $('cameraPanel');
    stopCamera();
    if (isPseudoFs()) setPseudoFs(false);

    if (!cameraAvailable(l.room)) {
      panel.innerHTML = cameraFrameHtml(l.room, { cls: 'is-offline', text: t('camOffline') }, `
        <div class="camera-placeholder">
          ${CAM_ICON_OFF}
          <strong>${esc(t('camOfflineTitle'))}</strong>
          <span>${esc(t('camOfflineText'))}</span>
        </div>`, '--:--:--');
      return;
    }

    if (state.camera.requiresKey && !storage.get(STORE.camKey)) {
      panel.innerHTML = `
        <form class="camera-key-form" id="cameraKeyForm">
          <strong>${esc(t('camKeyTitle'))}</strong>
          <span>${esc(t('camKeyText'))}</span>
          ${state.camError ? `<span class="camera-key-error">${esc(state.camError)}</span>` : ''}
          <div class="camera-key-row">
            <input type="password" id="cameraKeyInput" autocomplete="off" placeholder="${esc(t('camKeyPh'))}" required>
            <button type="submit" class="btn-primary">${esc(t('camKeySubmit'))}</button>
          </div>
        </form>`;
      $('cameraKeyInput').focus();
      return;
    }

    panel.innerHTML = cameraFrameHtml(l.room, { cls: 'is-live', text: t('camLiveBadge') }, `
        <img id="cameraImg" alt="${esc(`${t('cameraLive')}: ${l.room}`)}">
        <div class="camera-placeholder camera-loading" id="cameraLoading"><span class="spinner"></span><span>${esc(t('camLoading'))}</span></div>`, '')
      + (state.camera.requiresKey ? `<button class="camera-forget" id="cameraForgetBtn">${esc(t('camKeyForget'))}</button>` : '');
    pollCamera(l.room, state.camGen);
  }

  async function pollCamera(room, gen) {
    const alive = () => gen === state.camGen && state.modalLesson && state.modalLesson.room === room && !$('cameraPanel').hidden;
    if (!alive()) return;
    try {
      const headers = {};
      const key = storage.get(STORE.camKey);
      if (key) headers['X-Camera-Key'] = key;
      const res = await fetch(`/api/camera?room=${encodeURIComponent(camRoomKey(room))}&t=${Date.now()}`, { headers, cache: 'no-store' });
      if (!alive()) return;
      if (res.status === 401) {
        try { localStorage.removeItem(STORE.camKey); } catch (e) { /* */ }
        state.camError = t('camKeyWrong');
        renderCameraPanel();
        return;
      }
      if (!res.ok) throw new Error(res.status);
      const blob = await res.blob();
      const img = $('cameraImg');
      if (!img || !alive()) return;
      const url = URL.createObjectURL(blob);
      img.onload = () => { if (state.camObjectUrl && state.camObjectUrl !== url) URL.revokeObjectURL(state.camObjectUrl); state.camObjectUrl = url; };
      img.src = url;
      const loading = $('cameraLoading');
      if (loading) loading.remove();
      const now = tkNow();
      const stamp = $('cameraStamp');
      if (stamp) stamp.textContent = t('camUpdated', { t: `${pad2(now.h)}:${pad2(now.mi)}:${pad2(now.s)}` });
    } catch (e) {
      const loading = $('cameraLoading');
      if (loading) loading.innerHTML = `${CAM_ICON_OFF}<span>${esc(t('camError'))}</span>`;
    }
    if (alive()) state.camTimer = setTimeout(() => pollCamera(room, gen), CAMERA_REFRESH_MS);
  }

  function stopCamera() {
    state.camGen++;
    clearTimeout(state.camTimer);
    state.camTimer = null;
    if (state.camObjectUrl) { URL.revokeObjectURL(state.camObjectUrl); state.camObjectUrl = null; }
  }

  // ==========================================================
  // Eksport: Google Calendar, .ics, matn
  // ==========================================================
  function googleCalendarUrl(l) {
    const date = nextDateFor(l);
    const until = SEMESTER_END.replace(/-/g, '');
    const params = new URLSearchParams({
      action: 'TEMPLATE',
      text: `${l.subject} (${typeLabel(l.type)}) — ${shortGroup(l.group)}`,
      dates: `${date}T${l.start.replace(':', '')}00/${date}T${l.end.replace(':', '')}00`,
      ctz: 'Asia/Tashkent',
      details: `${t('teacher')}: ${l.teacher}\n${t('room')}: ${l.room}\n${t('groups')}: ${l.groups.join(', ')}`,
      location: l.room,
      recur: `RRULE:FREQ=WEEKLY;UNTIL=${until}`
    });
    return `https://calendar.google.com/calendar/render?${params.toString()}`;
  }

  const icsEscape = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

  /** RFC 5545: 75 baytdan uzun qatorlarni bo'lish. */
  function icsFold(line) {
    const enc = new TextEncoder();
    if (enc.encode(line).length <= 75) return line;
    const out = [];
    let cur = '';
    for (const ch of line) {
      if (enc.encode(cur + ch).length > (out.length ? 74 : 75)) { out.push(cur); cur = ''; }
      cur += ch;
    }
    out.push(cur);
    return out.join('\r\n ');
  }

  function exportToIcs() {
    const lessons = groupLessons();
    if (!lessons.length) return;
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    // UNTIL — semestr oxiri 23:59 Toshkent = 18:59 UTC
    const until = `${SEMESTER_END.replace(/-/g, '')}T185959Z`;
    const lines = [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//TimeTable//UZ', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
      `X-WR-CALNAME:${icsEscape(`${state.group} Timetable`)}`, 'X-WR-TIMEZONE:Asia/Tashkent',
      'BEGIN:VTIMEZONE', 'TZID:Asia/Tashkent',
      'BEGIN:STANDARD', 'DTSTART:19700101T000000', 'TZOFFSETFROM:+0500', 'TZOFFSETTO:+0500', 'TZNAME:+05', 'END:STANDARD',
      'END:VTIMEZONE'
    ];
    const byDay = { Monday: 'MO', Tuesday: 'TU', Wednesday: 'WE', Thursday: 'TH', Friday: 'FR', Saturday: 'SA', Sunday: 'SU' };
    lessons.forEach((l) => {
      // DTSTART aynan dars kuniga to'g'ri keladi — aks holda kalendar ortiqcha hodisa qo'shadi
      const date = nextDateFor(l);
      lines.push(
        'BEGIN:VEVENT',
        `UID:${l.id}-${shortGroup(l.group)}@timetable`,
        `DTSTAMP:${stamp}`,
        `DTSTART;TZID=Asia/Tashkent:${date}T${l.start.replace(':', '')}00`,
        `DTEND;TZID=Asia/Tashkent:${date}T${l.end.replace(':', '')}00`,
        `RRULE:FREQ=WEEKLY;BYDAY=${byDay[l.day]};UNTIL=${until}`,
        `SUMMARY:${icsEscape(`${l.subject} (${typeLabel(l.type)})`)}`,
        `LOCATION:${icsEscape(l.room)}`,
        `DESCRIPTION:${icsEscape(`${t('teacher')}: ${l.teacher}\n${t('groups')}: ${l.groups.join(', ')}`)}`,
        'BEGIN:VALARM', 'TRIGGER:-PT10M', 'ACTION:DISPLAY', `DESCRIPTION:${icsEscape(l.subject)}`, 'END:VALARM',
        'END:VEVENT'
      );
    });
    lines.push('END:VCALENDAR');
    const blob = new Blob([lines.map(icsFold).join('\r\n')], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${shortGroup(state.group)}_TimeTable.ics`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(t('icsDone'));
  }

  function copyFormattedSchedule() {
    const lessons = groupLessons();
    let text = `${t('copyHeader', { g: state.group })}\n\n`;
    groupDays().forEach((d) => {
      const dl = lessons.filter((l) => l.day === d);
      text += `📌 ${dayName(d).toUpperCase()} — ${t('lessonsN', { n: dl.length })}\n`;
      dl.forEach((l) => {
        const p = partnersOf(l);
        text += `  • ${t('para', { n: l.slot })} [${timeRange(l)}] ${l.subject} (${typeLabel(l.type)})\n`;
        text += `    ${t('room')}: ${l.room} | ${t('teacher')}: ${l.teacher}${p.length ? ` | ${t('together')}: ${p.map(shortGroup).join(', ')}` : ''}\n`;
      });
      text += '\n';
    });
    text += location.origin && location.origin.startsWith('http') ? `${location.origin}/?g=${shortGroup(state.group)}` : '';
    copyText(text.trim());
  }

  function copyText(text) {
    const done = () => showToast(t('copied'));
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(done, () => legacyCopy(text) ? done() : showToast(t('copyFailed')));
    } else if (legacyCopy(text)) done();
    else showToast(t('copyFailed'));
  }

  function legacyCopy(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    ta.remove();
    return ok;
  }

  // ==========================================================
  // Toast
  // ==========================================================
  function showToast(message) {
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg><span></span>`;
    toast.querySelector('span').textContent = message;
    $('toastContainer').appendChild(toast);
    setTimeout(() => {
      toast.classList.add('is-leaving');
      setTimeout(() => toast.remove(), 250);
    }, 3200);
  }

  // ==========================================================
  // Mavzu, til, guruh
  // ==========================================================
  function applyTheme() {
    document.documentElement.setAttribute('data-theme', state.theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', state.theme === 'dark' ? '#050507' : '#ffffff');
  }

  function applyI18n() {
    document.documentElement.lang = state.lang;
    document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
    document.querySelectorAll('[data-i18n-ph]').forEach((el) => { el.placeholder = t(el.dataset.i18nPh); });
    document.querySelectorAll('[data-i18n-title]').forEach((el) => {
      el.title = t(el.dataset.i18nTitle);
      el.setAttribute('aria-label', t(el.dataset.i18nTitle));
    });
    $('langIndicator').textContent = state.lang.toUpperCase();
  }

  function switchGroup(name) {
    if (!groupInfo(name)) return;
    closeModal();
    state.group = name;
    storage.set(STORE.group, name);
    const url = new URL(location.href);
    url.searchParams.set('g', shortGroup(name));
    history.replaceState(null, '', url);
    $('groupSelect').value = name;
    renderAll();
    showToast(t('groupSwitched', { g: name }));
    $('heroSection').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // ==========================================================
  // Hodisalar
  // ==========================================================
  function bindEvents() {
    $('themeToggleBtn').addEventListener('click', () => {
      state.theme = state.theme === 'dark' ? 'light' : 'dark';
      storage.set(STORE.theme, state.theme);
      applyTheme();
    });

    $('langToggleBtn').addEventListener('click', () => {
      state.lang = state.lang === 'uz' ? 'en' : 'uz';
      storage.set(STORE.lang, state.lang);
      applyI18n();
      if (state.data) renderAll(); else renderLoading();
    });

    $('notifyToggleBtn').addEventListener('click', toggleNotifications);
    $('groupSelect').addEventListener('change', (e) => switchGroup(e.target.value));

    $('dayTabsNav').addEventListener('click', (e) => {
      const tab = e.target.closest('.day-tab');
      if (!tab) return;
      state.day = tab.dataset.day;
      if (DAYS.includes(state.day)) state.roomsDay = null;
      renderDayTabs();
      renderActiveView();
    });

    document.querySelectorAll('.view-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.view-btn').forEach((b) => {
          b.classList.toggle('active', b === btn);
          b.setAttribute('aria-selected', String(b === btn));
        });
        state.view = btn.dataset.view;
        renderActiveView();
      });
    });

    document.querySelectorAll('.filter-pill').forEach((pill) => {
      pill.addEventListener('click', () => {
        document.querySelectorAll('.filter-pill').forEach((p) => {
          p.classList.toggle('active', p === pill);
          p.setAttribute('aria-checked', String(p === pill));
        });
        state.type = pill.dataset.type;
        renderActiveView();
      });
    });

    const search = $('searchInput');
    search.addEventListener('input', () => {
      state.search = search.value.trim().toLowerCase();
      $('searchClearBtn').style.display = state.search ? 'block' : 'none';
      renderActiveView();
    });
    $('searchClearBtn').addEventListener('click', () => {
      search.value = '';
      state.search = '';
      $('searchClearBtn').style.display = 'none';
      search.focus();
      renderActiveView();
    });

    $('exportIcsBtn').addEventListener('click', exportToIcs);
    $('copyScheduleBtn').addEventListener('click', copyFormattedSchedule);
    $('printBtn').addEventListener('click', () => window.print());

    // Asosiy maydon: kartalar, guruh tugmalari, xona tanlovlari (event delegation)
    const main = $('mainContentArea');
    const handleActivate = (e) => {
      const camBtn = e.target.closest('[data-camera-id]');
      if (camBtn) { const l = findLessonById(camBtn.dataset.cameraId); if (l) openModal(l, { camera: true }); return true; }
      const groupBtn = e.target.closest('[data-group]');
      if (groupBtn) { e.stopPropagation(); switchGroup(groupBtn.dataset.group); return true; }
      const item = e.target.closest('[data-id]');
      if (item) { const l = findLessonById(item.dataset.id); if (l) openModal(l); return true; }
      return false;
    };
    main.addEventListener('click', handleActivate);
    main.addEventListener('keydown', (e) => {
      if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-id]')) { e.preventDefault(); handleActivate(e); }
    });
    main.addEventListener('change', (e) => {
      if (e.target.id === 'roomsDaySel') { state.roomsDay = e.target.value; renderActiveView(); }
      if (e.target.id === 'roomsSlotSel') { state.roomsSlot = Number(e.target.value); renderActiveView(); }
    });

    $('partnersStrip').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-group]');
      if (btn) switchGroup(btn.dataset.group);
    });

    // Modal
    $('modalCloseBtn').addEventListener('click', closeModal);
    $('lessonModalBackdrop').addEventListener('click', (e) => {
      if (e.target === e.currentTarget) { closeModal(); return; }
      const groupBtn = e.target.closest('[data-group]');
      if (groupBtn) switchGroup(groupBtn.dataset.group);
    });
    $('cameraToggleBtn').addEventListener('click', () => toggleCamera());
    $('cameraPanel').addEventListener('submit', (e) => {
      if (e.target.id !== 'cameraKeyForm') return;
      e.preventDefault();
      const key = $('cameraKeyInput').value.trim();
      if (!key) return;
      storage.set(STORE.camKey, key);
      state.camError = '';
      renderCameraPanel();
    });
    $('cameraPanel').addEventListener('dblclick', (e) => {
      if (e.target.closest('.camera-frame') && !e.target.closest('#cameraFsBtn')) toggleCameraFullscreen();
    });
    ['fullscreenchange', 'webkitfullscreenchange'].forEach((ev) => document.addEventListener(ev, updateFsButton));
    $('cameraPanel').addEventListener('click', (e) => {
      if (e.target.closest('#cameraFsBtn')) { toggleCameraFullscreen(); return; }
      if (e.target.id !== 'cameraForgetBtn') return;
      try { localStorage.removeItem(STORE.camKey); } catch (err) { /* */ }
      renderCameraPanel();
    });
    $('modalCopyBtn').addEventListener('click', () => { if (state.modalLesson) copyText(lessonText(state.modalLesson)); });
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        // Avval to'liq ekrandan chiqamiz, modalni yopmaymiz
        if (isPseudoFs()) { setPseudoFs(false); return; }
        if (nativeFsElement()) return;
        closeModal();
      }
      if ((e.key === 'f' || e.key === 'F') && !e.ctrlKey && !e.metaKey && !e.altKey &&
          !e.target.matches('input, textarea, select') && cameraFrameEl() && !$('cameraPanel').hidden) {
        e.preventDefault();
        toggleCameraFullscreen();
      }
      trapFocus(e);
    });

    // Ilova qayta ochilganda (telefon uyqudan) yangi ma'lumotni tekshirish
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') { tick(); refreshData(); }
    });
  }

  function registerServiceWorker() {
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('/sw.js').catch(() => { /* PWA ixtiyoriy */ });
    }
  }

  // ==========================================================
  // Ishga tushirish
  // ==========================================================
  function init() {
    applyTheme();
    applyI18n();
    updateNotifyButton();
    bindEvents();
    registerServiceWorker();

    const cached = readCache();
    if (cached) setData(cached, 'cache');
    else renderLoading();

    refreshData();
    loadCameraStatus();
    tick();
    setInterval(tick, 1000);
  }

  document.addEventListener('DOMContentLoaded', init);
})();
