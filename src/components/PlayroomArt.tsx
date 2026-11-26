import type { GameId } from '../games/registry'

export function GameIcon({ game }: { game: GameId }) {
  return (
    <svg className="game-icon" viewBox="0 0 120 120" aria-hidden="true">
      {game === 'count' && (
        <>
          <rect x="12" y="55" width="43" height="43" rx="12" fill="#65bfea" transform="rotate(-8 33 76)" />
          <rect x="65" y="55" width="43" height="43" rx="12" fill="#ff8a7a" transform="rotate(8 86 76)" />
          <rect x="38" y="13" width="46" height="46" rx="13" fill="#826fdb" transform="rotate(3 61 36)" />
          <g fill="#fff" fontFamily="Arial, sans-serif" fontSize="28" fontWeight="700" textAnchor="middle">
            <text x="61" y="45">1</text>
            <text x="33" y="86">2</text>
            <text x="87" y="86">3</text>
          </g>
        </>
      )}
      {game === 'letters' && (
        <>
          <rect x="15" y="24" width="60" height="72" rx="17" fill="#826fdb" transform="rotate(-9 45 60)" />
          <rect x="47" y="24" width="60" height="72" rx="17" fill="#65bfea" transform="rotate(9 77 60)" />
          <text x="42" y="72" fill="#fff" fontFamily="Arial, sans-serif" fontSize="43" fontWeight="700" textAnchor="middle" transform="rotate(-9 42 60)">A</text>
          <text x="80" y="74" fill="#fff" fontFamily="Arial, sans-serif" fontSize="40" fontWeight="700" textAnchor="middle" transform="rotate(9 80 60)">a</text>
          <path d="M98 10l3.5 7.2 8 .9-5.9 5.4 1.6 7.8-7.2-4-7 4 1.4-7.8-5.8-5.4 8-.9z" fill="#f5b942" />
        </>
      )}
      {game === 'patterns' && (
        <>
          <circle cx="29" cy="38" r="21" fill="#ff8a7a" />
          <path d="M77 14l25 45H52z" fill="#826fdb" strokeLinejoin="round" />
          <rect x="15" y="70" width="42" height="38" rx="11" fill="#65bfea" />
          <path d="M82 68l6.2 12.7 14 1.8-10.2 9.7 2.6 13.8-12.6-6.8-12.4 6.8 2.4-13.8-10.1-9.7 14-1.8z" fill="#f5b942" />
        </>
      )}
      {game === 'colors' && (
        <>
          <path d="M60 13C31 13 10 34 10 59c0 27 21 47 45 47h8c9 0 14-8 10-15l-4-7c-3-6 1-13 8-13h15c11 0 18-8 18-18 0-23-23-40-50-40z" fill="#fff" stroke="#6658c8" strokeWidth="5" strokeLinejoin="round" />
          <circle cx="37" cy="39" r="8" fill="#ff8a7a" />
          <circle cx="61" cy="31" r="8" fill="#f5b942" />
          <circle cx="84" cy="42" r="8" fill="#65bfea" />
          <circle cx="31" cy="64" r="8" fill="#73c99b" />
          <path d="M42 80c7-8 19-8 26 0-4 10-9 17-13 17s-9-7-13-17z" fill="#826fdb" />
        </>
      )}
      {game === 'coloring' && (
        <>
          <path d="M23 83l11-30 45-45c5-5 13-5 18 0s5 13 0 18L52 71z" fill="#f5b942" stroke="#6658c8" strokeWidth="5" strokeLinejoin="round" />
          <path d="M34 53l18 18-29 12z" fill="#fff3d6" stroke="#6658c8" strokeWidth="5" strokeLinejoin="round" />
          <path d="M23 83l7-2-4-4z" fill="#6658c8" />
          <path d="M72 15l18 18" fill="none" stroke="#6658c8" strokeWidth="5" />
          <path d="M87 68l4.5 9.2 10.2 1.3-7.5 7 2 10-9.1-5-9.1 5 1.8-10-7.4-7 10.2-1.3z" fill="#ff8a7a" />
        </>
      )}
    </svg>
  )
}

export function PlayroomMark() {
  return (
    <svg className="playroom-mark" viewBox="0 0 210 170" aria-hidden="true">
      <path d="M29 124a76 76 0 01152 0" fill="none" stroke="#ff9b8d" strokeWidth="17" strokeLinecap="round" />
      <path d="M48 124a57 57 0 01114 0" fill="none" stroke="#f6c453" strokeWidth="17" strokeLinecap="round" />
      <path d="M67 124a38 38 0 0176 0" fill="none" stroke="#71c7a1" strokeWidth="17" strokeLinecap="round" />
      <path d="M105 36l15 31 34 5-25 23 7 34-31-17-31 17 6-34-24-23 34-5z" fill="#826fdb" stroke="#fff" strokeWidth="6" strokeLinejoin="round" />
      <circle cx="92" cy="79" r="3.5" fill="#fff" />
      <circle cx="118" cy="79" r="3.5" fill="#fff" />
      <path d="M94 91c7 8 15 8 22 0" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
      <circle cx="23" cy="137" r="10" fill="#65bfea" />
      <circle cx="187" cy="137" r="10" fill="#65bfea" />
    </svg>
  )
}

type UiIconName = 'home' | 'settings' | 'sound' | 'muted' | 'sun' | 'moon'

export function UiIcon({ name }: { name: UiIconName }) {
  return (
    <svg className="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {name === 'home' && <><path d="M3 11l9-8 9 8" /><path d="M5 10v10h14V10M9 20v-6h6v6" /></>}
      {name === 'settings' && <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 00.3 1.9l.1.1-2.8 2.8-.1-.1a1.7 1.7 0 00-1.9-.3 1.7 1.7 0 00-1 1.6v.2h-4V21a1.7 1.7 0 00-1-1.6 1.7 1.7 0 00-1.9.3l-.1.1L4.2 17l.1-.1a1.7 1.7 0 00.3-1.9A1.7 1.7 0 003 14H2.8v-4H3a1.7 1.7 0 001.6-1 1.7 1.7 0 00-.3-1.9L4.2 7 7 4.2l.1.1a1.7 1.7 0 001.9.3A1.7 1.7 0 0010 3v-.2h4V3a1.7 1.7 0 001 1.6 1.7 1.7 0 001.9-.3l.1-.1L19.8 7l-.1.1a1.7 1.7 0 00-.3 1.9 1.7 1.7 0 001.6 1h.2v4H21a1.7 1.7 0 00-1.6 1z" /></>}
      {name === 'sound' && <><path d="M11 5L6 9H3v6h3l5 4z" /><path d="M15 9a4 4 0 010 6M18 6a8 8 0 010 12" /></>}
      {name === 'muted' && <><path d="M11 5L6 9H3v6h3l5 4z" /><path d="M16 9l5 6M21 9l-5 6" /></>}
      {name === 'sun' && <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4" /></>}
      {name === 'moon' && <path d="M20.5 14.2A8.5 8.5 0 019.8 3.5 8.5 8.5 0 1020.5 14.2z" />}
    </svg>
  )
}
