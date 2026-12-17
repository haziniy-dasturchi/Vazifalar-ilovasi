# Android 1.11 (versionCode 13)

`android/app/build.gradle`: versionCode 12 → 13, versionName "1.10" → "1.11".

## 1.10 dan keyin nima o'zgardi

- **Bosh ekran vidjeti "Bugungi ishlar"**: bugungi (va kechikkan) vazifalar,
  sana va "+" (yangi vazifa). Yarim tundan keyin ilova ochilmasa ham yangi
  kunga o'tadi. Web ilovada — Windows Widgets paneli.
- **Mas'ul**: ulashilgan papkada vazifani bir a'zoga biriktirish. Biriktirilgan
  vazifa Bugun/Kelgusi/Jarayonda/Kechki rejada va eslatmada faqat mas'ulda.
- **Obuna**: "Oddiy kun" (bepul, 3 papka) va "Samarali kun" (cheksiz papka,
  Hisobot, Loyihalar, topshiriq yuborish). 14 kun sinov. Ilovada to'lov yo'q
  (Play qoidasi) — saytda olingan obuna ilovada ham ochiladi.
- **Qo'llab-quvvatlash**: endi pulsiz — ulashish va fikr-mulohaza.
- **Ulashish rollari**: Ko'ruvchi / Tahrirlovchi.
- Tuzatildi: yon paneldagi oyna (masalan "Yangi papka") ochilganda sahifa
  qatorlari uning ustiga chiqib qolardi.

## Deploydan oldin (prod baza, SQL Editor, shu tartibda)

1. `20261215120000_ulashish_rollar.sql`
2. `20261216090000_vazifa_masuli.sql`
3. `20261216100000_tariflar.sql`

## Play Market "Nima yangi" matni

Bosh ekranga "Bugungi ishlar" vidjetini qo'ying — kun rejangiz doim ko'z
oldingizda. Ulashilgan papkada vazifani aniq odamga biriktiring: u faqat
o'sha odamning ro'yxatida chiqadi. Yangi "Samarali kun" ta'rifi va
ko'plab tuzatishlar.
