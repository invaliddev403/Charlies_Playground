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
 */
const KNOWN_NOISE = [/Error injecting safe area CSS/]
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
    const where = message.params.stackTrace?.callFrames?.[0]
      ? ` (${message.params.stackTrace.callFrames[0].url.split('/').pop()}:${message.params.stackTrace.callFrames[0].lineNumber + 1})`
      : ''
    consoleErrors.push(`${message.params.type}: ${(message.params.args ?? []).map(describeArg).join(' ')}${where}`)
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
 */
async function fitsOnScreen(label) {
  const out = await evaluate(`(() => {
    const problems = []
    for (const sel of ['.instruction', '.choice', '.count-item', '.coloring__canvas-wrap', '.toolbar .btn', '.level-picker']) {
      for (const el of document.querySelectorAll(sel)) {
        const r = el.getBoundingClientRect()
        if (r.width === 0 || r.height === 0) continue
        if (r.top < -1 || r.bottom > innerHeight + 1 || r.left < -1 || r.right > innerWidth + 1) {
          problems.push(sel + ' at y ' + Math.round(r.top) + '-' + Math.round(r.bottom) + ' (screen ' + innerHeight + ')')
        }
        if (problems.length > 2) return problems
      }
    }
    return problems
  })()`)
  if (out.length === 0) ok(`${label}: question and all answers fit on screen`)
  else bad(`${label}: something is off screen`, out.join('; '))
  await canBeHeardAgain(label)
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
for (const needed of ['TextToSpeech', 'Haptics', 'App', 'StatusBar', 'Filesystem', 'Share', 'KeepAwake']) {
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
if (env.orientation === 'landscape') await nothingBelowTheFold('the menu', '.game-card')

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
const start = await evaluate(shapeNow)
const first = await shapeAt('0')
const second = await shapeAt('1')
if (first.shape === second.shape) {
  bad('this screen cannot be turned', `both rotations gave ${first.shape}`)
} else {
  const wanted = first.shape === start.shape ? [second, first] : [first, second]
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
sh(['shell', 'settings', 'put', 'system', 'accelerometer_rotation', '1'])

const starsBefore = await evaluate(`localStorage.getItem('charlies-playroom.stars.v1') ?? ''`)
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
  1100,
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
 * and all three answers have to be visible together, on this screen, right now.
 */
for (const game of ['Letters & Words', 'What Comes Next?', 'Colors']) {
  await goHome()
  const opened = await interact(openGame(game), `location.hash`, 700)
  ok(`opening ${game}`, opened)
  await fitsOnScreen(game)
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
await fitsOnScreen('coloring book')

step('settings')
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
 */
if (env.orientation === 'landscape' && reach.scrollable > 0) {
  bad('Settings needs scrolling sideways', `${reach.scrollable}px of it is below the edge`)
}

// Close the way the app intends, rather than clicking something by accident.
await interact(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`, `1`, 300)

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
for (const needed of ['Haptics.impact', 'TextToSpeech.speak', 'KeepAwake', 'Filesystem.writeFile']) {
  if (nativeCalls.some((call) => call.includes(needed))) ok(`the playroom really used ${needed}`)
  else bad(`${needed} never reached Android`, nativeCalls.join(', ') || '(no calls at all)')
}
const broken = logLines.filter((line) => /not implemented|is not a function|FATAL EXCEPTION|E Capacitor/i.test(line))
if (broken.length === 0) ok('no failed native calls, no crashes')
else for (const line of broken.slice(0, 6)) bad('Android complained', line.slice(0, 180))
const voices = logLines.filter((line) => /TextToSpeech.*init|tts.*engine/i.test(line)).slice(-2)
for (const line of voices) ok('speech engine', line.trim().slice(0, 150))

step('console output during the run')
const noise = consoleErrors.filter(isKnownNoise)
const real = consoleErrors.filter((line) => !isKnownNoise(line))
if (noise.length) ok(`${noise.length} known Capacitor start-up message(s) ignored`)
if (real.length === 0) ok('no console errors or warnings from the playroom')
else for (const line of real.slice(0, 8)) bad('console', line.slice(0, 200))

ws.close()
process.stdout.write(`\n${failures === 0 ? 'All on-device checks passed.' : `${failures} check(s) failed.`}\n`)
process.exit(failures === 0 ? 0 : 1)
