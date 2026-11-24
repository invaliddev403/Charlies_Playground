import { useCallback, useEffect, useMemo, useState } from 'react'
import type { CSSProperties } from 'react'
import { Btn, Choice, Feedback, Instruction, LevelPicker } from '../components/ui'
import { Celebration } from '../components/Celebration'
import { useAnswer } from '../lib/useAnswer'
import { choices, pick, randInt } from '../lib/random'
import { pluralForm, pluralize } from '../lib/plural'
import { sfx } from '../lib/audio'
import { buzz } from '../lib/haptics'
import { speak } from '../lib/speech'
import { useProgress } from '../lib/progress'

type Level = 'easy' | 'middle' | 'tricky'

const ITEMS = [
  { emoji: '🎈', noun: 'balloon' },
  { emoji: '🍎', noun: 'apple' },
  { emoji: '⭐', noun: 'star' },
  { emoji: '🐤', noun: 'chick' },
  { emoji: '🐟', noun: 'fish' },
  { emoji: '🍓', noun: 'strawberry' },
  { emoji: '🚗', noun: 'car' },
  { emoji: '🌼', noun: 'flower' },
  { emoji: '🐢', noun: 'turtle' },
  { emoji: '🍪', noun: 'cookie' },
]

const NUMBER_WORDS = [
  'zero',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
  'eleven',
  'twelve',
]

interface CountRound {
  key: number
  emoji: string
  noun: string
  total: number
  /** Where the split is when the items are shown as two groups (tricky level). */
  split: number | null
  options: number[]
}

function buildRound(level: Level, key: number): CountRound {
  const item = pick(ITEMS)
  if (level === 'tricky') {
    // Two groups that add up to 5 or less - the sums stay inside the fingers.
    const a = randInt(1, 4)
    const b = randInt(1, Math.max(1, 5 - a))
    const total = a + b
    return { key, emoji: item.emoji, noun: item.noun, total, split: a, options: choices(total, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 3) }
  }
  const max = level === 'easy' ? 5 : 10
  const total = randInt(1, max)
  const pool = Array.from({ length: max + 1 }, (_, i) => i)
  return { key, emoji: item.emoji, noun: item.noun, total, split: null, options: choices(total, pool, 3) }
}

export function CountGame() {
  const [level, setLevel] = useState<Level>('easy')
  const [roundKey, setRoundKey] = useState(1)
  const round = useMemo(() => buildRound(level, roundKey), [level, roundKey])
  const [tapped, setTapped] = useState<(number | null)[]>([])
  const [phase, setPhase] = useState<'count' | 'choose'>('count')
  const { award } = useProgress()
  const { answer, solved, mistakes, celebration, pulseKey, stateFor, reset } = useAnswer(String(round.total))

  useEffect(() => {
    setTapped(Array.from({ length: round.total }, () => null))
    setPhase('count')
    reset()
  }, [round, reset])

  const counted = useMemo(() => tapped.filter((n) => n !== null).length, [tapped])
  const allCounted = counted === round.total && round.total > 0

  useEffect(() => {
    if (phase === 'count' && allCounted) {
      setPhase('choose')
      speak(`How many ${pluralForm(round.noun)}?`)
    }
  }, [phase, allCounted, round.noun])

  const tapItem = useCallback(
    (index: number) => {
      const already = tapped[index]
      if (already !== null && already !== undefined) {
        // Tapping one you already counted just says its number again.
        speak(NUMBER_WORDS[already])
        sfx.count(already - 1)
        return
      }
      const next = tapped.filter((n) => n !== null).length + 1
      speak(NUMBER_WORDS[next])
      sfx.count(next - 1)
      void buzz.tick()
      setTapped((prev) => {
        const copy = [...prev]
        copy[index] = next
        return copy
      })
    },
    [tapped],
  )

  const answerSentence = useMemo(() => {
    if (round.split === null) return `${NUMBER_WORDS[round.total]} ${pluralize(round.total, round.noun)}. Great job!`
    return `${NUMBER_WORDS[round.split]} plus ${NUMBER_WORDS[round.total - round.split]} is ${NUMBER_WORDS[round.total]}. Great job!`
  }, [round])

  useEffect(() => {
    if (solved) {
      speak(answerSentence)
      award('count')
    }
  }, [solved, answerSentence, award])

  const first = round.split === null ? round.total : round.split
  const second = round.split === null ? 0 : round.total - round.split

  /**
   * How many tiles fit across, handed to CSS so the tiles can size themselves
   * (see `.count-item`). Up to six they stay on one row; past that two rows of
   * five beat one row of ten, which on a phone means tiles too small for a six
   * year old to aim at. Both groups are sized by the bigger of the two, because
   * comparing two piles is the whole point of the tricky level and it only reads
   * as a comparison when the objects are the same size.
   */
  const biggestGroup = Math.max(first, second)
  const tilesAcross = biggestGroup <= 6 ? biggestGroup : Math.ceil(biggestGroup / 2)
  const tiles = {
    '--items-per-row': String(tilesAcross),
    '--item-rows': String(Math.ceil(biggestGroup / tilesAcross)),
  } as CSSProperties

  function renderItemGroup(startIndex: number, count: number, key: string) {
    return (
      <div className="count-stage" key={key} aria-hidden="true" style={tiles}>
        {Array.from({ length: count }, (_, i) => {
          const index = startIndex + i
          const isDone = tapped[index] !== null && tapped[index] !== undefined
          return (
            <button
              key={index}
              type="button"
              className={['count-item', isDone ? 'count-item--done' : ''].filter(Boolean).join(' ')}
              onClick={() => tapItem(index)}
              tabIndex={-1}
              aria-label={`${round.noun} ${index + 1}`}
            >
              {round.emoji}
            </button>
          )
        })}
      </div>
    )
  }

  return (
    <section className="game">
      <Celebration token={celebration} word="Great counting!" />
      <LevelPicker
        legend="How hard should we count?"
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
        <Instruction
          text={
            phase === 'count'
              ? round.split === null
                ? 'Tap each one to count!'
                : 'Tap each one. Two groups!'
              : `How many ${pluralForm(round.noun)} in all?`
          }
        />

        <div className={`pattern-row count-groups${round.split === null ? '' : ' count-groups--two'}`}>
          {renderItemGroup(0, first, 'group-a')}
          {round.split !== null && <span className="add-plus">+</span>}
          {round.split !== null && renderItemGroup(first, second, 'group-b')}
        </div>

        <div className="toolbar">
          <Btn
            onClick={() => {
              setTapped(Array.from({ length: round.total }, () => null))
              setPhase('count')
            }}
          >
            Count again
          </Btn>
        </div>

        <div className="choices">
          {round.options.map((option) => {
            const isWrong = stateFor(String(option)) === 'nope'
            return (
              <Choice
                key={`${option}-${isWrong ? pulseKey : 0}`}
                state={stateFor(String(option))}
                label={`The number ${option}`}
                onClick={() => {
                  const result = answer(String(option))
                  if (result === 'nope') speak('Try again. Count them!')
                }}
              >
                <span className="choice__glyph">{option}</span>
              </Choice>
            )
          })}
        </div>

        <Feedback
          kind={solved ? 'right' : mistakes ? 'try' : 'idle'}
          text={
            solved
              ? round.split === null
                ? `${NUMBER_WORDS[round.total]} ${pluralize(round.total, round.noun)}!`
                : `${NUMBER_WORDS[round.split]} + ${NUMBER_WORDS[second]} = ${NUMBER_WORDS[round.total]}`
              : phase === 'count'
                ? `${counted} counted`
                : 'Pick the number.'
          }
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
