'use client'

const EMOJIS = [
  '🏠', '🧾', '🛒', '🍽️', '☕', '🎉', '👤', '👕', '💊', '🏃', '🚗', '🚌',
  '✈️', '🎁', '🐶', '👶', '📚', '🎬', '💻', '📱', '🛠️', '💼', '💰', '🤦',
]

/** Rejilla corta de iconos para reconocer cada vertical de un vistazo. */
export default function EmojiPicker({ value, onChange, disabled }: { value: string | null; onChange: (emoji: string) => void; disabled?: boolean }) {
  const options = value && !EMOJIS.includes(value) ? [value, ...EMOJIS] : EMOJIS
  return (
    <div role="radiogroup" aria-label="Icono" className="grid grid-cols-6 gap-1.5 sm:grid-cols-8">
      {options.map((emoji) => (
        <button
          key={emoji}
          type="button"
          role="radio"
          aria-checked={value === emoji}
          aria-label={`Icono ${emoji}`}
          disabled={disabled}
          onClick={() => onChange(emoji)}
          className={`flex h-11 items-center justify-center rounded-xl text-xl transition ${
            value === emoji ? 'bg-[#90EBD6]/40 ring-2 ring-[#0d9488]' : 'bg-gray-50 hover:bg-gray-100'
          }`}
        >
          {emoji}
        </button>
      ))}
    </div>
  )
}
