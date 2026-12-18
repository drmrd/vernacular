import { describe, expect, it } from 'vitest'
import {
  BUILTIN_ELEMENT_KINDS,
  planBoundsOf,
  roofFootprint,
  type PlanBounds,
  type Point,
} from '../../core'
import {
  largeRoof,
  roofNodeOf,
  sceneOfRoofs,
  smallRoof,
} from '../../core/scene/covered-roof-test-support'
import { planFitBounds } from './fit'
import { elementsInRect } from './marquee'
import { planHitTest, type PlanSelectables } from './plan-hit-test'

const TOLERANCE_MM = 50
const FOOTPRINT_CENTER: Point = { x: 3500, y: 2750 }
/** Encloses the footprint of the small roof, 1600 to 5400 across and 1100 to 4400 down. */
const AROUND_SMALL_ROOF: PlanBounds = { min: { x: 1500, y: 1000 }, max: { x: 5500, y: 4500 } }

const graph = sceneOfRoofs([largeRoof(), smallRoof()])
const selectables: PlanSelectables = {
  graph,
  kinds: BUILTIN_ELEMENT_KINDS,
  hiddenNodeIds: new Set<string>(),
}

describe('the plan with a roof that another roof covers', () => {
  it('answers a click over the covered roof without selecting it', () => {
    const hit = planHitTest(selectables, FOOTPRINT_CENTER, TOLERANCE_MM)

    expect(hit?.id).not.toBe(smallRoof().id)
  })

  it('fits the view to the roof that covers it', () => {
    const covering = roofNodeOf(graph, largeRoof().id)
    const lineEnds = covering.lines.flatMap((line) => [line.from, line.to])

    expect(planFitBounds(graph, BUILTIN_ELEMENT_KINDS)).toEqual(planBoundsOf(lineEnds))
  })

  it('fits the view to the footprint of a roof covered by a twin', () => {
    const twinGraph = sceneOfRoofs([largeRoof('first'), largeRoof('twin')])

    expect(planFitBounds(twinGraph, BUILTIN_ELEMENT_KINDS)).toEqual(
      planBoundsOf(roofFootprint(largeRoof())),
    )
  })

  it('selects the covered roof with a marquee that encloses its footprint', () => {
    const selected = elementsInRect(selectables, AROUND_SMALL_ROOF)

    expect(selected.map((element) => element.id)).toEqual([smallRoof().id])
  })
})
