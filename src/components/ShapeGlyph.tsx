export type ShapeKind = 'circle' | 'square' | 'triangle' | 'rectangle' | 'diamond' | 'star' | 'heart' | 'hexagon'

export const SHAPE_NAMES: Record<ShapeKind, string> = {
  circle: 'circle',
  square: 'square',
  triangle: 'triangle',
  rectangle: 'rectangle',
  diamond: 'diamond',
  star: 'star',
  heart: 'heart',
  hexagon: 'hexagon',
}

interface ShapeGlyphProps {
  shape: ShapeKind
  color: string
  size?: number
}

const PATHS: Record<ShapeKind, string> = {
  circle: '',
  square: 'M18 18 H82 V82 H18 Z',
  triangle: 'M50 12 L88 84 H12 Z',
  rectangle: 'M8 30 H92 V72 H8 Z',
  diamond: 'M50 8 L88 50 L50 92 L12 50 Z',
  star: 'M50 6 L61 37 L94 38 L67 57 L77 90 L50 70 L23 90 L33 57 L6 38 L39 37 Z',
  heart:
    'M50 88 C10 60 8 34 26 22 C40 13 50 24 50 32 C50 24 60 13 74 22 C92 34 90 60 50 88 Z',
  hexagon: 'M50 8 L86 29 L86 71 L50 92 L14 71 L14 29 Z',
}

/**
 * Shapes are drawn as SVG instead of emoji so the color and the form are always
 * exactly what the question asks about (emoji colors vary by device).
 */
export function ShapeGlyph({ shape, color, size = 76 }: ShapeGlyphProps) {
  const stroke = 'rgba(0,0,0,0.35)'
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label={SHAPE_NAMES[shape]}>
      {shape === 'circle' ? (
        <circle cx="50" cy="50" r="40" fill={color} stroke={stroke} strokeWidth="4" />
      ) : (
        <path d={PATHS[shape]} fill={color} stroke={stroke} strokeWidth="4" strokeLinejoin="round" />
      )}
    </svg>
  )
}
