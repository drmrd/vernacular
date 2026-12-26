import { describe, expect, it } from 'vitest'
import type { Porch } from '../model/porch'
import { createPorch } from '../porch/create-porch'
import { turnedAboutOrigin } from '../porch/porch-inside-corner-samples-test-support'
import { oneStory } from './joined-roof-samples-test-support'
import { joinedRoofEaves } from './joined-roof-eaves'
import { placedRoofBodies } from './placed-roof-bodies'
import { expectEaveEnds, turnedBack } from './roof-eave-ends-test-support'
import { roofEaves, type RoofEaveEnd } from './roof-eaves'
import { othersOf } from './visible-roof-faces-test-support'

interface LPorchShape {
  /** The kind of the two edges inside the L, `arm-wall` and `house-front`. */
  inner?: 'attached' | 'open'
  pitch?: number
  overhang?: number
}

/**
 * An L porch with a shed roof: a front strip from (-100, 400) to (10100, 2400) and an arm that
 * runs north from its east end to y = 5400. The east side is one gable, so the two rectangles of
 * the roof both have the corner where it meets the front eave.
 */
function lPorch({ inner = 'attached', pitch = 0.25, overhang = 300 }: LPorchShape = {}): Porch {
  return createPorch({
    id: 'porch-l',
    edges: [
      { id: 'front', start: { x: -100, y: 400 }, kind: 'open' },
      { id: 'east', start: { x: 10100, y: 400 }, kind: 'open', roofEdge: 'gable' },
      { id: 'arm-end', start: { x: 10100, y: 5400 }, kind: 'open' },
      { id: 'arm-wall', start: { x: 8100, y: 5400 }, kind: inner },
      { id: 'house-front', start: { x: 8100, y: 2400 }, kind: inner },
      { id: 'west', start: { x: -100, y: 2400 }, kind: 'open' },
    ],
    deckDrop: 450,
    roof: { pitch, overhang },
  })
}

/** Whether the face stands in the square of overhang past the corner (10100, 400). */
const isAtCorner = ({ corners }: RoofEaveEnd): boolean =>
  corners.every(({ x, y }) => x > 10099 && x < 10401 && y > 99 && y < 401)

/** The ends and returns of every body of the porch, turned back to stand straight. */
function facesOf(porch: Porch, degrees: number): RoofEaveEnd[] {
  const bodies = placedRoofBodies(oneStory([], [turnedAboutOrigin(porch, degrees)]))
  const ends = bodies.flatMap(
    (placed) => joinedRoofEaves(placed, othersOf(bodies, placed), roofEaves(placed.body)).eaveEnds,
  )
  return turnedBack(ends, degrees)
}

/** The ends, not the returns, that stand wholly on the line x = `x`. */
const endsOnLine = (faces: readonly RoofEaveEnd[], x: number): RoofEaveEnd[] =>
  faces.filter(
    ({ kind, corners }) => kind === 'end' && corners.every((corner) => Math.abs(corner.x - x) < 1),
  )

/** A corner of the box: at the soffit, or on the roof surface at the eave line or plate line. */
const at = (x: number, y: number, height: number) => ({ x, y, height })
const SOFFIT_MM = 2425
const EAVE_LINE_SURFACE_MM = 2625
const PLATE_LINE_SURFACE_MM = 2700

describe('joinedRoofEaves where two roof bodies of one porch own the same eave box', () => {
  it.each([0, 15, 37])(
    'closes the rake corner with one end and one return when turned by %i degrees',
    (degrees) => {
      expectEaveEnds(facesOf(lPorch(), degrees).filter(isAtCorner), [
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

describe('joinedRoofEaves where one body of a porch has taken the eave box of another', () => {
  it.each([0, 17])(
    'leaves no end of the front strip hanging under the rake of the arm, turned by %i degrees',
    (degrees) => {
      const faces = facesOf(lPorch({ inner: 'open' }), degrees)

      const hanging = endsOnLine(faces, 10400).filter(({ corners }) =>
        corners.every(({ y }) => y > 2399 && y < 2701),
      )
      expect(faces.filter(isAtCorner)).toHaveLength(2)
      expect(hanging, JSON.stringify(hanging)).toEqual([])
    },
  )

  it.each([0, 37])(
    'leaves no strip of an end inside the shared box of a steep porch, turned by %i degrees',
    (degrees) => {
      const faces = facesOf(lPorch({ pitch: 1, overhang: 600 }), degrees)

      const strips = endsOnLine(faces, 8100).filter(({ edgeId }) => edgeId === 'front')
      expect(endsOnLine(faces, 10700)).not.toEqual([])
      expect(strips, JSON.stringify(strips)).toEqual([])
    },
  )
})
