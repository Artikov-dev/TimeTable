# 🎓 TimeTable — Dars Jadvali

Universitetning barcha guruhlari (1–4 kurs, 52 guruh) uchun zamonaviy dars jadvali.
Ma'lumot to'g'ridan-to'g'ri [Google Sheets](https://docs.google.com/spreadsheets/d/15WaaKu0J5bfssa3Z5whWSCl1tJ7HeQlz3xa6AgyM0ic)'dan olinadi — jadval o'zgarsa, sayt ham o'zi yangilanadi.

## ⚡ Imkoniyatlar

- **Guruh tanlash** — istalgan guruh; havola orqali ulashish: `/?g=24-310`
- **Birga o'qiydigan guruhlar** — har bir darsda va umumiy ro'yxatda (masalan, 24-307 ↔ 24-306)
- **Jonli holat** — hozirgi dars, tugashigacha / keyingi darsgacha vaqt, progress chizig'i
- **4 xil ko'rinish** — Kartalar (tanaffuslar bilan), Matritsa ("hozir" belgisi bilan), Fanlar, **Xonalar** (qaysi xonada qaysi guruh, bo'sh xonalar)
- **Eslatmalar** — darsdan 10 daqiqa oldin bildirishnoma (sayt/ilova ochiq bo'lganda)
- **PWA** — telefonga ilova sifatida o'rnatiladi, internetsiz ham ochiladi
- **Eksport** — `.ics` (semestr oxirigacha, 10 daqiqalik eslatma bilan), Google Calendar, matn nusxasi, chop etish
- **UZ / EN**, qora / oq mavzu, klaviatura bilan boshqarish

## 🗂 Tuzilma

| Fayl | Vazifasi |
| --- | --- |
| `index.html`, `styles.css`, `app.js` | Sayt |
| `lib/parser.js` | Sheets CSV → JSON parser (API va skript uchun umumiy) |
| `api/timetable.js` | Vercel funksiyasi: `GET /api/timetable` — jonli ma'lumot (10 daqiqa keshlanadi) |
| `timetable_data.json` | Zaxira nusxa (API ishlamasa) |
| `sw.js`, `manifest.webmanifest`, `icons/` | PWA |
| `scripts/build-data.js` | Zaxira nusxani yangilash |
| `scripts/dev-server.js` | Lokal server |

## 🛠 Ishlatish

```bash
node scripts/dev-server.js      # http://localhost:3000 (API bilan)
node scripts/build-data.js      # timetable_data.json'ni Sheets'dan yangilash
```

Deploy: Vercel'ga push qilinsa, `api/` papkasi avtomatik serverless funksiyaga aylanadi.

## ⚙️ Sozlamalar (`app.js` boshida)

- `DEFAULT_GROUP` — birinchi ochilganda ko'rsatiladigan guruh
- `SEMESTER_END` — taqvimdagi takrorlanish tugash sanasi
- `NOTIFY_LEAD_MIN` — eslatma necha daqiqa oldin

## 📹 Xona kamerasini ulash (Hikvision)

UI tayyor: hozircha har bir xonada "Kamera hali ulanmagan" ko'rinishi chiqadi. Quyidagi o'zgaruvchilar
**Vercel → Settings → Environment Variables** ga kiritilib, qayta deploy qilinsa — kamera avtomatik ishlaydi
(kod o'zgartirish shart emas). Parollarni hech qachon kodga yoki chatga yozmang.

| O'zgaruvchi | Misol | Izoh |
| --- | --- | --- |
| `HIK_HOST` | `https://cam.example.uz:8443` | NVR/kamera manzili (internetdan ochiladigan bo'lishi kerak) |
| `HIK_USER` / `HIK_PASS` | `viewer` / `••••` | Faqat **ko'rish** huquqli foydalanuvchi |
| `CAMERA_MAP` | `{"227":"101","133":"201"}` | Xona raqami → NVR kanali (`101` = 1-kanal). Alohida kamera: `{"234":{"host":"https://…","channel":"101"}}` |
| `CAMERA_ACCESS_KEY` | uzun tasodifiy satr | Kirish kaliti — faqat ruxsatli xodimlarga. Kalitsiz tasvir umuman berilmaydi |
| `HIK_INSECURE_TLS` | `1` | Kamerada o'zi imzolagan sertifikat bo'lsa |

Ishlash tartibi: `/api/camera` Hikvision ISAPI (`/ISAPI/Streaming/channels/<kanal>/picture`) dan Digest auth bilan
surat oladi, sayt uni har 2 soniyada yangilaydi. Login/parol faqat serverda qoladi, brauzerga bormaydi.
⚠️ Ulashdan oldin universitet ma'muriyatining rasmiy ruxsati bo'lishi shart (shaxsga doir ma'lumotlar).

Sheets varaqlari yoki tuzilmasi o'zgarsa — `lib/parser.js` dagi `COURSES` ro'yxatini yangilang.
