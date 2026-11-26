/**
 * Built-in coloring pages, drawn as plain SVG line art.
 *
 * Rules for anything added here:
 *  - 400x400 viewBox, keep art inside 20..380
 *  - visible artwork is stroke only, with no fills, so every region can be flooded
 *  - solid silhouettes are allowed inside masks to remove lines hidden by foreground objects
 *  - strokes at least 6 units thick so the flood fill has a wall to stop at
 *  - close every shape that should hold color; loose strokes are for faces and decoration
 */

export interface BuiltInPage {
  id: string
  title: string
  svg: string
}

function frame(inner: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400" fill="none" stroke="#1a1a1a" stroke-width="7" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`
}

function occlusionMask(id: string, foreground: string): string {
  return `<mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="400" height="400"><rect width="400" height="400" fill="#fff" stroke="none"/><g fill="#000" stroke="#000" stroke-width="12">${foreground}</g></mask>`
}

export const BUILT_IN_PAGES: BuiltInPage[] = [
  {
    id: 'rocket',
    title: 'Rocket',
    svg: frame(`
      <defs>
        ${occlusionMask('rocket-body', '<path d="M200 30 C235 58 254 105 254 166 L254 230 C254 252 242 268 226 278 L174 278 C158 268 146 252 146 230 L146 166 C146 105 165 58 200 30 Z"/>')}
        ${occlusionMask('rocket-planet', '<circle cx="326" cy="157" r="24"/>')}
      </defs>
      <g mask="url(#rocket-body)">
        <path d="M148 180 C117 194 97 229 90 278 L151 254 Z"/>
        <path d="M252 180 C283 194 303 229 310 278 L249 254 Z"/>
      </g>
      <path d="M200 30 C235 58 254 105 254 166 L254 230 C254 252 242 268 226 278 L174 278 C158 268 146 252 146 230 L146 166 C146 105 165 58 200 30 Z"/>
      <path d="M165 78 Q200 30 235 78 Q200 96 165 78 Z"/>
      <circle cx="200" cy="140" r="43"/>
      <circle cx="200" cy="140" r="28"/>
      <path d="M174 278 L226 278 L220 296 L180 296 Z"/>
      <path d="M180 296 C178 326 190 351 200 366 C210 351 222 326 220 296 Z"/>
      <path d="M191 301 C190 319 197 333 200 340 C204 331 210 316 209 301 Z"/>
      <path d="M66 67 L73 84 L91 91 L73 98 L66 116 L59 98 L41 91 L59 84 Z"/>
      <path d="M323 47 L329 60 L343 66 L329 72 L323 86 L317 72 L303 66 L317 60 Z"/>
      <g mask="url(#rocket-planet)">
        <path d="M298 166 C314 177 343 167 353 147 C359 135 353 130 345 137 C332 149 315 156 298 154 Z"/>
      </g>
      <circle cx="326" cy="157" r="24"/>
      <path d="M42 349 C25 349 23 326 39 321 C38 303 62 296 72 311 C89 303 103 317 98 331 C111 343 98 354 84 349 Z"/>
    `),
  },
  {
    id: 'fish',
    title: 'Fish',
    svg: frame(`
      <defs>
        ${occlusionMask('fish-body', '<path d="M58 205 C78 143 148 113 219 132 C251 140 275 158 292 180 L355 132 C366 124 375 131 371 143 L357 205 L371 267 C375 279 366 286 355 278 L292 230 C265 263 226 282 180 282 C124 282 77 254 58 205 Z"/>')}
      </defs>
      <g mask="url(#fish-body)">
        <path d="M170 133 Q176 88 211 78 Q239 99 239 143 Z"/>
        <path d="M173 275 Q183 316 218 326 Q241 301 231 267 Z"/>
      </g>
      <path d="M58 205 C78 143 148 113 219 132 C251 140 275 158 292 180 L355 132 C366 124 375 131 371 143 L357 205 L371 267 C375 279 366 286 355 278 L292 230 C265 263 226 282 180 282 C124 282 77 254 58 205 Z"/>
      <path d="M292 180 Q276 205 292 230"/>
      <path d="M148 151 Q176 204 148 258"/>
      <circle cx="111" cy="174" r="19"/>
      <circle cx="111" cy="174" r="7"/>
      <path d="M70 220 Q91 240 116 224"/>
      <path d="M166 218 Q188 195 211 217 Q190 248 166 218 Z"/>
      <path d="M218 158 C232 164 240 177 238 190 C222 190 210 178 208 164 Z"/>
      <path d="M247 206 C260 210 269 222 268 235 C253 237 240 227 236 214 Z"/>
      <path d="M192 250 C204 244 217 247 225 258 C215 270 199 272 187 263 Z"/>
      <circle cx="58" cy="112" r="15"/>
      <circle cx="34" cy="72" r="9"/>
      <circle cx="76" cy="53" r="7"/>
      <path d="M20 349 Q78 323 137 347 Q200 367 259 345 Q322 322 380 347 L380 380 L20 380 Z"/>
      <path d="M72 342 C51 321 55 293 70 286 C82 303 84 323 72 342 Z"/>
      <path d="M77 340 C83 308 103 296 117 302 C115 322 99 338 77 340 Z"/>
      <path d="M310 339 C294 319 299 294 314 286 C326 305 324 325 310 339 Z"/>
      <path d="M315 339 C325 313 343 307 355 315 C348 332 333 341 315 339 Z"/>
      <ellipse cx="172" cy="350" rx="19" ry="10"/>
      <ellipse cx="241" cy="361" rx="14" ry="8"/>
    `),
  },
  {
    id: 'butterfly',
    title: 'Butterfly',
    svg: frame(`
      <defs>
        ${occlusionMask('butterfly-body', '<ellipse cx="200" cy="216" rx="22" ry="94"/><circle cx="200" cy="111" r="31"/>')}
      </defs>
      <g mask="url(#butterfly-body)">
        <path d="M185 158 C158 91 92 48 54 76 C20 105 52 184 169 208 Z"/>
        <path d="M215 158 C242 91 308 48 346 76 C380 105 348 184 231 208 Z"/>
        <path d="M174 214 C118 198 66 219 69 268 C72 319 135 332 183 252 Z"/>
        <path d="M226 214 C282 198 334 219 331 268 C328 319 265 332 217 252 Z"/>
      </g>
      <path d="M176 88 Q156 64 135 54"/>
      <path d="M224 88 Q244 64 265 54"/>
      <circle cx="132" cy="51" r="9"/>
      <circle cx="268" cy="51" r="9"/>
      <ellipse cx="200" cy="216" rx="22" ry="94"/>
      <circle cx="200" cy="111" r="31"/>
      <circle cx="189" cy="107" r="5"/>
      <circle cx="211" cy="107" r="5"/>
      <path d="M188 121 Q200 132 212 121"/>
      <path d="M185 171 Q200 181 215 171 L215 194 Q200 204 185 194 Z"/>
      <path d="M185 220 Q200 230 215 220 L215 243 Q200 253 185 243 Z"/>
      <path d="M185 269 Q200 279 215 269 L211 291 Q200 301 189 291 Z"/>
      <path d="M78 103 C103 83 142 111 153 144 C123 151 91 135 78 103 Z"/>
      <path d="M322 103 C297 83 258 111 247 144 C277 151 309 135 322 103 Z"/>
      <ellipse cx="105" cy="169" rx="25" ry="18" transform="rotate(25 105 169)"/>
      <ellipse cx="295" cy="169" rx="25" ry="18" transform="rotate(-25 295 169)"/>
      <path d="M105 240 C125 225 151 241 153 265 C134 279 108 267 105 240 Z"/>
      <path d="M295 240 C275 225 249 241 247 265 C266 279 292 267 295 240 Z"/>
      <circle cx="119" cy="293" r="12"/>
      <circle cx="281" cy="293" r="12"/>
    `),
  },
  {
    id: 'cat',
    title: 'Kitty',
    svg: frame(`
      <defs>
        ${occlusionMask('cat-head', '<path d="M112 142 L103 55 Q103 43 114 49 L174 86 Q200 78 226 86 L286 49 Q297 43 297 55 L288 142 C309 165 316 199 304 226 C287 261 250 277 200 277 C150 277 113 261 96 226 C84 199 91 165 112 142 Z"/>')}
        ${occlusionMask('cat-body', '<path d="M148 252 C120 277 108 320 117 358 L283 358 C292 320 280 277 252 252 Z"/>')}
      </defs>
      <g mask="url(#cat-body)">
        <path d="M274 306 C320 294 347 316 334 341 C324 362 296 362 280 344 L293 327 C303 341 317 338 315 328 C313 319 296 320 280 330 Z"/>
      </g>
      <g mask="url(#cat-head)">
        <path d="M148 252 C120 277 108 320 117 358 L283 358 C292 320 280 277 252 252 Z"/>
      </g>
      <path d="M112 142 L103 55 Q103 43 114 49 L174 86 Q200 78 226 86 L286 49 Q297 43 297 55 L288 142 C309 165 316 199 304 226 C287 261 250 277 200 277 C150 277 113 261 96 226 C84 199 91 165 112 142 Z"/>
      <path d="M119 72 L163 96 L122 123 Z"/>
      <path d="M281 72 L237 96 L278 123 Z"/>
      <ellipse cx="155" cy="177" rx="20" ry="25"/>
      <ellipse cx="245" cy="177" rx="20" ry="25"/>
      <circle cx="155" cy="170" r="7"/>
      <circle cx="245" cy="170" r="7"/>
      <path d="M140 225 C140 204 163 197 183 204 Q200 211 217 204 C237 197 260 204 260 225 C260 246 238 254 218 246 Q200 239 182 246 C162 254 140 246 140 225 Z"/>
      <path d="M200 201 L183 216 Q200 232 217 216 Z"/>
      <path d="M200 226 Q185 244 169 234 M200 226 Q215 244 231 234"/>
      <path d="M123 210 L58 196 M120 232 L55 240 M277 210 L342 196 M280 232 L345 240"/>
      <path d="M135 262 Q200 288 265 262 L259 284 Q200 306 141 284 Z"/>
      <circle cx="200" cy="294" r="17"/>
      <path d="M158 307 C174 299 188 312 187 333 L185 358 L135 358 C132 337 140 316 158 307 Z"/>
      <path d="M242 307 C226 299 212 312 213 333 L215 358 L265 358 C268 337 260 316 242 307 Z"/>
      <path d="M151 340 L151 356 M169 340 L169 356 M231 340 L231 356 M249 340 L249 356"/>
    `),
  },
  {
    id: 'house',
    title: 'House',
    svg: frame(`
      <defs>
        ${occlusionMask('house-chimney', '<path d="M267 117 L267 65 L259 65 L259 49 L317 49 L317 65 L309 65 L309 153 Z"/>')}
        ${occlusionMask('house-roof', '<path d="M43 190 L186 66 Q200 54 214 66 L357 190 L330 190 L200 86 L70 190 Z"/>')}
        ${occlusionMask('house-tree', '<path d="M301 227 C284 211 290 184 313 178 C322 155 353 156 364 179 C378 188 378 216 369 229 C380 248 359 269 340 262 C323 279 297 267 296 248 C278 244 283 227 301 227 Z"/>')}
        ${occlusionMask('house-building', '<path d="M43 190 L186 66 Q200 54 214 66 L357 190 L330 190 L200 86 L70 190 Z"/><path d="M86 184 L314 184 L314 349 L86 349 Z"/>')}
      </defs>
      <g mask="url(#house-chimney)">
        <circle cx="326" cy="70" r="31"/>
        <path d="M326 25 L326 12 M326 128 L326 115 M281 70 L268 70 M380 70 L371 70 M294 38 L285 29 M367 111 L358 102 M294 102 L285 111 M367 29 L358 38"/>
      </g>
      <path d="M37 102 C20 102 20 78 38 76 C40 54 70 51 80 69 C99 59 119 73 115 91 C126 105 108 113 94 106 Z"/>
      <g mask="url(#house-roof)">
        <path d="M267 117 L267 65 L309 65 L309 153 Z"/>
        <path d="M259 65 L317 65 L317 49 L259 49 Z"/>
      </g>
      <path d="M86 184 L86 349 L314 349 L314 184"/>
      <path d="M43 190 L186 66 Q200 54 214 66 L357 190 L330 190 L200 86 L70 190 Z"/>
      <circle cx="200" cy="143" r="27"/>
      <path d="M173 143 L227 143 M200 116 L200 170"/>
      <path d="M107 342 L107 253 Q107 218 141 218 Q175 218 175 253 L175 342 Z"/>
      <path d="M118 342 L118 254 Q118 231 141 231 Q164 231 164 254 L164 342"/>
      <circle cx="151" cy="283" r="7"/>
      <rect x="211" y="215" width="72" height="70" rx="5"/>
      <path d="M247 215 L247 285 M211 250 L283 250"/>
      <path d="M198 211 L211 215 L211 285 L198 291 Z"/>
      <path d="M283 215 L296 211 L296 291 L283 285 Z"/>
      <path d="M197 304 L297 304 L306 322 L188 322 Z"/>
      <path d="M20 350 Q89 332 154 351 Q220 368 380 345 L380 380 L20 380 Z"/>
      <g mask="url(#house-building)">
        <g mask="url(#house-tree)">
          <path d="M330 254 L355 254 L363 347 L322 347 Z"/>
        </g>
        <path d="M301 227 C284 211 290 184 313 178 C322 155 353 156 364 179 C378 188 378 216 369 229 C380 248 359 269 340 262 C323 279 297 267 296 248 C278 244 283 227 301 227 Z"/>
      </g>
      <path d="M48 327 L48 303 M48 310 Q26 296 29 282 Q48 283 48 310 Z M48 318 Q69 300 77 312 Q67 329 48 318 Z"/>
      <circle cx="48" cy="290" r="10"/>
    `),
  },
  {
    id: 'icecream',
    title: 'Ice cream',
    svg: frame(`
      <path d="M128 203 L200 371 L272 203"/>
      <path d="M151 238 L220 330 M177 211 L237 289 M249 238 L180 330 M223 211 L163 289"/>
      <path d="M126 199 C113 183 116 157 136 142 C126 116 141 92 165 88 C176 61 207 49 232 62 C254 74 264 96 259 118 C283 121 299 143 294 166 C302 183 289 202 274 199 Q263 222 249 204 Q235 229 219 205 Q200 231 181 205 Q165 229 151 204 Q137 222 126 199 Z"/>
      <path d="M139 139 Q200 169 261 139"/>
      <circle cx="200" cy="43" r="20"/>
      <path d="M200 24 Q207 9 226 13"/>
      <path d="M169 85 L179 75 M221 78 L230 89 M156 123 L169 126 M231 128 L244 123 M190 153 L194 139"/>
      <ellipse cx="180" cy="107" rx="7" ry="10"/>
      <ellipse cx="220" cy="107" rx="7" ry="10"/>
      <path d="M181 128 Q200 146 219 128"/>
      <path d="M55 344 C39 344 36 324 50 317 C45 299 66 288 79 301 C94 290 112 303 108 319 C124 331 111 346 95 341 Z"/>
      <path d="M297 348 C282 348 278 329 291 321 C287 305 306 295 318 307 C333 296 350 309 345 324 C360 335 348 350 333 345 Z"/>
      <path d="M74 83 L81 100 L99 107 L81 114 L74 132 L67 114 L49 107 L67 100 Z"/>
      <path d="M325 82 L331 96 L346 102 L331 108 L325 123 L319 108 L304 102 L319 96 Z"/>
    `),
  },
  {
    id: 'turtle',
    title: 'Turtle',
    svg: frame(`
      <defs>
        ${occlusionMask('turtle-head', '<ellipse cx="335" cy="236" rx="43" ry="42"/>')}
        ${occlusionMask('turtle-body', '<path d="M57 249 A143 126 0 0 1 343 249 L343 263 Q200 302 57 263 Z"/><ellipse cx="335" cy="236" rx="43" ry="42"/>')}
      </defs>
      <g mask="url(#turtle-body)">
        <path d="M82 271 C58 274 38 292 35 316 C62 325 94 313 111 287 Z"/>
        <path d="M246 278 C262 304 289 317 315 309 C310 284 291 268 267 263 Z"/>
        <path d="M62 251 L27 232 L36 269 Z"/>
        <path d="M286 216 L338 207 L344 267 L285 269 Z"/>
      </g>
      <g mask="url(#turtle-head)">
        <path d="M57 249 A143 126 0 0 1 343 249 L343 263 Q200 302 57 263 Z"/>
        <path d="M58 249 Q200 280 342 249"/>
        <path d="M174 135 L226 135 L253 178 L226 221 L174 221 L147 178 Z"/>
        <path d="M174 135 L142 127 L109 151 L116 195 L147 178 Z"/>
        <path d="M226 135 L258 127 L291 151 L284 195 L253 178 Z"/>
        <path d="M116 195 L147 178 L174 221 L153 258 L103 247 Z"/>
        <path d="M284 195 L253 178 L226 221 L247 258 L297 247 Z"/>
        <path d="M174 221 L226 221 L247 258 Q200 268 153 258 Z"/>
        <path d="M142 127 L162 105 L200 96 L238 105 L258 127 L226 135 L174 135 Z"/>
      </g>
      <ellipse cx="335" cy="236" rx="43" ry="42"/>
      <circle cx="349" cy="223" r="8"/>
      <path d="M345 251 Q358 261 369 248"/>
      <path d="M68 345 Q117 330 163 346 Q217 360 263 343 Q319 326 374 345 L374 372 L26 372 L26 350 Z"/>
      <ellipse cx="91" cy="347" rx="17" ry="10"/>
      <ellipse cx="293" cy="344" rx="14" ry="9"/>
      <circle cx="333" cy="92" r="12"/>
      <circle cx="357" cy="63" r="8"/>
    `),
  },
  {
    id: 'star',
    title: 'Star friend',
    svg: frame(`
      <path d="M200 39 Q207 39 212 52 L238 115 Q240 122 248 123 L318 133 Q335 136 323 149 L270 197 Q264 202 266 210 L282 279 Q286 296 271 287 L208 250 Q200 245 192 250 L129 287 Q114 296 118 279 L134 210 Q136 202 130 197 L77 149 Q65 136 82 133 L152 123 Q160 122 162 115 L188 52 Q193 39 200 39 Z"/>
      <ellipse cx="169" cy="174" rx="12" ry="17"/>
      <ellipse cx="231" cy="174" rx="12" ry="17"/>
      <circle cx="169" cy="169" r="4"/>
      <circle cx="231" cy="169" r="4"/>
      <circle cx="148" cy="207" r="13"/>
      <circle cx="252" cy="207" r="13"/>
      <path d="M166 207 Q200 239 234 207 Q200 262 166 207 Z"/>
      <path d="M59 48 L66 65 L84 72 L66 79 L59 97 L52 79 L34 72 L52 65 Z"/>
      <path d="M334 39 L340 53 L355 59 L340 65 L334 80 L328 65 L313 59 L328 53 Z"/>
      <path d="M338 265 L345 282 L363 289 L345 296 L338 314 L331 296 L313 289 L331 282 Z"/>
      <path d="M43 332 C25 332 24 309 40 304 C40 285 65 279 76 295 C94 286 111 302 105 318 C118 330 104 342 89 336 Z"/>
      <path d="M271 357 C258 345 266 326 281 325 C282 307 306 302 316 317 C334 309 350 323 345 339 C358 352 343 365 329 358 Z"/>
    `),
  },
  {
    id: 'flower',
    title: 'Flower',
    svg: frame(`
      <defs>
        ${occlusionMask('flower-center', '<circle cx="200" cy="140" r="50"/>')}
        ${occlusionMask('flower-pot', '<path d="M129 312 L271 312 L251 376 L149 376 Z"/><rect x="113" y="291" width="174" height="39" rx="13"/>')}
      </defs>
      <g mask="url(#flower-pot)">
        <path d="M190 178 C190 224 191 268 184 320 L207 320 C202 269 205 224 210 178 Z"/>
        <path d="M191 244 C153 211 115 220 105 257 C135 278 170 270 191 244 Z"/>
        <path d="M199 278 C232 244 272 251 286 285 C260 310 222 305 199 278 Z"/>
        <path d="M189 237 Q148 250 119 254 M204 275 Q244 282 272 285"/>
      </g>
      <g mask="url(#flower-center)">
        <ellipse cx="200" cy="60" rx="29" ry="43"/>
        <ellipse cx="257" cy="83" rx="29" ry="43" transform="rotate(45 257 83)"/>
        <ellipse cx="280" cy="140" rx="43" ry="29"/>
        <ellipse cx="257" cy="197" rx="29" ry="43" transform="rotate(-45 257 197)"/>
        <ellipse cx="200" cy="220" rx="29" ry="43"/>
        <ellipse cx="143" cy="197" rx="29" ry="43" transform="rotate(45 143 197)"/>
        <ellipse cx="120" cy="140" rx="43" ry="29"/>
        <ellipse cx="143" cy="83" rx="29" ry="43" transform="rotate(-45 143 83)"/>
      </g>
      <circle cx="200" cy="140" r="50"/>
      <ellipse cx="181" cy="132" rx="7" ry="10"/>
      <ellipse cx="219" cy="132" rx="7" ry="10"/>
      <path d="M179 153 Q200 173 221 153"/>
      <circle cx="163" cy="151" r="8"/>
      <circle cx="237" cy="151" r="8"/>
      <path d="M129 312 L149 376 L251 376 L271 312"/>
      <rect x="113" y="291" width="174" height="39" rx="13"/>
      <path d="M153 346 Q200 360 247 346"/>
      <path d="M46 112 L52 126 L67 132 L52 138 L46 153 L40 138 L25 132 L40 126 Z"/>
      <path d="M340 67 L346 81 L361 87 L346 93 L340 108 L334 93 L319 87 L334 81 Z"/>
    `),
  },
]
