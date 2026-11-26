# Charlie's Playroom 🌈

A calm, sensory-friendly playroom for children around **6-7 years old** who are on
the autism spectrum and still learning the basics: counting, letters, shapes, patterns,
colors - plus a coloring book that can use your own PDF coloring pages.

Built with **Vite + React + TypeScript**, wrapped for Android with **Capacitor**. No
backend, no accounts, no ads. Everything runs on the device and nothing a child does
ever leaves it.

---

## Run it

```bash
npm install
npm run dev      # http://localhost:5173  (browser)
```

Other useful commands:

```bash
npm run build       # type-check + production build into dist/
npm run preview     # serve the production build locally
npm run typecheck   # tsc only
npm run check       # logic smoke tests (no browser needed)

npm run android:play # one line from a cold PC to the playroom on the emulator
npm run android:apk # build an installable debug APK (see "On Android")
npm run android:run # build, then install and launch on a connected device
```

---

## On Android

The web layer is the app; Capacitor puts it in a normal Android shell and adds the few
things a browser cannot do. All of it is in `src/lib/platform.ts`, `src/lib/haptics.ts`,
`src/lib/saveImage.ts` and `src/components/NativeBehavior.tsx`, and every one of them
falls back to the browser equivalent, so `npm run dev` still behaves like the app.

What the Android build adds:

| Native piece | Why it is here |
| ------------ | -------------- |
| **Device text-to-speech** | Android's WebView has no `speechSynthesis`, and spoken instructions are the most important accessibility feature in this app |
| **Gentle vibration** | A short soft buzz on a right answer, a light tap on "try again" - with its own switch in Settings, because some children hate buzzing |
| **Screen stays awake** | Nothing should dim mid-round: unlocking a phone is a whole other task |
| **Back button = Home** | Back leaves a game for the menu; from the menu it minimises instead of quitting |
| **Save or share a picture** | WebView cannot download files, so finished coloring pages go to the system share sheet |
| **Either way up** | No orientation lock: a tablet on a table is usually sideways, and locking it would letterbox the whole playroom. The layout adapts instead, and a turn never restarts a round |
| **Safe areas** | Nothing hides under the status bar, a notch or the gesture bar |
| **The bands Android paints follow night mode** | The strip behind the clock and the gesture pill are drawn by Android, CSS cannot reach them, and Android 15+ ignores the usual API for their color - so the app's one piece of Android code, `RoomBarsPlugin`, paints the window behind both and turns the icons cream |
| **Cream launch screen** | No white flash; the splash is the same star as the icon. It stays cream even in night mode, because Android paints it before any code of ours runs |

### Build the APK

```bash
npm run android:apk
```

That runs `tsc`, `vite build`, `cap sync android` and `gradlew assembleDebug`. The result
is `android/app/build/outputs/apk/debug/app-debug.apk` - copy it to the phone and open it
(you will have to allow "install unknown apps" once). With a device plugged in and USB
debugging on, `npm run android:run` installs and launches it directly.

### One line from a cold computer to the playroom

```bash
npm run android:play
```

It does the four things by hand that `cap run android` tries to do in one go, and says what it
found at each one: starts the emulator if nothing is attached (and waits for Android to finish
booting), builds only when something actually changed, installs only when that exact APK is not
already on the device, then opens the app and checks it really came to the front. Add `--fresh`
to build regardless, or `--no-build` to use the APK that is there.

```bash
npm run android:play -- --fresh
npm run android:play -- --no-build
```

Unlike `android:run` it needs no environment variables: it looks for the SDK where Android
Studio usually puts it and for Java inside Android Studio. Two things it is deliberately careful
about, because both cost an hour once:

* **What counts as "changed".** `cap sync` rewrites `android/app/src/main/assets` and
  `res/xml/config.xml`, so watching those would make every run look stale. They are excluded by
  name in `scripts/play.mjs`, along with anything else the tools generate.
* **What is on the device.** A restart can come back from a snapshot without the app installed,
  and the device's clock is not the computer's. So it asks the package manager whether
  `com.playroom.charlie` exists at all, and remembers the size and timestamp of the APK it put
  there rather than comparing dates across the two machines.

It prefers the `Medium_Tablet` image (the one all the layout checks were made against); set
`ANDROID_PLAY_AVD` to point it somewhere else, or plug in a phone and it will use that.

Requirements, all already present on the machine this was built on:

* An Android SDK with **platform 36** and **build-tools 36** (`ANDROID_HOME`), and any
  JDK 17+ - Android Studio's bundled JBR works. `android/local.properties` holds the SDK
  path and is not committed.
* **JDK 21** for Capacitor's plugins. If it is missing, Gradle fetches one automatically
  through the foojay resolver declared in `android/settings.gradle`.

`appId` in `capacitor.config.ts` is the app's permanent identity - `com.playroom.charlie` now.
Changing it later means Android treats the result as a *different* app: it installs beside
this one, and the stars start from nothing, because they are stored per app. So if the name
on the home screen is right, the id probably should be too. Put a real keystore behind a
release build (`gradlew assembleRelease` / `bundleRelease`) before publishing anywhere; the
debug APK is for trying it out.

**Permissions, in plain words.** The app asks for two: *vibrate* (the gentle buzz you can
switch off in Settings) and *internet* (only used by Capacitor's live-reload while
developing - the playroom itself loads everything from inside the app and makes no
requests). Speech uses the phone's own voice, files are opened by Android's own picker,
and saved pictures go through the share sheet. No accounts, no analytics, no ads.

### Checking it on a device

```bash
npm run android:device-check
```

With the emulator or a phone attached and the app open, this attaches to the app's own WebView -
possible because a debug build is debuggable - and asks it real questions rather than trusting a
screenshot: are all five games on the menu and reachable without scrolling, does a right answer
celebrate and keep its star, does a tap on the paper around a coloring page refuse to flood the
picture, do all the Settings switches stay on screen, and do the device's own speech, vibration,
keep-awake and file cache really answer. It turns the tablet over twice in the middle of a round
to prove the turn does not restart it, and it walks **every level of every game**, because the
tricky round of ten objects is not the easy round of three and the first round dealt is never the
worst one. It also sets every palette (Calm, Bright) in both day and night and fails a room that is
hard to read: the contrast of words on paper, words on a card, the small print and the label on a
filled button is worked out from the stylesheet, and the page's own lightness is checked, so a night
mode that set its flag but stayed cream cannot pass. Anything wrong prints `FAIL` and the script
exits non-zero, so it is worth running after any change to the layout, to a color, or to a native
call.

It checks whatever shape the screen is in right now, so run it as the layout is standing and
again as the four shapes below - the same tablet, forced. These are the ones this project is
checked against; the last two are the interesting ones:

| Shape | Force it with | Viewport the app sees |
| --- | --- | --- |
| Tablet sideways | *(this AVD's natural shape)* | 1280×732 |
| Tablet sideways, a newer WebView | `wm size 2560x1736`, `wm density 320` | 1280×800 |
| Phone standing up | `wm size 1080x2340`, `wm density 440`, `user_rotation 0` | 393×791 |
| Phone lying down | the same, with `user_rotation 1` | 851×333 |

```bash
adb shell wm size 1080x2340 && adb shell wm density 440
adb shell settings put system accelerometer_rotation 0
adb shell settings put system user_rotation 1     # 0 = standing up
npm run android:device-check
adb shell wm size reset && adb shell wm density reset
adb shell settings put system accelerometer_rotation 1
```

Only do that on an emulator or a test phone; it changes the device's own screen settings. The
device check leaves auto-rotate back on when it finishes.

Two things to know about screenshots while doing this. `adb exec-out screencap` can hand back a
*stale* surface after several `wm size` changes - the launcher, or a splash that never goes away
- while the app underneath is perfectly healthy; the DevTools connection is the thing to believe,
and restarting the emulator clears it. And the shape the app sees is not always the shape the
emulator was told to be: a spoofed size applies on the next rotation, so turn it over once and
read `window.innerWidth` back before trusting a measurement.

### The icon

`resources/icon-art.svg` and `resources/splash-art.svg` are the source of truth:

```bash
npm run android:icons:art   # rasterise them with headless Chrome -> resources/*.png
npm run android:icons       # cut all densities + adaptive icon + splashes
```

The star in the icon is deliberately small: Android masks launcher icons to a circle and
anything outside the middle 66% is cut off.

---

## The five games

| Game              | What the child does                                  | What it practises                              |
| ----------------- | ---------------------------------------------------- | ---------------------------------------------- |
| 🔢 **Count It!**      | Taps each object; it is counted out loud, then picks the number | One-to-one counting, number recognition, adding to 5 |
| 🔤 **Letters & Words**| Sees a letter, picks the picture that starts with it (or the reverse) | Letter names, upper + lower case, beginning sounds |
| 🔺 **What Comes Next?**| Reads a shape/color pattern and fills the last slot | Pattern rules, shape names, color names        |
| 🎨 **Colors**        | Finds a color, names one, then mixes two            | Color names, word reading, paint mixing        |
| 🖍️ **Coloring Book**   | Fills shapes or draws with textured coloring tools | Fine motor practice, choice making, quiet play  |

Each game has three named levels - **Easy / Middle / Tricky** - and each round is
independent, so a child can stop at any moment without "losing".

The coloring book keeps its one-tap **Fill** tool and adds **Pencil**, **Crayon**,
**Marker**, and **Airbrush** drawing. Strokes stay under the printed outlines and use
the same 24-step Undo history as fills. Zoom runs from 100% to 400%; the explicit
**Color / Move** switch keeps drawing and panning separate. **More colors** opens a
saturation/brightness board, hue slider, live preview, and hex input, then adds the
custom color to the palette. Nine hand-drawn SVG scenes include friendly characters, scenery,
and decorative details; every fillable shape is closed, foreground objects hide rear outlines,
and all artwork works offline.

---

## Why it is built this way

These choices matter for a 6-7 year old with autism. If you change something, try to
keep the reason.

**Predictable and the same everywhere**
* The Home, sound, light/dark and settings buttons are in the identical place on every screen.
* Every game uses the same layout, the same answer behaviour and the same words.
* The answer never moves, shrinks or disappears after being chosen.

**No time pressure, no failure state**
* There is no timer, no streak, no lives and no game over.
* A wrong answer gets a soft low tone and "Try again" - never a buzzer, never a scold.
* After **two** misses the correct answer gets a dashed golden outline, so a round never
  becomes a frustrating loop. The child still taps it themselves.
* Stars are only ever added. They are collected, not scored.

**Gentle on hearing**
* All sound is generated with soft sine waves, quiet, with slow attack and release.
* No background music, no jingles, no sudden loud effects. One tap = one sound.
* The counting tone walks up a scale, so counting *sounds* like it is going somewhere.

**Reading is never the barrier**
* Every instruction, word, letter and number is spoken out loud - the browser voice in
  the web build, the phone's own speech engine in the Android app.
* A **🔊 Say it again** button repeats the question, and each answer option can be heard by
  tapping it. The button is worded rather than a lone icon: a symbol on its own is a thing a
  six year old has to guess at, and guessing is not what playtime should be.
* Speech is slow (rate 0.82) with clear, common words.
* In the Android app, a sentence that the engine refuses - it answers "This language is not
  supported." in the first second after wake-up - is repeated straight away in the device's own
  language. A different accent is a small thing to lose; a silent playroom is not.
* If a device has no speech voice installed, Settings says so plainly instead of
  appearing broken.

**Low visual arousal by default**
* Calm colors: soft paper background, muted accents, no saturated flashes.
* Custom SVG game artwork stays consistent across devices; no remote fonts or images are loaded.
* A **Colors** choice in Settings (Calm / Bright) is there for kids who want more contrast and pop.
* **Night mode** turns the lamp down instead of repainting the room: deep cool charcoal with cream
  words, no pure black and no pure white. The sun/moon button beside Sound and Settings switches it
  directly, and the same choice remains in Settings. It is separate from the palette, so
  it composes with Calm *or* Bright, and the two remain the decision they always were.
* Objects keep their own colors at night - a red apple is still a red apple on charcoal, because
  the game is teaching colors, not moods. The one thing that dims is the coloring page, and it only
  dims (`filter: brightness(.82)`): a saved picture stays exactly as bright as the child made it.
* **Nothing in night mode changes a size or a position.** Only colors are overridden, so no screen
  can start scrolling because the lights went down - and the device check re-walks every level of
  Count It! in the dark to prove it.
* The bands Android paints itself - behind the clock and behind the gesture pill - go down with the
  room, and their icons turn from dark to cream. `src/lib/system-bars.ts` reads the paper color out
  of the stylesheet and hands it to the app's one piece of Android code, `RoomBarsPlugin`.
* Night mode does not change itself. The first time it runs it agrees with a device already in dark
  mode, but once the switch has been touched the choice is kept: a playroom that changes by itself
  at sunset is a surprise nobody asked for.
* Celebrations are a few stars that drift up once and stop - no confetti storm, no looping.
* Contrast is measured, not admired: all four combinations (Calm/Bright x day/night) keep every
  word and button label at 4.5 to 1 or better, which is what a dim bedroom with a worried six year
  old in it actually needs. And the bands are measured too, from a screenshot rather than from the
  stylesheet, because they are the part of the screen the page cannot see.

**Big and forgiving to aim at**
* Buttons are at least 64px tall; answer cards are at least 150px.
* Only ever three choices on screen, so the visual field stays quiet.
* Bucket fill needs no precision and never colors outside lines; freehand tools are an optional choice.

**Fits the whole screen, either way up**
* The rule on every screen: the question and all three answers visible at the same time. A
  child who has to scroll to find the third answer, or who cannot see that a fifth game
  exists, stops playing.
* Nothing is locked to portrait, because a tablet on a table is usually sideways and locking
  it would letterbox the playroom. Turning the tablet resizes the same view instead of
  restarting the round.
* `src/styles/global.css` ends with the sideways rules: on short screens sizes follow the
  height rather than the width; sideways the five games sit in one row, the crayons move
  beside the coloring page, and the Settings box uses two columns so no switch is out of
  sight. On a phone lying down the question moves to the left and the answers to the right,
  which is the only arrangement that keeps three 58px answers and their message on 330px.
* **Things are sized by how many there are, not only by the screen.** Ten balloons are not
  the same problem as three, so `CountGame` hands CSS how many tiles fit across and how many
  rows that makes (`--items-per-row`, `--item-rows`) and `PatternsGame` hands it `--slots`;
  a tile is then the smallest of what its row allows, what 30% of the screen height allows and
  a comfortable 92px (84px where the screen is short, because two rows of tiles share it with
  three answers). The object *inside* a tile is two thirds of the tile, in container query
  units - so a balloon is a balloon at 92px and at 44px, instead of a speck in a big empty box.
* Two groups share the line minus the plus sign between them, so "4 + 3" stays one line and
  both piles use the same tile; and a group is never wider than 320px, because two halves of a
  wide tablet would push the piles to opposite edges, and "3 + 2" read across a whole screen is
  not one sum. Sideways the counting question also gets the wider of the two columns: its
  answers are single digits, its question is up to ten things to tap.
* On a short screen the *chrome* gives way before the game does: the level buttons are 40px
  rather than 48, the little "count again" button 52 rather than 64, and inside a game the
  *"no ads · nothing leaves this device"* line steps aside entirely. It is written for a
  grown-up, a grown-up reads it on the menu, and those lines were the difference between the
  last answer being on screen and not.
* Two screens are allowed to scroll, and only these: the **coloring book**, where a big
  picture that asks to be scrolled is honest, and **Settings on a phone lying down**, where
  seven settings with a sentence each cannot be readable and fit at once - the panel scrolls
  inside itself and the check proves "Done" is reachable. On a phone standing up the menu
  scrolls too, which is what a phone menu does; a *game* may not.
* `npm run android:device-check` fails if anything ends up below the bottom edge - and it
  tries **every level of every game**, because the tricky round of ten is not the easy round
  of three, and the first round dealt is not the worst one.

**Always in control**
* Settings: sound, vibration, spoken voice, animations, bigger text, colors (Calm / Bright), night
  mode.
* "Animations off" removes *all* movement, including celebrations, in one switch.
* Everything is remembered per device; "Start over" clears the stars.
* A setting that takes two *names* is two labelled buttons, not a switch. That is also why
  `ToggleRow` will only accept a setting whose type really is `true`/`false`: the palette once
  got the boolean `true` written into it, matched no stylesheet rule, and the playroom quietly
  lost all its colors.

---

## Your own PDF coloring pages

Two ways, and neither uploads anything:

1. **Inside the app** – open *Coloring Book → Open a PDF or picture* and choose a PDF,
   PNG, JPG or SVG. A multi-page PDF gets a page list with thumbnails.
2. **Drop files in the project** – put them in `public/coloring/` and list them in
   `public/coloring/manifest.json`:

   ```json
   [
     { "file": "farm-workbook.pdf", "title": "Farm friends", "page": 3 },
     { "file": "rocket.png", "title": "Big rocket" }
   ]
   ```

How it works: the page is flattened into black line art, and the dark pixels become
"walls". Tapping a shape floods that region with color under the lines, so the outline
stays crisp. If the drawing has a gap in its outline, the app notices the color would
cover almost the whole page and says so instead of ruining the picture.

Good pages: thick, closed black lines on white. Thin scanned pencil art works less well.

---

## Project shape

```
capacitor.config.ts       Android shell: app id, splash colors, backup
src/
  App.tsx                 hash router + providers (the only screen switcher)
  components/
    TopBar.tsx            the constant chrome: Home, sound, settings
    Home.tsx              the game menu with earned stars
    SettingsPanel.tsx     grown-up switches, all persisted
    ui.tsx                Btn, Choice, Instruction, Feedback, LevelPicker, useSpokenText
    ShapeGlyph.tsx        SVG shapes (so colors are exact, unlike emoji)
    PlayroomArt.tsx       custom game illustrations and interface icons
    Celebration.tsx       the quiet star burst
    NativeBehavior.tsx    keep-awake, back button, speech in the background - app only
  games/
    registry.ts           the game list used by the menu and the router
    CountGame.tsx
    LettersGame.tsx
    PatternsGame.tsx
    ColorsGame.tsx
    coloring/
      ColoringGame.tsx    tools, palette, zoom/pan, undo, save picture
      ColorPicker.tsx     saturation/brightness board, hue slider, hex input
      ToolIcon.tsx        consistent tool illustrations
      color.ts            hex and HSV color conversion
      strokes.ts          pencil, crayon, marker, airbrush + pan bounds
      pages.ts            built-in SVG line art pages
      lineart.ts          any picture -> ink layer + wall map
      floodFill.ts        scanline flood fill + 1px bleed into the outline
      paint.ts            fills a region without covering the lines
      pdf.ts              pdf.js, loaded only when a PDF is opened
      external.ts         public/coloring/manifest.json
  lib/
    settings.tsx          sensory settings + persisted storage
    progress.tsx          star collection + persisted storage
    audio.ts              soft WebAudio tones only
    speech.ts             slow, clear speech (web speechSynthesis or device TTS)
    haptics.ts            soft vibration, with its own switch
    platform.ts           isNative - the one place that asks what we run on
    system-bars.ts        the bands Android paints behind the clock and the pill
    plural.ts             says "one fish", "four fish", "three strawberries"
    saveImage.ts          download in a browser, share sheet on Android
    useAnswer.ts          the shared answer behaviour (hint after 2 misses)
    random.ts             shuffle / pick / choices helpers
    palette.ts            color names and paint mixing table
scripts/
  logic-check.ts          node-run tests for the pure logic
  device-check.mjs        on-device smoke test over Chrome DevTools
resources/
  icon-art.svg            launcher + splash art, and render.ps1 to rasterise them
  splash-art.svg
android/                  generated by Capacitor, then tuned by hand
                          (either way up, cream first frame, no force-dark,
                           plus one plugin of our own: RoomBarsPlugin.java)
```

### Adding a game

1. Create `src/games/MyGame.tsx` and use `LevelPicker`, `Instruction`, `Choice`,
   `useAnswer` and `Celebration` so it behaves like the others.
2. Add an entry to `src/games/registry.ts`.
3. Add a `case` in `GameScreen` in `src/App.tsx`.
4. Award a star with `award('my-game')` when the child gets it right - never take one away.

Keep new games to three choices, one instruction, and a spoken version of everything.

---

## Good to know

* **Best in Chrome or Edge** on a tablet or laptop - the spoken voice and the soft
  sounds both come from the browser. Safari works, but its voices can sound faster
  and flatter. On a phone, use the Android app: it has a real speech engine.
* **Sound starts after the first tap.** Browsers block audio until a person touches
  the page, so nothing plays on load. That fits the design anyway: no surprises.
* **The Coloring Book works with a mouse, finger, or stylus.** Freehand drawing has no
  keyboard-only equivalent. Zoom buttons and arrow-key panning are keyboard reachable;
  the rest of the playroom is fully keyboard reachable too.
* **A stray tap beside the drawing colors nothing.** The paper around the picture reaches the
  edge of the page, so instead of turning the whole page one color it says "That is the paper
  around the picture. Tap inside one of the shapes." A leak through a gap in the line is
  refused the same way.
* **One profile per device.** Settings and stars live in that browser's or app's own
  storage (`charlies-playroom.settings.v1` and `...stars.v1` in `localStorage`). Two children
  sharing a device share the stars unless one uses a different browser profile - or a different
  app, since Android keeps storage per app id.
* **Night mode is decided twice, on purpose.** A few lines in `index.html` read the saved setting
  before the first paint, so a room that was dimmed last night does not flash cream on its way in;
  `src/lib/settings.tsx` is the authority and corrects the first frame a moment later. The storage
  key appears in both places - keep them in step, or the only symptom is a flash.
* **Android decides how much of the screen the app actually gets.** On a WebView older than
  140 - the emulator here has 124 - Capacitor keeps the playroom below the status bar and the
  gesture pill; on a current one the app draws behind them and reserves that space itself with
  `env(safe-area-inset-*)`. The same tablet therefore reports 732px of height sideways, or
  800px. That is why the rearranging rules in `global.css` ask about *width* and the shrinking
  rules ask about *height*: if one rule asked about both, a WebView update would quietly drop
  the sideways layout. `npm run android:device-check` is run at both heights. It also means those
  bands are not the page at all but the window behind it, which is why night mode paints the window
  (`RoomBarsPlugin`) instead of hoping CSS reaches there.
* **Printed pages work best** with thick closed outlines. Pale pencil scans or
  photos do not turn into good coloring pages.

## Ideas to grow

* Trace-the-letter mode with a big canvas and a dotted guide.
* Emotion cards: "Which face is happy?"
* A first-words reader where every word is spoken and highlighted.
* Reward gallery: saved coloring pages shown as a book the child made.
* Parent notes: which games were played, without any per-child data leaving the device.
