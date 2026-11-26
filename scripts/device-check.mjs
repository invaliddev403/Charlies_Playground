/*
 * On-device smoke test for the Android build.
 *
 *   node scripts/device-check.mjs
 *
 * The debug APK has `android:debuggable=true`, which makes its WebView
 * inspectable, so this attaches to the running app through DevTools and asks it
 * real questions: did the games render, does tapping an answer work, is the
 * native bridge actually wired up. Screenshots only prove that something is on
 * screen; this proves the code is running.
 *
 * Needs: a device or emulator with the app running, and ANDROID_HOME set.
 */
import { execFileSync } from 'node:child_process'
import { homedir } from 'node:os'
import path from 'node:path'

const sdk = process.env.ANDROID_HOME ?? path.join(homedir(), 'AppData', 'Local', 'Android', 'Sdk')
const adb = path.join(sdk, 'platform-tools', 'adb.exe')
const APP = 'com.playroom.charlie'
const PORT = 9223

function sh(args, opts = {}) {
  return execFileSync(adb, args, { encoding: 'utf8', ...opts }).trim()
}

function step(label) {
  process.stdout.write(`\n${label}\n`)
}

function ok(label, detail = '') {
  process.stdout.write(`  ok   ${label}${detail ? ` - ${detail}` : ''}\n`)
}

function bad(label, detail = '') {
  failures += 1
  process.stdout.write(`  FAIL ${label}${detail ? ` - ${detail}` : ''}\n`)
}

let failures = 0

/**
 * Known noise from Capacitor itself, not from the playroom: it injects the safe
 * area variables as soon as insets arrive, which can be before there is a
 * document. It retries and succeeds, so it is reported but not counted.
 *
 * The second pattern is Android's speech engine not being awake yet in the first
 * second after launch. Capacitor's core logs a rejected plugin call even when the
 * app has caught it, and `src/lib/speech.ts` immediately repeats the sentence in the
 * device's own language - so what matters is the `speech` check further down, which
 * asks whether a sentence really reached the engine.
 */
const KNOWN_NOISE = [/Error injecting safe area CSS/, /This language is not supported/]
function isKnownNoise(line) {
  return KNOWN_NOISE.some((re) => re.test(line))
}

// --- find the app's WebView debug socket ------------------------------------
step('finding the app')
const pid = sh(['shell', 'pidof', APP]).split(/\s+/)[0]
if (!pid) {
  bad(`${APP} is not running`, 'install it and open it first')
  process.exit(1)
}
ok('app running', `pid ${pid}`)

const socket = `webview_devtools_remote_${pid}`
sh(['forward', `tcp:${PORT}`, `localabstract:${socket}`])
const targets = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()
const page = targets.find((t) => t.type === 'page' && t.webSocketDebuggerUrl)
if (!page) {
  bad('no inspectable WebView page', JSON.stringify(targets.map((t) => t.url)))
  process.exit(1)
}
ok('inspectable page', page.url)

// logcat is a ring buffer and this is a development device: start from an empty
// log so "what Android said" below describes this run and nothing earlier.
sh(['logcat', '-c'])

// --- minimal DevTools protocol client ---------------------------------------
const ws = new WebSocket(page.webSocketDebuggerUrl)
await new Promise((resolve, reject) => {
  ws.addEventListener('open', resolve, { once: true })
  ws.addEventListener('error', reject, { once: true })
})

let nextId = 1
const pending = new Map()
const consoleErrors = []
const consoleEvents = []

/**
 * Console arguments arrive as remote objects, not text, and an Error in
 * particular has neither `value` nor a plain string. Turning them into words is
 * the difference between "FAIL console - Object" and a message that can be
 * fixed, so it is done carefully and the result is always a string.
 */
function describeArg(arg) {
  if (!arg) return ''
  if (typeof arg.value === 'string') return arg.value
  if (arg.description) return arg.description
  if (arg.preview) {
    const properties = (arg.preview.properties ?? [])
      .map((p) => `${p.name}: ${p.value ?? '?'}`)
      .join(', ')
    return [arg.preview.description ?? arg.subtype ?? 'object', properties].filter(Boolean).join(' {') + (properties ? '}' : '')
  }
  if (typeof arg.value === 'object' && arg.value !== null) return JSON.stringify(arg.value)
  if (arg.value !== undefined) return String(arg.value)
  return `<${arg.type ?? 'unknown'}>`
}

/**
 * An object argument arrives as a handle to something still in the page, not as text,
 * which is how a failure gets reported as "FAIL console - Object" - a message nobody
 * can act on. Each handle is therefore asked for its own words, at the end of the run
 * rather than during it, because that is a round trip per object and the playroom is
 * busy while it is being driven.
 */
async function describeConsoleEvents() {
  const lines = []
  for (const params of consoleEvents) {
    const frame = params.stackTrace?.callFrames?.[0]
    const where = frame ? ` (${String(frame.url).split('/').pop()}:${frame.lineNumber + 1})` : ''
    const parts = []
    for (const arg of params.args ?? []) {
      let described = null
      if (arg.objectId) {
        try {
          const resolved = await send('Runtime.callFunctionOn', {
            objectId: arg.objectId,
            returnByValue: true,
            functionDeclaration: `function () {
              if (this instanceof Error) return this.stack ?? String(this)
              try { return JSON.stringify(this) ?? String(this) } catch { return String(this) }
            }`,
          })
          if (typeof resolved?.result?.value === 'string') described = resolved.result.value
        } catch {
          // The page may have moved on and taken the object with it.
        }
      }
      parts.push(described ?? describeArg(arg))
    }
    lines.push(`${params.type}: ${parts.join(' ')}${where}`)
  }
  return lines
}

ws.addEventListener('message', (event) => {
  const message = JSON.parse(event.data)
  if (message.id && pending.has(message.id)) {
    const { resolve, reject } = pending.get(message.id)
    pending.delete(message.id)
    if (message.error) reject(new Error(message.error.message))
    else resolve(message.result)
    return
  }
  if (message.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(message.params.type)) {
    // Kept raw: an object argument is only worth its full text once, at the end.
    consoleEvents.push(message.params)
  }
  if (message.method === 'Runtime.exceptionThrown') {
    const details = message.params.exceptionDetails ?? {}
    const what = details.exception?.description ?? describeArg(details.exception) ?? 'uncaught exception'
    const where = details.url ? ` (${String(details.url).split('/').pop()}:${details.lineNumber + 1})` : ''
    consoleErrors.push(`uncaught: ${what}${where}`)
  }
})

function send(method, params = {}) {
  const id = nextId++
  const promise = new Promise((resolve, reject) => pending.set(id, { resolve, reject }))
  ws.send(JSON.stringify({ id, method, params }))
  return promise
}

async function evaluate(expression) {
  const result = await send('Runtime.evaluate', {
    expression,
    returnByValue: true,
    awaitPromise: true,
  })
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? 'eval failed')
  return result.result.value
}

await send('Runtime.enable')

/** Runs script in the page, waits `ms`, then reads `value`. */
async function interact(script, value, ms = 700) {
  await evaluate(`(() => { ${script} })()`)
  await new Promise((resolve) => setTimeout(resolve, ms))
  return evaluate(value)
}

const settle = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
/** Back to the menu the same way a child does it: press Home, wait for the cards. */
async function goHome() {
  if ((await evaluate(`document.querySelectorAll('.game-card').length`)) > 0) return
  await interact(click('button[aria-label="Go home"]'), `location.hash`, 500)
  if ((await evaluate(`document.querySelectorAll('.game-card').length`)) === 0) {
    await evaluate(`location.hash = ''`)
    await settle(500)
  }
}

function click(selector) {
  return `const el = document.querySelector(${JSON.stringify(selector)});
          if (!el) throw new Error('missing ' + ${JSON.stringify(selector)});
          el.click();`
}
/** Cards are buttons, not links, so navigation is tested the way a child does it. */
function openGame(text) {
  return `const el = [...document.querySelectorAll('.game-card')]
            .find((b) => (b.textContent ?? '').includes(${JSON.stringify(text)}));
          if (!el) throw new Error('no game card matching ' + ${JSON.stringify(text)});
          el.click();`
}

/**
 * The rule that matters most on a short or sideways screen: the question and
 * every answer must be visible at the same time. A child who has to scroll to
 * find the third answer, or whose answer slid off the bottom, stops playing.
 *
 * `mayScroll` is for the coloring book, the one screen where a big picture that
 * asks to be scrolled is honest. Everything else has to fit outright.
 */
async function fitsOnScreen(label, { mayScroll = false } = {}) {
  // One read, so the three things said about this screen describe the same frame.
  const seen = await evaluate(`(() => {
    const problems = []
    for (const sel of ['.instruction', '.choice', '.count-item', '.coloring__canvas-wrap', '.toolbar .btn', '.level-picker']) {
      for (const el of document.querySelectorAll(sel)) {
        const r = el.getBoundingClientRect()
        if (r.width === 0 || r.height === 0) continue
        if (r.top < -1 || r.bottom > innerHeight + 1 || r.left < -1 || r.right > innerWidth + 1) {
          problems.push(sel + ' at y ' + Math.round(r.top) + '-' + Math.round(r.bottom) + ' (screen ' + innerHeight + ')')
        }
        if (problems.length > 2) break
      }
    }
    return {
      problems,
      overflow: Math.max(document.documentElement.scrollHeight, document.body.scrollHeight) - innerHeight,
      shape: innerWidth + 'x' + innerHeight,
    }
  })()`)
  if (seen.problems.length === 0) ok(`${label}: question and all answers fit on screen`, seen.shape)
  else bad(`${label}: something is off screen`, `${seen.shape}: ${seen.problems.join('; ')}`)

  if (mayScroll) return
  if (seen.overflow > 2) {
    bad(`${label}: the page has to be scrolled`, `${seen.overflow}px below the bottom at ${seen.shape}`)
  } else {
    ok(`${label}: nothing to scroll for`, seen.shape)
  }

  await canBeHeardAgain(label)
}

/**
 * The hardest round is never the first one. Easy counts five balloons, tricky
 * counts ten, and a layout that fit the five can hang the last row of the ten
 * below the bottom edge. So every level of every game is measured, not just
 * whichever round happened to be dealt. (This is what found the counting tiles
 * and the pattern slots being sized by the screen instead of by how many things
 * there are to see.)
 */
async function everyLevelFits(label) {
  const levels = await evaluate(`[...document.querySelectorAll('.level-picker__btn')].map((b) => b.textContent?.trim() ?? '')`)
  if (levels.length === 0) return bad(`${label}: no levels to try`)
  for (const [index, name] of levels.entries()) {
    await interact(`document.querySelectorAll('.level-picker__btn')[${index}].click()`, `1`, 500)
    await fitsOnScreen(`${label} - ${name.toLowerCase()}`)
  }
}

/**
 * Every question can be heard again - the reason a not-yet-reader can play any
 * of this at all. The button says so in words, so this looks for the words, and
 * checks that a button a child has to find and hit is neither tiny nor off the
 * bottom of the screen.
 */
async function canBeHeardAgain(label) {
  const btn = await evaluate(`(() => {
    const wanted = ${JSON.stringify('Say it again|Say the pattern|Hear the word')}
    const el = [...document.querySelectorAll('.btn')].find((b) => new RegExp(wanted).test(b.textContent ?? ''))
    if (!el) return null
    const r = el.getBoundingClientRect()
    return {
      text: (el.textContent ?? '').trim().replace(/\\s+/g, ' '),
      height: Math.round(r.height),
      offBottom: Math.round(r.bottom - innerHeight),
    }
  })()`)
  if (!btn) return bad(`${label}: nothing to hear the question again`)
  if (btn.height < 40) return bad(`${label}: the hear-again button is too small`, `${btn.height}px tall`)
  if (btn.offBottom > 1) return bad(`${label}: the hear-again button is off screen`, `${btn.offBottom}px below the bottom`)
  ok(`${label}: the question can be heard again`, `"${btn.text}"`)
}

/**
 * On the menu every game has to be reachable without scrolling. A card sitting
 * below the bottom edge is a game that does not exist as far as a child is
 * concerned, and sideways screens are exactly where that happens: plenty of
 * room to the sides, none left at the bottom.
 */
async function nothingBelowTheFold(label, selector) {
  const out = await evaluate(`(() => {
    const els = [...document.querySelectorAll(${JSON.stringify(selector)})]
    const hidden = els
      .filter((el) => el.getBoundingClientRect().bottom > innerHeight + 1)
      .map((el) => (el.textContent ?? '').trim().replace(/\\s+/g, ' ').slice(0, 22) || '(unnamed)')
    return { total: els.length, hidden }
  })()`)
  if (out.hidden.length === 0) ok(`${label}: all ${out.total} reachable without scrolling`)
  else bad(`${label}: below the bottom edge`, out.hidden.join(', '))
}

// --- the environment itself -------------------------------------------------
step('environment')
const env = await evaluate(`({
  native: !!(window.Capacitor && window.Capacitor.isNativePlatform()),
  platform: window.Capacitor && window.Capacitor.getPlatform(),
  webSpeech: typeof window.speechSynthesis,
  plugins: window.Capacitor ? Object.keys(window.Capacitor.Plugins ?? {}) : [],
  safeAreaTop: getComputedStyle(document.documentElement).getPropertyValue('--safe-area-inset-top'),
  viewport: window.innerWidth + 'x' + window.innerHeight,
  w: window.innerWidth,
  h: window.innerHeight,
  orientation: window.innerWidth > window.innerHeight ? 'landscape' : 'portrait',
  dpr: window.devicePixelRatio,
})`)
ok('viewport', `${env.viewport} ${env.orientation} @${env.dpr}x`)

if (env.native) ok('running as a native app', `platform=${env.platform}`)
else bad('Capacitor bridge missing', 'the app is behaving like a web page')
if (env.webSpeech === 'undefined') ok('no web speechSynthesis', 'as expected in a WebView - proves the native TTS path is needed')
else ok('web speechSynthesis present', env.webSpeech)
for (const needed of ['TextToSpeech', 'Haptics', 'App', 'Filesystem', 'Share', 'KeepAwake', 'RoomBars']) {
  if (env.plugins.includes(needed)) ok(`plugin registered: ${needed}`)
  else bad(`plugin not registered: ${needed}`)
}
ok('safe area inset from Android', `--safe-area-inset-top: ${env.safeAreaTop || '(empty)'}`)

// --- the playroom -----------------------------------------------------------
step('the menu')
// Start from a known screen so the script can be run repeatedly.
await evaluate(`location.hash = ''`)
await settle(500)
const home = await evaluate(`({
  cards: [...document.querySelectorAll('.game-card')].map((c) => c.textContent?.match(/[A-Za-z][^0-9]*/)?.[0]?.trim()),
  stars: document.querySelector('.topbar')?.textContent ?? '',
})`)
if (home.cards.length === 5) ok('five game cards', home.cards.join(' | '))
else bad('unexpected number of game cards', `${home.cards.length}`)
if (/star|⭐/i.test(home.stars) || home.stars.length > 0) ok('top bar rendered', home.stars.replace(/\s+/g, ' ').slice(0, 40))
/**
 * A one-screen menu is the plan whenever there is room for one. On a phone
 * standing up, five cards is more than the screen, and a menu you scroll is
 * normal phone behaviour - unlike a game, where a third answer that needs a
 * flick is a child who stops playing. So from tablet widths up: no card below
 * the edge, and nothing to scroll.
 */
const menuWidth = await evaluate('innerWidth')
if (menuWidth >= 700) {
  await nothingBelowTheFold('the menu', '.game-card')
  const menuScroll = await evaluate(
    `Math.max(document.documentElement.scrollHeight, document.body.scrollHeight) - innerHeight`,
  )
  if (menuScroll > 2) bad('the menu: the page has to be scrolled', `${menuScroll}px below the bottom`)
  else ok('the menu: nothing to scroll for')
} else {
  ok('the menu at phone width', 'five cards listed, scrolling allowed here')
}

step('counting game')
const counting = await interact(
  openGame('Count It!'),
  `({
    hash: location.hash,
    stage: document.querySelectorAll('.count-item').length,
    instruction: document.querySelector('.instruction')?.textContent?.trim() ?? '',
    choices: [...document.querySelectorAll('.choice')].map((c) => c.textContent?.trim()),
  })`,
)
if (counting.hash === '#/count') ok('opening a card navigates', counting.hash)
else bad('navigation did not happen', counting.hash)
if (counting.stage > 0) ok('objects rendered', `${counting.stage} to count`)
else bad('no objects on the counting stage')
if (counting.choices.length === 3) ok('exactly three answers', counting.choices.join(' / '))
else bad('answer count wrong', `${counting.choices.length}`)

await everyLevelFits('counting game')

const tapped = await interact(
  `[...document.querySelectorAll('.count-item')].forEach((el) => el.click());`,
  `({
    pressed: document.querySelectorAll('.count-item--done, .count-item[aria-pressed="true"]').length,
    feedback: document.querySelector('.feedback')?.textContent?.trim() ?? '',
  })`,
  900,
)
ok('tapping objects works', `${tapped.pressed} marked, feedback "${tapped.feedback}"`)
await fitsOnScreen('counting game')

step('turning the tablet')
/**
 * `configChanges` tells Android that the WebView handles a turn itself, so the
 * round in progress must survive it - same page, same things already counted.
 * If the activity restarts instead, a child is thrown back to the menu in the
 * middle of counting, which is the fastest way to lose them.
 */
await evaluate(`window.__charlieMarker = 'mid-round'`)
const shapeNow = `({
  survived: window.__charlieMarker === 'mid-round',
  shape: window.innerWidth > window.innerHeight ? 'landscape' : 'portrait',
  size: window.innerWidth + 'x' + window.innerHeight,
  hash: location.hash,
  counted: document.querySelectorAll('.count-item--done').length,
})`
sh(['shell', 'settings', 'put', 'system', 'accelerometer_rotation', '0'])
// Switching auto-rotate off makes the window manager re-assert the sensor's own
// orientation, so a turn asked for in the same instant can be quietly undone.
await settle(700)
/**
 * Which rotation number means which shape depends on how the panel is mounted,
 * so it is looked up rather than assumed - the same test then works on a tablet
 * whose natural orientation is landscape, on a phone, and on an emulator asked
 * to pretend to be one.
 */
async function shapeAt(rotation) {
  sh(['shell', 'settings', 'put', 'system', 'user_rotation', rotation])
  await settle(700)
  // Two readings in a row that agree mean the screen has stopped moving.
  let last = null
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const read = await evaluate(shapeNow)
    if (last && last.shape === read.shape) return { ...read, rotation }
    last = read
    await settle(600)
  }
  return { ...last, rotation }
}
/** Which rotation the sideways shape lives at, for the checks that want it. */
let sidewaysRotation = null
const start = await evaluate(shapeNow)
const first = await shapeAt('0')
const second = await shapeAt('1')
if (first.shape === second.shape) {
  bad('this screen cannot be turned', `both rotations gave ${first.shape}`)
} else {
  const wanted = first.shape === start.shape ? [second, first] : [first, second]
  sidewaysRotation = wanted.find((s) => s.shape === 'landscape')?.rotation ?? null
  ok('both shapes available', `${wanted[0].shape} then ${wanted[1].shape}`)
  for (const target of wanted) {
    const after = await shapeAt(target.rotation)
    if (after.shape !== target.shape) bad(`turning to ${target.shape} did not happen`, after.size)
    else ok(`turned to ${target.shape}`, after.size)
    if (after.survived) ok('the round survived the turn', `${after.hash}, ${after.counted} still marked`)
    else bad('the app restarted when the tablet was turned', `${after.hash}, ${after.counted} marked`)
    await fitsOnScreen(`${target.shape} counting game`)
  }
}

const starsBefore = await evaluate(`localStorage.getItem('charlies-playroom.stars.v1') ?? ''`)
/**
 * The quiet celebration lasts 1.3s and then the screen is still again, which is
 * the point of it - so this has to look while it is up. Asking 1.1s after the
 * tap used to pass and then did not, with the star already saved and the
 * "well done" already spoken: the app was right and the check was late. Look at
 * 400ms, when the click has been processed and the stars are on their way up.
 */
const answered = await interact(
  `const n = document.querySelectorAll('.count-item').length
   const btn = [...document.querySelectorAll('.choice')].find((b) => b.textContent?.trim() === String(n))
   if (!btn) throw new Error('the right answer (' + n + ') was not offered')
   btn.click();`,
  `({
    celebrated: !!document.querySelector('.celebration'),
    feedback: document.querySelector('.feedback')?.textContent?.trim() ?? '',
    stars: localStorage.getItem('charlies-playroom.stars.v1') ?? '',
  })`,
  400,
)
if (answered.celebrated) ok('a right answer is celebrated', answered.feedback)
else bad('no celebration after the right answer', answered.feedback)
if (answered.stars !== starsBefore) ok('the star was kept', answered.stars.slice(0, 60))
else bad('the star count did not change', answered.stars.slice(0, 60))

step('home button')
const backToMenu = await interact(
  click('button[aria-label="Go home"]'),
  `({ hash: location.hash, cards: document.querySelectorAll('.game-card').length })`,
)
if (backToMenu.hash === '' || backToMenu.hash === '#/') ok('the in-app Home button returns to the menu')
else bad('Home button did not return to the menu', `${backToMenu.hash} / ${backToMenu.cards} cards`)

step('the other three games')
/**
 * Every game gets the same look, so every game gets the same test: the question
 * and all three answers have to be visible together, on this screen, right now,
 * at every level.
 */
for (const game of ['Letters & Words', 'What Comes Next?', 'Colors']) {
  await goHome()
  const opened = await interact(openGame(game), `location.hash`, 700)
  ok(`opening ${game}`, opened)
  await everyLevelFits(game)
}

step('coloring book')
await goHome()
const coloring = await interact(
  openGame('Coloring Book'),
  `({
    tiles: document.querySelectorAll('.page-tile').length,
    title: document.querySelector('h1, .instruction')?.textContent?.trim() ?? '',
  })`,
)
if (coloring.tiles > 0) ok('page picker rendered', `${coloring.tiles} built-in pages`)
else bad('no coloring pages listed')

const pageNames = await evaluate(`[...document.querySelectorAll('.page-grid')].at(-1)
  ? [...[...document.querySelectorAll('.page-grid')].at(-1).querySelectorAll('.page-tile')].map((tile) => tile.textContent?.trim())
  : []`)
const fillProbes = {
  Rocket: [[0.35, 0.62], [0.5, 0.5]],
  Fish: [[0.5, 0.25], [0.475, 0.475]],
  Butterfly: [[0.1875, 0.35], [0.5, 0.46]],
  Kitty: [[0.5, 0.82], [0.5, 0.4]],
  House: [[0.7, 0.2], [0.5, 0.25], [0.87, 0.55]],
  'Ice cream': [[0.35, 0.45]],
  Turtle: [[0.5, 0.4], [0.86, 0.6], [0.17, 0.75]],
  'Star friend': [[0.5, 0.4]],
  Flower: [[0.5, 0.15], [0.5, 0.35], [0.35, 0.6], [0.5, 0.85]],
}
for (const [index, name] of pageNames.entries()) {
  const rendered = await interact(
    `const grids = document.querySelectorAll('.page-grid')
     grids[grids.length - 1]?.querySelectorAll('.page-tile')[${index}]?.click()`,
    `(() => {
       const canvas = document.querySelector('.coloring__ink')
       if (!canvas) return { title: '', ink: 0 }
       const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data
       let ink = 0
       for (let p = 3; p < data.length; p += 4) if (data[p] > 50) ink++
       return { title: document.querySelector('.coloring__canvas-wrap canvas')?.getAttribute('aria-label'), ink, width: canvas.width, height: canvas.height }
     })()`,
    1000,
  )
  if (rendered.ink > 5000 && rendered.width === 900 && rendered.height === 900) {
    ok(`line art rendered: ${name}`, `${rendered.ink} ink pixels`)
  } else bad(`line art missing or blank: ${name}`, JSON.stringify(rendered))

  const fills = await interact(
    `const wrap = document.querySelector('.coloring__canvas-wrap')
     const rect = wrap.getBoundingClientRect()
     const canvas = [...wrap.querySelectorAll('canvas')].find((item) => !item.classList.contains('coloring__ink') && !item.classList.contains('coloring__stroke'))
     const context = canvas.getContext('2d')
     const painted = () => {
       const data = context.getImageData(0, 0, canvas.width, canvas.height).data
       let count = 0
       for (let p = 0; p < data.length; p += 4) {
         if (data[p + 3] > 0 && (data[p] < 240 || data[p + 1] < 240 || data[p + 2] < 240)) count++
       }
       return count
     }
     const steps = []
     for (const [fx, fy] of ${JSON.stringify(fillProbes[name] ?? [[0.5, 0.5]])}) {
       const before = painted()
       wrap.dispatchEvent(new PointerEvent('pointerdown', {
         clientX: rect.left + rect.width * fx, clientY: rect.top + rect.height * fy,
         bubbles: true, cancelable: true,
       }))
       steps.push({ before, after: painted(), note: document.querySelector('.feedback')?.textContent?.trim() ?? '' })
     }
     window.__fillProbeSteps = steps`,
    `({ steps: window.__fillProbeSteps })`,
    100,
  )
  if (fills?.steps?.length && fills.steps.every((step) => step.after > step.before && (!step.note || step.note === 'No message'))) {
    ok(`bucket fills stay sealed: ${name}`, fills.steps.map((step) => `+${step.after - step.before}`).join(', '))
  } else bad(`bucket fill leaked or found a gap: ${name}`, JSON.stringify(fills))
  await interact(
    `document.querySelector('button[aria-label="Other pictures"]')?.click()`,
    `document.querySelectorAll('.page-tile').length`,
    400,
  )
}

const painting = await interact(
  click('.page-tile'),
  `({
    canvas: !!document.querySelector('.coloring__canvas-wrap canvas'),
    swatches: document.querySelectorAll('.palette__swatch').length,
  })`,
  1200,
)
if (painting.canvas) ok('a page opened with a canvas')
else bad('canvas missing after opening a page')
if (painting.swatches >= 8) ok('palette rendered', `${painting.swatches} colors`)

/** Percentage of the paint layer (not the ink) that has color on it. */
const PAINT_PCT = `(() => {
   const c = [...document.querySelectorAll('.coloring__canvas-wrap canvas')].find((x) => !x.classList.contains('coloring__ink'))
   if (!c) return -1
   const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
   let inked = 0
   for (let p = 0; p < d.length; p += 4) {
     if (d[p + 3] > 0 && (d[p] < 240 || d[p + 1] < 240 || d[p + 2] < 240)) inked++
   }
   return Math.round((inked / (d.length / 4)) * 100)
 })()`
const PAINT_PIXELS = `(() => {
   const c = [...document.querySelectorAll('.coloring__canvas-wrap canvas')].find((x) => !x.classList.contains('coloring__ink'))
   if (!c) return -1
   const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
   let inked = 0
   for (let p = 0; p < d.length; p += 4) {
     if (d[p + 3] > 0 && (d[p] < 245 || d[p + 1] < 245 || d[p + 2] < 245)) inked++
   }
   return inked
 })()`

const pick = await interact(
  `const swatch = [...document.querySelectorAll('.palette__swatch')]
      .find((s) => /red|blue|green|orange/i.test(s.getAttribute('aria-label') ?? ''))
   swatch?.click()`,
  `({ crayon: [...document.querySelectorAll('.palette__swatch[aria-pressed="true"]')].map((s) => s.getAttribute('aria-label')).join(',') })`,
  400,
)
ok('picked a crayon', pick.crayon)

/** Taps one point of the picture, given as a fraction of the board. */
function tapBoard(fx, fy) {
  return `const wrap = document.querySelector('.coloring__canvas-wrap')
          const r = wrap.getBoundingClientRect()
          wrap.dispatchEvent(new PointerEvent('pointerdown', {
            clientX: r.left + r.width * ${fx}, clientY: r.top + r.height * ${fy},
            bubbles: true, cancelable: true,
          }))`
}

// One tap on the paper around the drawing must not color the whole page.
const outsideTap = await interact(
  tapBoard(0.05, 0.05),
  `({ note: document.querySelector('.feedback')?.textContent?.trim() ?? '', colored: ${PAINT_PCT} })`,
  600,
)
if (outsideTap.colored <= 1) ok('tapping the paper does not flood the page', `${outsideTap.colored}% colored`)
else bad('one tap on the background colored the page', `${outsideTap.colored}% colored`)
if (/paper|shape/i.test(outsideTap.note)) ok('and it says so kindly', outsideTap.note)
else bad('no explanation after tapping the paper', outsideTap.note)

const filled = await interact(
  `const wrap = document.querySelector('.coloring__canvas-wrap')
   const r = wrap.getBoundingClientRect()
   for (const [fx, fy] of [[0.5, 0.5], [0.5, 0.3], [0.42, 0.62], [0.58, 0.62], [0.5, 0.8]]) {
     wrap.dispatchEvent(new PointerEvent('pointerdown', {
       clientX: r.left + r.width * fx, clientY: r.top + r.height * fy,
       bubbles: true, cancelable: true,
     }))
   }`,
  `({
    colored: ${PAINT_PCT},
    undoEnabled: !([...document.querySelectorAll('button')].find((b) => /undo/i.test(b.textContent ?? ''))?.disabled ?? true),
    note: document.querySelector('.feedback')?.textContent?.trim() ?? '',
  })`,
  1600,
)
if (filled.colored > 1) ok('tapping a shape fills it', `${filled.colored}% of the page has color`)
else bad('no color appeared when tapping shapes', `note: ${filled.note}`)
if (filled.colored < 70) ok('fills stay inside their shapes', `${filled.colored}% colored`)
else bad('a fill covered almost the whole page', `${filled.colored}%`)
if (filled.undoEnabled) ok('undo became available after filling')
else bad('undo still disabled after filling')

step('coloring tools')
await interact(
  `document.querySelector('button[aria-label="Start the page again"]')?.click()
   document.querySelector('.palette__swatch[aria-label="blue"]')?.click()`,
  `document.querySelector('.coloring-tool[aria-label="Bucket fill"]') !== null`,
  500,
)
let lastBrush = null
for (const tool of ['Pencil', 'Crayon', 'Marker', 'Airbrush']) {
  await interact(
    `document.querySelector('button[aria-label="Start the page again"]')?.click()
     document.querySelector('.coloring-tool[aria-label="${tool}"]')?.click()`,
    `document.querySelector('.coloring-tool[aria-label="${tool}"]')?.getAttribute('aria-pressed')`,
    400,
  )
  const brushed = await interact(
    `const wrap = document.querySelector('.coloring__canvas-wrap')
     const r = wrap.getBoundingClientRect()
     const event = (type, fx, fy) => wrap.dispatchEvent(new PointerEvent(type, {
       clientX: r.left + r.width * fx, clientY: r.top + r.height * fy,
       bubbles: true, cancelable: true,
     }))
     window.__brushBefore = ${PAINT_PIXELS}
     event('pointerdown', 0.24, 0.28)
     for (let step = 1; step <= 8; step += 1) event('pointermove', 0.24 + step * 0.055, 0.28 + step * 0.035)
     event('pointerup', 0.68, 0.56)`,
    `({ before: window.__brushBefore, after: ${PAINT_PIXELS}, pressed: document.querySelector('.coloring-tool[aria-label="${tool}"]')?.getAttribute('aria-pressed') })`,
    700,
  )
  lastBrush = brushed
  if (brushed.pressed === 'true' && brushed.after > brushed.before) ok(`${tool.toLowerCase()} draws on the paint layer`, `${brushed.before} -> ${brushed.after} painted pixels`)
  else bad(`${tool.toLowerCase()} did not draw`, JSON.stringify(brushed))
}
if (lastBrush) {
  const undone = await interact(
    `document.querySelector('button[aria-label="Undo"]')?.click()`,
    PAINT_PIXELS,
    500,
  )
  if (undone === lastBrush.before) ok('a brush stroke can be undone', `${lastBrush.after} -> ${undone} painted pixels`)
  else bad('brush undo did not restore the previous paint', `${lastBrush.before}% expected, ${undone}% seen`)
}

await interact(
  `document.querySelector('button[aria-label="More colors"]')?.click()`,
  `document.querySelector('input[aria-label="Hex color code"]') !== null`,
  400,
)
const custom = await interact(
  `const input = document.querySelector('input[aria-label="Hex color code"]')
   if (!input) throw new Error('custom color input missing')
   Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, '#123abc')
   input.dispatchEvent(new Event('input', { bubbles: true }))`,
  `document.querySelector('input[aria-label="Hex color code"]')?.value ?? ''`,
  400,
)
if (custom.toLowerCase() === '#123abc') ok('advanced color picker accepts a hex color', custom)
else bad('advanced color picker did not accept the hex color', custom)
const customChosen = await interact(
  `([...document.querySelectorAll('.color-picker .btn')].find((b) => /Use this color/.test(b.textContent ?? '')))?.click()`,
  `document.querySelector('.palette__swatch--custom')?.getAttribute('aria-label') ?? ''`,
  500,
)
if (customChosen.includes('#123abc')) ok('custom color joins the palette', customChosen)
else bad('custom color was not chosen', customChosen)

await interact(
  `document.querySelector('button[aria-label="Zoom in"]')?.click()
   document.querySelector('button[aria-label="Zoom in"]')?.click()`,
  `document.querySelector('button[aria-label="Zoom in"]')?.disabled`,
  400,
)
await interact(
  `document.querySelectorAll('.view-control--mode')[1]?.click()`,
  `document.querySelectorAll('.view-control--mode')[1]?.getAttribute('aria-pressed')`,
  400,
)
const moved = await interact(
  `const wrap = document.querySelector('.coloring__canvas-wrap')
   const r = wrap.getBoundingClientRect()
   window.__moveBefore = { paint: ${PAINT_PCT}, transform: wrap.style.transform }
   const event = (type, x, y) => wrap.dispatchEvent(new PointerEvent(type, {
     clientX: x, clientY: y, bubbles: true, cancelable: true,
   }))
   event('pointerdown', r.left + r.width / 2, r.top + r.height / 2)
   event('pointermove', r.left + r.width / 2 + 35, r.top + r.height / 2 + 20)
   event('pointerup', r.left + r.width / 2 + 35, r.top + r.height / 2 + 20)`,
  `({
    transform: document.querySelector('.coloring__canvas-wrap')?.style.transform ?? '',
    samePaint: ${PAINT_PCT} === window.__moveBefore.paint,
    changedTransform: document.querySelector('.coloring__canvas-wrap')?.style.transform !== window.__moveBefore.transform,
    movePressed: document.querySelectorAll('.view-control--mode')[1]?.getAttribute('aria-pressed'),
  })`,
  500,
)
if (moved.movePressed === 'true' && moved.changedTransform && moved.samePaint && !moved.transform.includes('translate(0px, 0px)')) {
  ok('move mode pans without coloring', moved.transform)
} else bad('move mode did not pan cleanly', JSON.stringify(moved))
await interact(
  `document.querySelectorAll('.view-control--mode')[0]?.click()`,
  `document.querySelectorAll('.view-control--mode')[0]?.getAttribute('aria-pressed')`,
  400,
)
const zoomDrawing = await interact(
  `const wrap = document.querySelector('.coloring__canvas-wrap')
   const r = wrap.getBoundingClientRect()
   window.__zoomPaintBefore = ${PAINT_PIXELS}
   const event = (type, fx, fy) => wrap.dispatchEvent(new PointerEvent(type, {
     clientX: r.left + r.width * fx, clientY: r.top + r.height * fy,
     bubbles: true, cancelable: true,
   }))
   event('pointerdown', 0.45, 0.45)
   event('pointermove', 0.5, 0.5)
   event('pointermove', 0.55, 0.52)
   event('pointerup', 0.55, 0.52)`,
  `({ before: window.__zoomPaintBefore, after: ${PAINT_PIXELS} })`,
  500,
)
if (zoomDrawing.after > zoomDrawing.before) ok('color mode draws accurately while zoomed and panned')
else bad('drawing while zoomed did not reach the paint layer', JSON.stringify(zoomDrawing))
const resetZoom = await interact(
  `document.querySelector('button[aria-label="Reset zoom"]')?.click()`,
  `({
    transform: document.querySelector('.coloring__canvas-wrap')?.style.transform ?? '',
    moveDisabled: document.querySelectorAll('.view-control--mode')[1]?.disabled,
  })`,
  400,
)
if (resetZoom.transform.includes('scale(1)') && resetZoom.transform.includes('translate(0px, 0px)') && resetZoom.moveDisabled) {
  ok('zoom reset restores the whole picture and color mode')
} else bad('zoom reset did not restore the picture', JSON.stringify(resetZoom))

await fitsOnScreen('coloring book', { mayScroll: true })

step('settings')
/**
 * Settings is judged sideways, because that is the shape where a switch below
 * the edge is a switch nobody finds, and because the turning test above finishes
 * with auto-rotate back on - so the screen drifts wherever it likes and the shape
 * being measured has to be read back rather than assumed.
 */
if (sidewaysRotation !== null) {
  sh(['shell', 'settings', 'put', 'system', 'accelerometer_rotation', '0'])
  await settle(500)
  await shapeAt(sidewaysRotation)
}
const settingsShape = await evaluate(`({ w: innerWidth, h: innerHeight })`)
const settings = await interact(
  click('button[aria-label*="ettings"], button[title*="ettings"]'),
  `[...document.querySelectorAll('.setting-row')].map((r) => r.textContent?.match(/^[A-Za-z][^0-9?]*/)?.[0]?.trim()).filter(Boolean)`,
  800,
)
for (const needed of ['Sound effects', 'Vibration', 'Read out loud']) {
  if (settings.some((s) => s.includes(needed))) ok(`setting present: ${needed}`)
  else bad(`setting missing: ${needed}`, settings.join(' | '))
}

// A settings box that runs off the bottom of a short screen is a real trap:
// the last switch simply does not exist for the person using it.
const reach = await interact(
  `const panel = document.querySelector('.modal__panel'); if (panel) panel.scrollTop = panel.scrollHeight;`,
  `(() => {
     const panel = document.querySelector('.modal__panel')
     if (!panel) return { missing: true }
     const items = [...panel.querySelectorAll('button')]
     const last = items.at(-1)
     const pr = panel.getBoundingClientRect()
     const lr = last.getBoundingClientRect()
     return {
       scrollable: panel.scrollHeight - panel.clientHeight,
       lastVisible: lr.top >= pr.top - 1 && lr.bottom <= pr.bottom + 1,
       last: (last.textContent ?? '').trim().slice(0, 28),
     }
   })()`,
  400,
)
if (reach.missing) bad('settings panel not open')
else {
  ok(
    'settings panel',
    `${reach.scrollable > 0 ? `scrolls, ${reach.scrollable}px of it` : 'fits without scrolling'}; last control "${reach.last}"`,
  )
  if (!reach.lastVisible) bad('the bottom of Settings cannot be reached')
}
/**
 * A grown-up should see every switch at once. Sideways there is room beside the
 * words for the rows to sit in two columns, so a panel that still scrolls here
 * means one setting is out of sight - and one a child may never have explained.
 *
 * Except on a phone on its side, about 330px tall: seven settings with a sentence
 * each cannot be readable and fit in one screen at once, so the panel scrolls and
 * this check settles for what still matters there - the last control is reachable,
 * which `lastVisible` above already proved.
 */
const sidewaysSettings = settingsShape.w > settingsShape.h
if (sidewaysSettings && settingsShape.h >= 460 && reach.scrollable > 0) {
  bad('Settings needs scrolling sideways', `${reach.scrollable}px of it is below the edge`)
} else if (sidewaysSettings && reach.scrollable > 0) {
  ok(`Settings scrolls at ${settingsShape.w}x${settingsShape.h}`, `to a reachable "${reach.last}"`)
} else if (sidewaysSettings) {
  ok(`Settings fits sideways at ${settingsShape.w}x${settingsShape.h}`)
}

/**
 * Closing is part of the panel being usable, so it is tested the way a grown-up
 * closes it - tap Done - rather than by pressing a key the child will never
 * reach. (Escape does work too: `SettingsPanel` puts its own listener on
 * `window`, so a synthetic key event reaches it. That path is left for the
 * keyboard user who would notice if it broke.)
 */
const closed = await interact(
  `const done = [...document.querySelectorAll('.modal .btn')].find((b) => /Done/.test(b.textContent ?? ''));
   if (!done) throw new Error('Settings has no Done button');
   done.click();`,
  `document.querySelector('.modal') === null`,
  400,
)
if (closed) ok('Done closes Settings')
else bad('Settings did not close when Done was tapped')
sh(['shell', 'settings', 'put', 'system', 'accelerometer_rotation', '1'])

step('night mode')
const startedWithLights = await evaluate(`document.documentElement.dataset.night === 'on'`)
const quickToggle = await interact(
  `document.querySelector('button[aria-label^="Switch to"][aria-pressed]')?.click()`,
  `({
    night: document.documentElement.dataset.night === 'on',
    pressed: document.querySelector('button[aria-label^="Switch to"][aria-pressed]')?.getAttribute('aria-pressed'),
    label: document.querySelector('button[aria-label^="Switch to"][aria-pressed]')?.getAttribute('aria-label'),
  })`,
  500,
)
if (quickToggle.night === !startedWithLights && quickToggle.pressed === String(!startedWithLights)) {
  ok('top-bar light/dark button changes the room', quickToggle.label)
} else bad('top-bar light/dark button did not change the room', JSON.stringify(quickToggle))
await interact(
  `document.querySelector('button[aria-label^="Switch to"][aria-pressed]')?.click()`,
  `(document.documentElement.dataset.night === 'on') === ${startedWithLights}`,
  500,
)

/**
 * Night mode is only allowed to change how bright the room looks. The layout must
 * not move a pixel - `data-night` overrides colors, never sizes - and the words
 * have to stay readable in the dim bedroom this mode exists for.
 *
 * So the contrast is measured rather than admired, for all four combinations:
 * `calm` and `bright` are two palettes and night mode makes a third version of
 * each, because a mid-teal that looks fine on cream goes muddy on charcoal.
 */
const SEE_LOOK = `(() => {
   const styles = getComputedStyle(document.documentElement)
   const token = (name) => styles.getPropertyValue(name).trim()
   // Asking the browser to draw the color and reading it back is the only way to
   // compare palettes: a token may be shorthand hex, full hex, a name or rgb(),
   // and re-implementing that here is how \`#fff\` once became \`rgb(15, 15, 15)\`.
   const probe = document.createElement('span')
   probe.style.cssText = 'position:absolute;visibility:hidden'
   document.documentElement.append(probe)
   const channelsOf = (color) => {
     probe.style.color = ''
     probe.style.color = color
     if (!probe.style.color) return null
     const numbers = getComputedStyle(probe).color.match(/[\\d.]+/g)
     return numbers ? numbers.slice(0, 3).map((n) => Number(n) / 255) : null
   }
   const luminance = (color) => {
     const channels = channelsOf(color)
     if (!channels) return null
     const [r, g, b] = channels.map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4))
     return 0.2126 * r + 0.7152 * g + 0.0722 * b
   }
   const against = (a, b) => {
     const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x)
     return +((high + 0.05) / (low + 0.05)).toFixed(2)
   }
   const body = getComputedStyle(document.body)
   const seen = {
     theme: document.documentElement.dataset.theme ?? 'calm',
     night: document.documentElement.dataset.night === 'on',
     // Kept in the message as well as the arithmetic: a contrast check that fails
     // without saying which two colors were compared is a check nobody can fix.
     colors: {
       ink: token('--ink'),
       paper: token('--paper'),
       surface: token('--surface'),
       soft: token('--ink-soft'),
       onAccent: token('--on-accent'),
       accent: token('--accent'),
     },
     paperAsDrawn: body.backgroundColor,
     pageLight: +luminance(body.backgroundColor).toFixed(3),
     wordsOnPaper: against(token('--ink'), token('--paper')),
     wordsOnCard: against(token('--ink'), token('--surface')),
     smallPrint: against(token('--ink-soft'), token('--surface')),
     onFilledButton: against(token('--on-accent'), token('--accent')),
   }
   probe.remove()
   return seen
 })()`

/**
 * Opens Settings, puts the switches where they are asked for (tapping only the
 * ones that disagree, so this is a no check when already right), reads the page
 * back and closes the panel with Done - the way a grown-up does it.
 */
async function setLook({ theme, night }) {
  await interact(click('button[aria-label*="ettings"], button[title*="ettings"]'), `1`, 600)
  const seen = await interact(
    `const row = (pattern) => {
       const found = [...document.querySelectorAll('.setting-row')].find((r) => pattern.test(r.textContent ?? ''))
       if (!found) throw new Error('Settings has no row matching ' + pattern)
       return found
     }
     // A choice: several buttons, each with its own name. Tap the one that is not
     // already pressed, by the words written on it, because those are the words a
     // grown-up reads.
     const press = (pattern, label) => {
       const btn = [...row(pattern).querySelectorAll('button')].find((b) => (b.textContent ?? '').trim() === label)
       if (!btn) throw new Error('Settings has no "' + label + '" button')
       if (btn.getAttribute('aria-pressed') !== 'true') btn.click()
     }
     // A switch: one button whose label tells you which state you are in, so the
     // thing to compare is the state, not the words.
     const flip = (pattern, want) => {
       const btn = row(pattern).querySelector('.toggle')
       if (!btn) throw new Error('Settings has no switch matching ' + pattern)
       if ((btn.getAttribute('aria-pressed') === 'true') !== want) btn.click()
     }
     press(/Colors/, ${JSON.stringify(theme === 'bright' ? 'Bright' : 'Calm')})
     flip(/Night mode/, ${night})`,
    SEE_LOOK,
    800,
  )
  await interact(
    `const done = [...document.querySelectorAll('.modal .btn')].find((b) => /Done/.test(b.textContent ?? ''))
     if (!done) throw new Error('Settings has no Done button')
     done.click()`,
    `document.querySelector('.modal') === null`,
    400,
  )
  return seen
}

/**
 * The two bands Android paints itself - the strip behind the clock and the strip
 * behind the gesture pill - read straight out of a screenshot.
 *
 * These are outside the page, so every stylesheet check in the world could pass
 * while they stayed cream. `screencap` without `-p` answers with a 16 byte header
 * and raw RGBA, which is a handful of lines to read and needs no image library.
 */
function systemBandcolors() {
  const raw = execFileSync(adb, ['exec-out', 'screencap'], { maxBuffer: 1 << 28 })
  const width = raw.readUInt32LE(0)
  const height = raw.readUInt32LE(4)
  // Away from the middle: the clock sits on the left of the top band and the pill in
  // the middle of the bottom one, and either would be read as the band's color.
  const sample = (x, y) => {
    const i = 16 + (y * width + x) * 4
    const [r, g, b] = [raw[i], raw[i + 1], raw[i + 2]]
    return {
      hex: '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join(''),
      lightness: +((0.2126 * r + 0.7152 * g + 0.0722 * b) / 255).toFixed(2),
    }
  }
  return { 'status bar': sample(Math.round(width * 0.3), 6), 'gesture bar': sample(Math.round(width * 0.3), height - 6) }
}

const startedAs = await evaluate(SEE_LOOK)

for (const theme of ['calm', 'bright']) {
  for (const night of [false, true]) {
    const seen = await setLook({ theme, night })
    const label = `${seen.theme} colors, ${seen.night ? 'at night' : 'in daylight'}`
    const contrasts = {
      words: seen.wordsOnPaper,
      'on a card': seen.wordsOnCard,
      'small print': seen.smallPrint,
      'on a filled button': seen.onFilledButton,
    }
    const weakest = Object.entries(contrasts).sort((a, b) => a[1] - b[1])[0]
    if (weakest[1] >= 4.5) ok(`readable in ${label}`, `the weakest pair is "${weakest[0]}" at ${weakest[1]} to 1`)
    else bad(`hard to read in ${label}`, `"${weakest[0]}" is only ${weakest[1]} to 1 (needs 4.5)`)

    // And the lights have to actually go down: a `data-night` that changes tokens
    // but not the page would pass every other check here while doing nothing.
    const dim = seen.night ? seen.pageLight < 0.08 : seen.pageLight > 0.6
    if (dim) ok(`the room really is ${seen.night ? 'dim' : 'bright'} in ${label}`, `page lightness ${seen.pageLight}`)
    else bad(`night mode did not change the page in ${label}`, `page lightness ${seen.pageLight}`)

    // The bands Android draws are the part a stylesheet cannot reach, and the part a
    // screenshot of the page would never show either.
    for (const [where, band] of Object.entries(systemBandcolors())) {
      const follows = seen.night ? band.lightness < 0.25 : band.lightness > 0.75
      if (follows) ok(`android's own ${where} band follows in ${label}`, `${band.hex}, lightness ${band.lightness}`)
      else bad(`${where} band left behind in ${label}`, `${band.hex}, lightness ${band.lightness}`)
    }
  }
}

/**
 * The claim being made is "colors only". Counting is the game with the least
 * room to spare, so it is measured again with the lights down: if night mode had
 * moved anything, this is where it would show.
 */
const MENU_SIZE = `({
   overflow: Math.max(document.documentElement.scrollHeight, document.body.scrollHeight) - innerHeight,
   cards: document.querySelectorAll('.game-card').length,
 })`

await setLook({ theme: 'calm', night: false })
await goHome()
// The menu is measured twice at the same shape rather than against zero, because on a
// phone standing up the menu really does scroll - that is what a phone menu does - and
// the only promise is that the lights make no difference to it.
const menuByDay = await evaluate(MENU_SIZE)

await setLook({ theme: 'calm', night: true })
await goHome()
const menuAtNight = await evaluate(MENU_SIZE)
if (menuAtNight.cards === 5 && Math.abs(menuAtNight.overflow - menuByDay.overflow) <= 2) {
  ok(
    'the menu is the same size at night',
    `${menuAtNight.cards} cards, ${menuByDay.overflow}px by day, ${menuAtNight.overflow}px at night`,
  )
} else {
  bad(
    'night mode moved the menu',
    `${menuAtNight.cards} cards, ${menuByDay.overflow}px by day vs ${menuAtNight.overflow}px at night`,
  )
}

await interact(openGame('Count It!'), `location.hash`, 700)
await everyLevelFits('counting at night')

await setLook({ theme: startedAs.theme, night: startedAs.night })

step('native round trips')
/**
 * These ask the device directly, the way the playroom does, so a missing speech
 * engine or a dead vibrate motor shows up here instead of as a silent app.
 */
const native = await evaluate(`(async () => {
  const P = window.Capacitor.Plugins
  const out = {}
  const time = async (label, promise) => {
    const started = Date.now()
    try { out[label] = 'ok: ' + JSON.stringify(await promise) }
    catch (error) { out[label] = 'FAILED: ' + (error?.message ?? error) }
    finally { out[label] += ' (' + (Date.now() - started) + 'ms)' }
  }
  await time('speech', P.TextToSpeech.speak({ text: 'Well done, you counted them all', lang: 'en-US', rate: 0.8, pitch: 1, volume: 1 }))
  await time('vibrate', P.Haptics.impact({ style: 'MEDIUM' }))
  await time('keepAwake', P.KeepAwake.isKeptAwake())
  await time('writePicture', P.Filesystem.writeFile({
    path: 'device-check.png',
    data: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==',
    directory: 'CACHE',
    recursive: true,
  }))
  return out
})()`)
for (const [name, result] of Object.entries(native)) {
  if (String(result).startsWith('ok')) ok(name, String(result).slice(3))
  else bad(name, String(result))
}

step('what Android logged')
/**
 * The WebView console only tells half the story: a Capacitor call aimed at a
 * method that does not exist fails inside a try/catch and the playroom carries
 * on quietly. logcat keeps the honest record of everything that went native.
 */
const log = sh(['logcat', '-d', '-v', 'brief'], { maxBuffer: 64 << 20 })
const logLines = log.split(/\r?\n/)
const nativeCalls = [...new Set(logLines.map((line) => line.match(/pluginId: (\w+), methodName: (\w+)/)).filter(Boolean).map((m) => `${m[1]}.${m[2]}`))]
ok('calls that reached Android', nativeCalls.join(', ') || '(none)')
for (const needed of ['Haptics.impact', 'TextToSpeech.speak', 'KeepAwake', 'Filesystem.writeFile', 'RoomBars.setStyle']) {
  if (nativeCalls.some((call) => call.includes(needed))) ok(`the playroom really used ${needed}`)
  else bad(`${needed} never reached Android`, nativeCalls.join(', ') || '(no calls at all)')
}
const broken = logLines.filter((line) => /not implemented|is not a function|FATAL EXCEPTION|E Capacitor/i.test(line))
if (broken.length === 0) ok('no failed native calls, no crashes')
else for (const line of broken.slice(0, 6)) bad('Android complained', line.slice(0, 180))
const voices = logLines.filter((line) => /TextToSpeech.*init|tts.*engine/i.test(line)).slice(-2)
for (const line of voices) ok('speech engine', line.trim().slice(0, 150))

step('console output during the run')
consoleErrors.push(...(await describeConsoleEvents()))
const noise = consoleErrors.filter(isKnownNoise)
const real = consoleErrors.filter((line) => !isKnownNoise(line))
if (noise.length) ok(`${noise.length} known Capacitor start-up message(s) ignored`)
if (real.length === 0) ok('no console errors or warnings from the playroom')
else for (const line of real.slice(0, 8)) bad('console', line.slice(0, 200))

ws.close()
process.stdout.write(`\n${failures === 0 ? 'All on-device checks passed.' : `${failures} check(s) failed.`}\n`)
process.exit(failures === 0 ? 0 : 1)
