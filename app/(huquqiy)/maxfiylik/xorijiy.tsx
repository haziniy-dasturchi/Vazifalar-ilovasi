import { ALOQA_EMAIL, YANGILANDI_ISO } from '@/lib/huquqiy'

/**
 * Maxfiylik siyosatining inglizcha va ruscha matni — o'sha sahifada.
 *
 * Nega: Google Play tekshiruvchilari va ingliz/rus tilidagi
 * foydalanuvchilar siyosatni o'qiy olishi kerak. Mazmun o'zbekcha
 * nusxa bilan BIR XIL bo'lishi shart — biri o'zgarsa, qolganlari ham.
 */

type Matn = {
  id: 'en' | 'ru'
  sarlavha: string
  yangilandi: string
  bolimlar: { s: string; p: string[] }[]
}

const EN: Matn = {
  id: 'en',
  sarlavha: 'Privacy Policy (English)',
  yangilandi: `Last updated: ${YANGILANDI_ISO}`,
  bolimlar: [
    { s: 'Summary', p: ['Samara is a free daily task planner. We store only the data needed for the app to work. We do not sell your data or use it for advertising. The app has no ads and no third-party tracking or analytics; we keep only our own internal usage statistics (see below). Your data is visible to another user only if you send them an assignment yourself.'] },
    {
      s: 'What we collect',
      p: [
        'Account: you sign in with Google. Google gives us your email address, name and profile photo. We never see or store your Google password.',
        'Content you create: tasks, descriptions, folders, projects, dates and times, progress, recurrence rules.',
        'Settings: time zone (to send reminders on time), theme, days off, language and similar preferences.',
        'Notifications: only if you turn them on — the browser push endpoint and keys, or on Android the Firebase Cloud Messaging device token. Removed when you turn notifications off or sign out.',
        'Assignment chat files: photos, videos, documents and voice messages you send in an assignment chat; visible only to that assignment’s participants. The microphone is used only while you record a voice message.',
        'Feedback: if you use the “Feedback” form, your message, name and email are delivered to the developer via Telegram so we can reply.',
        'Donations: if you donate on the website, the amount, payment system (Payme or Click) and status are stored. We never see your card details.',
        'Usage statistics: to improve the app we record on which days you used it (adding, editing or completing tasks) and from which platform (web, Android or iOS) — one mark per day. The content of your tasks is not included. Only the developer sees it, as statistics; it is not shared with third parties or used for advertising, and it is deleted with your account.',
      ],
    },
    { s: 'How we use it', p: ['Only to show you the app, sync your tasks across your devices, send the reminders you asked for, reply to your feedback, and keep aggregate usage statistics to improve the app.'] },
    { s: 'Where it is stored', p: ['On Supabase (PostgreSQL) servers in the European Union. Row Level Security in the database ensures each user can access only their own data. A copy is kept on your device so the app works offline; it is removed when you sign out.'] },
    {
      s: 'Who can see it',
      p: [
        'Only you. Exception: when you send an assignment to another Samara user, they see its text, description, deadline, priority, and your name and email.',
        'Service providers: Supabase (database and sign-in), Vercel (website hosting), Google (sign-in), Firebase Cloud Messaging (Android notifications), Telegram (feedback delivery), Payme and Click (optional donations, website only).',
      ],
    },
    { s: 'Retention and deletion', p: ['We keep your data while your account exists. When you delete your account (in the app: Overview → Account → Delete account, or see samarali-kun.uz/hisobni-ochirish), your tasks, profile photo and uploaded files are deleted permanently. Donation and feedback records are detached from your account and kept anonymously; to delete a feedback copy sent via Telegram, email us.'] },
    { s: 'Children', p: ['The app is not intended for children under 13 and does not knowingly collect their data.'] },
    { s: 'Contact', p: [`Questions: ${ALOQA_EMAIL}`] },
  ],
}

const RU: Matn = {
  id: 'ru',
  sarlavha: 'Политика конфиденциальности (русский)',
  yangilandi: `Обновлено: ${YANGILANDI_ISO}`,
  bolimlar: [
    { s: 'Кратко', p: ['Samara — бесплатный планировщик задач. Мы храним только данные, необходимые для работы приложения. Мы не продаём ваши данные и не используем их для рекламы. В приложении нет рекламы, сторонних систем отслеживания и аналитики — ведётся только наша внутренняя статистика использования (см. ниже). Ваши данные видны другому пользователю, только если вы сами отправите ему поручение.'] },
    {
      s: 'Какие данные мы собираем',
      p: [
        'Аккаунт: вход через Google. Google передаёт нам ваш email, имя и фото профиля. Пароль Google мы не видим и не храним.',
        'Созданное вами: задачи, описания, папки, проекты, даты и время, процент выполнения, правила повтора.',
        'Настройки: часовой пояс (чтобы присылать напоминания вовремя), тема, выходные дни, язык и т. п.',
        'Уведомления: только если вы их включите — адрес push-подписки браузера и ключи, а в Android — токен устройства Firebase Cloud Messaging. Удаляются при отключении уведомлений или выходе из аккаунта.',
        'Файлы в чате поручений: фото, видео, документы и голосовые сообщения, которые вы отправили; видны только участникам поручения. Микрофон используется только во время записи голосового сообщения.',
        'Отзывы: при отправке формы «Отзыв» ваше сообщение, имя и email доставляются разработчику через Telegram, чтобы мы могли ответить.',
        'Пожертвования: при пожертвовании на сайте сохраняются сумма, платёжная система (Payme или Click) и статус. Данные карты мы не видим.',
        'Статистика использования: чтобы улучшать приложение, мы отмечаем, в какие дни вы им пользовались (добавление, изменение или выполнение задач) и с какой платформы (веб, Android или iOS) — одна отметка в день. Содержимое задач туда не попадает. Эти данные видит только разработчик в виде статистики; они не передаются третьим лицам, не используются для рекламы и удаляются вместе с аккаунтом.',
      ],
    },
    { s: 'Как мы их используем', p: ['Только чтобы показывать вам приложение, синхронизировать задачи между устройствами, присылать запрошенные напоминания, отвечать на отзывы и вести общую статистику использования для улучшения приложения.'] },
    { s: 'Где хранятся', p: ['На серверах Supabase (PostgreSQL) в Европейском союзе. Защита на уровне строк (Row Level Security) гарантирует, что каждый пользователь видит только свои данные. Копия хранится на устройстве для работы без интернета и удаляется при выходе из аккаунта.'] },
    {
      s: 'Кто их видит',
      p: [
        'Только вы. Исключение: когда вы отправляете поручение другому пользователю Samara, он видит его текст, описание, срок, важность, а также ваше имя и email.',
        'Поставщики услуг: Supabase (база данных и вход), Vercel (хостинг сайта), Google (вход), Firebase Cloud Messaging (уведомления Android), Telegram (доставка отзывов), Payme и Click (добровольные пожертвования, только на сайте).',
      ],
    },
    { s: 'Хранение и удаление', p: ['Данные хранятся, пока существует ваш аккаунт. При удалении аккаунта (в приложении: Обзор → Аккаунт → Удалить аккаунт, или samarali-kun.uz/hisobni-ochirish) задачи, фото профиля и загруженные файлы удаляются навсегда. Записи о пожертвованиях и отзывах отвязываются от аккаунта и хранятся анонимно; чтобы удалить копию отзыва в Telegram, напишите нам.'] },
    { s: 'Дети', p: ['Приложение не предназначено для детей младше 13 лет и сознательно не собирает их данные.'] },
    { s: 'Контакты', p: [`Вопросы: ${ALOQA_EMAIL}`] },
  ],
}

export function XorijiyMaxfiylik() {
  return (
    <>
      {[EN, RU].map((m) => (
        <section key={m.id} id={m.id} lang={m.id} className="mt-12 border-t border-border-subtle pt-8">
          <h2 className="text-2xl font-bold text-text-strong">{m.sarlavha}</h2>
          <p className="mt-1 text-sm text-text-faint">{m.yangilandi}</p>
          {m.bolimlar.map((b) => (
            <div key={b.s} className="mt-6">
              <h3 className="text-lg font-semibold text-text-strong">{b.s}</h3>
              <div className="mt-2 space-y-3 text-base leading-relaxed text-text-muted">
                {b.p.map((x) => (
                  <p key={x.slice(0, 40)}>{x}</p>
                ))}
              </div>
            </div>
          ))}
        </section>
      ))}
    </>
  )
}
