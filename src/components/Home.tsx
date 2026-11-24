import { useEffect } from 'react'
import { GAMES } from '../games/registry'
import { useProgress } from '../lib/progress'
import { speak } from '../lib/speech'

let welcomed = false

export function Home({ onOpen }: { onOpen: (gameId: string) => void }) {
  const { total, starsFor } = useProgress()

  useEffect(() => {
    if (welcomed) return
    welcomed = true
    speak("Welcome to Charlie's Playroom! Pick a game to play.")
  }, [])

  return (
    <>
      <div className="hero">
        <h1 className="hero__title">Charlie&apos;s Playroom</h1>
        <p className="hero__sub">
          Pick a game. There is no timer, no losing and no game over. You can play again and again.
        </p>
        {total > 0 && (
          <p className="hero__stars">
            <span className="star-hud">
              ⭐ {total} star{total === 1 ? '' : 's'} you have earned
            </span>
          </p>
        )}
      </div>

      <div className="home-grid">
        {GAMES.map((game) => (
          <button key={game.id} type="button" className="card game-card" onClick={() => onOpen(game.id)}>
            <span className="game-card__icon" aria-hidden="true">
              {game.icon}
            </span>
            <span className="game-card__title">{game.title}</span>
            <span className="game-card__sub">{game.subtitle}</span>
            <span className="game-card__stars" aria-label={`${starsFor(game.id)} stars in ${game.title}`}>
              {'⭐'.repeat(Math.min(starsFor(game.id), 5))}
              {starsFor(game.id) > 5 ? ` +${starsFor(game.id) - 5}` : ''}
              {starsFor(game.id) === 0 ? '☆' : ''}
            </span>
          </button>
        ))}
      </div>
    </>
  )
}
