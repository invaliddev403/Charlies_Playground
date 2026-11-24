/**
 * Saying "1 fish" and "4 fish" properly.
 *
 * The counting game adds things out loud - "three strawberries!" - and a plain
 * `noun + "s"` goes wrong on exactly the words a child notices fastest. It is
 * also read on screen, so the mistake is heard and seen.
 */

/** Things whose plural is the same word. */
const UNCHANGED = new Set(['fish', 'sheep', 'deer'])

/** Letters that want "es" rather than "s": boxes, buses, dishes, watches, heroes. */
const NEEDS_ES = /(s|x|z|ch|sh|o)$/

/**
 * The right form for `count` of something: `pluralize(1, 'fish')` is "fish",
 * `pluralize(4, 'fish')` is still "fish", `pluralize(3, 'strawberry')` is
 * "strawberries".
 */
export function pluralize(count: number, noun: string): string {
  if (count === 1) return noun
  return pluralForm(noun)
}

/**
 * The plural on its own, for questions where the number is not known yet -
 * "How many apples?", never "how many apple".
 */
export function pluralForm(noun: string): string {
  if (UNCHANGED.has(noun)) return noun
  const last = noun.at(-2) ?? ''
  if (noun.endsWith('y') && !/[aeiou]/i.test(last)) return `${noun.slice(0, -1)}ies`
  if (NEEDS_ES.test(noun)) return `${noun}es`
  return `${noun}s`
}
