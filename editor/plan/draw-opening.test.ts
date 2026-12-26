import { describe, it, expect } from 'vitest'
import { drawOpening, type DrawableOpening } from './draw-opening'
import { recordingContext } from './draw-plan-test-fixtures'
import { PLAN_INK_WIDTH } from './plan-ink'
import { DEFAULT_PLAN_PALETTE } from './plan-palette'
import { worldToScreen, type ScreenPoint, type Viewport } from './viewport'
import type { OpeningSceneNode, VoidContourKind } from '../../core'
import { sceneNode } from '../../core/scene/scene-node-test-support'

// A non-trivial scale and pan so the projection is observable rather than an
// identity map, mirroring the underlay draw test.
const VIEWPORT: Viewport = { scale: 0.05, offset: { x: 31, y: 47 } }
const RENDER = { viewport: VIEWPORT, palette: DEFAULT_PLAN_PALETTE }

// A horizontal opening: center off the origin, leaf running along +x, the
// host-wall left-hand normal pointing +y, a residential door width, and a
// typical interior-wall thickness.
const OPENING_CENTER_X_MM = 1000
const OPENING_WIDTH_MM = 800
const OPENING_HEIGHT_MM = 2032
const OPENING_SILL_HEIGHT_MM = 0
const HOST_THICKNESS_MM = 114

function openingNode(overrides: Partial<OpeningSceneNode> = {}): OpeningSceneNode {
  return sceneNode<OpeningSceneNode>({
    id: 'opening:a',
    kind: 'opening',
    floorId: 'f',
    type: 'single-swing-door',
    center: { x: OPENING_CENTER_X_MM, y: 0 },
    along: { x: 1, y: 0 },
    normal: { x: 0, y: 1 },
    width: OPENING_WIDTH_MM,
    height: OPENING_HEIGHT_MM,
    sillHeight: OPENING_SILL_HEIGHT_MM,
    hostThickness: HOST_THICKNESS_MM,
    orientation: { hinge: 'start', facing: 'positive' },
    ...overrides,
  })
}

function drawable(
  symbol: string,
  options: {
    double?: boolean
    selected?: boolean
    node?: Partial<OpeningSceneNode>
    head?: VoidContourKind
  } = {},
): DrawableOpening {
  return {
    node: openingNode(options.node),
    symbol,
    double: options.double ?? false,
    selected: options.selected ?? false,
    head: options.head,
  }
}

function countOp(ops: readonly string[], name: string): number {
  return ops.filter((op) => op === name).length
}

// The two jambs of the shared opening node: half its width either side of center,
// on the host wall's centerline.
const HINGE_JAMB_X_MM = OPENING_CENTER_X_MM - OPENING_WIDTH_MM / 2
const OTHER_JAMB_X_MM = OPENING_CENTER_X_MM + OPENING_WIDTH_MM / 2

// Screen coordinates are world millimeters times a fractional scale, so they are
// compared within a tolerance rather than for exact equality.
const SCREEN_TOLERANCE_PX = 1e-9

/** The screen endpoints of the cap that closes the wall break at `jambX`, run across the host thickness. */
function jambCap(jambX: number): { from: ScreenPoint; to: ScreenPoint } {
  const half = HOST_THICKNESS_MM / 2
  return {
    from: worldToScreen({ x: jambX, y: -half }, VIEWPORT),
    to: worldToScreen({ x: jambX, y: half }, VIEWPORT),
  }
}

function samePoint(recorded: readonly [number, number], point: ScreenPoint): boolean {
  return (
    Math.abs(recorded[0] - point.x) < SCREEN_TOLERANCE_PX &&
    Math.abs(recorded[1] - point.y) < SCREEN_TOLERANCE_PX
  )
}

/** Whether any recorded segment runs between `cap`'s endpoints, in either direction. */
function strokesCap(
  segments: readonly { from: [number, number]; to: [number, number] }[],
  cap: { from: ScreenPoint; to: ScreenPoint },
): boolean {
  return segments.some(
    (segment) =>
      (samePoint(segment.from, cap.from) && samePoint(segment.to, cap.to)) ||
      (samePoint(segment.from, cap.to) && samePoint(segment.to, cap.from)),
  )
}

describe('drawOpening', () => {
  it('leaves the plan beneath the opening unpainted, breaking the wall with jamb caps alone', () => {
    const recorder = recordingContext()

    // A cased opening draws only the wall break, no leaf and no arc, so the fill
    // list is the whole answer to what it paints over. The wall is already cut
    // geometrically, so a footprint fill would tab one opaque color across
    // whatever the canvas drew underneath, matching at most one of the two sides.
    drawOpening(recorder.ctx, drawable('cased-opening'), RENDER)

    expect(recorder.fills).toEqual([])
    expect(countOp(recorder.ops, 'stroke')).toBeGreaterThanOrEqual(1)
  })

  it('draws a single swing leaf with exactly one arc for a single door', () => {
    const recorder = recordingContext()

    drawOpening(recorder.ctx, drawable('door-swing', { double: false }), RENDER)

    expect(recorder.arcs).toHaveLength(1)
  })

  it('carries the swing sweep direction to the canvas for opposite-sweeping doors', () => {
    const startRecorder = recordingContext()
    const endRecorder = recordingContext()

    drawOpening(
      startRecorder.ctx,
      drawable('door-swing', { node: { orientation: { hinge: 'start', facing: 'positive' } } }),
      RENDER,
    )
    drawOpening(
      endRecorder.ctx,
      drawable('door-swing', { node: { orientation: { hinge: 'end', facing: 'positive' } } }),
      RENDER,
    )

    expect(startRecorder.arcs).toHaveLength(1)
    expect(endRecorder.arcs).toHaveLength(1)
    const startArc = startRecorder.arcs[0]
    const endArc = endRecorder.arcs[0]
    expect(startArc).toBeDefined()
    expect(endArc).toBeDefined()
    // start/positive sweeps the minor arc clockwise; end/positive the other way.
    expect(startArc?.counterclockwise).toBe(false)
    expect(endArc?.counterclockwise).toBe(true)
  })

  it('draws two mirrored swing leaves with exactly two arcs for a double door', () => {
    const recorder = recordingContext()

    drawOpening(recorder.ctx, drawable('door-swing', { double: true }), RENDER)

    expect(recorder.arcs).toHaveLength(2)
  })

  it('mirrors both leaves of a double door onto the same facing side with opposite sweeps', () => {
    const recorder = recordingContext()

    drawOpening(recorder.ctx, drawable('door-swing', { double: true }), RENDER)

    expect(recorder.arcs).toHaveLength(2)
    const [firstArc, secondArc] = recorder.arcs
    expect(firstArc).toBeDefined()
    expect(secondArc).toBeDefined()
    if (firstArc === undefined || secondArc === undefined) return
    // Both leaves pivot from opposite jambs but open to the SAME facing side
    // (mirrored across the opening centerline, spec lines 297-298), so the two
    // swing arcs carry OPPOSITE sweep flags...
    expect(new Set([firstArc.counterclockwise, secondArc.counterclockwise])).toEqual(
      new Set([false, true]),
    )
    // ...and both arcs open toward the same facing side, so they start at the
    // same angle (each measured from its own hinge toward the +y facing side).
    expect(firstArc.startAngle).toBeCloseTo(secondArc.startAngle)
  })

  it('draws a sliding door as a panel and track with no arcs', () => {
    const recorder = recordingContext()

    drawOpening(recorder.ctx, drawable('door-slide'), RENDER)

    expect(recorder.arcs).toHaveLength(0)
    // The panel and the track are line segments parallel to the wall.
    expect(countOp(recorder.ops, 'lineTo')).toBeGreaterThanOrEqual(2)
  })

  it('draws a folding door as a multi-segment zigzag with no arcs', () => {
    const recorder = recordingContext()

    drawOpening(recorder.ctx, drawable('door-fold'), RENDER)

    expect(recorder.arcs).toHaveLength(0)
    // A bifold leaf is at least two segments beyond the gap jamb caps.
    expect(countOp(recorder.ops, 'lineTo')).toBeGreaterThanOrEqual(2)
  })

  it('draws a pivot door with at least one arc', () => {
    const recorder = recordingContext()

    drawOpening(recorder.ctx, drawable('door-pivot'), RENDER)

    expect(recorder.arcs.length).toBeGreaterThanOrEqual(1)
  })

  it('sweeps the pivot swing arc the same minor-arc direction as the single swing leaf', () => {
    const pivotRecorder = recordingContext()
    const swingRecorder = recordingContext()
    const orientation = { hinge: 'end', facing: 'positive' } as const

    drawOpening(pivotRecorder.ctx, drawable('door-pivot', { node: { orientation } }), RENDER)
    drawOpening(swingRecorder.ctx, drawable('door-swing', { node: { orientation } }), RENDER)

    // The pivot symbol records a small filled pivot dot plus the large swing
    // arc; select the swing arc as the recorded arc with the larger radius.
    const pivotSwingArc = pivotRecorder.arcs.reduce((a, b) => (b.radius > a.radius ? b : a))
    const swingArc = swingRecorder.arcs[0]
    expect(swingArc).toBeDefined()
    // For hinge=end/facing=positive the minor arc sweeps counterclockwise; the
    // pivot must inherit the same corrected direction as the single swing leaf.
    expect(swingArc?.counterclockwise).toBe(true)
    expect(pivotSwingArc.counterclockwise).toBe(true)
  })

  it('draws a cased opening as the gap only, with no arcs', () => {
    const recorder = recordingContext()

    drawOpening(recorder.ctx, drawable('cased-opening'), RENDER)

    // The gap-only symbol: jamb caps and nothing else, no swing arc.
    expect(recorder.arcs).toHaveLength(0)
  })

  it('draws a fixed window as a glazing line across the gap, with no arcs', () => {
    const recorder = recordingContext()

    drawOpening(recorder.ctx, drawable('window-fixed'), RENDER)

    expect(recorder.arcs).toHaveLength(0)
    // At least one line segment spans the opening as the glazing line.
    expect(countOp(recorder.ops, 'lineTo')).toBeGreaterThanOrEqual(1)
  })

  it('draws a crank window with more segments than a fixed window, and no arcs', () => {
    const fixedRecorder = recordingContext()
    const crankRecorder = recordingContext()

    drawOpening(fixedRecorder.ctx, drawable('window-fixed'), RENDER)
    drawOpening(crankRecorder.ctx, drawable('window-crank'), RENDER)

    expect(crankRecorder.arcs).toHaveLength(0)
    // The crank window is the fixed-window glazing plus an opening-direction
    // tick, so it draws strictly more segments.
    expect(countOp(crankRecorder.ops, 'lineTo')).toBeGreaterThan(
      countOp(fixedRecorder.ops, 'lineTo'),
    )
  })

  it('draws a lancet window head as two arcs above the fixed-window glazing', () => {
    const recorder = recordingContext()

    drawOpening(recorder.ctx, drawable('window-fixed', { head: 'lancet' }), RENDER)

    // The pointed head adds its two arcs to the otherwise arc-free fixed window.
    expect(recorder.arcs).toHaveLength(2)
  })

  it('emits an extra highlight stroke when the opening is selected', () => {
    const plainRecorder = recordingContext()
    const selectedRecorder = recordingContext()

    drawOpening(plainRecorder.ctx, drawable('door-swing', { selected: false }), RENDER)
    drawOpening(selectedRecorder.ctx, drawable('door-swing', { selected: true }), RENDER)

    expect(countOp(selectedRecorder.ops, 'stroke')).toBeGreaterThan(
      countOp(plainRecorder.ops, 'stroke'),
    )
  })
})

// The wall break itself, in its own describe block so the main suite's arrow
// function stays within the per-function line budget.
describe('drawOpening wall break', () => {
  it('caps the break with a segment across the host thickness at each jamb', () => {
    const recorder = recordingContext()

    drawOpening(recorder.ctx, drawable('cased-opening'), RENDER)

    // The caps are the cut ink that closes the break, so they have to survive the
    // gap fill going away.
    expect(strokesCap(recorder.segments, jambCap(HINGE_JAMB_X_MM))).toBe(true)
    expect(strokesCap(recorder.segments, jambCap(OTHER_JAMB_X_MM))).toBe(true)
  })
})

// A separate describe block so this suite's arrow function stays within the
// per-function line budget; these cases pin the palette wiring the other block
// doesn't already cover (jamb-cap color, ink-hierarchy weight).
describe('drawOpening palette wiring', () => {
  it('keeps the jamb-cap ink at the cut weight, the heaviest role in the plan ink hierarchy', () => {
    const recorder = recordingContext()

    // A cased opening draws only the wall-break gap and jamb caps (no leaf, arc,
    // or head), so the final line width is the jamb-cap weight, undiluted by any
    // symbol stroke drawn afterward.
    drawOpening(recorder.ctx, drawable('cased-opening'), RENDER)

    expect(recorder.ctx.lineWidth).toBe(PLAN_INK_WIDTH.cut)
  })

  it('inks the jamb caps from the palette wall color and paints no fill behind them', () => {
    const recorder = recordingContext()
    // A dark-theme palette. The room fill is the color the retired gap fill used
    // to paint the footprint with, so it must not appear at all.
    const darkPalette = { ...DEFAULT_PLAN_PALETTE, wall: '#e8e2d4', roomFill: '#23344d' }

    drawOpening(recorder.ctx, drawable('cased-opening'), {
      viewport: VIEWPORT,
      palette: darkPalette,
    })

    expect(recorder.segments.map((segment) => segment.style)).toEqual(['#e8e2d4', '#e8e2d4'])
    expect(recorder.fills).toEqual([])
  })
})

// Motion strokes (the door leaf, its swing arc, and a curved head) read as
// drafting annotation, lighter than the cut plane the jamb caps share with the
// wall. A separate describe block keeps the suite's arrow functions within the
// per-function line budget.
describe('drawOpening symbol ink weight', () => {
  it('draws the door leaf and swing arc at the annotation weight, lighter than the cut plane', () => {
    const recorder = recordingContext()

    drawOpening(recorder.ctx, drawable('door-swing'), RENDER)

    expect(recorder.ctx.lineWidth).toBe(PLAN_INK_WIDTH.annotation)
  })

  it('draws a curved opening head at the annotation weight', () => {
    const recorder = recordingContext()

    drawOpening(recorder.ctx, drawable('window-fixed', { head: 'lancet' }), RENDER)

    expect(recorder.ctx.lineWidth).toBe(PLAN_INK_WIDTH.annotation)
  })

  it('emphasizes the selection highlight relative to the cut weight so a future retune keeps it heavier', () => {
    const recorder = recordingContext()

    drawOpening(recorder.ctx, drawable('door-swing', { selected: true }), RENDER)

    expect(recorder.ctx.lineWidth).toBe(PLAN_INK_WIDTH.cut + 1)
  })
})

describe('drawOpening curved head of a low window', () => {
  it('draws a pointed head no higher than the window, with the arcs of the 3D void', () => {
    const recorder = recordingContext()
    const node = { type: 'lancet-window', width: 900, height: 600, sillHeight: 1500 }

    drawOpening(recorder.ctx, drawable('window-fixed', { head: 'lancet', node }), RENDER)

    // A drop arch 900 wide and 600 high: each center 175 past the middle, radius 625.
    const centers = [1175, 825].map((x) => worldToScreen({ x, y: 0 }, VIEWPORT))
    expect(recorder.arcs).toHaveLength(2)
    recorder.arcs.forEach((arc, index) => {
      expect(arc.x).toBeCloseTo(centers[index]?.x ?? Number.NaN)
      expect(arc.y).toBeCloseTo(centers[index]?.y ?? Number.NaN)
      expect(arc.radius).toBeCloseTo(625 * VIEWPORT.scale)
    })
  })
})
