import { describe, expect, it } from 'vitest'
import { cornerTriples, joinedEavesOf } from './joined-roof-eaves-test-support'
import { roofOfCorners, underMain } from './joined-roof-samples-test-support'
import { roofBody } from './roof-body'
import { expectEaveEnds, type ExpectedEnd } from './roof-eave-ends-test-support'
import { roofEaves } from './roof-eaves'
import { GABLE_KINDS, sampleRoof } from './roof-samples-test-support'

const FLOOR = { defaultCeilingHeight: 2438 }
const SOFFIT_MM = 2300
const PLATE_LINE_SURFACE_MM = 2700
const EAVE_LINE_SURFACE_MM = 2500

/**
 * The open back of an eave box that runs north into a wall on the line `y`, 400 mm out from the
 * plate line at `plateX`: east of it for `outward` 1 and west of it for -1.
 */
function backAtWall(edgeId: string, { plateX, y }: { plateX: number; y: number }): ExpectedEnd {
  const outward = edgeId === 'east' ? 1 : -1
  const eaveX = plateX + outward * 400
  const under = [
    { x: eaveX, y, height: SOFFIT_MM },
    { x: plateX, y, height: SOFFIT_MM },
  ]
  const over = [
    { x: plateX, y, height: PLATE_LINE_SURFACE_MM },
    { x: eaveX, y, height: EAVE_LINE_SURFACE_MM },
  ]
  const corners = [...under, ...over]
  return { edgeId, kind: 'end', corners: outward === 1 ? corners : [...corners].reverse() }
}

describe('the ends of a boxed eave at a wall', () => {
  it('closes the back of each side eave of a lean-to on the line of the wall it ends against', () => {
    const leanTo = sampleRoof({ north: 'abutting' })

    const { eaveEnds } = roofEaves(roofBody(leanTo, FLOOR))

    expectEaveEnds(eaveEnds, [
      backAtWall('east', { plateX: 10000, y: 6000 }),
      backAtWall('west', { plateX: 0, y: 6000 }),
    ])
  })

  it('closes the overhang past the house corner at the back of a wing that is flush with it', () => {
    // The house roof is 10 m by 6 m and a story higher; the wing's east wall is in line with its.
    const wing = roofOfCorners('roof-wing', [
      { point: { x: 6000, y: 6000 }, kind: 'abutting' },
      { point: { x: 10000, y: 6000 }, kind: 'eave' },
      { point: { x: 10000, y: 10000 }, kind: 'gable' },
      { point: { x: 6000, y: 10000 }, kind: 'eave' },
    ])

    const joined = joinedEavesOf(underMain([wing]), 'roof-wing')

    const pastTheCorner = joined.eaveEnds.filter(
      (end) => end.edgeId === 'east' && end.corners.every((corner) => corner.y === 6000),
    )
    expectEaveEnds(pastTheCorner, [backAtWall('east', { plateX: 10000, y: 6000 })])
  })
})

/** Each end and return of the 10 m by 6 m gable roof, with its corners from their first. */
const GABLE_CORNERS_IN_ORDER = [
  'south end 10300,-400,2300 10300,0,2300 10300,0,2700 10300,-400,2500',
  'south return 10300,0,2300 10000,0,2300 10000,0,2700 10300,0,2700',
  'south end -300,-400,2500 -300,0,2700 -300,0,2300 -300,-400,2300',
  'south return -300,0,2700 0,0,2700 0,0,2300 -300,0,2300',
  'north end -300,6400,2300 -300,6000,2300 -300,6000,2700 -300,6400,2500',
  'north return -300,6000,2300 0,6000,2300 0,6000,2700 -300,6000,2700',
  'north end 10300,6400,2500 10300,6000,2700 10300,6000,2300 10300,6400,2300',
  'north return 10300,6000,2700 10000,6000,2700 10000,6000,2300 10300,6000,2300',
]

describe('the ends of a boxed eave at a gable', () => {
  it('keeps the corner that each end and return of a gable roof starts at', () => {
    const { eaveEnds } = roofEaves(roofBody(sampleRoof(GABLE_KINDS), FLOOR))

    const written = eaveEnds.map((end) => {
      const corners = cornerTriples(end).map((triple) => triple.join(','))
      return [end.edgeId, end.kind, ...corners].join(' ')
    })

    expect(written.sort()).toEqual([...GABLE_CORNERS_IN_ORDER].sort())
  })
})
