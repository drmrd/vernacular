import { describe, expect, it } from 'vitest'
import type { PlanPrimitive, PlanStyle } from '../elements/plan-primitive'
import type { Point } from '../model/types'
import { createFloor } from '../model/factories'
import { planArea } from '../roof/roof-samples-test-support'
import { mansardDeckRoof, mansardRoof } from '../roof/two-plane-roof-samples-test-support'
import { roofPlanPrimitives } from './roof-plan-primitives'
import { roofSceneNode, type RoofSceneNode } from './roof-scene-node'

const HOST = 'f1'
const UPPER = 'f2'
const BREAK_LINE_COUNT = 4
const DECK_MM2 = 48_000_000
const LIGHT_HIDDEN: PlanStyle = { stroke: 'lightHiddenLine', dash: 'hidden' }
const AREA_TOLERANCE_DIGITS = 0

const floor = createFloor('Ground', { id: HOST, elevation: 0, defaultCeilingHeight: 2700 })
const deckedNode = roofSceneNode(mansardDeckRoof(), floor)
const plainNode = roofSceneNode(mansardRoof(), floor)

function breakLinesOf(node: RoofSceneNode) {
  return node.lines.filter((line) => line.kind === 'break')
}

function key(point: Point): string {
  return `${Math.round(point.x)},${Math.round(point.y)}`
}

/** The corners of the loop that the lines make, walked from the end of one to the start of the next. */
function loopOf(lines: readonly { from: Point; to: Point }[]): Point[] {
  const byStart = new Map(lines.map((line) => [key(line.from), line]))
  const corners: Point[] = []
  let current = lines[0]
  while (current !== undefined && corners.length <= lines.length) {
    corners.push({ x: current.from.x, y: current.from.y })
    current = byStart.get(key(current.to))
    if (current === lines[0]) break
  }
  return corners
}

describe('the plan of a decked mansard', () => {
  it('draws a break line on the host floor for each side of the deck, dashed and lighter like a hip', () => {
    const primitives = roofPlanPrimitives(deckedNode, { floorId: HOST })

    const breakPrimitives = breakLinesOf(deckedNode).map((line) =>
      primitives.find(
        (primitive) =>
          primitive.points.length === 2 &&
          key(primitive.points[0] as Point) === key(line.from) &&
          key(primitive.points[1] as Point) === key(line.to),
      ),
    )
    expect(breakPrimitives).toHaveLength(BREAK_LINE_COUNT)
    for (const primitive of breakPrimitives as PlanPrimitive[]) {
      expect(primitive).toBeDefined()
      expect(primitive.style).toEqual(LIGHT_HIDDEN)
    }
  })

  it('has break lines that close into the outline of the deck, 8000 by 6000 mm', () => {
    const outline = loopOf(breakLinesOf(deckedNode))

    expect(outline).toHaveLength(BREAK_LINE_COUNT)
    expect(planArea(outline)).toBeCloseTo(DECK_MM2, AREA_TOLERANCE_DIGITS)
  })

  it('has the same break lines as a mansard with an upper slope, where the deck is replaced by upper planes', () => {
    expect(breakLinesOf(plainNode)).toHaveLength(BREAK_LINE_COUNT)
    expect(breakLinesOf(deckedNode).map((line) => [key(line.from), key(line.to)])).toEqual(
      breakLinesOf(plainNode).map((line) => [key(line.from), key(line.to)]),
    )
  })

  it('fills the deck as one polygon the size of the deck when seen from the floor above', () => {
    const fromAbove = { ...deckedNode, floorAboveId: UPPER }

    const primitives = roofPlanPrimitives(fromAbove, { floorId: UPPER })

    const polygons = primitives.filter((primitive) => primitive.shape === 'polygon')
    const deckPieces = polygons.filter(
      (primitive) => Math.abs(planArea(primitive.points) - DECK_MM2) < 1,
    )
    expect(deckPieces).toHaveLength(1)
    const filledArea = polygons.reduce((sum, primitive) => sum + planArea(primitive.points), 0)
    expect(filledArea).toBeGreaterThan(DECK_MM2)
  })
})
