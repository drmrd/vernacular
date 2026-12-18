import { describe, expect, it } from 'vitest'
import { createFloor } from '../model/factories'
import type { Point } from '../model/types'
import { roofFootprint } from '../roof/roof-body'
import { createRoof } from '../roof/create-roof'
import { HIP_KINDS, sampleRoof } from '../roof/roof-samples-test-support'
import { ROOF_HIT_PRIORITY, roofHit } from './roof-hit'
import { roofSceneNode } from './roof-scene-node'
import { planBoundsOf } from '../geometry/plan-bounds'
import {
  COVERED_ROOF_CASES,
  largeRoof,
  roofNodeOf,
  sceneOfRoofs,
  smallRoof,
} from './covered-roof-test-support'
import { around } from './scene-node-test-support'

const TOLERANCE = 50
const floor = createFloor('Ground', { id: 'f1', elevation: 0, defaultCeilingHeight: 2700 })
/** A 10 m by 6 m hip roof whose eave rectangle runs from -400 to 10400 and from -400 to 6400. */
const hipRoof = roofSceneNode(sampleRoof(HIP_KINDS), floor)

const SOUTH_EAVE_MIDPOINT: Point = { x: 5000, y: -400 }
const RIDGE_MIDPOINT: Point = { x: 5000, y: 3000 }
const SOUTH_PLANE_MIDDLE: Point = { x: 5000, y: 1000 }
const SQRT_HALF = Math.SQRT1_2

describe('roofHit', () => {
  it('bounds the roof with the box around every end of every line, the eave rectangle', () => {
    expect(roofHit.bounds(hipRoof)).toEqual({
      min: { x: -400, y: -400 },
      max: { x: 10400, y: 6400 },
    })
  })

  it('hits at distance 0 on the eave', () => {
    expect(roofHit.hitTest(hipRoof, SOUTH_EAVE_MIDPOINT, TOLERANCE)).toBe(0)
  })

  it('hits at the distance beside a hip, within the tolerance', () => {
    const offset = 30
    const besideHip = { x: 1500 - offset * SQRT_HALF, y: 1500 + offset * SQRT_HALF }

    expect(roofHit.hitTest(hipRoof, besideHip, TOLERANCE)).toBeCloseTo(offset, 6)
  })

  it('hits at the smaller distance where two lines are near', () => {
    const ridgeDistance = 10
    const nearTheRidgeEndAndTheHips = { x: 3000 + ridgeDistance, y: 3000 - ridgeDistance }

    expect(roofHit.hitTest(hipRoof, nearTheRidgeEndAndTheHips, TOLERANCE)).toBeCloseTo(
      ridgeDistance,
      6,
    )
  })

  it('misses in the middle of a roof plane, beyond the tolerance of every line', () => {
    expect(roofHit.hitTest(hipRoof, SOUTH_PLANE_MIDDLE, TOLERANCE)).toBeNull()
  })

  it('misses outside the eave, beyond the tolerance', () => {
    const outsideEave = { x: SOUTH_EAVE_MIDPOINT.x, y: SOUTH_EAVE_MIDPOINT.y - 200 }

    expect(roofHit.hitTest(hipRoof, outsideEave, TOLERANCE)).toBeNull()
  })

  it('crosses a rectangle that the ridge passes through', () => {
    expect(roofHit.crossesRect(hipRoof, around(RIDGE_MIDPOINT, 100))).toBe(true)
  })

  it('crosses a rectangle that the eave passes through', () => {
    expect(roofHit.crossesRect(hipRoof, around(SOUTH_EAVE_MIDPOINT, 100))).toBe(true)
  })

  it('does not cross a rectangle inside one plane that touches no line', () => {
    expect(roofHit.crossesRect(hipRoof, around(SOUTH_PLANE_MIDDLE, 100))).toBe(false)
  })

  it('has the roof hit priority', () => {
    expect(roofHit.hitPriority).toBe(ROOF_HIT_PRIORITY)
  })
})

describe('roofHit bounds of a roof that another roof covers', () => {
  it.each(COVERED_ROOF_CASES)(
    'bounds a covered roof with the box around its footprint: $name',
    ({ roofs, coveredRoofId }) => {
      const graph = sceneOfRoofs(roofs)
      const covered = roofNodeOf(graph, coveredRoofId)
      const roof = roofs.find((candidate) => candidate.id === coveredRoofId)
      if (roof === undefined) {
        throw new Error(`no roof ${coveredRoofId}`)
      }

      expect(covered.lines).toEqual([])
      expect(roofHit.bounds(covered)).toEqual(planBoundsOf(roofFootprint(roof)))
    },
  )

  it('bounds a roof that stays visible by its lines, as before', () => {
    const graph = sceneOfRoofs([largeRoof(), smallRoof()])
    const visible = roofNodeOf(graph, largeRoof().id)

    expect(roofHit.bounds(visible)).toEqual(
      planBoundsOf(visible.lines.flatMap((line) => [line.from, line.to])),
    )
  })

  it('bounds a roof that another roof partly covers by the box around its visible lines', () => {
    const partlyCovering = createRoof({
      id: 'partly-covering',
      edges: [
        { start: { x: 3000, y: -2000 } },
        { start: { x: 11000, y: -2000 } },
        { start: { x: 11000, y: 8000 } },
        { start: { x: 3000, y: 8000 } },
      ],
      pitch: 1.5,
      overhang: 400,
    })
    const roofs = [largeRoof(), partlyCovering]
    const partlyCovered = roofNodeOf(sceneOfRoofs(roofs), largeRoof().id)
    const visibleBox = planBoundsOf(partlyCovered.lines.flatMap((line) => [line.from, line.to]))

    expect(roofHit.bounds(partlyCovered)).toEqual(visibleBox)
    expect(visibleBox).not.toEqual(planBoundsOf(roofFootprint(largeRoof())))
  })
})
