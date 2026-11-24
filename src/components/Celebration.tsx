import { useEffect, useMemo, useState } from 'react'
import { useSettings } from '../lib/settings'

interface CelebrationProps {
  /** Change this value to fire a new celebration. */
  token: number
  word: string
}

const WORDS = ['Yes!', 'Great job!', 'You did it!', 'Well done!', 'Perfect!']

/**
 * A quiet celebration: a few stars drift up once, then everything is still again.
 * No flashing, no looping, nothing that keeps asking for attention.
 */
export function Celebration({ token, word }: CelebrationProps) {
  const { motion } = useSettings()
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    if (!token) return
    setVisible(true)
    const timer = window.setTimeout(() => setVisible(false), 1300)
    return () => window.clearTimeout(timer)
  }, [token])

  const stars = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => ({
        id: i,
        left: 12 + i * 12 + (i % 2) * 4,
        top: 34 + ((i * 27) % 32),
        delay: i * 0.07,
      })),
    [],
  )

  if (!visible) return null

  return (
    <div className="celebration" aria-hidden="true">
      {motion &&
        stars.map((star) => (
          <span
            key={star.id}
            className="celebration__star"
            style={{ left: `${star.left}%`, top: `${star.top}%`, animationDelay: `${star.delay}s` }}
          >
            ★
          </span>
        ))}
      <span className="celebration__word">{word || WORDS[0]}</span>
    </div>
  )
}
