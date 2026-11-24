/**
 * Optional extra coloring pages.
 *
 * Drop files into `public/coloring/` and list them in
 * `public/coloring/manifest.json`:
 *
 *   [{ "file": "farm-workbook.pdf", "title": "Farm friends", "page": 3 }]
 *
 * PDFs and pictures (PNG / JPG / SVG) both work. Nothing is uploaded anywhere:
 * the files are served as static assets and coloring happens in the browser.
 */

export interface ExternalPage {
  id: string
  title: string
  url: string
  isPdf: boolean
  /** 1-based page for PDFs. */
  page?: number
}

interface ManifestEntry {
  file: string
  title?: string
  page?: number
}

const BASE = `${import.meta.env.BASE_URL ?? '/'}coloring/`

/** Missing manifest is the normal case, not an error. */
export async function loadExternalPages(): Promise<ExternalPage[]> {
  try {
    const response = await fetch(`${BASE}manifest.json`, { cache: 'no-cache' })
    if (!response.ok) return []
    const entries = (await response.json()) as ManifestEntry[]
    if (!Array.isArray(entries)) return []
    return entries
      .filter((entry) => typeof entry?.file === 'string')
      .map((entry, index) => ({
        id: `external-${index}`,
        title: entry.title ?? entry.file.replace(/^.*[\\/]/, '').replace(/\.[a-z]+$/i, ''),
        url: `${BASE}${encodeURI(entry.file)}`,
        isPdf: /\.pdf$/i.test(entry.file),
        page: entry.page,
      }))
  } catch {
    return []
  }
}

export async function fetchExternalPage(page: ExternalPage): Promise<Blob> {
  const response = await fetch(page.url)
  if (!response.ok) throw new Error('That picture could not be loaded.')
  return response.blob()
}
