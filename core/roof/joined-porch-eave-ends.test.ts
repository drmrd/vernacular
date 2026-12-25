import { describe, it } from 'vitest'
import type { Porch } from '../model/porch'
import { createPorch } from '../porch/create-porch'
import { turnedAboutOrigin } from '../porch/porch-inside-corner-samples-test-support'
import { oneStory } from './joined-roof-samples-test-support'
import { joinedRoofEaves } from './joined-roof-eaves'
import { placedRoofBodies } from './placed-roof-bodies'
import { expectEaveEnds, turnedBack } from './roof-eave-ends-test-support'
import { roofEaves, type RoofEaveEnd } from './roof-eaves'
import { othersOf } from './visible-roof-faces-test-support'

/**
 * An L porch with a shed roof: a front strip from (-100, 400) to (10100, 2400) and an arm that
 * runs north from its east end to y = 5400. The east side is one gable, so the two rectangles of
 * the roof both have the corner where it meets the front eave.
 */
function lPorch(): Porch {
  return createPorch({
    id: 'porch-l',
    edges: [
      { id: 'front', start: { x: -100, y: 400 }, kind: 'open' },
      { id: 'east', start: { x: 10100, y: 400 }, kind: 'open', roofEdge: 'gable' },
      { id: 'arm-end', start: { x: 10100, y: 5400 }, kind: 'open' },
      { id: 'arm-wall', start: { x: 8100, y: 5400 }, kind: 'attached' },
      { id: 'house-front', start: { x: 8100, y: 2400 }, kind: 'attached' },
      { id: 'west', start: { x: -100, y: 2400 }, kind: 'open' },
    ],
    deckDrop: 450,
    roof: { pitch: 0.25, overhang: 300 },
  })
}

/** Whether the face stands in the square of overhang past the corner (10100, 400). */
const isAtCorner = ({ corners }: RoofEaveEnd): boolean =>
  corners.every(({ x, y }) => x > 10099 && x < 10401 && y > 99 && y < 401)

/** The ends and returns at that corner of every body of the porch, turned back to stand straight. */
function facesAtCorner(degrees: number): RoofEaveEnd[] {
  const bodies = placedRoofBodies(oneStory([], [turnedAboutOrigin(lPorch(), degrees)]))
  const ends = bodies.flatMap(
    (placed) => joinedRoofEaves(placed, othersOf(bodies, placed), roofEaves(placed.body)).eaveEnds,
  )
  return turnedBack(ends, degrees).filter(isAtCorner)
}

/** A corner of the box: at the soffit, or on the roof surface at the eave line or plate line. */
const at = (x: number, y: number, height: number) => ({ x, y, height })
const SOFFIT_MM = 2425
const EAVE_LINE_SURFACE_MM = 2625
const PLATE_LINE_SURFACE_MM = 2700

describe('joinedRoofEaves where two roof bodies of one porch own the same eave box', () => {
  it.each([0, 15, 37])(
    'closes the rake corner with one end and one return when turned by %i degrees',
    (degrees) => {
      expectEaveEnds(facesAtCorner(degrees), [
        {
          edgeId: 'front',
          kind: 'end',
          corners: [
            at(10400, 100, SOFFIT_MM),
            at(10400, 400, SOFFIT_MM),
            at(10400, 400, PLATE_LINE_SURFACE_MM),
            at(10400, 100, EAVE_LINE_SURFACE_MM),
          ],
        },
        {
          edgeId: 'front',
          kind: 'return',
          corners: [
            at(10400, 400, SOFFIT_MM),
            at(10100, 400, SOFFIT_MM),
            at(10100, 400, PLATE_LINE_SURFACE_MM),
            at(10400, 400, PLATE_LINE_SURFACE_MM),
          ],
        },
      ])
    },
  )
})
