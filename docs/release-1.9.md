# Android 1.9 (versionCode 11)

`android/app/build.gradle`: versionCode 10 → 11, versionName "1.8" → "1.9".
1.8 (versionCode 10) Play'dagi yopiq sinovda (Alpha). Bu reliz 1.8 dan keyingi
barcha o'zgarishlarni o'z ichiga oladi. Build qilishdan oldin yangi o'zgarishlar
shu ro'yxatga qo'shib boriladi.

## 1.8 dan keyin nima o'zgardi

- Surib tartiblash va kichik vazifalar (Todoist uslubida), ichma-ich kichik vazifalar.
- Bugun / Jarayonda / Kelgusi / Kechki reja sahifalarida surish; "ushlash qo'li" kursori.
- Vazifa nomidagi havolalar bosiladigan (protokolsiz domen ham, masalan `didox.uz`).
- Vazifa va bo'limlarga izoh, loyiha havolasi, bo'limlar orasida sudrash.
- Yangi loyiha oynada qo'shiladi (nom, izoh, havola birdaniga); Loyihalar papkasida tahrirlash menyusi.
- Oddiy papkada bo'lim qo'shishda izoh ham.
- Vazifa oynasi: sarlavha yonida saqlash (✓) tugmasi — pastgacha aylantirmasdan saqlash mumkin.
- Izoh maydonida Enter yangi qator ochadi (saqlash — Ctrl/Cmd+Enter yoki ✓). Vazifa nomida Enter avvalgidek saqlaydi.
- Bugun sahifasida progress chizig'i ("3/7 bajarildi") va tugatishga undovchi xabar (Zeigarnik effekti).
- Payme onlayn xayriya bo'limi vaqtincha yashirin (`ONLAYN_XAYRIYA_YOQILGAN = false`, `lib/qollab.ts`). Ilovada to'lov baribir ko'rsatilmaydi.

## Play "Nima yangi" matni (uz)

```
• Kichik vazifalar va surib tartiblash
• Vazifa va bo'limlarga izoh, loyihaga havola
• Bugun sahifasida kunlik progress
• Vazifa oynasida tezkor saqlash tugmasi
• Izohda Enter — yangi qator
```

## Build

```powershell
npm run build:app
```

So'ng Android Studio'da `bundleRelease` (release kaliti bilan) va Play Console → Yopiq sinov (Alpha) → "Создать выпуск".
