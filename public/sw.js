// Samara — offline servis ishchisi.
//
// Maqsad: internet bo'lmasa ham ilova ochilsin va ishlasin.
//   * Ilova qobig'i (sahifalar, JS, CSS, shriftlar) keshdan beriladi
//   * Ma'lumotlar React Query keshida (IndexedDB) saqlanadi — u yerda
//     offline o'qish ta'minlanadi, bu fayl unga aralashmaydi
//   * Supabase API so'rovlari HECH QACHON keshlanmaydi: eski
//     ma'lumotni yangi deb ko'rsatish xatoga olib keladi

// Versiya o'zgarsa brauzer yangi ishchini o'rnatadi va `activate`
// eski keshlarni o'chiradi. v4: localhost'da eski JS yopishib qolgan.
// v5: RSC (ilova ichidagi o'tishlar) eski sahifani berib turardi
// v6: /versiya.json keshlanmaydi ("yangi versiya bor" xabari uchun)
// v7: /obuna sahifasi va vidjet
const KESH = 'samara-v7'
/** Vidjet ma'lumoti — versiya yangilanganda o'chmasligi uchun alohida kesh */
const VIDJET_KESH = 'samara-vidjet'

/**
 * Ishlab chiqish serverida (`npm run dev`) hech narsa keshlanmaydi.
 *
 * Nega: dev rejimida `/_next/static/` fayl nomlarida xesh YO'Q —
 * kod o'zgarsa ham nom o'zgarmaydi. Pastdagi "avval keshdan" qoidasi
 * esa eski JS'ni abadiy berib turardi: tuzatilgan xato brauzerda
 * tuzatilmagandek ko'rinardi. Productionda nomlar xeshli, u yerda
 * bu muammo yo'q.
 */
const DEV_XOST =
  self.location.hostname === 'localhost' ||
  self.location.hostname === '127.0.0.1' ||
  self.location.hostname.endsWith('.localhost')

/** Internet yo'qligida ko'rsatiladigan zaxira sahifa */
const ZAXIRA = '/offline.html'

/**
 * O'rnatish paytida darhol keshlanadigan fayllar.
 *
 * MUHIM: asosiy sahifalar ham shu yerda. Aks holda ilova offline
 * ochilganda (PWA start_url = /jarayonda) o'sha sahifa keshda
 * bo'lmay, zaxira "Internet yo'q" ekrani chiqib qolardi — foydalanuvchi
 * uchun bu ilova umuman ishlamayapti degani.
 */
const ASOSIY = [
  ZAXIRA,
  '/manifest.webmanifest',
  '/icons/pwa-192.png',
  '/icons/pwa-512.png',
  '/icons/notification-icon-192.png',
  '/icons/notification-badge-96.png',
  '/jarayonda',
  '/bugun',
  '/kelgusi',
  '/korish',
  '/hisobot',
  '/kechki-reja',
  '/yoriqnoma',
  '/arxiv',
  // Bu ikkitasi oldin ro'yxatda yo'q edi: internetsiz ochilganda
  // "Internet yo'q" ekrani chiqib qolardi
  '/topshiriqlar',
  '/sozlamalar',
  '/obuna',
]

self.addEventListener('install', (event) => {
  if (DEV_XOST) {
    event.waitUntil(self.skipWaiting())
    return
  }
  event.waitUntil(
    caches
      .open(KESH)
      .then((k) =>
        // Bittasi tushmay qolsa ham o'rnatish buzilmasligi uchun
        // har birini alohida qo'shamiz (addAll "hammasi yoki hech nima")
        Promise.all(
          ASOSIY.map((yol) =>
            fetch(yol, { cache: 'reload' })
              .then((javob) => (javob.ok ? k.put(yol, javob) : null))
              .catch(() => null)
          )
        )
      )
      .then(() => self.skipWaiting())
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((nomlar) =>
        Promise.all(
          nomlar.filter((n) => n !== KESH && n !== VIDJET_KESH).map((n) => caches.delete(n))
        )
      )
      .then(() => self.clients.claim())
  )
})

/** Supabase va boshqa tashqi API — keshlanmaydi */
function apiSorovmi(url) {
  return (
    url.hostname.endsWith('.supabase.co') ||
    url.pathname.startsWith('/auth/') ||
    // Yangi deploy'ni bilish uchun — keshdan berilsa ma'nosi qolmaydi
    url.pathname === '/versiya.json' ||
    url.pathname.startsWith('/api/')
  )
}

/** Next.js'ning o'zgarmas (hash'li nomli) fayllari */
function abadiymi(url) {
  return url.pathname.startsWith('/_next/static/')
}

self.addEventListener('fetch', (event) => {
  // Vidjet ma'lumoti serverda yo'q — shu yerda, keshdan yasaladi
  if (new URL(event.request.url).pathname === '/vidjet/malumot') {
    event.respondWith(
      vidjetMalumotiniOqi().then(
        (m) =>
          new Response(JSON.stringify(vidjetKartasi(m)), {
            headers: { 'Content-Type': 'application/json' },
          })
      )
    )
    return
  }
  const { request } = event
  if (DEV_XOST) return
  if (request.method !== 'GET') return

  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  if (apiSorovmi(url)) return

  // 1) Hash'li fayllar hech qachon o'zgarmaydi — avval keshdan
  if (abadiymi(url)) {
    event.respondWith(
      caches.match(request).then(
        (kesh) =>
          kesh ??
          fetch(request).then((javob) => {
            if (javob.ok) {
              const nusxa = javob.clone()
              caches.open(KESH).then((k) => k.put(request, nusxa))
            }
            return javob
          })
      )
    )
    return
  }

  // 2) Sahifalar (navigatsiya) va Next.js sahifa ma'lumoti (RSC —
  //    ilova ichida havola bosilganda keladi): avval tarmoq, bo'lmasa
  //    kesh, u ham bo'lmasa zaxira sahifa. RSC oldin 3-qoidaga tushib
  //    "avval keshdan" berilardi — deploydan keyin ham eski sahifa
  //    ko'rinib qolardi.
  const rscmi =
    request.headers.get('RSC') === '1' || url.searchParams.has('_rsc')
  if (rscmi) {
    event.respondWith(
      fetch(request)
        .then((javob) => {
          if (javob.ok) {
            const nusxa = javob.clone()
            caches.open(KESH).then((k) => k.put(request, nusxa))
          }
          return javob
        })
        .catch(async () => (await caches.match(request)) ?? Response.error())
    )
    return
  }

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((javob) => {
          if (javob.ok) {
            const nusxa = javob.clone()
            caches.open(KESH).then((k) => k.put(request, nusxa))
          }
          return javob
        })
        .catch(async () => {
          const kesh = await caches.match(request)
          return kesh ?? (await caches.match(ZAXIRA)) ?? Response.error()
        })
    )
    return
  }

  // 3) Qolgan o'z fayllarimiz (rasm, shrift): keshdan, parallel yangilab
  event.respondWith(
    caches.match(request).then((kesh) => {
      const tarmoq = fetch(request)
        .then((javob) => {
          if (javob.ok) {
            const nusxa = javob.clone()
            caches.open(KESH).then((k) => k.put(request, nusxa))
          }
          return javob
        })
        .catch(() => kesh ?? Response.error())
      return kesh ?? tarmoq
    })
  )
})

// =============================================================
// Push bildirishnomalar
// =============================================================
// Server (Supabase Edge Function) vaqti kelgan vazifa haqida
// xabar yuboradi. Ilova yopiq bo'lsa ham shu yerda qabul qilinadi.

self.addEventListener('push', (event) => {
  let malumot = {}
  try {
    malumot = event.data ? event.data.json() : {}
  } catch {
    // Noto'g'ri formatdagi xabar bo'lsa ham bildirishnoma chiqsin
  }

  event.waitUntil(
    self.registration.showNotification(malumot.sarlavha || 'Samara', {
      body: malumot.matn || '',
      icon: '/icons/notification-icon-192.png',
      badge: '/icons/notification-badge-96.png',
      lang: 'uz',
      data: { yol: malumot.yol || '/bugun' },
      // Bir xil vazifa uchun ikkita bildirishnoma to'planib qolmasin
      tag: malumot.yol || 'samara-eslatma',
      renotify: true,
    })
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const yol = (event.notification.data && event.notification.data.yol) || '/bugun'

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((oynalar) => {
        // Ilova allaqachon ochiq bo'lsa — o'sha oynani ishlatamiz
        for (const oyna of oynalar) {
          if ('focus' in oyna) {
            if ('navigate' in oyna) oyna.navigate(yol)
            return oyna.focus()
          }
        }
        return self.clients.openWindow(yol)
      })
  )
})


// =============================================================
// "Bugungi ishlar" vidjeti (o'rnatilgan web ilova — Windows Widgets)
// =============================================================
// Manifestdagi `widgets` yozuvi bilan bog'liq. Ma'lumotni ilova o'zi
// (`components/app/vidjet-sinxroni.tsx`) postMessage orqali yuboradi:
// ochiq vazifalar (ertagacha) va tarjima qilingan matnlar. Bugungi
// ro'yxat SHU YERDA, joriy sanaga qarab tanlanadi — yarim tundan keyin
// ilova ochilmasa ham ertangi ishlar "bugun"ga o'tadi (Android
// vidjetidagi bilan bir xil qoida).

const VIDJET_TEG = 'bugun'
const VIDJET_MALUMOT = '/vidjet/malumot'
const VIDJET_SHABLON = '/vidjet/bugun-shablon.json'
const VIDJET_KORINADI = 6

function mahalliySana(d) {
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

async function vidjetMalumotiniOqi() {
  try {
    const k = await caches.open(VIDJET_KESH)
    const j = await k.match(VIDJET_MALUMOT)
    return j ? await j.json() : null
  } catch {
    return null
  }
}

/** Adaptive Card uchun ma'lumot: sarlavha, sana, bugungi qatorlar */
function vidjetKartasi(m) {
  const matn = (m && m.matnlar) || {}
  const bugun = new Date()
  const bugunISO = mahalliySana(bugun)
  let sana = ''
  if (Array.isArray(matn.oylar) && Array.isArray(matn.kunlar)) {
    sana = (matn.sanaQolip || '{kun} {oy}, {haftaKuni}')
      .replace('{kun}', String(bugun.getDate()))
      .replace('{oy}', matn.oylar[bugun.getMonth()] || '')
      .replace('{haftaKuni}', matn.kunlar[bugun.getDay()] || '')
  }
  const sarlavha = matn.sarlavha || 'Samara'

  if (!m || !m.kirilgan) {
    return { sarlavha, sana, vazifalar: [], bosh: matn.kirish || 'Samara’ni oching', yana: '' }
  }
  const bugungi = (m.vazifalar || []).filter((t) => t.sana && t.sana <= bugunISO)
  const vazifalar = bugungi.slice(0, VIDJET_KORINADI).map((t) => ({
    nom: t.nom,
    vaqt: t.sana < bugunISO ? '' : t.vaqt || '',
    kechikkan: t.sana < bugunISO,
  }))
  const qolgan = bugungi.length - vazifalar.length
  return {
    sarlavha,
    sana,
    vazifalar,
    bosh: vazifalar.length === 0 ? matn.bosh || '' : '',
    yana: qolgan > 0 ? (matn.yana || '+{n}').replace('{n}', String(qolgan)) : '',
  }
}

async function vidjetniChiz(vidjet) {
  if (!self.widgets) return
  const [shablon, m] = await Promise.all([
    fetch(VIDJET_SHABLON).then((j) => j.text()),
    vidjetMalumotiniOqi(),
  ])
  const data = JSON.stringify(vidjetKartasi(m))
  if (vidjet && vidjet.definition) {
    await self.widgets.updateByInstanceId(vidjet.instanceId, { template: shablon, data })
  } else {
    await self.widgets.updateByTag(VIDJET_TEG, { template: shablon, data })
  }
}

async function vidjetlarniYangila() {
  if (!self.widgets) return
  try {
    const bor = await self.widgets.getByTag(VIDJET_TEG)
    if (bor && (bor.instances || []).length > 0) await vidjetniChiz()
  } catch {
    // Vidjet o'rnatilmagan
  }
}

self.addEventListener('message', (event) => {
  const x = event.data
  if (!x || x.tur !== 'vidjet' || typeof x.malumot !== 'string') return
  event.waitUntil(
    caches
      .open(VIDJET_KESH)
      .then((k) =>
        k.put(
          VIDJET_MALUMOT,
          new Response(x.malumot, { headers: { 'Content-Type': 'application/json' } })
        )
      )
      .then(vidjetlarniYangila)
  )
})

self.addEventListener('widgetinstall', (event) => {
  event.waitUntil(
    (async () => {
      await vidjetniChiz(event.widget)
      // Yarim tundan keyin ham yangi kunga o'tishi uchun (qo'llansa)
      try {
        const tags = await self.registration.periodicSync.getTags()
        if (!tags.includes('vidjet-bugun')) {
          await self.registration.periodicSync.register('vidjet-bugun', {
            minInterval: 30 * 60 * 1000,
          })
        }
      } catch {
        // periodicSync yo'q — vidjet ilova ochilganda yangilanadi
      }
    })()
  )
})

self.addEventListener('widgetresume', (event) => {
  event.waitUntil(vidjetniChiz(event.widget))
})

self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'vidjet-bugun') event.waitUntil(vidjetlarniYangila())
})

self.addEventListener('widgetclick', (event) => {
  const yol = event.action === 'yangi' ? '/bugun?yangi=1' : '/bugun'
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((oynalar) => {
      for (const oyna of oynalar) {
        if ('focus' in oyna) {
          if ('navigate' in oyna) oyna.navigate(yol)
          return oyna.focus()
        }
      }
      return self.clients.openWindow(yol)
    })
  )
})
