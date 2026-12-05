/**
 * To'lov tizimlari belgilari — tanlash kartalarida.
 *
 * Rasm fayli emas, inline SVG: tarmoqsiz ham, ilovada ham bir xil
 * chiziladi, yorug'/qorong'i mavzuda o'zgarmaydi (brend ranglari).
 */

export function PaymeBelgisi({ className = 'h-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 36" className={className} role="img" aria-label="Payme">
      {/* O'ngga og'gan lenta — Payme belgisining shakli */}
      <path d="M8 2h104l-6 32H2z" fill="#33cccc" />
      <text
        x="57"
        y="25.5"
        textAnchor="middle"
        fill="#ffffff"
        fontFamily="Arial, Helvetica, sans-serif"
        fontSize="23"
        fontStyle="italic"
        fontWeight="800"
        letterSpacing="-0.5"
      >
        payme
      </text>
    </svg>
  )
}

export function ClickBelgisi({ className = 'h-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 104 36" className={className} role="img" aria-label="Click">
      <circle cx="16" cy="18" r="10" fill="none" stroke="#0073ff" strokeWidth="6" />
      <text
        x="34"
        y="27"
        fill="currentColor"
        fontFamily="Arial, Helvetica, sans-serif"
        fontSize="27"
        fontWeight="700"
        letterSpacing="-0.5"
      >
        click
      </text>
    </svg>
  )
}
