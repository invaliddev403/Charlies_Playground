/**
 * Scanline flood fill on the wall map.
 *
 * Deliberately not a "brush": a child taps once and a whole shape fills. That is
 * the satisfying part, and it needs no precision.
 */

export type Region = Uint8Array

/** 1 for every open pixel reachable from (x, y) without crossing a wall. */
export function floodRegion(walls: Uint8Array, width: number, height: number, x: number, y: number): Region | null {
  const start = y * width + x
  if (x < 0 || y < 0 || x >= width || y >= height) return null
  if (walls[start]) return null

  const region = new Uint8Array(width * height)
  const stack: number[] = [start]
  region[start] = 1

  while (stack.length) {
    const index = stack.pop() as number
    const row = Math.floor(index / width)
    // Walk left and right along the scanline, then push neighbors of the span.
    let left = index
    while (left % width !== 0 && !walls[left - 1] && !region[left - 1]) left--
    let right = index
    while ((right + 1) % width !== 0 && !walls[right + 1] && !region[right + 1]) right++

    for (let i = left; i <= right; i++) {
      region[i] = 1
      if (row > 0) {
        const up = i - width
        if (!walls[up] && !region[up]) stack.push(up)
      }
      if (row < height - 1) {
        const down = i + width
        if (!walls[down] && !region[down]) stack.push(down)
      }
    }
  }

  return region
}

/**
 * Bleeds the region one pixel into the surrounding line so no white gap shows
 * between color and outline. The line is painted on top, so the overlap is
 * hidden.
 */
export function bleedRegion(region: Region, walls: Uint8Array, width: number, height: number): Region {
  const grown = new Uint8Array(region)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const index = y * width + x
      if (!region[index]) continue
      if (x > 0 && walls[index - 1] && !grown[index - 1]) grown[index - 1] = 1
      if (x < width - 1 && walls[index + 1] && !grown[index + 1]) grown[index + 1] = 1
      if (y > 0 && walls[index - width] && !grown[index - width]) grown[index - width] = 1
      if (y < height - 1 && walls[index + width] && !grown[index + width]) grown[index + width] = 1
    }
  }
  return grown
}

export function countPixels(region: Region): number {
  let count = 0
  for (let i = 0; i < region.length; i++) if (region[i]) count++
  return count
}

/**
 * True when the region touches the edge of the page, which means it is either
 * the paper around the drawing or a shape whose outline has a gap so the color
 * escaped into the open. Neither should be filled from one tap: the whole page
 * changes at once, which is not what a child meant to do and hard to put right.
 *
 * This is a better test than "the region is very big", because it also catches
 * a small drawing whose leak runs along one side.
 */
export function reachesEdge(region: Region, width: number, height: number): boolean {
  for (let x = 0; x < width; x++) {
    if (region[x] || region[(height - 1) * width + x]) return true
  }
  for (let y = 0; y < height; y++) {
    const left = y * width
    if (region[left] || region[left + width - 1]) return true
  }
  return false
}
