import type { MetadataRoute } from 'next'

// Mazmuni har doim bir xil — statik eksport (Capacitor build) buni talab qiladi
export const dynamic = 'force-static'

/**
 * `widgets` — o'rnatilgan web ilova vidjeti (Windows Widgets paneli,
 * Edge). Next'ning `Manifest` tipida hali yo'q, shuning uchun alohida.
 * Chizish va ma'lumot: `public/sw.js` (widgetinstall / widgetresume).
 */
const VIDJETLAR = [
  {
    name: 'Bugungi ishlar',
    short_name: 'Bugun',
    description: 'Bugun qiladigan ishlaringiz ro‘yxati',
    tag: 'bugun',
    ms_ac_template: '/vidjet/bugun-shablon.json',
    data: '/vidjet/malumot',
    type: 'application/json',
    auth: false,
    update: 1800,
    icons: [{ src: '/icons/pwa-192.png', sizes: '192x192' }],
    screenshots: [{ src: '/icons/pwa-512.png', sizes: '512x512', label: 'Bugungi ishlar' }],
  },
]

export default function manifest(): MetadataRoute.Manifest {
  return {
    ...({ widgets: VIDJETLAR } as object),
    name: 'Samara',
    short_name: 'Samara',
    description:
      'Kunlik vazifalarni rejalashtirish va bajarish uchun sodda ilova. Har kun — samarali kun.',
    lang: 'uz',
    start_url: '/jarayonda',
    display: 'standalone',
    background_color: '#0b3d2e',
    theme_color: '#0b3d2e',
    orientation: 'portrait',
    icons: [
      { src: '/icons/pwa-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/pwa-512.png', sizes: '512x512', type: 'image/png' },
      {
        src: '/icons/pwa-maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  }
}
