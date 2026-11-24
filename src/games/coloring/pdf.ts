import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist'
import { lineArtFromSource } from './lineart'
import type { LineArt } from './lineart'

/**
 * PDF coloring pages.
 *
 * pdf.js is loaded only when a PDF is actually chosen, so the playroom starts
 * fast for everyone who never touches it. A page is flattened into plain line
 * art, which turns a printed workbook page into a coloring page.
 */

const MAX_SIDE = 1000
/** Thumbnails for at most this many pages of one PDF. */
const MAX_THUMBNAILS = 24

type PdfJs = typeof import('pdfjs-dist')

let lib: PdfJs | null = null

async function pdfJs(): Promise<PdfJs> {
  if (lib) return lib
  const loaded = await import('pdfjs-dist')
  const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default
  loaded.GlobalWorkerOptions.workerSrc = workerUrl
  lib = loaded
  return loaded
}

export interface PdfBook {
  name: string
  numPages: number
  pageAsLineArt: (pageNumber: number) => Promise<LineArt>
  /** Small picture for the page picker. */
  pageThumbnail: (pageNumber: number) => Promise<string>
}

async function renderPage(page: PDFPageProxy, maxSide: number): Promise<HTMLCanvasElement> {
  const base = page.getViewport({ scale: 1 })
  const scale = Math.min(3, maxSide / Math.max(base.width, base.height))
  const viewport = page.getViewport({ scale })

  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.floor(viewport.width))
  canvas.height = Math.max(1, Math.floor(viewport.height))
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('Canvas is not available in this browser.')
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  await page.render({ canvas, viewport }).promise
  return canvas
}

export async function openPdfSource(data: ArrayBuffer, name: string): Promise<PdfBook> {
  const { getDocument } = await pdfJs()
  const doc: PDFDocumentProxy = await getDocument({ data }).promise
  const clamp = (pageNumber: number) => Math.min(Math.max(1, Math.round(pageNumber)), doc.numPages)

  return {
    name,
    numPages: doc.numPages,
    async pageAsLineArt(pageNumber: number): Promise<LineArt> {
      const page = await doc.getPage(clamp(pageNumber))
      const canvas = await renderPage(page, MAX_SIDE)
      return lineArtFromSource(canvas, canvas.width, canvas.height)
    },
    async pageThumbnail(pageNumber: number): Promise<string> {
      const page = await doc.getPage(clamp(pageNumber))
      const canvas = await renderPage(page, 170)
      return canvas.toDataURL('image/png')
    },
  }
}

/** Thumbnails for every page of a book, capped at MAX_THUMBNAILS. */
export async function bookThumbnails(book: PdfBook): Promise<{ page: number; url: string }[]> {
  const count = Math.min(book.numPages, MAX_THUMBNAILS)
  const pages = Array.from({ length: count }, (_, i) => i + 1)
  const results = await Promise.allSettled(pages.map((page) => book.pageThumbnail(page)))
  return results.flatMap((result, index) =>
    result.status === 'fulfilled' ? [{ page: pages[index], url: result.value }] : [],
  )
}

export function isPdfFile(file: File): boolean {
  return file.type === 'application/pdf' || /\.pdf$/i.test(file.name)
}
