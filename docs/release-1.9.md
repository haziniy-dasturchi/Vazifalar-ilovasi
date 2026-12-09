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
- Bugun progress chizig'ining to'lmagan qismi och yashil (fondan ajralib turadi).
- Vazifani surib Todoist uslubida joylash (papka va Bugun sahifalari): tushadigan joyni
  chiziq ko'rsatadi; o'ngga — tepadagi vazifa ichiga, chapga — tashqariga (4 darajagacha).
- Bugun va boshqa aqlli ro'yxatlar sukut bo'yicha vaqt tartibida; faqat qo'lda surilgan
  vazifa o'z joyida qoladi, vaqti o'zgarsa u ham vaqt tartibiga qaytadi.
- Topshiriq yuborish oynasi soddalashdi (takror sana oynasi ichida, izoh yangi vazifadagidek).
- Kelgan topshiriqni "Kunlik ishlarimga qo'shish" (sana + papka/loyiha) va "Rejalashtirildi" holati.
- Ikkinchi tomon o'chirgan topshiriq "O'chirilgan" bo'lib ko'rinadi, chatiga yozib bo'lmaydi.
- Sana panelida takrorlanish eng tepada, vaqt "Sanasiz" ostida — doim ko'rinadi.
- Yangi papka: izoh yangi vazifadagidek, istalgan rang, ~45 belgi va o'z belgisini yuklash.
- Hisobot: loyiha guruhlari yig'iladi, standart davr tanlovi.
- Kompyuterda yon panelni yig'ish (belgi ostida nom), panel ekran balandligida.
- Scrollbar butun ilovada ingichka va brend rangida.
- Qo'llab-quvvatlash sahifasi qayta ishlandi (karta raqami olib tashlandi, Payme/Click,
  4 900 so'm oylik hissa yoki "bu oy bepul"). Ilova ichida to'lov baribir ko'rsatilmaydi
  (`ILOVADA_TOLOV_KORSATILSIN = false`, Play qoidalari) — faqat saytda.

## Play "Nima yangi" matni (uz)

```
• Vazifani surib boshqa vazifa ichiga joylash
• Bugun ro'yxati vaqt bo'yicha tartiblanadi
• Kelgan topshiriqni kunlik ishlarga qo'shish
• Sodda topshiriq va papka oynalari, o'z belgingiz
• Kunlik progress, izoh va tezkor saqlash
```

## Build

```powershell
npm run build:app
```

So'ng Android Studio'da `bundleRelease` (release kaliti bilan) va Play Console → Yopiq sinov (Alpha) → "Создать выпуск".
