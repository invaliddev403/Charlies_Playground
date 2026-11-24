/**
 * Built-in coloring pages, drawn as plain SVG line art.
 *
 * Rules for anything added here:
 *  - 400x400 viewBox, keep art inside 20..380
 *  - stroke only, no fills (fill="none") so every region can be flooded
 *  - strokes at least 6 units thick so the flood fill has a wall to stop at
 *  - closed shapes only, otherwise color leaks across the page
 */

export interface BuiltInPage {
  id: string
  title: string
  svg: string
}

function frame(inner: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400" fill="none" stroke="#1a1a1a" stroke-width="7" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`
}

export const BUILT_IN_PAGES: BuiltInPage[] = [
  {
    id: 'rocket',
    title: 'Rocket',
    svg: frame(`
      <path d="M200 35 C258 95 262 200 242 262 L158 262 C138 200 142 95 200 35 Z"/>
      <circle cx="200" cy="150" r="42"/>
      <circle cx="200" cy="150" r="28"/>
      <path d="M158 196 L92 268 L158 262 Z"/>
      <path d="M242 196 L308 268 L242 262 Z"/>
      <path d="M168 268 C172 320 228 320 232 268"/>
      <path d="M186 300 C192 342 208 342 214 300"/>
      <path d="M40 70 L58 70 M49 61 L49 79"/>
      <path d="M340 120 L358 120 M349 111 L349 129"/>
    `),
  },
  {
    id: 'fish',
    title: 'Fish',
    svg: frame(`
      <ellipse cx="185" cy="205" rx="112" ry="72"/>
      <path d="M297 205 L372 142 L372 268 Z"/>
      <path d="M158 136 L196 88 L236 138"/>
      <path d="M150 272 L186 316 L226 270"/>
      <circle cx="122" cy="184" r="17"/>
      <circle cx="122" cy="184" r="6"/>
      <path d="M76 226 Q96 246 118 232"/>
      <path d="M200 152 Q232 205 200 258"/>
      <path d="M244 160 Q270 205 244 250"/>
      <circle cx="52" cy="108" r="12"/>
      <circle cx="34" cy="72" r="8"/>
    `),
  },
  {
    id: 'butterfly',
    title: 'Butterfly',
    svg: frame(`
      <ellipse cx="200" cy="220" rx="19" ry="78"/>
      <circle cx="200" cy="128" r="28"/>
      <path d="M186 106 Q158 66 136 54"/>
      <path d="M214 106 Q242 66 264 54"/>
      <circle cx="134" cy="50" r="8"/>
      <circle cx="266" cy="50" r="8"/>
      <ellipse cx="115" cy="176" rx="72" ry="54" transform="rotate(-18 115 176)"/>
      <ellipse cx="285" cy="176" rx="72" ry="54" transform="rotate(18 285 176)"/>
      <ellipse cx="132" cy="278" rx="58" ry="44" transform="rotate(14 132 278)"/>
      <ellipse cx="268" cy="278" rx="58" ry="44" transform="rotate(-14 268 278)"/>
      <circle cx="108" cy="172" r="16"/>
      <circle cx="292" cy="172" r="16"/>
      <circle cx="134" cy="280" r="12"/>
      <circle cx="266" cy="280" r="12"/>
      <circle cx="192" cy="124" r="5"/>
      <circle cx="208" cy="124" r="5"/>
    `),
  },
  {
    id: 'cat',
    title: 'Kitty',
    svg: frame(`
      <circle cx="200" cy="215" r="118"/>
      <path d="M112 138 L116 42 L192 96 Z"/>
      <path d="M288 138 L284 42 L208 96 Z"/>
      <ellipse cx="160" cy="192" rx="19" ry="25"/>
      <ellipse cx="240" cy="192" rx="19" ry="25"/>
      <circle cx="160" cy="186" r="7"/>
      <circle cx="240" cy="186" r="7"/>
      <path d="M200 240 L184 262 L216 262 Z"/>
      <path d="M200 262 Q182 288 162 270"/>
      <path d="M200 262 Q218 288 238 270"/>
      <path d="M126 236 L62 222 M128 258 L66 268"/>
      <path d="M274 236 L338 222 M272 258 L334 268"/>
    `),
  },
  {
    id: 'house',
    title: 'House',
    svg: frame(`
      <rect x="72" y="192" width="176" height="150"/>
      <path d="M50 192 L160 92 L270 192 Z"/>
      <rect x="188" y="112" width="34" height="52"/>
      <rect x="108" y="256" width="58" height="86"/>
      <circle cx="154" cy="300" r="6"/>
      <rect x="192" y="222" width="60" height="60"/>
      <path d="M222 222 L222 282 M192 252 L252 252"/>
      <circle cx="336" cy="72" r="32"/>
      <path d="M336 22 L336 8 M336 122 L336 136 M386 72 L398 72 M286 72 L274 72 M371 37 L380 28 M301 107 L292 116 M371 107 L380 116 M301 37 L292 28"/>
      <circle cx="322" cy="252" r="52"/>
      <rect x="306" y="300" width="32" height="42"/>
      <path d="M14 342 H386"/>
    `),
  },
  {
    id: 'icecream',
    title: 'Ice cream',
    svg: frame(`
      <path d="M148 216 L200 372 L252 216 Z"/>
      <path d="M162 252 L238 252 M172 288 L228 288 M182 322 L218 322"/>
      <path d="M140 214 Q140 154 200 154 Q260 154 260 214"/>
      <circle cx="200" cy="126" r="56"/>
      <circle cx="200" cy="60" r="20"/>
      <path d="M200 40 Q214 22 234 28"/>
      <path d="M140 214 Q156 236 172 214 Q188 236 204 214 Q220 236 236 214 Q248 232 260 214"/>
    `),
  },
  {
    id: 'turtle',
    title: 'Turtle',
    svg: frame(`
      <path d="M56 262 A144 116 0 0 1 344 262 Z"/>
      <path d="M130 262 L154 176 M200 262 L200 158 M270 262 L246 176"/>
      <path d="M104 232 Q200 176 296 232"/>
      <ellipse cx="356" cy="252" rx="40" ry="32"/>
      <circle cx="368" cy="242" r="7"/>
      <path d="M56 268 L16 250 L52 294 Z"/>
      <ellipse cx="112" cy="286" rx="34" ry="22"/>
      <ellipse cx="282" cy="286" rx="34" ry="22"/>
      <path d="M14 322 H386"/>
    `),
  },
  {
    id: 'star',
    title: 'Star friend',
    svg: frame(`
      <path d="M200 46 L240 146 L348 152 L265 218 L292 322 L200 262 L108 322 L135 218 L52 152 L160 146 Z"/>
      <circle cx="174" cy="192" r="11"/>
      <circle cx="226" cy="192" r="11"/>
      <path d="M166 226 Q200 254 234 226"/>
    `),
  },
  {
    id: 'flower',
    title: 'Flower',
    svg: frame(`
      <circle cx="200" cy="140" r="42"/>
      <ellipse cx="200" cy="62" rx="34" ry="44"/>
      <ellipse cx="272" cy="102" rx="34" ry="44" transform="rotate(60 272 102)"/>
      <ellipse cx="272" cy="186" rx="34" ry="44" transform="rotate(120 272 186)"/>
      <ellipse cx="128" cy="186" rx="34" ry="44" transform="rotate(60 128 186)"/>
      <ellipse cx="128" cy="102" rx="34" ry="44" transform="rotate(120 128 102)"/>
      <path d="M200 182 L200 348"/>
      <path d="M200 246 Q140 236 128 292 Q190 300 200 254"/>
      <path d="M200 288 Q258 278 272 332 Q210 340 200 296"/>
      <path d="M20 348 H380"/>
    `),
  },
]
