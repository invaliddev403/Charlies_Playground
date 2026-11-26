/*
 * One command from a cold PC to the playroom on the emulator.
 *
 *   npm run android:play
 *   npm run android:play -- --fresh       build even if nothing looks changed
 *   npm run android:play -- --no-build    use the APK that is already there
 *
 * This exists because `npm run android:run` needs JAVA_HOME and ANDROID_HOME set
 * in whichever window you happen to be typing in, and because an evening of
 * "make the balloons bigger" is the same four steps over and over: build, start
 * the emulator, install, tap the icon. Here they are one line, in order, with
 * each step saying what it actually found.
 *
 * Nothing is magic - it is the emulator, adb and Gradle, called the way a person
 * would call them.
 */
import { execFileSync, spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const forceBuild = args.includes('--fresh')
const skipBuild = args.includes('--no-build')

const APP = 'com.playroom.charlie'
/** The AVD this project is built around; `ANDROID_PLAY_AVD` overrides it. */
const wantedAvd = process.env.ANDROID_PLAY_AVD ?? 'Medium_Tablet'

const apkPath = path.join(root, 'android', 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk')
/**
 * What this script remembers between runs: the source files the last APK was
 * built from, and which APK went to which device.
 *
 * Contents, not timestamps, because timestamps lie here. `cap sync` rewrites
 * `android/app/src/main/assets`, `res/xml/config.xml` and `capacitor.build.gradle`
 * on every run - and `capacitor.build.gradle` is even tracked by git - so
 * "is anything newer than the APK" is true forever and means nothing. Reading
 * files and hashing them is honest, and the whole project is small enough that
 * it costs a few milliseconds.
 */
const statePath = path.join(root, 'android', '.play-state.json')

function step(text) {
  process.stdout.write(`\n${text}\n`)
}
function say(text, detail = '') {
  process.stdout.write(`  ${text}${detail ? ` - ${detail}` : ''}\n`)
}
function die(text, hint = '') {
  process.stdout.write(`\n  STOP ${text}${hint ? `\n        ${hint}` : ''}\n\n`)
  process.exit(1)
}

// --- where is the Android SDK? ----------------------------------------------

/**
 * Tried in the order things usually set it, so this works from a plain terminal
 * with no environment variables at all.
 */
function findSdk() {
  return [
    process.env.ANDROID_HOME,
    process.env.ANDROID_SDK_ROOT,
    path.join(process.env.LOCALAPPDATA ?? '', 'Android', 'Sdk'),
    path.join(homedir(), 'AppData', 'Local', 'Android', 'Sdk'),
  ].find((dir) => dir && existsSync(path.join(dir, 'platform-tools', 'adb.exe')))
}

const sdk = findSdk()
if (!sdk) {
  die(
    'no Android SDK found',
    'set ANDROID_HOME to the SDK folder - the one with platform-tools\\adb.exe in it - or install Android Studio',
  )
}
const adbExe = path.join(sdk, 'platform-tools', 'adb.exe')
const emulatorExe = path.join(sdk, 'emulator', 'emulator.exe')

function adb(adbArgs, opts = {}) {
  return execFileSync(adbExe, adbArgs, { encoding: 'utf8', ...opts }).trim()
}

/** A sleep that needs no promise to be waited on, and cannot be skipped. */
function wait(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)
}

// --- what does the script remember? -----------------------------------------

function readState() {
  try {
    return JSON.parse(readFileSync(statePath, 'utf8'))
  } catch {
    return { sources: {}, installs: {} }
  }
}

const state = readState()

function saveState() {
  try {
    writeFileSync(statePath, JSON.stringify(state, null, 2))
  } catch {
    // Losing the memory costs one rebuild next time; it is not worth stopping for.
  }
}

// --- is anything attached? --------------------------------------------------

function devices() {
  try {
    return adb(['devices'])
      .split(/\r?\n/)
      .slice(1)
      .map((line) => line.trim().split(/\s+/))
      .filter(([serial, status]) => serial && status)
      .map(([serial, status]) => ({ serial, status }))
  } catch {
    return []
  }
}

let attached = devices().filter((d) => d.status === 'device')

if (attached.length === 0) {
  const avds = existsSync(emulatorExe)
    ? execFileSync(emulatorExe, ['-list-avds'], { encoding: 'utf8' })
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
    : []
  if (avds.length === 0) {
    die('no device attached and no emulator image installed', 'create an AVD, or plug in a phone with USB debugging on')
  }

  const avd = avds.includes(wantedAvd) ? wantedAvd : avds[0]
  if (avd !== wantedAvd) say(`no "${wantedAvd}" image, using the one that is there`, avd)

  step(`starting the emulator (${avd})`)
  /**
   * Detached on purpose: the emulator is a window the player keeps, not a child
   * of this script. Left attached it would be taken down when the script - or the
   * terminal that ran it - goes away.
   */
  spawn(emulatorExe, ['-avd', avd, '-no-boot-anim', '-no-snapshot-save', '-gpu', 'auto'], {
    detached: true,
    stdio: 'ignore',
  }).unref()

  say('waiting for it to appear')
  const deadline = Date.now() + 180_000
  while (attached.length === 0 && Date.now() < deadline) {
    wait(2000)
    const seen = devices()
    if (seen.some((d) => d.status === 'unauthorized')) say('the device says "unauthorized" - accept the prompt on its screen')
    attached = seen.filter((d) => d.status === 'device')
  }
  if (attached.length === 0) die('the emulator did not show up', `start it by hand and try again: emulator -avd ${avd}`)
}

const serial = attached[0].serial
if (attached.length > 1) say('more than one device, using the first', attached.map((d) => d.serial).join(', '))

step('looking around')
say('Android SDK', sdk)
say('device', serial)

const booted = () => {
  try {
    return adb(['-s', serial, 'shell', 'getprop', 'sys.boot_completed']) === '1'
  } catch {
    return false
  }
}

if (!booted()) {
  step('waiting for Android to finish booting')
  const deadline = Date.now() + 240_000
  while (!booted() && Date.now() < deadline) wait(3000)
  if (!booted()) die('the emulator is still booting', 'give it a minute and run this again')
}
say('booted')

// --- does the app need building? --------------------------------------------

/** A file worth hashing: app code, styles, the pages that carry them, Android's own. */
const SOURCE_FILE = /(\.tsx?|\.css|\.html|\.json|\.xml|\.java|\.gradle|\.properties)$/i

/** Folders that are machine-made wherever they appear. */
const GENERATED_NAMES = ['node_modules', 'dist', 'build', '.gradle', '.idea']

/**
 * Extra folders to skip when git is not around to tell us what belongs to the
 * project. Only needed for a copy of this project without its git history.
 */
const GENERATED_PATHS = [
  path.join('android', 'app', 'src', 'main', 'assets'),
  path.join('android', 'app', 'src', 'main', 'res', 'xml'),
  path.join('android', 'app', 'capacitor.build.gradle'),
  path.join('android', 'capacitor-cordova-android-plugins'),
  path.join('android', 'capacitor.settings.gradle'),
  path.join('android', 'local.properties'),
]

/**
 * The files git thinks belong here - tracked, or sitting there untracked and not
 * ignored. Asked of git rather than of the folder tree, because the tooling
 * writes plenty of files that are none of our business and `.gitignore` already
 * knows which; a second list kept here would be a list nobody updates.
 */
function filesFromGit() {
  try {
    const listed = execFileSync('git', ['-C', root, 'ls-files', '--cached', '--others', '--exclude-standard'], {
      encoding: 'utf8',
    })
    return listed
      .split(/\r?\n/)
      .filter(Boolean)
      .filter((rel) => SOURCE_FILE.test(rel) && existsSync(path.join(root, rel)))
  } catch {
    return null
  }
}

function filesFromTree(dir = root, found = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.name.startsWith('.') || GENERATED_NAMES.includes(entry.name)) continue
    if (GENERATED_PATHS.some((skip) => full.startsWith(path.join(root, skip)))) continue
    if (entry.isDirectory()) filesFromTree(full, found)
    else if (SOURCE_FILE.test(entry.name)) found.push(path.relative(root, full).split(path.sep).join('/'))
  }
  return found
}

/** Every source file, with a short hash of its contents. */
function readSources() {
  const files = filesFromGit() ?? filesFromTree()
  const hashes = {}
  for (const rel of files.sort()) {
    hashes[rel] = createHash('sha256').update(readFileSync(path.join(root, rel))).digest('hex').slice(0, 16)
  }
  return hashes
}

function changedSources(sources) {
  const before = state.sources ?? {}
  const changed = Object.keys(sources).filter((rel) => before[rel] !== sources[rel])
  const removed = Object.keys(before).filter((rel) => !(rel in sources))
  return [...changed, ...removed.map((rel) => `${rel} (deleted)`)]
}

/** Runs an npm script without going through a shell, so quoting cannot bite. */
function npmRun(script, env = {}) {
  const npmCli = path.join(path.dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js')
  execFileSync(process.execPath, [npmCli, 'run', script], {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, ...env },
  })
}

/**
 * Gradle called directly rather than through `npm run android:apk`, for one
 * reason: its four hundred lines of "UP-TO-DATE" are useful when you are
 * debugging a build and are pure noise when you are trying to see the playroom.
 * Errors still come through.
 */
function buildApk(java) {
  execFileSync('cmd.exe', ['/c', 'gradlew.bat', 'assembleDebug', '--quiet', '--console=plain'], {
    cwd: path.join(root, 'android'),
    stdio: 'inherit',
    env: { ...process.env, JAVA_HOME: java, ANDROID_HOME: sdk },
  })
}

function findJava() {
  const guesses = [
    process.env.JAVA_HOME,
    path.join(process.env.ProgramFiles ?? '', 'Android', 'Android Studio', 'jbr'),
    'C:\\Program Files\\Android\\Android Studio\\jbr',
  ]
  return guesses.find((dir) => dir && existsSync(path.join(dir, 'bin', 'java.exe')))
}

step('the build')
const sources = readSources()
const changed = state.sources ? changedSources(sources) : null

if (skipBuild && !forceBuild) {
  say('skipped (--no-build)')
} else if (!forceBuild && existsSync(apkPath) && changed && changed.length === 0) {
  say('up to date', `${Object.keys(sources).length} source files, same as the last APK`)
} else {
  const java = findJava()
  if (!java) {
    die(
      'the app needs building and no Java was found',
      'open Android Studio once, or run this with --no-build to use the APK that is already there',
    )
  }
  const why = forceBuild
    ? '--fresh'
    : !existsSync(apkPath)
      ? 'there is no APK yet'
      : !changed
        ? 'no record of what the last APK was built from'
        : changed.length <= 4
          ? changed.join(', ')
          : `${changed.length} files, including ${changed.slice(0, 4).join(', ')}`
  say('why', why)
  try {
    // `android:sync` is `npm run build && cap sync android` - the same two steps
    // the manual workflow runs, so this script cannot drift away from it.
    npmRun('android:sync', { JAVA_HOME: java, ANDROID_HOME: sdk })
    buildApk(java)
  } catch {
    // tsc, Vite, Capacitor and Gradle each said what is wrong above. A Node stack
    // trace for a script that is *meant* to run those would only bury it.
    die('the build failed', 'the lines above are from tsc, Vite or Gradle - fix those and run this again')
  }
  // Only written once the APK exists, so a failed build leaves the next run
  // believing - correctly - that it still has to do the work.
  state.sources = sources
  saveState()
}

if (!existsSync(apkPath)) die('there is no APK to install', 'drop --no-build and let it build one')

// --- put it on the device ---------------------------------------------------

const apk = statSync(apkPath)
const apkHash = createHash('sha256').update(readFileSync(apkPath)).digest('hex')
const remembered = state.installs?.[serial]

step('on the device')
// Asked of the device, not of our own notes: an emulator can come back from a
// snapshot with the app gone, which is exactly the morning this line was added.
const installed = adb(['-s', serial, 'shell', 'pm', 'list', 'packages', APP]).includes(APP)

if (installed && remembered === apkHash) {
  say('already installed', `${(apk.size / 1024 / 1024).toFixed(1)} MB, the one this script put there`)
} else {
  say(installed ? 'installing over the old one' : 'installing', `${(apk.size / 1024 / 1024).toFixed(1)} MB`)
  const out = adb(['-s', serial, 'install', '-r', apkPath])
  if (!/Success/.test(out)) {
    die('the install failed', out.split(/\r?\n/).filter(Boolean).slice(-1)[0] ?? 'no reason given')
  }
  state.installs = { ...state.installs, [serial]: apkHash }
  saveState()
}

// --- open it ----------------------------------------------------------------

step('opening Charlie')
adb(['-s', serial, 'shell', 'am', 'force-stop', APP])
const started = adb(['-s', serial, 'shell', 'am', 'start', '-n', `${APP}/${APP}.MainActivity`])
if (/Error/.test(started)) die('the app did not start', started.split(/\r?\n/).filter(Boolean).slice(-1)[0] ?? '')

const focused = () => {
  try {
    return (
      adb(['-s', serial, 'shell', 'dumpsys', 'window'])
        .split(/\r?\n/)
        .find((line) => line.includes('mCurrentFocus'))
        ?.trim() ?? ''
    )
  } catch {
    return ''
  }
}

let now = ''
for (let attempt = 0; attempt < 12; attempt += 1) {
  wait(1500)
  now = focused()
  if (now.includes(APP)) break
}

if (now.includes(APP)) {
  process.stdout.write(`\n  the playroom is on screen\n  ${now}\n\n`)
} else {
  die(
    'the app was started but is not in the foreground',
    now || 'nothing has focus yet - look at the emulator window and tap the Charlie icon',
  )
}
