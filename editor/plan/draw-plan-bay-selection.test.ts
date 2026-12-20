import { describe, expect, it } from 'vitest'
import { bayHouseWallNodes, frontWindowNode } from '../../core/bay/bay-scene-nodes-test-support'
import { drawPlan } from './draw-plan'
import { recordingContext } from './draw-plan-test-fixtures'
import { toDrawableOpenings } from './drawable-openings'
import { DEFAULT_PLAN_PALETTE } from './plan-palette'
import { createPlanWallGraphMemo } from './plan-wall-graph'
import { screenToWorld } from './viewport'

const VIEWPORT = { scale: 1, offset: { x: 1000, y: 7000 } }
const SELECTION = DEFAULT_PLAN_PALETTE.selection
const WALL_INK = DEFAULT_PLAN_PALETTE.wall
// Half of the 150 mm wall: the face lines of the south wall lie at y = 75 and y = -75.
const FACE_MM = 75
const TOLERANCE_MM = 0.01
const BAY_NODE_ID = 'bay:bay-1'
const FACET_IDS = [0, 1, 2].map((index) => `wall:bay:bay-1:facet:${index}`)
const WINDOW_ID = frontWindowNode().id

interface Selection {
  /** The ids of wall nodes selected on their own. */
  walls?: readonly string[]
  /** The ids of the scene nodes of the selected elements. */
  nodes?: readonly string[]
  /** Whether the window of the bay is selected on its own. */
  window?: boolean
}

/** What the plan of the house with the sample bay records with this selection, in plan millimeters. */
function recordedPlan({ walls = [], nodes = [], window = false }: Selection) {
  const recorder = recordingContext()
  drawPlan(recorder.ctx, {
    walls: bayHouseWallNodes(),
    openings: toDrawableOpenings([frontWindowNode()], new Set(window ? [WINDOW_ID] : [])),
    viewport: VIEWPORT,
    width: 10000,
    height: 8000,
    selectedIds: new Set(walls),
    selectedNodeIds: new Set(nodes),
    wallGraphFor: createPlanWallGraphMemo(),
  })
  const inPlan = ([x, y]: [number, number]) => screenToWorld({ x, y }, VIEWPORT)
  const segments = recorder.segments.map(({ from, to, style }) => ({
    style,
    from: inPlan(from),
    to: inPlan(to),
  }))
  const paths = recorder.paintedPaths.map(({ paint, style, rings }) =>
    JSON.stringify({ paint, style, rings: rings.map((ring) => ring.map(inPlan)) }),
  )
  return {
    segments,
    paths,
    drawing: [...recorder.segments.map((s) => JSON.stringify(s)), ...paths],
  }
}

/** The recorded things of `part` that `whole` does not have, which is nothing when `whole` holds all of `part`. */
function missingFrom(whole: string[], part: string[]): string[] {
  const held = new Set(whole)
  return part.filter((thing) => !held.has(thing))
}

function inSelection(plan: ReturnType<typeof recordedPlan>) {
  return plan.segments.filter(({ style }) => style === SELECTION)
}

describe('drawPlan with a bay selected', () => {
  it('paints nothing in the selection color while no bay and no wall is selected', () => {
    expect(inSelection(recordedPlan({}))).toEqual([])
  })

  it('paints the facets as it paints walls that are selected on their own', () => {
    const facetsAlone = recordedPlan({ walls: FACET_IDS })
    const bay = recordedPlan({ nodes: [BAY_NODE_ID] })

    expect(inSelection(facetsAlone).length).toBeGreaterThan(0)
    expect(missingFrom(bay.drawing, facetsAlone.drawing)).toEqual([])
  })

  it('paints the windows as it paints a window that is selected on its own', () => {
    const none = recordedPlan({})
    const windowAlone = recordedPlan({ window: true })
    const bay = recordedPlan({ nodes: [BAY_NODE_ID] })

    expect(missingFrom(none.drawing, windowAlone.drawing).length).toBeGreaterThan(0)
    expect(missingFrom(bay.drawing, missingFrom(none.drawing, windowAlone.drawing))).toEqual([])
  })

  it('paints the open stretch of the host wall in the selection color, across the width of the bay', () => {
    const bay = recordedPlan({ nodes: [BAY_NODE_ID] })

    // The stretch is 2800 to 5200, and only it lies along the faces of the south wall in that range:
    // the facets leave the wall at its two ends, and the front is 600 away.
    const along = inSelection(bay).filter(
      ({ from, to }) =>
        Math.abs(from.y) <= FACE_MM + TOLERANCE_MM &&
        Math.abs(to.y) <= FACE_MM + TOLERANCE_MM &&
        Math.min(from.x, to.x) <= 2900 &&
        Math.max(from.x, to.x) >= 5100,
    )
    expect(along.length).toBeGreaterThan(0)
  })

  it('leaves the pieces of the host wall on each side of the bay out of the selection', () => {
    const bay = recordedPlan({ nodes: [BAY_NODE_ID] })

    // A face line of a piece ends at the miter, a little inside the bay, so a piece is told by its middle.
    const aside = (side: 'west' | 'east') =>
      bay.segments.filter(({ from, to }) => {
        const middle = (from.x + to.x) / 2
        const onFace = Math.abs(from.y) <= FACE_MM + TOLERANCE_MM && from.y === to.y
        return onFace && (side === 'west' ? middle < 2700 : middle > 5300)
      })
    for (const side of ['west', 'east'] as const) {
      expect(aside(side).some(({ style }) => style === WALL_INK)).toBe(true)
      expect(aside(side).some(({ style }) => style === SELECTION)).toBe(false)
    }
  })
})
