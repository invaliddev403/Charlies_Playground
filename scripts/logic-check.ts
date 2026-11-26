/**
 * Logic smoke test for the pure parts of the playroom (no browser needed).
 * Run with:  node --experimental-strip-types scripts/logic-check.ts
 */
import { readFileSync } from 'node:fs'
import { choices, pick, randInt, shuffle } from '../src/lib/random.ts'
import { pluralForm, pluralize } from '../src/lib/plural.ts'
import { bleedRegion, countPixels, floodRegion, reachesEdge } from '../src/games/coloring/floodFill.ts'
import { clampPan } from '../src/games/coloring/strokes.ts'
import { hexToHsv, hsvToHex, normalizeHex } from '../src/games/coloring/color.ts'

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
  check('a closed shape is not mistaken for the paper', inside !== null && !reachesEdge(inside, width, height))
  check('the paper around the picture is recognised as the outside', outside !== null && reachesEdge(outside, width, height))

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
  check('escaped color reaches the edge, so the tap is refused', leaky !== null && reachesEdge(leaky, width, height))
}

// --- custom colors and picture navigation ----------------------------------
{
  check('short hex colors expand', normalizeHex('#a0F') === '#aa00ff')
  check('invalid hex colors are refused', normalizeHex('#12xx00') === null)
  check('HSV converts pure red', hsvToHex({ h: 0, s: 100, v: 100 }) === '#ff0000')
  check('HSV converts pure blue', hsvToHex({ h: 240, s: 100, v: 100 }) === '#0000ff')
  check('HSV converts white', hsvToHex({ h: 180, s: 0, v: 100 }) === '#ffffff')
  check('hex to HSV finds hue', Math.round(hexToHsv('#00ff00').h) === 120)
  const colors = ['#7164d9', '#cd5454', '#f2cf4b', '#63a45f', '#000000', '#ffffff']
  check('color conversion round trips', colors.every((hex) => hsvToHex(hexToHsv(hex)) === hex))

  const zoomed = clampPan({ x: 500, y: -500 }, 2, 400, 200)
  check('pan stays inside the zoomed picture', zoomed.x === 200 && zoomed.y === -100)
  const unzoomed = clampPan({ x: 50, y: 50 }, 1, 400, 200)
  check('pan resets at normal zoom', unzoomed.x === 0 && unzoomed.y === 0)
}

// --- saying the number of things out loud ----------------------------------
{
  check('one balloon but four balloons', pluralize(1, 'balloon') === 'balloon' && pluralize(4, 'balloon') === 'balloons')
  check('one fish and four fish', pluralize(1, 'fish') === 'fish' && pluralize(4, 'fish') === 'fish')
  check('one strawberry, three strawberries', pluralize(3, 'strawberry') === 'strawberries')
  check('a vowel before the y only needs an s', pluralize(2, 'monkey') === 'monkeys')
  check('boxes, buses, bushes, watches, heroes take es',
    pluralForm('box') === 'boxes' &&
      pluralForm('bus') === 'buses' &&
      pluralForm('bush') === 'bushes' &&
      pluralForm('watch') === 'watches' &&
      pluralForm('hero') === 'heroes')
  check('questions use the plural even when the answer is one', pluralForm('fish') === 'fish' && pluralForm('apple') === 'apples')

  // The words the counting game actually offers, read from its source so a new
  // item cannot slip in with a plural the app would get wrong out loud.
  const source = readFileSync(new URL('../src/games/CountGame.tsx', import.meta.url), 'utf8')
  const nouns = [...source.matchAll(/noun: '([a-z]+)'/g)].map((match) => match[1])
  check('every counting word was found in the game', nouns.length >= 10)
  const mangled = nouns.filter((noun) => /(ys|hs|xs|sz)$/.test(pluralForm(noun)))
  check(`no counting word gets a mangled plural (${nouns.join(', ')})`, mangled.length === 0)
  if (mangled.length) console.log(`       offenders: ${mangled.join(', ')}`)
}

console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) failed.`)
process.exitCode = failures === 0 ? 0 : 1
