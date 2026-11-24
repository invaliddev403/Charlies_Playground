import type { Region } from './floodFill'

/** #rgb or #rrggbb -> [r, g, b] */
export function hexToRgb(hex: string): [number, number, number] {
  const value = hex.replace('#', '')
  const full = value.length === 3 ? value.split('').map((c) => c + c).join('') : value
  const num = Number.parseInt(full, 16)
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255]
}

export type RegionPainter = (
  target: CanvasRenderingContext2D,
  region: Region,
  color: string,
  width: number,
  height: number,
) => void

/**
 * Paints one filled region onto a context.
 *
 * The region is written into a scratch canvas and then drawn in one go, which is
 * much faster than poking pixels on the visible canvas and keeps the lines on top
 * untouched. The scratch canvas is reused between fills.
 */
export function createRegionPainter(): RegionPainter {
  let scratch: HTMLCanvasElement | null = null

  return (target, region, color, width, height) => {
    if (!scratch) scratch = document.createElement('canvas')
    scratch.width = width
    scratch.height = height
    const scratchCtx = scratch.getContext('2d')
    if (!scratchCtx) return

    const image = scratchCtx.createImageData(width, height)
    const [r, g, b] = hexToRgb(color)
    for (let i = 0; i < region.length; i++) {
      if (!region[i]) continue
      const p = i * 4
      image.data[p] = r
      image.data[p + 1] = g
      image.data[p + 2] = b
      image.data[p + 3] = 255
    }
    scratchCtx.putImageData(image, 0, 0)
    target.drawImage(scratch, 0, 0)
  }
}
