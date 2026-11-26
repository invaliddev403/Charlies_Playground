export interface HsvColor {
  h: number
  s: number
  v: number
}

export function normalizeHex(value: string): string | null {
  const raw = value.trim().replace(/^#/, '')
  if (/^[0-9a-fA-F]{3}$/.test(raw)) {
    return `#${raw.split('').map((character) => character + character).join('').toLowerCase()}`
  }
  return /^[0-9a-fA-F]{6}$/.test(raw) ? `#${raw.toLowerCase()}` : null
}

export function hexToHsv(value: string): HsvColor {
  const hex = normalizeHex(value) ?? '#000000'
  const number = Number.parseInt(hex.slice(1), 16)
  const r = ((number >> 16) & 255) / 255
  const g = ((number >> 8) & 255) / 255
  const b = (number & 255) / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const delta = max - min
  let h = 0
  if (delta > 0) {
    if (max === r) h = 60 * (((g - b) / delta) % 6)
    else if (max === g) h = 60 * ((b - r) / delta + 2)
    else h = 60 * ((r - g) / delta + 4)
  }
  return {
    h: (h + 360) % 360,
    s: max === 0 ? 0 : (delta / max) * 100,
    v: max * 100,
  }
}

export function hsvToHex({ h, s, v }: HsvColor): string {
  const saturation = Math.min(100, Math.max(0, s)) / 100
  const brightness = Math.min(100, Math.max(0, v)) / 100
  const chroma = brightness * saturation
  const section = (((h % 360) + 360) % 360) / 60
  const x = chroma * (1 - Math.abs((section % 2) - 1))
  const [r, g, b] =
    section < 1
      ? [chroma, x, 0]
      : section < 2
        ? [x, chroma, 0]
        : section < 3
          ? [0, chroma, x]
          : section < 4
            ? [0, x, chroma]
            : section < 5
              ? [x, 0, chroma]
              : [chroma, 0, x]
  const match = brightness - chroma
  const channel = (value: number) => Math.round((value + match) * 255).toString(16).padStart(2, '0')
  return `#${channel(r)}${channel(g)}${channel(b)}`
}
