const DIAPER_PATH = 'M2 5h20v4c-3.5 0-6 2.5-7 6l-.8 4H9.8L9 15c-1-3.5-3.5-6-7-6z'

function DiaperIcon({ filled, size }: { filled: boolean; size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className={filled ? 'diaper diaper--on' : 'diaper'}>
      <path d={DIAPER_PATH} strokeWidth="2" strokeLinejoin="round" />
    </svg>
  )
}

/** Read-only 1–5 diaper rating. */
export function Diapers({ value, size = 18, label }: { value: number; size?: number; label?: string }) {
  const filled = Math.round(value)
  return (
    <span className="diapers" role="img" aria-label={label ?? `${value} out of 5 diapers`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <DiaperIcon key={i} filled={i <= filled} size={size} />
      ))}
    </span>
  )
}

/** Tap-to-rate 1–5 diapers. */
export function DiaperPicker({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  return (
    <div className="picker">
      <span className="picker__label">{label}</span>
      <div className="picker__row" role="radiogroup" aria-label={label}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            type="button"
            key={n}
            role="radio"
            aria-checked={value === n}
            aria-label={`${label}: ${n} diaper${n === 1 ? '' : 's'}`}
            onClick={() => onChange(n)}
          >
            <DiaperIcon filled={n <= value} size={30} />
          </button>
        ))}
      </div>
    </div>
  )
}
