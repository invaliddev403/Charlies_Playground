export function randInt(min: number, max: number): number {
  return min + Math.floor(Math.random() * (max - min + 1))
}

export function shuffle<T>(items: readonly T[]): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

export function pick<T>(items: readonly T[]): T {
  if (!items.length) throw new Error('pick() needs at least one item')
  return items[Math.floor(Math.random() * items.length)]
}

/**
 * `count` distinct items, always including `mustInclude`.
 * Used to build answer options where exactly one is correct.
 */
export function choices<T>(mustInclude: T, pool: readonly T[], count: number): T[] {
  const others = shuffle(pool.filter((item) => item !== mustInclude))
  return shuffle([mustInclude, ...others.slice(0, Math.max(0, count - 1))])
}
