import { useCallback, useState } from 'react'
import { sfx } from './audio'
import { buzz } from './haptics'
import type { ChoiceState } from '../components/ui'

/**
 * Shared answer logic so every game behaves exactly the same way:
 *  - a wrong answer is never punished, it just says "try again"
 *  - after `hintAfter` misses the right answer gets a dashed glow (scaffolding)
 *  - once right, the round locks so the child can look at their answer
 */
export function useAnswer(correctId: string, hintAfter = 2) {
  const [picked, setPicked] = useState<string | null>(null)
  const [mistakes, setMistakes] = useState(0)
  const [celebration, setCelebration] = useState(0)
  const [pulseKey, setPulseKey] = useState(0)

  const reset = useCallback(() => {
    setPicked(null)
    setMistakes(0)
  }, [])

  const answer = useCallback(
    (id: string): 'right' | 'nope' => {
      if (picked === correctId) return 'right'
      if (id === correctId) {
        setPicked(correctId)
        setCelebration((token) => token + 1)
        sfx.correct()
        void buzz.correct()
        return 'right'
      }
      setPicked(id)
      setMistakes((m) => m + 1)
      setPulseKey((k) => k + 1)
      sfx.tryAgain()
      void buzz.tryAgain()
      return 'nope'
    },
    [picked, correctId],
  )

  const stateFor = useCallback(
    (id: string): ChoiceState => {
      if (picked === correctId) return id === correctId ? 'right' : 'idle'
      if (picked === id) return 'nope'
      return mistakes >= hintAfter && id === correctId ? 'hint' : 'idle'
    },
    [picked, correctId, mistakes, hintAfter],
  )

  return {
    picked,
    mistakes,
    solved: picked === correctId,
    hint: mistakes >= hintAfter,
    celebration,
    pulseKey,
    answer,
    reset,
    stateFor,
  }
}
