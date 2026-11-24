import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Btn } from '../../components/ui'
import { CRAYONS } from '../../lib/palette'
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

interface FillOp {
  region: Region
  color: string
}

/** Fills older than this are baked into the paper and can no longer be undone. */
const MAX_UNDO = 24
/** A region bigger than this is almost certainly color leaking out of a gap. */
const LEAK_RATIO = 0.92

const svgUrl = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`

export function ColoringGame() {
  const [art, setArt] = useState<LineArt | null>(null)
  const [title, setTitle] = useState('')
  const [book, setBook] = useState<PdfBook | null>(null)
  const [pageNum, setPageNum] = useState(1)
  const [undoCount, setUndoCount] = useState(0)
  const [crayon, setCrayon] = useState(CRAYONS[2])
  const [choosing, setChoosing] = useState(true)
  const [busy, setBusy] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const [externalPages, setExternalPages] = useState<ExternalPage[]>([])
  const [bookPages, setBookPages] = useState<{ page: number; url: string }[]>([])
  const { award } = useProgress()

  const paintRef = useRef<HTMLCanvasElement>(null)
  const inkRef = useRef<HTMLCanvasElement>(null)
  const opsRef = useRef<FillOp[]>([])
  const bakedRef = useRef<HTMLCanvasElement | null>(null)
  const fillsThisPage = useRef(0)

  useEffect(() => {
    void loadExternalPages().then(setExternalPages)
  }, [])

  // The last PDF opened stays handy: its pages become a page list in the picker,
  // so a printed workbook behaves like a real coloring book.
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
    for (const op of opsRef.current) paintRegion(ctx, op.region, op.color, art.width, art.height)
  }, [art, paintRegion])

  // New page: reset paper, ink layer and history.
  useEffect(() => {
    if (!art) return
    opsRef.current = []
    fillsThisPage.current = 0
    setUndoCount(0)
    const baked = document.createElement('canvas')
    baked.width = art.width
    baked.height = art.height
    bakedRef.current = baked


    const ink = inkRef.current
    if (ink) {
      ink.width = art.width
      ink.height = art.height
      const ctx = ink.getContext('2d')
      if (ctx) {
        ctx.clearRect(0, 0, art.width, art.height)
        ctx.drawImage(art.canvas, 0, 0)
      }
    }
    redraw()
  }, [art, redraw])

  const openArt = useCallback((next: LineArt, nextTitle: string) => {
    setArt(next)
    setTitle(nextTitle)
    setChoosing(false)
    setNote('')
    speak(`Let's color the ${nextTitle}. Pick a color and tap a shape.`)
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

  const openPdfPage = useCallback(async (source: PdfBook, pageNumber: number) => {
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
  }, [openArt])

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
          openArt(await lineArtFromImageUrl(URL.createObjectURL(blob)), page.title)
        }
      } catch {
        setNote('That picture could not be loaded.')
      } finally {
        setBusy(null)
      }
    },
    [openArt, openPdfPage],
  )

  const fillAt = useCallback(
    (clientX: number, clientY: number) => {
      if (!art) return
      const canvas = paintRef.current
      const wrap = canvas?.parentElement
      if (!canvas || !wrap) return
      const rect = wrap.getBoundingClientRect()
      if (rect.width === 0 || rect.height === 0) return
      const x = Math.floor(((clientX - rect.left) / rect.width) * art.width)
      const y = Math.floor(((clientY - rect.top) / rect.height) * art.height)

      const found = floodRegion(art.walls, art.width, art.height, x, y)
      if (!found) return

      // The paper around the drawing is not a shape. Filling it would change the
      // whole page from one tap, which is not what a child meant to do.
      if (reachesEdge(found, art.width, art.height)) {
        setNote('That is the paper around the picture. Tap inside one of the shapes.')
        return
      }

      // A shape with a gap in its outline lets the color out; the escaped region
      // is enormous, so nothing is painted and the child is told why.
      if (countPixels(found) / (art.width * art.height) > LEAK_RATIO) {
        setNote('This drawing has a gap, so the color would cover everything. Tap inside a shape.')
        return
      }

      const region = bleedRegion(found, art.walls, art.width, art.height)
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      paintRegion(ctx, region, crayon.hex, art.width, art.height)

      opsRef.current = [...opsRef.current, { region, color: crayon.hex }]
      if (opsRef.current.length > MAX_UNDO) {
        // Past the undo window the oldest fill is baked into the paper. The
        // picture stays exactly the same; only its undo history gets trimmed.
        const [oldest, ...rest] = opsRef.current
        const bakedCtx = bakedRef.current?.getContext('2d')
        if (bakedCtx && oldest) paintRegion(bakedCtx, oldest.region, oldest.color, art.width, art.height)
        opsRef.current = rest
      }
      setUndoCount(opsRef.current.length)
      setNote('')
      sfx.pop()
      void buzz.tick()

      fillsThisPage.current += 1
      if (fillsThisPage.current === 6) award('coloring')
    },
    [art, crayon, paintRegion, award],
  )

  const undo = useCallback(() => {
    opsRef.current = opsRef.current.slice(0, -1)
    setUndoCount(opsRef.current.length)
    redraw()
  }, [redraw])

  const clearAll = useCallback(() => {
    opsRef.current = []
    const bakedCtx = bakedRef.current?.getContext('2d')
    if (bakedCtx && art) bakedCtx.clearRect(0, 0, art.width, art.height)
    fillsThisPage.current = 0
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

  return (
    <section className="coloring">
      <div className="instruction__row">
        <h2 className="instruction">Pick a color, then tap a shape</h2>
        <Btn variant="icon" sound="none" aria-label="Hear it again" onClick={() => speak('Pick a color, then tap a shape to fill it in.')}>
          🔁
        </Btn>
      </div>

      <div className="palette">
        {CRAYONS.map((option) => (
          <button
            key={option.hex}
            type="button"
            className="palette__swatch"
            style={{ background: option.hex }}
            aria-pressed={option.hex === crayon.hex}
            aria-label={option.name}
            title={option.name}
            onClick={() => {
              setCrayon(option)
              sfx.tap()
              speak(option.name)
            }}
          />
        ))}
      </div>

      <div
        className="coloring__canvas-wrap"
        onPointerDown={(event) => {
          event.preventDefault()
          fillAt(event.clientX, event.clientY)
        }}
      >
        <canvas ref={paintRef} aria-label={`Coloring page: ${title}`} role="img" />
        <canvas ref={inkRef} className="coloring__ink" aria-hidden="true" />
      </div>

      <p className="feedback" role="status">
        {note || <span className="sr-only">No message</span>}
      </p>

      <div className="toolbar">
        <Btn onClick={undo} disabled={undoCount === 0}>
          ↩️ Undo
        </Btn>
        <Btn onClick={clearAll}>🧽 Start the page again</Btn>
        <Btn onClick={() => void savePicture()}>💾 Save picture</Btn>
        <Btn onClick={() => setChoosing(true)}>🖼️ Other pictures</Btn>
      </div>

      {book && book.numPages > 1 && (
        <div className="toolbar">
          <Btn
            disabled={pageNum <= 1}
            onClick={() => void openPdfPage(book, pageNum - 1)}
            aria-label="Previous page"
          >
            ⬅️
          </Btn>
          <span className="count-total">
            Page {pageNum} of {book.numPages}
          </span>
          <Btn
            disabled={pageNum >= book.numPages}
            onClick={() => void openPdfPage(book, pageNum + 1)}
            aria-label="Next page"
          >
            ➡️
          </Btn>
        </div>
      )}
    </section>
  )
}
