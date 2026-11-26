import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import { Btn } from '../../components/ui'
import { CRAYONS } from '../../lib/palette'
import type { NamedColor } from '../../lib/palette'
import { sfx } from '../../lib/audio'
import { buzz } from '../../lib/haptics'
import { savePng as savePictureFile } from '../../lib/saveImage'
import { speak } from '../../lib/speech'
import { useProgress } from '../../lib/progress'
import { BUILT_IN_PAGES } from './pages'
import type { BuiltInPage } from './pages'
import { lineArtFromImageUrl, lineArtFromSvg } from './lineart'
import type { LineArt } from './lineart'
import { bleedRegion, countPixels, floodRegion, reachesEdge } from './floodFill'
import type { Region } from './floodFill'
import { createRegionPainter } from './paint'
import { bookThumbnails, isPdfFile, openPdfSource } from './pdf'
import type { PdfBook } from './pdf'
import { fetchExternalPage, loadExternalPages } from './external'
import type { ExternalPage } from './external'
import { ColorPicker } from './ColorPicker'
import { ToolIcon } from './ToolIcon'
import { clampPan, drawStroke } from './strokes'
import type { BrushTool, ColoringTool, Pan, Point, StrokeOp } from './strokes'

interface FillOp {
  kind: 'fill'
  region: Region
  color: string
}

type PaintOp = FillOp | StrokeOp

type Gesture =
  | { type: 'draw'; pointerId: number; stroke: StrokeOp }
  | { type: 'pan'; pointerId: number; startX: number; startY: number; origin: Pan }

const MAX_UNDO = 24
const LEAK_RATIO = 0.92
const MIN_ZOOM = 1
const MAX_ZOOM = 4
const TOOLS: { id: ColoringTool; label: string }[] = [
  { id: 'bucket', label: 'Fill' },
  { id: 'pencil', label: 'Pencil' },
  { id: 'crayon', label: 'Crayon' },
  { id: 'marker', label: 'Marker' },
  { id: 'airbrush', label: 'Airbrush' },
]

const svgUrl = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`

export function ColoringGame() {
  const [art, setArt] = useState<LineArt | null>(null)
  const [title, setTitle] = useState('')
  const [book, setBook] = useState<PdfBook | null>(null)
  const [pageNum, setPageNum] = useState(1)
  const [undoCount, setUndoCount] = useState(0)
  const [crayon, setCrayon] = useState<NamedColor>(CRAYONS[2])
  const [customColor, setCustomColor] = useState<NamedColor>({ name: 'Custom color', hex: '#7164d9' })
  const [tool, setTool] = useState<ColoringTool>('bucket')
  const [interaction, setInteraction] = useState<'color' | 'move'>('color')
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState<Pan>({ x: 0, y: 0 })
  const [pickerOpen, setPickerOpen] = useState(false)
  const [choosing, setChoosing] = useState(true)
  const [busy, setBusy] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const [externalPages, setExternalPages] = useState<ExternalPage[]>([])
  const [bookPages, setBookPages] = useState<{ page: number; url: string }[]>([])
  const { award } = useProgress()

  const viewportRef = useRef<HTMLDivElement>(null)
  const paintRef = useRef<HTMLCanvasElement>(null)
  const strokeRef = useRef<HTMLCanvasElement>(null)
  const inkRef = useRef<HTMLCanvasElement>(null)
  const opsRef = useRef<PaintOp[]>([])
  const bakedRef = useRef<HTMLCanvasElement | null>(null)
  const gestureRef = useRef<Gesture | null>(null)
  const actionsThisPage = useRef(0)
  const nextSeed = useRef(1)

  useEffect(() => {
    void loadExternalPages().then(setExternalPages)
  }, [])

  useEffect(() => {
    if (!choosing || !book) return
    let cancelled = false
    void bookThumbnails(book).then((pages) => {
      if (!cancelled) setBookPages(pages)
    })
    return () => {
      cancelled = true
    }
  }, [choosing, book])

  const paintRegion = useMemo(createRegionPainter, [])

  const paintOperation = useCallback(
    (ctx: CanvasRenderingContext2D, op: PaintOp) => {
      if (!art) return
      if (op.kind === 'fill') paintRegion(ctx, op.region, op.color, art.width, art.height)
      else drawStroke(ctx, op, art.width, art.height)
    },
    [art, paintRegion],
  )

  const clearStrokeLayer = useCallback(() => {
    const canvas = strokeRef.current
    const ctx = canvas?.getContext('2d')
    if (canvas && ctx) ctx.clearRect(0, 0, canvas.width, canvas.height)
  }, [])

  const redraw = useCallback(() => {
    const canvas = paintRef.current
    if (!canvas || !art) return
    canvas.width = art.width
    canvas.height = art.height
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, art.width, art.height)
    if (bakedRef.current) ctx.drawImage(bakedRef.current, 0, 0)
    for (const op of opsRef.current) paintOperation(ctx, op)
    clearStrokeLayer()
  }, [art, paintOperation, clearStrokeLayer])

  useEffect(() => {
    if (!art) return
    opsRef.current = []
    gestureRef.current = null
    actionsThisPage.current = 0
    setUndoCount(0)
    const baked = document.createElement('canvas')
    baked.width = art.width
    baked.height = art.height
    bakedRef.current = baked

    for (const canvas of [strokeRef.current, inkRef.current]) {
      if (!canvas) continue
      canvas.width = art.width
      canvas.height = art.height
    }
    const ink = inkRef.current
    const inkCtx = ink?.getContext('2d')
    if (ink && inkCtx) inkCtx.drawImage(art.canvas, 0, 0)
    redraw()
  }, [art, redraw])

  const openArt = useCallback((next: LineArt, nextTitle: string) => {
    setArt(next)
    setTitle(nextTitle)
    setChoosing(false)
    setNote('')
    setZoom(1)
    setPan({ x: 0, y: 0 })
    setInteraction('color')
    speak(`Let's color the ${nextTitle}. Pick a tool and a color.`)
  }, [])

  const openBuiltIn = useCallback(
    async (page: BuiltInPage) => {
      setBusy('Opening...')
      try {
        openArt(await lineArtFromSvg(page.svg), page.title)
      } catch {
        setNote('This picture could not be opened. Try another one.')
      } finally {
        setBusy(null)
      }
    },
    [openArt],
  )

  const openPdfPage = useCallback(
    async (source: PdfBook, pageNumber: number) => {
      setBusy('Opening the page...')
      try {
        openArt(await source.pageAsLineArt(pageNumber), `${source.name} page ${pageNumber}`)
        setBook(source)
        setPageNum(pageNumber)
      } catch {
        setNote('That PDF page could not be opened.')
      } finally {
        setBusy(null)
      }
    },
    [openArt],
  )

  const openFile = useCallback(
    async (file: File) => {
      setBusy('Opening...')
      try {
        if (isPdfFile(file)) {
          const source = await openPdfSource(await file.arrayBuffer(), file.name.replace(/\.pdf$/i, ''))
          await openPdfPage(source, 1)
          return
        }
        if (!file.type.startsWith('image/')) {
          setNote('Please choose a PDF or a picture (PNG, JPG or SVG).')
          return
        }
        const url = URL.createObjectURL(file)
        try {
          openArt(await lineArtFromImageUrl(url), file.name.replace(/\.[a-z]+$/i, ''))
        } finally {
          URL.revokeObjectURL(url)
        }
      } catch {
        setNote('That file could not be opened. A PDF or a picture works best.')
      } finally {
        setBusy(null)
      }
    },
    [openArt, openPdfPage],
  )

  const openExternal = useCallback(
    async (page: ExternalPage) => {
      setBusy('Opening...')
      try {
        const blob = await fetchExternalPage(page)
        if (page.isPdf) {
          const source = await openPdfSource(await blob.arrayBuffer(), page.title)
          await openPdfPage(source, page.page ?? 1)
        } else {
          const url = URL.createObjectURL(blob)
          try {
            openArt(await lineArtFromImageUrl(url), page.title)
          } finally {
            URL.revokeObjectURL(url)
          }
        }
      } catch {
        setNote('That picture could not be loaded.')
      } finally {
        setBusy(null)
      }
    },
    [openArt, openPdfPage],
  )

  const commitOperation = useCallback(
    (op: PaintOp) => {
      if (!art) return
      opsRef.current = [...opsRef.current, op]
      if (opsRef.current.length > MAX_UNDO) {
        const [oldest, ...rest] = opsRef.current
        const bakedCtx = bakedRef.current?.getContext('2d')
        if (bakedCtx && oldest) paintOperation(bakedCtx, oldest)
        opsRef.current = rest
      }
      setUndoCount(opsRef.current.length)
      setNote('')
      sfx.pop()
      void buzz.tick()
      actionsThisPage.current += 1
      if (actionsThisPage.current === 6) award('coloring')
    },
    [art, paintOperation, award],
  )

  const pointFromClient = useCallback(
    (clientX: number, clientY: number): Point | null => {
      if (!art || !paintRef.current) return null
      const rect = paintRef.current.getBoundingClientRect()
      if (rect.width === 0 || rect.height === 0) return null
      const x = ((clientX - rect.left) / rect.width) * art.width
      const y = ((clientY - rect.top) / rect.height) * art.height
      if (x < 0 || y < 0 || x >= art.width || y >= art.height) return null
      return { x, y }
    },
    [art],
  )

  const fillAt = useCallback(
    (point: Point) => {
      if (!art) return
      const canvas = paintRef.current
      const ctx = canvas?.getContext('2d')
      if (!canvas || !ctx) return
      const found = floodRegion(art.walls, art.width, art.height, Math.floor(point.x), Math.floor(point.y))
      if (!found) return
      if (reachesEdge(found, art.width, art.height)) {
        setNote('That is the paper around the picture. Tap inside one of the shapes.')
        return
      }
      if (countPixels(found) / (art.width * art.height) > LEAK_RATIO) {
        setNote('This drawing has a gap, so the color would cover everything. Tap inside a shape.')
        return
      }
      const region = bleedRegion(found, art.walls, art.width, art.height)
      paintRegion(ctx, region, crayon.hex, art.width, art.height)
      commitOperation({ kind: 'fill', region, color: crayon.hex })
    },
    [art, crayon, paintRegion, commitOperation],
  )

  const renderActiveStroke = useCallback(() => {
    const gesture = gestureRef.current
    const canvas = strokeRef.current
    const ctx = canvas?.getContext('2d')
    if (!art || !canvas || !ctx || gesture?.type !== 'draw') return
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    drawStroke(ctx, gesture.stroke, art.width, art.height)
  }, [art])

  const finishGesture = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>, cancel = false) => {
      const gesture = gestureRef.current
      if (!gesture || gesture.pointerId !== event.pointerId) return
      gestureRef.current = null
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId)
      }
      if (gesture.type === 'draw') {
        clearStrokeLayer()
        if (!cancel && art) {
          const ctx = paintRef.current?.getContext('2d')
          if (ctx) {
            drawStroke(ctx, gesture.stroke, art.width, art.height)
            commitOperation(gesture.stroke)
          }
        }
      }
    },
    [art, clearStrokeLayer, commitOperation],
  )

  const changeZoom = useCallback((nextZoom: number) => {
    const next = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, nextZoom))
    setZoom(next)
    const viewport = viewportRef.current
    setPan((current) => clampPan(current, next, viewport?.clientWidth ?? 0, viewport?.clientHeight ?? 0))
    if (next === 1) setInteraction('color')
  }, [])

  const undo = useCallback(() => {
    opsRef.current = opsRef.current.slice(0, -1)
    setUndoCount(opsRef.current.length)
    redraw()
  }, [redraw])

  const clearAll = useCallback(() => {
    opsRef.current = []
    gestureRef.current = null
    const bakedCtx = bakedRef.current?.getContext('2d')
    if (bakedCtx && art) bakedCtx.clearRect(0, 0, art.width, art.height)
    actionsThisPage.current = 0
    setUndoCount(0)
    redraw()
    speak('A clean page again.')
  }, [art, redraw])

  const savePicture = useCallback(async () => {
    if (!art || !paintRef.current || !inkRef.current) return
    const out = document.createElement('canvas')
    out.width = art.width
    out.height = art.height
    const ctx = out.getContext('2d')
    if (!ctx) return
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, art.width, art.height)
    ctx.drawImage(paintRef.current, 0, 0)
    ctx.drawImage(inkRef.current, 0, 0)

    const outcome = await savePictureFile(out.toDataURL('image/png'), title || 'coloring-page', 'My coloring page')
    if (outcome === 'failed') {
      setNote('This device would not let the picture be saved. Try again, or ask a grown-up.')
      return
    }
    speak('Saved!')
  }, [art, title])

  const closePicker = useCallback(() => setPickerOpen(false), [])

  if (choosing) {
    return (
      <section className="game">
        <div className="card game__stage">
          <h2 className="instruction">Pick something to color</h2>
          {busy && <p className="feedback">{busy}</p>}
          {note && <p className="feedback feedback--try">{note}</p>}

          <label className="btn btn--primary" style={{ cursor: 'pointer' }}>
            📄 Open a PDF or picture
            <input
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,.svg,image/*,application/pdf"
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0]
                event.target.value = ''
                if (file) void openFile(file)
              }}
            />
          </label>
          <p className="import-note">
            Coloring happens on this device only - nothing is uploaded. You can also put files in
            <code> public/coloring/</code> and list them in <code>manifest.json</code>.
          </p>

          {externalPages.length > 0 && (
            <>
              <h3 className="section-title">From the coloring folder</h3>
              <div className="page-grid">
                {externalPages.map((page) => (
                  <button key={page.id} type="button" className="page-tile" onClick={() => void openExternal(page)}>
                    <span style={{ fontSize: '2.4rem' }}>{page.isPdf ? '📕' : '🖼️'}</span>
                    <span>{page.title}</span>
                  </button>
                ))}
              </div>
            </>
          )}

          {bookPages.length > 0 && book && (
            <>
              <h3 className="section-title">Pages in {book.name}</h3>
              <div className="page-grid">
                {bookPages.map((entry) => (
                  <button
                    key={entry.page}
                    type="button"
                    className="page-tile"
                    onClick={() => void openPdfPage(book, entry.page)}
                  >
                    <img src={entry.url} alt="" />
                    <span>Page {entry.page}</span>
                  </button>
                ))}
              </div>
            </>
          )}

          <h3 className="section-title">Pictures</h3>
          <div className="page-grid">
            {BUILT_IN_PAGES.map((page) => (
              <button key={page.id} type="button" className="page-tile" onClick={() => void openBuiltIn(page)}>
                <img src={svgUrl(page.svg)} alt="" />
                <span>{page.title}</span>
              </button>
            ))}
          </div>
        </div>
      </section>
    )
  }

  const instruction =
    interaction === 'move'
      ? 'Drag to move the picture'
      : tool === 'bucket'
        ? 'Pick a color, then tap a shape'
        : `Draw with the ${tool}`

  return (
    <section className="coloring">
      <div className="instruction__row">
        <h2 className="instruction">{instruction}</h2>
        <Btn
          sound="none"
          onClick={() =>
            speak(
              interaction === 'move'
                ? 'Drag the picture to see another part. Choose Color when you are ready to draw again.'
                : tool === 'bucket'
                  ? 'Pick a color, then tap a shape to fill it in. You can also choose a drawing tool.'
                  : `Pick a color, then drag on the picture to draw with the ${tool}.`,
            )
          }
        >
          🔊 Say it again
        </Btn>
      </div>

      <div className="coloring-tools" role="group" aria-label="Coloring tools">
        {TOOLS.map((option) => (
          <button
            key={option.id}
            type="button"
            className="coloring-tool"
            aria-pressed={tool === option.id}
            aria-label={option.id === 'bucket' ? 'Bucket fill' : option.label}
            onClick={() => {
              setTool(option.id)
              setInteraction('color')
              sfx.tap()
              speak(option.id === 'bucket' ? 'Bucket fill. Tap a shape.' : `${option.label}. Drag to draw.`)
            }}
          >
            <ToolIcon tool={option.id} />
            <span>{option.label}</span>
          </button>
        ))}
      </div>

      <div className="palette" aria-label="Paint colors">
        {[...CRAYONS, customColor].map((option) => (
          <button
            key={option.name === 'Custom color' ? 'custom' : option.hex}
            type="button"
            className={`palette__swatch${option.name === 'Custom color' ? ' palette__swatch--custom' : ''}`}
            style={{ background: option.hex }}
            aria-pressed={option.name === crayon.name && option.hex === crayon.hex}
            aria-label={option.name === 'Custom color' ? `Custom color ${option.hex}` : option.name}
            title={option.name}
            onClick={() => {
              setCrayon(option)
              setInteraction('color')
              sfx.tap()
              speak(option.name)
            }}
          />
        ))}
      </div>

      <div className="coloring__view-controls" role="group" aria-label="Picture navigation">
        <button
          type="button"
          className="view-control view-control--mode"
          aria-pressed={interaction === 'color'}
          onClick={() => setInteraction('color')}
        >
          Color
        </button>
        <button
          type="button"
          className="view-control view-control--mode"
          aria-pressed={interaction === 'move'}
          disabled={zoom === 1}
          onClick={() => {
            setInteraction('move')
            speak('Move picture. Drag to look around.')
          }}
        >
          Move
        </button>
        <span className="view-control__divider" aria-hidden="true" />
        <button type="button" className="view-control" aria-label="Zoom out" disabled={zoom <= MIN_ZOOM} onClick={() => changeZoom(zoom - 0.5)}>−</button>
        <button type="button" className="view-control view-control__zoom" aria-label="Reset zoom" onClick={() => changeZoom(1)}>{Math.round(zoom * 100)}%</button>
        <button type="button" className="view-control" aria-label="Zoom in" disabled={zoom >= MAX_ZOOM} onClick={() => changeZoom(zoom + 0.5)}>+</button>
      </div>

      <div
        ref={viewportRef}
        className={`coloring__viewport${interaction === 'move' ? ' coloring__viewport--move' : ''}`}
        tabIndex={0}
        aria-label={`${instruction}. Zoom ${Math.round(zoom * 100)} percent.`}
        onKeyDown={(event) => {
          if (event.key === '+' || event.key === '=') changeZoom(zoom + 0.5)
          else if (event.key === '-') changeZoom(zoom - 0.5)
          else if (event.key.startsWith('Arrow') && zoom > 1) {
            const distance = event.shiftKey ? 60 : 20
            const next = { ...pan }
            if (event.key === 'ArrowLeft') next.x -= distance
            else if (event.key === 'ArrowRight') next.x += distance
            else if (event.key === 'ArrowUp') next.y -= distance
            else if (event.key === 'ArrowDown') next.y += distance
            else return
            const viewport = viewportRef.current
            setPan(clampPan(next, zoom, viewport?.clientWidth ?? 0, viewport?.clientHeight ?? 0))
          } else return
          event.preventDefault()
        }}
      >
        <div
          className="coloring__canvas-wrap"
          style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}
          onPointerDown={(event) => {
            if (event.pointerType === 'mouse' && event.button !== 0) return
            event.preventDefault()
            if (gestureRef.current) return
            if (interaction === 'move') {
              if (zoom === 1) return
              gestureRef.current = { type: 'pan', pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, origin: pan }
            } else {
              const point = pointFromClient(event.clientX, event.clientY)
              if (!point) return
              if (tool === 'bucket') {
                fillAt(point)
                return
              }
              const stroke: StrokeOp = {
                kind: 'stroke',
                tool: tool as BrushTool,
                color: crayon.hex,
                points: [point],
                seed: nextSeed.current++,
              }
              gestureRef.current = { type: 'draw', pointerId: event.pointerId, stroke }
              renderActiveStroke()
            }
            if (event.isTrusted) event.currentTarget.setPointerCapture(event.pointerId)
          }}
          onPointerMove={(event) => {
            const gesture = gestureRef.current
            if (!gesture || gesture.pointerId !== event.pointerId) return
            if (gesture.type === 'pan') {
              const viewport = viewportRef.current
              const next = {
                x: gesture.origin.x + event.clientX - gesture.startX,
                y: gesture.origin.y + event.clientY - gesture.startY,
              }
              setPan(clampPan(next, zoom, viewport?.clientWidth ?? 0, viewport?.clientHeight ?? 0))
              return
            }
            const point = pointFromClient(event.clientX, event.clientY)
            if (!point) return
            const previous = gesture.stroke.points[gesture.stroke.points.length - 1]
            if (previous && Math.hypot(point.x - previous.x, point.y - previous.y) < 2) return
            gesture.stroke = { ...gesture.stroke, points: [...gesture.stroke.points, point] }
            renderActiveStroke()
          }}
          onPointerUp={(event) => finishGesture(event)}
          onPointerCancel={(event) => finishGesture(event, true)}
        >
          <canvas ref={paintRef} aria-label={`Coloring page: ${title}`} role="img" />
          <canvas ref={strokeRef} className="coloring__stroke" aria-hidden="true" />
          <canvas ref={inkRef} className="coloring__ink" aria-hidden="true" />
        </div>
      </div>

      <p className="feedback" role="status">
        {note || <span className="sr-only">No message</span>}
      </p>

      <div className="toolbar">
        <Btn onClick={undo} disabled={undoCount === 0} aria-label="Undo">
          <span aria-hidden="true">↩️</span> <span className="coloring-action__label">Undo</span>
        </Btn>
        <Btn onClick={() => setPickerOpen(true)} aria-label="More colors">
          <span aria-hidden="true">🎨</span> <span className="coloring-action__label">More colors</span>
        </Btn>
        <Btn onClick={clearAll} aria-label="Start the page again">
          <span aria-hidden="true">🧽</span> <span className="coloring-action__label">Start over</span>
        </Btn>
        <Btn onClick={() => void savePicture()} aria-label="Save picture">
          <span aria-hidden="true">💾</span> <span className="coloring-action__label">Save</span>
        </Btn>
        <Btn onClick={() => setChoosing(true)} aria-label="Other pictures">
          <span aria-hidden="true">🖼️</span> <span className="coloring-action__label">Pictures</span>
        </Btn>
      </div>

      {book && book.numPages > 1 && (
        <div className="toolbar">
          <Btn disabled={pageNum <= 1} onClick={() => void openPdfPage(book, pageNum - 1)} aria-label="Previous page">⬅️</Btn>
          <span className="count-total">Page {pageNum} of {book.numPages}</span>
          <Btn disabled={pageNum >= book.numPages} onClick={() => void openPdfPage(book, pageNum + 1)} aria-label="Next page">➡️</Btn>
        </div>
      )}

      {pickerOpen && (
        <ColorPicker
          initialColor={crayon.hex}
          onClose={closePicker}
          onChoose={(hex) => {
            const selected = { name: 'Custom color', hex }
            setCustomColor(selected)
            setCrayon(selected)
            setInteraction('color')
            setPickerOpen(false)
            sfx.tap()
            speak(`Custom color ${hex}`)
          }}
        />
      )}
    </section>
  )
}
