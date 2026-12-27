import { describe, expect, it } from 'vitest'
import { WINDOW } from '../../core/scene/opening-stone-boxes-test-support'
import { drawOpening, type DrawableOpening } from './draw-opening'
import { recordingContext } from './draw-plan-test-fixtures'
import { SILL_OUTLINE, strokesThrough } from './opening-sill-test-support'
import { PLAN_INK_EMPHASIS, PLAN_INK_WIDTH } from './plan-ink'
import { DEFAULT_PLAN_PALETTE } from './plan-palette'
import { strokedPaths } from './stroked-paths-test-support'
import { worldToScreen, type Viewport } from './viewport'

const VIEWPORT: Viewport = { scale: 0.05, offset: { x: 31, y: 47 } }

const PLAIN: DrawableOpening = {
  node: WINDOW,
  symbol: 'window-fixed',
  double: false,
  selected: false,
}
const WITH_SILL: DrawableOpening = { ...PLAIN, sill: SILL_OUTLINE }

function drawn(opening: DrawableOpening, viewport: Viewport = VIEWPORT) {
  const recorder = recordingContext()
  drawOpening(recorder.ctx, opening, { viewport, palette: DEFAULT_PLAN_PALETTE })
  const strokes = strokedPaths(recorder)
  const outline = SILL_OUTLINE.map((point) => worldToScreen(point, viewport))
  const closedPaths = recorder.ops.filter((op) => op === 'closePath').length
  return { strokes, sills: strokesThrough(strokes, outline), closedPaths }
}

/** The weight and color of the other symbol strokes, such as the box of a projecting window. */
const SYMBOL_INK = { style: DEFAULT_PLAN_PALETTE.wall, width: PLAN_INK_WIDTH.annotation }

describe('drawOpening with a stone sill', () => {
  it('strokes the sill as one open line in symbol ink and draws the rest as before', () => {
    const plain = drawn(PLAIN)

    const { strokes, sills, closedPaths } = drawn(WITH_SILL)

    expect(sills).toEqual([expect.objectContaining(SYMBOL_INK)])
    expect(strokes.filter((stroke) => !sills.includes(stroke))).toEqual(plain.strokes)
    expect(closedPaths).toBe(plain.closedPaths)
  })

  it('draws both the sill and the selection highlight of a selected window', () => {
    const { strokes, sills } = drawn({ ...WITH_SILL, selected: true })

    expect(sills).toEqual([expect.objectContaining(SYMBOL_INK)])
    expect(strokes.filter(({ style }) => style === DEFAULT_PLAN_PALETTE.selection)).toEqual([
      expect.objectContaining({ width: PLAN_INK_WIDTH.cut + PLAN_INK_EMPHASIS }),
    ])
  })

  it('keeps the line width of the sill when the plan is zoomed out or in', () => {
    const widths = [0.02, 1].flatMap((scale) =>
      drawn(WITH_SILL, { ...VIEWPORT, scale }).sills.map(({ width }) => width),
    )

    expect(widths).toEqual([PLAN_INK_WIDTH.annotation, PLAN_INK_WIDTH.annotation])
  })
})
