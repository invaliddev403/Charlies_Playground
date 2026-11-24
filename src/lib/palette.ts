export interface NamedColor {
  /** Lower-case name, as it is read out loud and printed on screen. */
  name: string
  hex: string
}

/**
 * Color names a 6 year old is expected to know. Hexes are slightly softened in
 * calm mode by the palette itself, so a "red" here is always the same red in
 * every game - color consistency matters when a child is building the concept.
 */
export const KID_COLORS: NamedColor[] = [
  { name: 'red', hex: '#c94f4f' },
  { name: 'orange', hex: '#e08a3c' },
  { name: 'yellow', hex: '#eec94b' },
  { name: 'green', hex: '#5f9d5a' },
  { name: 'blue', hex: '#4a80b4' },
  { name: 'purple', hex: '#8a63a8' },
  { name: 'pink', hex: '#e29aae' },
  { name: 'brown', hex: '#8d6a4f' },
  { name: 'black', hex: '#2f3b3a' },
  { name: 'white', hex: '#ffffff' },
  { name: 'grey', hex: '#9aa3a0' },
]

export function colorByName(name: string): NamedColor {
  const found = KID_COLORS.find((c) => c.name === name)
  if (!found) throw new Error(`Unknown color: ${name}`)
  return found
}

/** Paint mixing questions for the "tricky" color level. */
export interface Mix {
  left: string
  right: string
  result: string
}

export const MIXES: Mix[] = [
  { left: 'red', right: 'yellow', result: 'orange' },
  { left: 'blue', right: 'yellow', result: 'green' },
  { left: 'red', right: 'blue', result: 'purple' },
  { left: 'red', right: 'white', result: 'pink' },
  { left: 'blue', right: 'white', result: 'grey' },
  { left: 'yellow', right: 'white', result: 'orange' },
  { left: 'black', right: 'white', result: 'grey' },
]

/** Palette for the coloring book - more shades than the naming game. */
export const CRAYONS: NamedColor[] = [
  { name: 'white', hex: '#ffffff' },
  { name: 'cream', hex: '#f6e7c1' },
  { name: 'yellow', hex: '#f2cf4b' },
  { name: 'orange', hex: '#e88f3f' },
  { name: 'red', hex: '#cd5454' },
  { name: 'pink', hex: '#e6a2b6' },
  { name: 'purple', hex: '#8f6bb0' },
  { name: 'blue', hex: '#4f86bb' },
  { name: 'sky', hex: '#9cc9e0' },
  { name: 'green', hex: '#63a45f' },
  { name: 'leaf', hex: '#a8c97f' },
  { name: 'brown', hex: '#93705a' },
  { name: 'grey', hex: '#a2aaa7' },
  { name: 'black', hex: '#3a4443' },
]
