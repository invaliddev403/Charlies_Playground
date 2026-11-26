export type BrushTool = 'pencil' | 'crayon' | 'marker' | 'airbrush'
export type ColoringTool = 'bucket' | BrushTool

export interface Point {
  x: number
  y: number
}

export interface StrokeOp {
  kind: 'stroke'
  tool: BrushTool
  color: string
  points: Point[]
  seed: number
}

export interface Pan {
  x: number
  y: number
}

export function clampPan(pan: Pan, zoom: number, width: number, height: number): Pan {
  const maxX = Math.max(0, (width * (zoom - 1)) / 2)
  const maxY = Math.max(0, (height * (zoom - 1)) / 2)
  return {
    x: Math.min(maxX, Math.max(-maxX, pan.x)),
    y: Math.min(maxY, Math.max(-maxY, pan.y)),
  }
}

function random(seed: number): () => number {
  let value = seed >>> 0
  return () => {
    value += 0x6d2b79f5
    let t = value
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function tracePath(ctx: CanvasRenderingContext2D, points: Point[]): void {
  ctx.beginPath()
  const first = points[0]
  if (!first) return
  ctx.moveTo(first.x, first.y)
  for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i].x, points[i].y)
}

function forEachStamp(points: Point[], spacing: number, visit: (x: number, y: number) => void): void {
  const first = points[0]
  if (!first) return
  if (points.length === 1) {
    visit(first.x, first.y)
    return
  }
  for (let i = 1; i < points.length; i += 1) {
    const from = points[i - 1]
    const to = points[i]
    const distance = Math.hypot(to.x - from.x, to.y - from.y)
    const steps = Math.max(1, Math.ceil(distance / spacing))
    for (let step = 0; step < steps; step += 1) {
      const amount = step / steps
      visit(from.x + (to.x - from.x) * amount, from.y + (to.y - from.y) * amount)
    }
  }
  const last = points[points.length - 1]
  visit(last.x, last.y)
}

function drawDot(ctx: CanvasRenderingContext2D, point: Point, radius: number): void {
  ctx.beginPath()
  ctx.arc(point.x, point.y, radius, 0, Math.PI * 2)
  ctx.fill()
}

export function drawStroke(
  ctx: CanvasRenderingContext2D,
  stroke: StrokeOp,
  width: number,
  height: number,
): void {
  if (stroke.points.length === 0) return
  const scale = Math.max(width, height) / 1000
  const rand = random(stroke.seed)
  ctx.save()
  ctx.strokeStyle = stroke.color
  ctx.fillStyle = stroke.color
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  if (stroke.tool === 'pencil' || stroke.tool === 'marker') {
    const marker = stroke.tool === 'marker'
    ctx.globalAlpha = marker ? 0.48 : 0.82
    ctx.lineWidth = (marker ? 25 : 4.5) * scale
    tracePath(ctx, stroke.points)
    if (stroke.points.length === 1) drawDot(ctx, stroke.points[0], ctx.lineWidth / 2)
    else ctx.stroke()
  }

  if (stroke.tool === 'crayon') {
    ctx.globalAlpha = 0.32
    ctx.lineWidth = 18 * scale
    tracePath(ctx, stroke.points)
    if (stroke.points.length === 1) drawDot(ctx, stroke.points[0], 9 * scale)
    else ctx.stroke()

    ctx.globalAlpha = 0.22
    ctx.lineWidth = 2.2 * scale
    for (let pass = 0; pass < 5; pass += 1) {
      const jittered = stroke.points.map((point) => ({
        x: point.x + (rand() - 0.5) * 13 * scale,
        y: point.y + (rand() - 0.5) * 13 * scale,
      }))
      tracePath(ctx, jittered)
      if (jittered.length === 1) drawDot(ctx, jittered[0], 3 * scale)
      else ctx.stroke()
    }
    ctx.globalAlpha = 0.3
    forEachStamp(stroke.points, 5 * scale, (x, y) => {
      for (let i = 0; i < 3; i += 1) {
        drawDot(
          ctx,
          { x: x + (rand() - 0.5) * 17 * scale, y: y + (rand() - 0.5) * 17 * scale },
          (0.6 + rand() * 1.4) * scale,
        )
      }
    })
  }

  if (stroke.tool === 'airbrush') {
    forEachStamp(stroke.points, 7 * scale, (x, y) => {
      for (let i = 0; i < 14; i += 1) {
        const angle = rand() * Math.PI * 2
        const distance = Math.sqrt(rand()) * 29 * scale
        ctx.globalAlpha = 0.08 + rand() * 0.12
        drawDot(
          ctx,
          { x: x + Math.cos(angle) * distance, y: y + Math.sin(angle) * distance },
          (1 + rand() * 2.5) * scale,
        )
      }
    })
  }

  ctx.restore()
}
