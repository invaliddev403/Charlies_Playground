import { useEffect, useMemo, useState } from 'react'
import type { CSSProperties } from 'react'
import { Btn, Choice, Feedback, Instruction, LevelPicker } from '../components/ui'
import { Celebration } from '../components/Celebration'
import { SHAPE_NAMES, ShapeGlyph } from '../components/ShapeGlyph'
import type { ShapeKind } from '../components/ShapeGlyph'
import { useAnswer } from '../lib/useAnswer'
import { shuffle } from '../lib/random'
import { speak } from '../lib/speech'
import { useProgress } from '../lib/progress'
import { colorByName } from '../lib/palette'

type Level = 'easy' | 'middle' | 'tricky'

interface Token {
  shape: ShapeKind
  color: string
}

const SHAPES: ShapeKind[] = ['circle', 'square', 'triangle', 'star', 'heart', 'diamond', 'hexagon', 'rectangle']
const COLOR_NAMES = ['red', 'blue', 'yellow', 'green', 'purple', 'orange', 'pink', 'brown']

const tokenKey = (token: Token) => `${token.shape}-${token.color}`
const describe = (token: Token) => `${token.color} ${SHAPE_NAMES[token.shape]}`

function makeTokenPool(): Token[] {
  const pool: Token[] = []
  for (const shape of SHAPES) {
    for (const color of COLOR_NAMES) pool.push({ shape, color })
  }
  return pool
}

interface PatternRound {
  key: number
  core: Token[]
  shown: Token[]
  answer: Token
  options: Token[]
}

function buildRound(level: Level, key: number): PatternRound {
  const coreLength = level === 'easy' ? 2 : level === 'middle' ? 3 : 4
  const pool = makeTokenPool()
  // Build a core where no two steps look the same, so the pattern is legible.
  const core: Token[] = []
  for (const token of shuffle(pool)) {
    if (core.length >= coreLength) break
    if (core.every((other) => tokenKey(other) !== tokenKey(token))) core.push(token)
  }
  const shown = Array.from({ length: coreLength * 2 }, (_, i) => core[i % coreLength])
  const answer = core[0]
  // Near misses (same shape other color, same color other shape) are the useful
  // wrong answers: they make the child check both properties.
  const near = pool.filter(
    (token) =>
      tokenKey(token) !== tokenKey(answer) && (token.shape === answer.shape || token.color === answer.color),
  )
  const options = shuffle([answer, ...shuffle(near).slice(0, 2)])
  return { key, core, shown, answer, options }
}

export function PatternsGame() {
  const [level, setLevel] = useState<Level>('easy')
  const [roundKey, setRoundKey] = useState(1)
  const round = useMemo(() => buildRound(level, roundKey), [level, roundKey])
  const { award } = useProgress()
  const { answer, solved, mistakes, celebration, pulseKey, stateFor, reset } = useAnswer(tokenKey(round.answer))

  useEffect(() => reset(), [round, reset])

  const rhythm = round.shown.map(describe).join(', ')
  const spokenRhythm = rhythm ? `${rhythm}, and what comes next?` : ''

  useEffect(() => {
    if (!solved) return
    speak(`Yes! ${describe(round.answer)} comes next. Great job!`)
    award('patterns')
  }, [solved, round.answer, award])

  return (
    <section className="game">
      <Celebration token={celebration} word="Pattern master!" />
      <LevelPicker
        legend="How long should the pattern be?"
        value={level}
        onChange={(next) => {
          setLevel(next)
          setRoundKey((k) => k + 1)
        }}
        options={[
          { id: 'easy', label: 'Easy' },
          { id: 'middle', label: 'Middle' },
          { id: 'tricky', label: 'Tricky' },
        ]}
      />

      <div className="card game__stage">
        <Instruction text="What comes next?" say={spokenRhythm} />

        {/* `--slots` tells the row how many there are so they can share it evenly. */}
        <div className="pattern-row" style={{ '--slots': String(round.shown.length + 1) } as CSSProperties}>
          {round.shown.map((token, index) => (
            <button
              key={`${tokenKey(token)}-${index}`}
              type="button"
              className="pattern-slot"
              aria-label={`Step ${index + 1}: ${describe(token)}`}
              onClick={() => speak(describe(token))}
            >
              <ShapeGlyph shape={token.shape} color={colorByName(token.color).hex} size={64} />
            </button>
          ))}
          <div className="pattern-slot pattern-slot--question" aria-label="What comes next?">
            ?
          </div>
        </div>

        <Btn sound="none" onClick={() => speak(spokenRhythm || rhythm)}>
          🔊 Say the pattern
        </Btn>

        <div className="choices">
          {round.options.map((token) => {
            const state = stateFor(tokenKey(token))
            return (
              <Choice
                key={`${tokenKey(token)}-${state === 'nope' ? pulseKey : 0}`}
                state={state}
                label={describe(token)}
                className="choice--pattern"
                onClick={() => {
                  const result = answer(tokenKey(token))
                  if (result === 'nope') speak('Try again. Listen to the pattern.')
                }}
              >
                <ShapeGlyph shape={token.shape} color={colorByName(token.color).hex} size={82} />
              </Choice>
            )
          })}
        </div>

        <Feedback
          kind={solved ? 'right' : mistakes ? 'try' : 'idle'}
          text={solved ? `${describe(round.answer)} comes next!` : 'Look, listen, then choose.'}
        />

        {solved && (
          <Btn variant="primary" onClick={() => setRoundKey((k) => k + 1)}>
            Next one ➡️
          </Btn>
        )}
      </div>
    </section>
  )
}
