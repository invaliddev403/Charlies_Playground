import { useEffect } from 'react'
import { GAMES } from '../games/registry'
import { useProgress } from '../lib/progress'
import { speak } from '../lib/speech'
import { GameIcon, PlayroomMark } from './PlayroomArt'

let welcomed = false

export function Home({ onOpen }: { onOpen: (gameId: string) => void }) {
  const { total, starsFor } = useProgress()

  useEffect(() => {
    if (welcomed) return
    welcomed = true
    speak("Welcome to Charlie's Playroom! Pick a game to play.")
  }, [])

  return (
    <div className="home">
      <div className="hero">
        <div className="hero__copy">
          <p className="hero__eyebrow">YOUR LITTLE WORLD OF PLAY</p>
          <h1 className="hero__title">What shall we play today?</h1>
          <p className="hero__sub">Pick a game and have some fun. No timers, no losing — just play!</p>
          {total > 0 && (
            <p className="hero__stars">
              <span className="star-hud" aria-label={`${total} stars earned`}>
                <span aria-hidden="true">★</span> {total} star{total === 1 ? '' : 's'}
              </span>
            </p>
          )}
        </div>
        <div className="hero__art">
          <PlayroomMark />
        </div>
      </div>

      <div className="home-grid" aria-label="Choose a game">
        {GAMES.map((game) => {
          const stars = starsFor(game.id)
          return (
            <button
              key={game.id}
              type="button"
              className={`card game-card game-card--${game.id}`}
              onClick={() => onOpen(game.id)}
            >
              <span className="game-card__stars" aria-label={`${stars} stars in ${game.title}`}>
                <span aria-hidden="true">★</span> {stars}
              </span>
              <span className="game-card__icon" aria-hidden="true">
                <GameIcon game={game.id} />
              </span>
              <span className="game-card__title">{game.title}</span>
              <span className="game-card__sub">{game.subtitle}</span>
              <span className="game-card__play" aria-hidden="true">
                Let&apos;s play <span>→</span>
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
