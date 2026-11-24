/**
 * Logic smoke test for the pure parts of the playroom (no browser needed).
 * Run with:  node --experimental-strip-types scripts/logic-check.ts
 */
import { choices, pick, randInt, shuffle } from '../src/lib/random.ts'
import { bleedRegion, countPixels, floodRegion } from '../src/games/coloring/floodFill.ts'

let failures = 0
function check(name: string, condition: boolean): void {
  if (condition) {
    console.log(`ok   ${name}`)
  } else {
    failures += 1
    console.log(`FAIL ${name}`)
  }
}

// --- random helpers -------------------------------------------------------
{
  const items = [1, 2, 3, 4, 5]
  const mixed = shuffle(items)
  check('shuffle keeps every item', mixed.length === items.length && items.every((i) => mixed.includes(i)))
  check('randInt stays in range', Array.from({ length: 200 }, () => randInt(1, 5)).every((n) => n >= 1 && n <= 5))

  const built = choices(7, [1, 2, 3, 4, 5, 6, 7, 8], 3)
  check('choices always includes the answer', built.includes(7))
  check('choices has no duplicates', new Set(built).size === built.length)
  check('choices returns the requested amount', built.length === 3)
  check('pick returns something from the pool', items.includes(pick(items)))
}

// --- flood fill -----------------------------------------------------------
{
  const width = 21
  const height = 21
  const walls = new Uint8Array(width * height)
  const box = (x0: number, y0: number, x1: number, y1: number) => {
    for (let x = x0; x <= x1; x++) {
      walls[y0 * width + x] = 1
      walls[y1 * width + x] = 1
    }
    for (let y = y0; y <= y1; y++) {
      walls[y * width + x0] = 1
      walls[y * width + x1] = 1
    }
  }
  box(5, 5, 15, 15)

  const inside = floodRegion(walls, width, height, 10, 10)
  check('flood fill finds the inside region', inside !== null)
  const insideCount = inside ? countPixels(inside) : 0
  check('inside region is exactly the box interior', insideCount === 9 * 9)
  check('inside region does not leak out', inside !== null && inside[0] === 0 && inside[width * height - 1] === 0)

  const outside = floodRegion(walls, width, height, 0, 0)
  const outsideCount = outside ? countPixels(outside) : 0
  const totalOpen = width * height - countPixels(walls)
  check('flood fill finds the outside region', outsideCount === totalOpen - insideCount)

  check('tapping a wall fills nothing', floodRegion(walls, width, height, 5, 5) === null)
  check('tapping outside the page fills nothing', floodRegion(walls, width, height, -1, 3) === null)

  const grown = inside ? bleedRegion(inside, walls, width, height) : new Uint8Array(width * height)
  check('bleed spreads one pixel into the line', countPixels(grown) > insideCount)
  check('bleed never crosses the line', grown[10 * width + 16] === 0)
}

// --- flood fill with a gap (the "leaky drawing" case) ---------------------
{
  const width = 21
  const height = 21
  const walls = new Uint8Array(width * height)
  for (let x = 5; x <= 15; x++) {
    walls[5 * width + x] = 1
    walls[15 * width + x] = 1
  }
  for (let y = 5; y <= 15; y++) {
    walls[y * width + 5] = 1
    if (y !== 10) walls[y * width + 15] = 1 // a gap in the right hand line
  }
  const leaky = floodRegion(walls, width, height, 10, 10)
  const leakyRatio = leaky ? countPixels(leaky) / (width * height) : 0
  check('a gap lets color escape (so the app can warn)', leakyRatio > 0.9)
}

console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) failed.`)
process.exitCode = failures === 0 ? 0 : 1
