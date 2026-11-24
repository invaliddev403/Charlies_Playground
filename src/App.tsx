import { useCallback, useEffect, useState } from 'react'
import { Home } from './components/Home'
import { NativeBehavior } from './components/NativeBehavior'
import { TopBar } from './components/TopBar'
import { gameById } from './games/registry'
import { CountGame } from './games/CountGame'
import { LettersGame } from './games/LettersGame'
import { PatternsGame } from './games/PatternsGame'
import { ColorsGame } from './games/ColorsGame'
import { ColoringGame } from './games/coloring/ColoringGame'
import { ProgressProvider } from './lib/progress'
import { SettingsProvider } from './lib/settings'
import { stopSpeaking } from './lib/speech'

/** Only the hash changes, so the Back button works and games never reload. */
function routeFromHash(): string {
  const raw = window.location.hash.replace(/^#\/?/, '')
  return gameById(raw) ? raw : ''
}

function useHashRoute(): [string, (gameId: string) => void] {
  const [route, setRoute] = useState(routeFromHash)

  useEffect(() => {
    const onHashChange = () => setRoute(routeFromHash())
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  const navigate = useCallback((gameId: string) => {
    stopSpeaking()
    window.location.hash = gameId ? `#/${gameId}` : '#/'
  }, [])

  return [route, navigate]
}

function GameScreen({ id }: { id: string }) {
  switch (id) {
    case 'count':
      return <CountGame />
    case 'letters':
      return <LettersGame />
    case 'patterns':
      return <PatternsGame />
    case 'colors':
      return <ColorsGame />
    case 'coloring':
      return <ColoringGame />
    default:
      return null
  }
}

function Playroom() {
  const [route, navigate] = useHashRoute()
  const [settingsOpen, setSettingsOpen] = useState(false)
  const game = gameById(route)

  return (
    <div className="app">
      <NativeBehavior isHome={!game} onHome={() => navigate('')} />
      <TopBar
        title={game ? game.title : "Charlie's Playroom"}
        gameId={game ? game.id : null}
        onHome={() => navigate('')}
        settingsOpen={settingsOpen}
        onToggleSettings={() => setSettingsOpen((open) => !open)}
      />
      <main className="app__body">
        {game ? <GameScreen id={game.id} /> : <Home onOpen={navigate} />}
      </main>
      <footer className={game ? 'footer footer--quiet' : 'footer'}>
        Made for little learners · no ads · nothing leaves this device
      </footer>
    </div>
  )
}

export default function App() {
  return (
    <SettingsProvider>
      <ProgressProvider>
        <Playroom />
      </ProgressProvider>
    </SettingsProvider>
  )
}
