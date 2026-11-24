import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'

export type Stars = Record<string, number>

const STORAGE_KEY = 'charlies-playroom.stars.v1'

function readStars(): Stars {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as Stars) : {}
  } catch {
    return {}
  }
}

interface ProgressContextValue {
  stars: Stars
  /** Stars for one game, 0 when unknown. */
  starsFor: (gameId: string) => number
  total: number
  award: (gameId: string, amount?: number) => void
  reset: () => void
}

const ProgressContext = createContext<ProgressContextValue | null>(null)

/**
 * Stars are a collection, not a score. They are never taken away, there is no
 * leaderboard and nothing expires. A child can always see what they built up.
 */
export function ProgressProvider({ children }: { children: ReactNode }) {
  const [stars, setStars] = useState<Stars>(readStars)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(stars))
    } catch {
      // Ignored - see settings.tsx.
    }
  }, [stars])

  const award = useCallback((gameId: string, amount = 1) => {
    setStars((prev) => ({ ...prev, [gameId]: (prev[gameId] ?? 0) + amount }))
  }, [])

  const reset = useCallback(() => setStars({}), [])

  const value = useMemo<ProgressContextValue>(() => {
    const starsFor = (gameId: string) => stars[gameId] ?? 0
    return {
      stars,
      starsFor,
      total: Object.values(stars).reduce((sum, n) => sum + n, 0),
      award,
      reset,
    }
  }, [stars, award, reset])

  return <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>
}

export function useProgress(): ProgressContextValue {
  const ctx = useContext(ProgressContext)
  if (!ctx) throw new Error('useProgress must be used inside <ProgressProvider>')
  return ctx
}
