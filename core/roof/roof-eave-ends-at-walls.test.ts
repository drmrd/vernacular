import { describe, expect, it } from 'vitest'
import { cornerTriples, joinedEavesOf } from './joined-roof-eaves-test-support'
import { roofOfCorners, underMain } from './joined-roof-samples-test-support'
import { roofBody } from './roof-body'
import { expectEaveEnds, type ExpectedEnd } from './roof-eave-ends-test-support'
import { roofEaves, type RoofEaveEnd } from './roof-eaves'
import { GABLE_KINDS, sampleRoof } from './roof-samples-test-support'

const FLOOR = { defaultCeilingHeight: 2438 }
const SOFFIT_MM = 2300
const PLATE_LINE_SURFACE_MM = 2700
const EAVE_LINE_SURFACE_MM = 2500

/** Where the back of an eave box is: on the line `y`, at the end of the plate line at `plateX`. */
interface BackOfBox {
  plateX: number
  y: number
  /** The side of the line `y` that the box lies on. The back faces the other way. */
  boxLies: 'south' | 'north'
}

/**
 * The open back of an eave box that stops on the line `y`, 400 mm out from the plate line at
 * `plateX`: east of it for the edge `east` and west of it for `west`.
 */
function backAtWall(edgeId: string, { plateX, y, boxLies }: BackOfBox): ExpectedEnd {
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
  // Wound from the eave line along the soffit, the face of an east eave looks north and that of a
  // west eave south. The back looks away from the box.
  const fromEaveLine = [...under, ...over]
  const looksNorthFromEaveLine = outward === 1
  const looksNorth = boxLies === 'south'
  return {
    edgeId,
    kind: 'end',
    corners: looksNorthFromEaveLine === looksNorth ? fromEaveLine : [...fromEaveLine].reverse(),
  }
}

/**
 * A wing north of the 10 m by 6 m house roof, a story lower, with its east wall on `eastWallX`
 * and so with its east eave line 400 mm east of that.
 */
function wingWithEastWallAt(eastWallX: number) {
  return roofOfCorners('roof-wing', [
    { point: { x: 6000, y: 6000 }, kind: 'abutting' },
    { point: { x: eastWallX, y: 6000 }, kind: 'eave' },
    { point: { x: eastWallX, y: 10000 }, kind: 'gable' },
    { point: { x: 6000, y: 10000 }, kind: 'eave' },
  ])
}

/** The faces at the back of the east eave of that wing, on the line of the house wall. */
function backsOfEastEave(eastWallX: number): RoofEaveEnd[] {
  const joined = joinedEavesOf(underMain([wingWithEastWallAt(eastWallX)]), 'roof-wing')
  return joined.eaveEnds.filter(
    (end) => end.edgeId === 'east' && end.corners.every((corner) => corner.y === 6000),
  )
}

describe('the ends of a boxed eave at a wall', () => {
  it('closes the back of each side eave of a lean-to on the line of the wall it ends against', () => {
    const leanTo = sampleRoof({ north: 'abutting' })

    const { eaveEnds } = roofEaves(roofBody(leanTo, FLOOR))

    expectEaveEnds(eaveEnds, [
      backAtWall('east', { plateX: 10000, y: 6000, boxLies: 'south' }),
      backAtWall('west', { plateX: 0, y: 6000, boxLies: 'south' }),
    ])
  })

  it('closes the overhang past the house corner at the back of a wing that is flush with it', () => {
    // The wing lies north of the house, so the back of its east eave faces south, past the corner.
    expectEaveEnds(backsOfEastEave(10000), [
      backAtWall('east', { plateX: 10000, y: 6000, boxLies: 'north' }),
    ])
  })

  it('closes only the part past the house corner of the back of a wing set in from it', () => {
    // The wing wall is 300 mm in from the house corner, so the eave box, 400 mm wide, reaches
    // 100 mm past it. There the roof surface has come down from 2700 to 2550.
    expectEaveEnds(backsOfEastEave(9700), [
      {
        edgeId: 'east',
        kind: 'end',
        corners: [
          { x: 10000, y: 6000, height: SOFFIT_MM },
          { x: 10100, y: 6000, height: SOFFIT_MM },
          { x: 10100, y: 6000, height: EAVE_LINE_SURFACE_MM },
          { x: 10000, y: 6000, height: 2550 },
        ],
      },
    ])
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
