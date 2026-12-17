// =============================================================
// Tanishuv ovozlarini tayyorlash
// =============================================================
// Matnlar: lib/ovoz-matnlari.json (kalit → o'zbekcha og'zaki matn).
// Natija:  public/ovoz/uz/<kalit>.mp3 va lib/ovoz-royxati.ts.
//
// Ikki yo'l:
//
// 1) Avtomatik — Azure'ning o'zbekcha neyron ovozi (uz-UZ-MadinaNeural
//    yoki uz-UZ-SardorNeural):
//      $env:AZURE_TTS_KEY="..."; $env:AZURE_TTS_REGION="westeurope"
//      node tools/ovoz-yarat.mjs                # yo'qlarini yaratadi
//      node tools/ovoz-yarat.mjs --qayta        # hammasini qaytadan
//      node tools/ovoz-yarat.mjs --faqat ekran1 # bittasini
//      $env:OVOZ="uz-UZ-SardorNeural"           # erkak ovozi
//
// 2) Qo'lda — diktor yoki boshqa xizmat (Muxlisa, Aisha va h.k.):
//    har bir matnni o'qib, `public/ovoz/uz/<kalit>.mp3` nomi bilan
//    saqlang (ro'yxat: docs/ovoz-matnlari.md), so'ng:
//      node tools/ovoz-yarat.mjs --royxat
//    — ilova qaysi fayllar borligini bilib oladi.

import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync, unlinkSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ildiz = join(dirname(fileURLToPath(import.meta.url)), '..')
const papka = join(ildiz, 'public', 'ovoz', 'uz')
const matnlar = JSON.parse(readFileSync(join(ildiz, 'lib', 'ovoz-matnlari.json'), 'utf8'))
mkdirSync(papka, { recursive: true })

const arg = process.argv.slice(2)
const qayta = arg.includes('--qayta')
const faqatRoyxat = arg.includes('--royxat')
const faqat = arg.includes('--faqat') ? arg[arg.indexOf('--faqat') + 1] : null

/** docs/ovoz-matnlari.md — qo'lda yozib olish uchun */
function hujjatYoz() {
  const qatorlar = Object.entries(matnlar).map(
    ([k, m]) => `| \`${k}.mp3\` | ${m.replace(/\|/g, '\\|')} |`
  )
  writeFileSync(
    join(ildiz, 'docs', 'ovoz-matnlari.md'),
    `# Tanishuv ovozlari — matnlar\n\n` +
      `Har bir matnni tinch, tushunarli, o'rtacha tezlikda o'qing va\n` +
      `\`public/ovoz/uz/\` papkasiga ko'rsatilgan nom bilan MP3 qilib saqlang.\n` +
      `Keyin: \`node tools/ovoz-yarat.mjs --royxat\`.\n\n` +
      `Matnni o'zgartirish: \`lib/ovoz-matnlari.json\`.\n\n` +
      `| Fayl | Matn |\n|---|---|\n${qatorlar.join('\n')}\n`
  )
}

/**
 * Qo'lda yozilgan audio → .mp3. Telefon diktofoni (.m4a, .aac, .amr,
 * .3gp), Telegram ovozli xabari (.ogg/.opus), brauzer (.webm) yoki
 * Muxlisa (.wav) — hammasi qabul qilinadi.
 *
 * Past g'uvillash va fon shovqini yumshatiladi, boshi va oxiridagi
 * jimlik kesiladi, ovoz balandligi tenglashtiriladi (hamma fayl bir
 * xil balandlikda eshitilsin), 64 kbit/s mono — kichik hajm.
 * Aylantirilgan xom fayl o'chiriladi (asl nusxa telefonda qoladi).
 */
const XOM = /\.(wav|m4a|aac|amr|3gp|ogg|opus|webm|flac)$/i

function wavlarniAylantir() {
  for (const f of readdirSync(papka).filter((f) => XOM.test(f))) {
    const kalit = f.replace(XOM, '')
    const chiqish = join(papka, `${kalit}.mp3`)
    try {
      execFileSync('ffmpeg', [
        '-y', '-loglevel', 'error', '-i', join(papka, f),
        '-af',
        // 80 Hz dan past g'uvillash; shovqinni kuzatib tozalash (tn=1);
        // gapirilmayotgan paytdagi fonni yumshoq o'chirish (darvoza);
        // og'iz shovqinlari/"s" ni biroz silliqlash
        'highpass=f=80,lowpass=f=12000,afftdn=nr=14:nf=-50:tn=1,' +
          'agate=threshold=0.006:ratio=4:attack=8:release=250:range=0.06,' +
          'deesser=i=0.3,' +
          'silenceremove=start_periods=1:start_threshold=-45dB,areverse,' +
          'silenceremove=start_periods=1:start_threshold=-45dB,areverse,' +
          'loudnorm=I=-16:TP=-1.5',
        '-ac', '1', '-codec:a', 'libmp3lame', '-b:a', '64k', chiqish,
      ])
      unlinkSync(join(papka, f))
      console.log(`♪ ${f} → ${kalit}.mp3`)
    } catch (e) {
      console.error(`✗ ${f}: ffmpeg ishlamadi (${String(e.message).split(String.fromCharCode(10))[0]})`)
      process.exitCode = 1
    }
  }
}

function royxatYoz() {
  const bor = readdirSync(papka)
    .filter((f) => f.endsWith('.mp3'))
    .map((f) => f.slice(0, -4))
    .filter((k) => k in matnlar)
    .sort()
  writeFileSync(
    join(ildiz, 'lib', 'ovoz-royxati.ts'),
    `/**\n * AVTOMATIK YARATILADI — \`node tools/ovoz-yarat.mjs\`.\n *\n` +
      ` * \`public/ovoz/uz/\` dagi mavjud ovoz fayllari (kengaytmasiz). Ro'yxatda\n` +
      ` * yo'q kalit uchun ilova faylni so'ramaydi ham.\n */\n` +
      `export const OVOZ_FAYLLARI = [\n${bor.map((k) => `  '${k}',`).join('\n')}\n] as const\n`
  )
  const yoq = Object.keys(matnlar).filter((k) => !bor.includes(k))
  console.log(`Ovozlar: ${bor.length}/${Object.keys(matnlar).length}`)
  if (yoq.length) console.log(`Hali yo'q: ${yoq.join(', ')}`)
}

hujjatYoz()

if (!faqatRoyxat) {
  // Kalit: muhit o'zgaruvchilari yoki .secrets/azure-tts.txt
  // (1-qator — mintaqa, masalan westeurope; 2-qator — kalit). Papka git'ga tushmaydi.
  let fayldan = []
  try {
    fayldan = readFileSync(join(ildiz, '.secrets', 'azure-tts.txt'), 'utf8')
      .split(/\r?\n/)
      .map((q) => q.trim())
      .filter(Boolean)
  } catch {
    // fayl yo'q — muhit o'zgaruvchilari ishlatiladi
  }
  const MINTAQA = process.env.AZURE_TTS_REGION || fayldan[0]
  const KALIT = process.env.AZURE_TTS_KEY || fayldan[1]
  const OVOZ = process.env.OVOZ || 'uz-UZ-MadinaNeural'
  if (!KALIT || !MINTAQA) {
    console.error('AZURE_TTS_KEY va AZURE_TTS_REGION kerak (yoki --royxat bilan qo‘lda yozilgan fayllar).')
    process.exit(1)
  }

  const xml = (s) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

  for (const [kalit, matn] of Object.entries(matnlar)) {
    if (faqat && kalit !== faqat) continue
    const fayl = join(papka, `${kalit}.mp3`)
    if (!qayta && !faqat && existsSync(fayl)) continue
    // Biroz sekinroq va iliqroq — birinchi marta ko'rayotgan odam uchun
    const ssml =
      `<speak version="1.0" xml:lang="uz-UZ"><voice name="${OVOZ}">` +
      `<prosody rate="-6%">${xml(matn)}</prosody></voice></speak>`
    const j = await fetch(`https://${MINTAQA}.tts.speech.microsoft.com/cognitiveservices/v1`, {
      method: 'POST',
      headers: {
        'Ocp-Apim-Subscription-Key': KALIT,
        'Content-Type': 'application/ssml+xml',
        'X-Microsoft-OutputFormat': 'audio-24khz-48kbitrate-mono-mp3',
        'User-Agent': 'samara-ovoz',
      },
      body: ssml,
    })
    if (!j.ok) {
      console.error(`✗ ${kalit}: ${j.status} ${(await j.text()).slice(0, 200)}`)
      process.exitCode = 1
      continue
    }
    writeFileSync(fayl, Buffer.from(await j.arrayBuffer()))
    console.log(`✓ ${kalit}`)
  }
}

wavlarniAylantir()
royxatYoz()
