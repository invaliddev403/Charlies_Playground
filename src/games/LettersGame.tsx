import { useEffect, useMemo, useState } from 'react'
import { Btn, Choice, Feedback, Instruction, LevelPicker } from '../components/ui'
import { Celebration } from '../components/Celebration'
import { useAnswer } from '../lib/useAnswer'
import { pick, shuffle } from '../lib/random'
import { speak } from '../lib/speech'
import { useProgress } from '../lib/progress'

type Level = 'easy' | 'middle' | 'tricky'

interface LetterItem {
  letter: string
  word: string
  emoji: string
}

/** One item per letter, chosen for words a 6 year old already meets at home. */
const LETTERS: LetterItem[] = [
  { letter: 'A', word: 'apple', emoji: '🍎' },
  { letter: 'B', word: 'ball', emoji: '⚽' },
  { letter: 'C', word: 'cat', emoji: '🐱' },
  { letter: 'D', word: 'dog', emoji: '🐶' },
  { letter: 'E', word: 'egg', emoji: '🥚' },
  { letter: 'F', word: 'fish', emoji: '🐟' },
  { letter: 'G', word: 'goat', emoji: '🐐' },
  { letter: 'H', word: 'hat', emoji: '🎩' },
  { letter: 'I', word: 'ice cream', emoji: '🍦' },
  { letter: 'J', word: 'juice', emoji: '🧃' },
  { letter: 'K', word: 'kite', emoji: '🪁' },
  { letter: 'L', word: 'lion', emoji: '🦁' },
  { letter: 'M', word: 'moon', emoji: '🌙' },
  { letter: 'N', word: 'nest', emoji: '🪺' },
  { letter: 'O', word: 'octopus', emoji: '🐙' },
  { letter: 'P', word: 'pig', emoji: '🐷' },
  { letter: 'Q', word: 'queen', emoji: '👑' },
  { letter: 'R', word: 'rabbit', emoji: '🐰' },
  { letter: 'S', word: 'sun', emoji: '☀️' },
  { letter: 'T', word: 'tree', emoji: '🌳' },
  { letter: 'U', word: 'umbrella', emoji: '☂️' },
  { letter: 'V', word: 'violin', emoji: '🎻' },
  { letter: 'W', word: 'whale', emoji: '🐳' },
  { letter: 'X', word: 'box', emoji: '📦' },
  { letter: 'Y', word: 'yo-yo', emoji: '🪀' },
  { letter: 'Z', word: 'zebra', emoji: '🦓' },
]

/** 'X' as in "box" is taught as the sound, so we never ask "what starts with X". */
const SOUND_AT_START = LETTERS.filter((item) => item.letter !== 'X')

const LETTER_ONLY = ['easy', 'middle'] as const

function poolFor(level: Level): LetterItem[] {
  if (level === 'easy') return LETTERS.filter((item) => 'ABCDEFGHIJKLM'.includes(item.letter))
  return SOUND_AT_START
}

interface LetterRound {
  key: number
  asksForPicture: boolean
  target: LetterItem
  options: LetterItem[]
}

function buildRound(level: Level, key: number): LetterRound {
  const pool = poolFor(level)
  const target = pick(pool)
  const asksForPicture = LETTER_ONLY.includes(level as (typeof LETTER_ONLY)[number])
  const options = shuffle([target, ...shuffle(pool.filter((item) => item.letter !== target.letter)).slice(0, 2)])
  return { key, asksForPicture, target, options }
}

export function LettersGame() {
  const [level, setLevel] = useState<Level>('easy')
  const [roundKey, setRoundKey] = useState(1)
  const round = useMemo(() => buildRound(level, roundKey), [level, roundKey])
  const { award } = useProgress()
  const { answer, solved, mistakes, celebration, pulseKey, stateFor, reset } = useAnswer(round.target.letter)

  useEffect(() => reset(), [round, reset])

  const question = round.asksForPicture
    ? `Which one starts with ${round.target.letter}?`
    : `What is the first letter of ${round.target.word}?`

  const optionNames = round.options.map((option) => (round.asksForPicture ? option.word : option.letter)).join(', ')

  useEffect(() => {
    if (!solved) return
    speak(`${round.target.word} starts with ${round.target.letter}. Great job!`)
    award('letters')
  }, [solved, round.target, award])

  return (
    <section className="game">
      <Celebration token={celebration} word="Yes! Letter star!" />
      <LevelPicker
        legend="How hard should the letters be?"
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
        <Instruction text={question} say={optionNames} />

        <div className="prompt-display">
          {round.asksForPicture ? (
            <>
              <span className="big-letter">{round.target.letter}</span>
              <span className="big-letter">{round.target.letter.toLowerCase()}</span>
            </>
          ) : (
            <>
              <span className="big-emoji">{round.target.emoji}</span>
              <span style={{ fontSize: '2rem', fontWeight: 800 }}>{round.target.word}</span>
            </>
          )}
          <Btn
            variant="icon"
            sound="none"
            aria-label="Hear the word"
            title="Hear the word"
            onClick={() => speak(round.asksForPicture ? round.target.letter : round.target.word)}
          >
            👂
          </Btn>
        </div>

        <div className="choices">
          {round.options.map((option) => {
            const state = stateFor(option.letter)
            return (
              <Choice
                key={`${option.letter}-${state === 'nope' ? pulseKey : 0}`}
                state={state}
                label={round.asksForPicture ? option.word : `The letter ${option.letter}`}
                onClick={() => {
                  if (round.asksForPicture) speak(option.word)
                  const result = answer(option.letter)
                  if (result === 'nope') speak('Try again.')
                }}
              >
                {round.asksForPicture ? (
                  <>
                    <span className="choice__emoji">{option.emoji}</span>
                    <span className="choice__label">{option.word}</span>
                  </>
                ) : (
                  <span className="choice__glyph">
                    {option.letter}
                    {option.letter.toLowerCase()}
                  </span>
                )}
              </Choice>
            )
          })}
        </div>

        <Feedback
          kind={solved ? 'right' : mistakes ? 'try' : 'idle'}
          text={
            solved
              ? `${round.target.word} starts with ${round.target.letter}!`
              : round.asksForPicture
                ? 'Tap a picture.'
                : 'Tap a letter.'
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
