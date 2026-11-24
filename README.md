# Pip's Playroom 🌈

A calm, sensory-friendly web playroom for children around **6-7 years old** who are on
the autism spectrum and still learning the basics: counting, letters, shapes, patterns,
colors - plus a coloring book that can use your own PDF coloring pages.

Built with **Vite + React + TypeScript**. No backend, no accounts, no ads. Everything
runs in the browser and nothing a child does ever leaves the device.

---

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
```

Other useful commands:

```bash
npm run build      # type-check + production build into dist/
npm run preview    # serve the production build locally
npm run typecheck  # tsc only
npm run check      # logic smoke tests (no browser needed)
```

---

## The five games

| Game              | What the child does                                  | What it practises                              |
| ----------------- | ---------------------------------------------------- | ---------------------------------------------- |
| 🔢 **Count It!**      | Taps each object; it is counted out loud, then picks the number | One-to-one counting, number recognition, adding to 5 |
| 🔤 **Letters & Words**| Sees a letter, picks the picture that starts with it (or the reverse) | Letter names, upper + lower case, beginning sounds |
| 🔺 **What Comes Next?**| Reads a shape/color pattern and fills the last slot | Pattern rules, shape names, color names        |
| 🎨 **Colors**        | Finds a color, names one, then mixes two            | Color names, word reading, paint mixing        |
| 🖍️ **Coloring Book**   | Taps a shape and it fills with the chosen color     | Fine motor practice, choice making, quiet play  |

Each game has three named levels - **Easy / Middle / Tricky** - and each round is
independent, so a child can stop at any moment without "losing".

---

## Why it is built this way

These choices matter for a 6-7 year old with autism. If you change something, try to
keep the reason.

**Predictable and the same everywhere**
* The Home button, sound button and settings are in the identical place on every screen.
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
* Every instruction, word, letter and number is spoken out loud with the browser voice.
* A 🔁 button repeats it, and each answer option can be heard by tapping it.
* Speech is slow (rate 0.82) with clear, common words.

**Low visual arousal by default**
* Calm theme: warm paper background, muted teal/sun/berry accents, no saturated flashes.
* A "Bright colors" switch in Settings is there for kids who want more contrast and pop.
* Celebrations are a few stars that drift up once and stop - no confetti storm, no looping.

**Big and forgiving to aim at**
* Buttons are at least 64px tall; answer cards are at least 150px.
* Only ever three choices on screen, so the visual field stays quiet.
* Coloring uses tap-to-fill, not a brush: no precision needed, no coloring outside lines.

**Always in control**
* Settings: sound, spoken voice, animations, bigger text, bright colors.
* "Animations off" removes *all* movement, including celebrations, in one switch.
* Everything is remembered per device in `localStorage`; "Start over" clears the stars.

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
src/
  App.tsx                 hash router + providers (the only screen switcher)
  components/
    TopBar.tsx            the constant chrome: Home, sound, settings
    Home.tsx              the game menu with earned stars
    SettingsPanel.tsx     grown-up switches, all persisted
    ui.tsx                Btn, Choice, Instruction, Feedback, LevelPicker, useSpokenText
    ShapeGlyph.tsx        SVG shapes (so colors are exact, unlike emoji)
    Celebration.tsx       the quiet star burst
  games/
    registry.ts           the game list used by the menu and the router
    CountGame.tsx
    LettersGame.tsx
    PatternsGame.tsx
    ColorsGame.tsx
    coloring/
      ColoringGame.tsx    picker, palette, tap-to-fill, undo, save PNG
      pages.ts            built-in SVG line art pages
      lineart.ts          any picture -> ink layer + wall map
      floodFill.ts        scanline flood fill + 1px bleed into the outline
      pdf.ts              pdf.js, loaded only when a PDF is opened
      external.ts         public/coloring/manifest.json
  lib/
    settings.tsx          sensory settings + localStorage
    progress.tsx          star collection + localStorage
    audio.ts              soft WebAudio tones only
    speech.ts             slow, clear speech output
    useAnswer.ts          the shared answer behaviour (hint after 2 misses)
    random.ts             shuffle / pick / choices helpers
    palette.ts            color names and paint mixing table
scripts/
  logic-check.ts          node-run tests for the pure logic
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
  and flatter.
* **Sound starts after the first tap.** Browsers block audio until a person touches
  the page, so nothing plays on load. That fits the design anyway: no surprises.
* **The Coloring Book is tap-to-fill with a mouse or finger.** There is no
  keyboard-only way to choose where the color goes; the rest of the playroom is
  fully keyboard reachable.
* **One profile per device.** Settings and stars live in that browser's
  `localStorage`. Two children sharing a device share the stars unless one uses a
  different browser profile.
* **Printed pages work best** with thick closed outlines. Pale pencil scans or
  photos do not turn into good coloring pages.

## Ideas to grow

* Trace-the-letter mode with a big canvas and a dotted guide.
* Emotion cards: "Which face is happy?"
* A first-words reader where every word is spoken and highlighted.
* Reward gallery: saved coloring pages shown as a book the child made.
* Parent notes: which games were played, without any per-child data leaving the device.
