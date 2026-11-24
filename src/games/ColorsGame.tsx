import { useEffect, useMemo, useState } from 'react'
import { Btn, Choice, Feedback, Instruction, LevelPicker } from '../components/ui'
import { Celebration } from '../components/Celebration'
import { useAnswer } from '../lib/useAnswer'
import { choices, pick } from '../lib/random'
import { speak } from '../lib/speech'
import { useProgress } from '../lib/progress'
import { KID_COLORS, MIXES, colorByName } from '../lib/palette'
import type { Mix, NamedColor } from '../lib/palette'

type Level = 'easy' | 'middle' | 'tricky'

/** Colors we ask the child to name. White, black and grey stay out of the
 * naming rounds because the page itself is white and they get confusing. */
const NAMED = KID_COLORS.filter((color) => !['white', 'black', 'grey'].includes(color.name))

type ColorRound =
  | { kind: 'find'; key: number; target: NamedColor; options: NamedColor[] }
  | { kind: 'name'; key: number; target: NamedColor; options: NamedColor[] }
  | { kind: 'mix'; key: number; mix: Mix; options: NamedColor[] }

function buildRound(level: Level, key: number): ColorRound {
  if (level === 'tricky') {
    const mix = pick(MIXES)
    const result = KID_COLORS.find((color) => color.name === mix.result) as NamedColor
    const options = choices(result, KID_COLORS, 3)
    return { kind: 'mix', key, mix, options }
  }
  const target = pick(NAMED)
  const options = choices(target, NAMED, 3)
  return { kind: level === 'easy' ? 'find' : 'name', key, target, options }
}

export function ColorsGame() {
  const [level, setLevel] = useState<Level>('easy')
  const [roundKey, setRoundKey] = useState(1)
  const round = useMemo(() => buildRound(level, roundKey), [level, roundKey])
  const { award } = useProgress()

  const correctName = round.kind === 'mix' ? round.mix.result : round.target.name
  const { answer, solved, mistakes, celebration, pulseKey, stateFor, reset } = useAnswer(correctName)

  useEffect(() => reset(), [round, reset])

  const question =
    round.kind === 'find'
      ? `Tap the ${round.target.name} one!`
      : round.kind === 'name'
        ? 'What color is this?'
        : `What do you get: ${round.mix.left} and ${round.mix.right}?`

  useEffect(() => {
    if (!solved) return
    speak(round.kind === 'mix' ? `${round.mix.left} and ${round.mix.right} make ${correctName}!` : `Yes, that is ${correctName}!`)
    award('colors')
  }, [solved, round, correctName, award])

  const mixLeft = round.kind === 'mix' ? colorByName(round.mix.left) : null
  const mixRight = round.kind === 'mix' ? colorByName(round.mix.right) : null

  return (
    <section className="game">
      <Celebration token={celebration} word="Beautiful!" />
      <LevelPicker
        legend="How hard should the colors be?"
        value={level}
        onChange={(next) => {
          setLevel(next)
          setRoundKey((k) => k + 1)
        }}
        options={[
          { id: 'easy', label: 'Easy' },
          { id: 'middle', label: 'Middle' },
          { id: 'tricky', label: 'Mixing' },
        ]}
      />

      <div className="card game__stage">
        <Instruction text={question} say={round.options.map((option) => option.name).join(', ')} />

        <div className="prompt-display">
          {round.kind === 'find' && (
            <span style={{ fontSize: '2.2rem', fontWeight: 800 }}>{round.target.name}</span>
          )}
          {round.kind === 'name' && (
            <span className="swatch" style={{ background: round.target.hex, height: 130, width: 130 }} aria-hidden="true" />
          )}
          {round.kind === 'mix' && mixLeft && mixRight && (
            <div className="mix-row">
              <span className="mix-dot" style={{ background: mixLeft.hex }} aria-hidden="true" />
              <span className="add-plus">+</span>
              <span className="mix-dot" style={{ background: mixRight.hex }} aria-hidden="true" />
              <span className="add-plus">=</span>
              <span className="mix-dot" style={{ background: 'var(--surface-2)', borderStyle: 'dashed' }} aria-hidden="true" />
            </div>
          )}
        </div>

        <div className="choices">
          {round.options.map((option) => {
            const state = stateFor(option.name)
            return (
              <Choice
                key={`${option.name}-${state === 'nope' ? pulseKey : 0}`}
                state={state}
                label={option.name}
                onClick={() => {
                  if (round.kind === 'find') speak(option.name)
                  const result = answer(option.name)
                  if (result === 'nope') speak('Try again.')
                }}
              >
                {round.kind === 'name' ? (
                  <span className="choice__label" style={{ fontSize: '1.9rem' }}>
                    {option.name}
                  </span>
                ) : (
                  <>
                    <span className="swatch" style={{ background: option.hex }} />
                    <span className="choice__label">{option.name}</span>
                  </>
                )}
              </Choice>
            )
          })}
        </div>

        <Feedback
          kind={solved ? 'right' : mistakes ? 'try' : 'idle'}
          text={solved ? `${correctName}!` : 'Tap one.'}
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
