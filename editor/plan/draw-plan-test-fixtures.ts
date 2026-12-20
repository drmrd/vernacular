import { linePath, type RoomSceneNode, type WallSceneNode } from '../../core'
import type { PlanDrawingContext } from './draw-plan'
import { sceneNode } from '../../core/scene/scene-node-test-support'

interface DrawnSegment {
  from: [number, number]
  to: [number, number]
  style: string
}

interface DrawnArc {
  x: number
  y: number
  radius: number
  startAngle: number
  endAngle: number
  counterclockwise: boolean | undefined
  fillStyle: string
}

/** A 2x3 affine matrix in canvas convention: local (x,y) -> screen (a*x + c*y + e, b*x + d*y + f). */
interface AffineMatrix {
  a: number
  b: number
  c: number
  d: number
  e: number
  f: number
}

interface DrawnImage {
  dx: number
  dy: number
  dWidth: number
  dHeight: number
  alpha: number
  transform: AffineMatrix
}

/** The rings of the current path, as screen points, at the moment a fill or stroke painted them. */
interface PaintedPath {
  paint: 'fill' | 'stroke'
  style: string
  rings: [number, number][][]
}

interface RecorderState {
  segments: DrawnSegment[]
  arcs: DrawnArc[]
  texts: { text: string; x: number; y: number; style: string }[]
  fillRects: { x: number; y: number; w: number; h: number; style: string }[]
  images: DrawnImage[]
  fills: string[]
  paintedPaths: PaintedPath[]
  /** The rings traced since the last `beginPath`, one per `moveTo`. */
  path: [number, number][][]
  strokes: { style: string; width: number }[]
  /** The argument of every `setLineDash` call, in call order. */
  lineDashes: number[][]
  /** The line dash in effect when each `stroke()` ran, parallel to `strokes`. */
  strokeDashes: number[][]
  dash: number[]
  ops: string[]
  clears: number
  pen: [number, number]
  transform: AffineMatrix
  transformStack: AffineMatrix[]
}

const IDENTITY_MATRIX: AffineMatrix = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }

function emptyState(): RecorderState {
  return {
    segments: [],
    arcs: [],
    texts: [],
    fillRects: [],
    images: [],
    fills: [],
    paintedPaths: [],
    path: [],
    strokes: [],
    lineDashes: [],
    strokeDashes: [],
    dash: [],
    ops: [],
    clears: 0,
    pen: [0, 0],
    transform: { ...IDENTITY_MATRIX },
    transformStack: [],
  }
}

function paintedPath(
  paint: PaintedPath['paint'],
  style: string,
  path: readonly (readonly [number, number][])[],
): PaintedPath {
  return { paint, style, rings: path.map((ring) => [...ring]) }
}

// eslint-disable-next-line max-lines-per-function -- one recorder method per PlanDrawingContext seam member; the list grows with the seam
function recordingCtx(state: RecorderState): PlanDrawingContext {
  const ctx: PlanDrawingContext = {
    lineWidth: 0,
    lineCap: 'butt',
    strokeStyle: '',
    fillStyle: '',
    font: '',
    textAlign: 'left' as CanvasTextAlign,
    textBaseline: 'alphabetic' as CanvasTextBaseline,
    globalAlpha: 1,
    clearRect: () => {
      state.ops.push('clearRect')
      state.clears += 1
    },
    beginPath: () => {
      state.ops.push('beginPath')
      state.path = []
    },
    moveTo: (x, y) => {
      state.ops.push('moveTo')
      state.pen = [x, y]
      state.path.push([[x, y]])
    },
    lineTo: (x, y) => {
      state.ops.push('lineTo')
      state.path.at(-1)?.push([x, y])
      state.segments.push({ from: state.pen, to: [x, y], style: String(ctx.strokeStyle) })
    },
    closePath: () => state.ops.push('closePath'),
    stroke: () => {
      state.ops.push('stroke')
      state.strokes.push({ style: String(ctx.strokeStyle), width: ctx.lineWidth })
      state.strokeDashes.push([...state.dash])
      state.paintedPaths.push(paintedPath('stroke', String(ctx.strokeStyle), state.path))
    },
    setLineDash: (segments) => {
      state.ops.push('setLineDash')
      state.dash = [...segments]
      state.lineDashes.push([...segments])
    },
    // eslint-disable-next-line max-params -- mirrors the CanvasRenderingContext2D.arc signature including the counterclockwise sweep flag the fake records
    arc: (x, y, radius, startAngle, endAngle, counterclockwise) => {
      state.ops.push('arc')
      state.arcs.push({
        x,
        y,
        radius,
        startAngle,
        endAngle,
        counterclockwise,
        fillStyle: String(ctx.fillStyle),
      })
    },
    fill: () => {
      state.ops.push('fill')
      state.fills.push(String(ctx.fillStyle))
      state.paintedPaths.push(paintedPath('fill', String(ctx.fillStyle), state.path))
    },
    fillText: (text, x, y) => {
      state.ops.push('fillText')
      state.texts.push({ text, x, y, style: String(ctx.fillStyle) })
    },
    // eslint-disable-next-line max-params -- mirrors the four-argument CanvasRenderingContext2D.fillRect signature the fake records
    fillRect: (x, y, w, h) => {
      state.ops.push('fillRect')
      state.fillRects.push({ x, y, w, h, style: String(ctx.fillStyle) })
    },
    save: () => {
      state.ops.push('save')
      state.transformStack.push({ ...state.transform })
    },
    restore: () => {
      state.ops.push('restore')
      const previous = state.transformStack.pop()
      if (previous !== undefined) {
        state.transform = previous
      }
    },
    translate: (tx, ty) => {
      state.ops.push('translate')
      const { a, b, c, d } = state.transform
      state.transform = {
        a,
        b,
        c,
        d,
        e: state.transform.e + a * tx + c * ty,
        f: state.transform.f + b * tx + d * ty,
      }
    },
    rotate: (theta) => {
      state.ops.push('rotate')
      const co = Math.cos(theta)
      const si = Math.sin(theta)
      const { a, b, c, d, e, f } = state.transform
      state.transform = {
        a: a * co + c * si,
        b: b * co + d * si,
        c: -a * si + c * co,
        d: -b * si + d * co,
        e,
        f,
      }
    },
    // eslint-disable-next-line max-params -- mirrors the five-argument CanvasRenderingContext2D.drawImage signature, recording the four destination parameters
    drawImage: (_image, dx, dy, dWidth, dHeight) => {
      state.ops.push('drawImage')
      state.images.push({
        dx,
        dy,
        dWidth,
        dHeight,
        alpha: ctx.globalAlpha,
        transform: { ...state.transform },
      })
    },
  }
  return ctx
}

/**
 * A `PlanDrawingContext` fake that records the draw calls and ordered op names so
 * tests can assert what the pure drawing functions paint and in what order,
 * without a real 2D canvas (jsdom has none).
 */
export function recordingContext() {
  const state = emptyState()
  const ctx = recordingCtx(state)
  return {
    ctx,
    segments: state.segments,
    arcs: state.arcs,
    texts: state.texts,
    fillRects: state.fillRects,
    images: state.images,
    fills: state.fills,
    /** Every fill and stroke, with the screen-space rings of the path it painted. */
    paintedPaths: state.paintedPaths,
    strokes: state.strokes,
    lineDashes: state.lineDashes,
    strokeDashes: state.strokeDashes,
    ops: state.ops,
    clearCount: () => state.clears,
  }
}

export const sampleWall: WallSceneNode = sceneNode<WallSceneNode>({
  id: 'wall:a',
  kind: 'wall',
  floorId: 'g',
  path: linePath({ x: 0, y: 0 }, { x: 1000, y: 0 }),
  thickness: 114,
})

const ROOM_WIDTH_MM = 4000
const ROOM_DEPTH_MM = 3000

/** A 4000 by 3000 mm rectangular room, offset along x so several can sit side by side. */
export function rectangleRoom(id: string, originX = 0): RoomSceneNode {
  const polygon = [
    { x: originX, y: 0 },
    { x: originX + ROOM_WIDTH_MM, y: 0 },
    { x: originX + ROOM_WIDTH_MM, y: ROOM_DEPTH_MM },
    { x: originX, y: ROOM_DEPTH_MM },
  ]
  return sceneNode<RoomSceneNode>({
    id,
    kind: 'room',
    floorId: 'f',
    polygon,
    clearPolygon: polygon,
    area: ROOM_WIDTH_MM * ROOM_DEPTH_MM,
  })
}
