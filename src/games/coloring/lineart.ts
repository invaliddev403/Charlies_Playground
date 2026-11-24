/**
 * Turns any drawing (built-in SVG, PNG, JPG, PDF page) into the same shape:
 * a black-ink layer plus a "wall" map that the flood fill can bump into.
 *
 * A pixel counts as a wall when it is dark enough. Everything else is open
 * paper the color can spread through.
 */

export interface LineArt {
  width: number
  height: number
  /** One byte per pixel: 255 = wall (ink), 0 = open paper. */
  walls: Uint8Array
  /** Black lines on a transparent background. Drawn over the paint layer. */
  canvas: HTMLCanvasElement
}

const MAX_SIDE = 1000
/** Darker than this fraction of ink = wall. */
const WALL_THRESHOLD = 0.15
/** Fainter than this = invisible (keeps anti-aliasing without ghost pixels). */
const DRAW_THRESHOLD = 0.035

function canvasOf(width: number, height: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('Canvas is not available in this browser.')
  return { canvas, ctx }
}

/** Downscale if needed, then split the drawing into ink + walls. */
export function lineArtFromSource(
  source: CanvasImageSource,
  sourceWidth: number,
  sourceHeight: number,
): LineArt {
  if (!sourceWidth || !sourceHeight) throw new Error('This picture has no size.')
  const scale = Math.min(1, MAX_SIDE / Math.max(sourceWidth, sourceHeight))
  const width = Math.max(1, Math.round(sourceWidth * scale))
  const height = Math.max(1, Math.round(sourceHeight * scale))

  const { ctx: workCtx } = canvasOf(width, height)
  workCtx.fillStyle = '#ffffff'
  workCtx.fillRect(0, 0, width, height)
  workCtx.drawImage(source, 0, 0, width, height)

  const pixels = workCtx.getImageData(0, 0, width, height)
  const data = pixels.data
  const walls = new Uint8Array(width * height)

  const { canvas: ink, ctx: inkCtx } = canvasOf(width, height)
  const out = inkCtx.createImageData(width, height)
  const outData = out.data

  for (let i = 0; i < width * height; i++) {
    const p = i * 4
    const alpha = data[p + 3] / 255
    const luminance = (0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2]) / 255
    // How much dark ink this pixel holds, counting transparency.
    const inkAmount = alpha * (1 - luminance)

    if (inkAmount > DRAW_THRESHOLD) {
      outData[p] = 26
      outData[p + 1] = 26
      outData[p + 2] = 26
      outData[p + 3] = Math.min(255, Math.round(inkAmount * 255 * 2.2))
    }
    if (inkAmount > WALL_THRESHOLD) walls[i] = 255
  }

  inkCtx.putImageData(out, 0, 0)
  return { width, height, walls, canvas: ink }
}

export function lineArtFromSvg(svg: string, size = 900): Promise<LineArt> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => {
      try {
        resolve(lineArtFromSource(image, size, size))
      } catch (error) {
        reject(error)
      }
    }
    image.onerror = () => reject(new Error('This drawing could not be opened.'))
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
  })
}

/** PNG / JPG / SVG files, via an <img> so vector files work too. */
export function lineArtFromImageUrl(url: string): Promise<LineArt> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.crossOrigin = 'anonymous'
    image.onload = () => {
      try {
        const natural = image.naturalWidth || image.width
        const height = image.naturalHeight || image.height
        // SVG files often report no intrinsic size; give them a square box.
        resolve(lineArtFromSource(image, natural || 800, height || 800))
      } catch (error) {
        reject(error)
      }
    }
    image.onerror = () => reject(new Error('This picture could not be opened.'))
    image.src = url
  })
}
