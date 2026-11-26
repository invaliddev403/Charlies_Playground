import type { ColoringTool } from './strokes'

export function ToolIcon({ tool }: { tool: ColoringTool }) {
  return (
    <svg viewBox="0 0 32 32" className="tool-icon" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {tool === 'bucket' && (
        <>
          <path d="M5 15L16 4l11 11-11 11z" />
          <path d="M9 19h14M27 22s-3 4-3 6a3 3 0 006 0c0-2-3-6-3-6z" fill="currentColor" stroke="none" />
        </>
      )}
      {tool === 'pencil' && (
        <>
          <path d="M6 26l2-7L23 4l5 5L13 24zM8 19l5 5M21 6l5 5M6 26l5-2" />
        </>
      )}
      {tool === 'crayon' && (
        <>
          <path d="M8 25L5 16 21 3l7 7-13 16zM5 16l6 5 4 5M18 6l7 7" />
          <path d="M8 25l3-4" />
        </>
      )}
      {tool === 'marker' && (
        <>
          <path d="M7 24L5 17 20 4l8 7-14 14zM5 17l7 5 2 3M17 7l8 7" />
          <path d="M7 24l4-2" />
        </>
      )}
      {tool === 'airbrush' && (
        <>
          <path d="M5 11h12l5 5-5 5H5zM9 11V7h6v4M9 21v5M14 21v5" />
          <circle cx="25" cy="8" r="1" fill="currentColor" stroke="none" />
          <circle cx="28" cy="13" r="1" fill="currentColor" stroke="none" />
          <circle cx="25" cy="20" r="1" fill="currentColor" stroke="none" />
          <circle cx="29" cy="25" r="1" fill="currentColor" stroke="none" />
        </>
      )}
    </svg>
  )
}
