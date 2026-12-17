# Android 1.12 (versionCode 14)

`android/app/build.gradle`: versionCode 13 → 14, versionName "1.11" → "1.12".

## 1.11 dan keyin nima o'zgardi

- **Obuna ilovada ham**: ta'riflar sahifasida Payme va Click tugmalari
  (vebdagi bilan bir xil). To'lov sahifasi tizim brauzerida ochiladi,
  to'lovdan keyin sayt sahifasiga qaytiladi; ilovaga qaytilganda obuna
  holati o'zi tekshiriladi. Qulf kartalarida "Ta'riflarni ko'rish" tugmasi.
  (`lib/qollab.ts`: `ILOVADA_TOLOV_KORSATILSIN = true`.)
- **Ovozli tanishtiruv turi**: yangi foydalanuvchiga har bir bo'lim
  yoritilib, o'zbekcha ovoz (ElevenLabs, Dilzoda) bilan tushuntiriladi.
  Darslar va maslahatlar ham endi ovozli. Sozlamalar → Yo'riqnoma'dan
  qayta ko'rish mumkin.
- **Kelgusi**: oy kalendari va hafta qatori, istalgan sanaga o'tish.
- **G'alaba hissi**: bajarishda "pliq" va konfetti, bugungi hamma ish
  tugaganda tabrik. Tovush Sozlamalar → Umumiy'da o'chiriladi.
- **Jarayondagi ish taymeri** va saqlanadigan ish vaqti.
- Obuna va qo'llab-quvvatlash havolalari profil menyusiga ko'chdi
  (kompyuterda yon panel kengligi sudrab o'zgartiriladi).

## Deploydan oldin (prod baza)

`20261217120000_ish_vaqti.sql` — bajarilgan (2026-12-17).

## Play Market "Nima yangi" matni

Ilova bilan ovozli tanishuv: har bir bo'lim qisqa va tushunarli
tushuntiriladi. Kelgusi rejalar endi kalendar bilan. Vazifa bajarganda
kichik bayram, kun rejasini to'liq bajarganda — katta tabrik! "Samarali
kun" obunasini endi Payme yoki Click orqali ilovaning o'zidan olish mumkin.
