import { describe, expect, it } from 'vitest'
import type { Point, Project } from '../model/types'
import { eavesAlone, joinedEavesOf } from './joined-roof-eaves-test-support'
import { bothOrders, buttJoint, turned } from './joined-roof-gutter-runs-test-support'
import { oneStory, roofOfCorners } from './joined-roof-samples-test-support'
import { expectEaveEnds, turnedBack } from './roof-eave-ends-test-support'
import type { RoofEaveEnd, RoofEaves } from './roof-eaves'

/** A roof with gables to the east and west and eaves to the south and north. */
function gableEndedRoof(id: string, southWest: Point, northEast: Point) {
  return roofOfCorners(id, [
    { point: southWest, kind: 'eave' },
    { point: { x: northEast.x, y: southWest.y }, kind: 'gable' },
    { point: northEast, kind: 'eave' },
    { point: { x: southWest.x, y: northEast.y }, kind: 'gable' },
  ])
}

const big = gableEndedRoof('roof-big', { x: 0, y: 0 }, { x: 10000, y: 8000 })
const small = gableEndedRoof('roof-small', { x: 5000, y: 2000 }, { x: 10000, y: 6000 })

describe('joinedRoofEaves a smaller gable roof that shares the east gable line of a bigger one', () => {
  it.each([0, 17])(
    'leaves no end of the smaller roof in front of the bigger gable, turned by %i degrees',
    (degrees) => {
      const project = oneStory([turned(big, degrees), turned(small, degrees)])

      const ends = joinedEavesOf(project, small.id).eaveEnds

      expect(joinedEavesOf(project, big.id).eaveEnds).toHaveLength(
        eavesAlone(project, big.id).eaveEnds.length,
      )
      expect(ends, JSON.stringify(ends)).toEqual([])
    },
  )
})

const EAST_RAKE_LINE_X_MM = 10300
const WEST_RAKE_LINE_OF_L_X_MM = -400
const EAST_RAKE_LINE_OF_L_X_MM = 10400

/** The open ends that lie wholly on the plan line at `x`, turned back by `degrees`. */
function endsOnLine({ eaveEnds }: RoofEaves, x: number, degrees: number): RoofEaveEnd[] {
  return turnedBack(eaveEnds, degrees).filter(({ corners }) =>
    corners.every((corner) => Math.abs(corner.x - x) < 1),
  )
}

/** The open ends of one eave box on the rake line at `x`, turned back by `degrees`. */
function edgeEndsOn(
  eaves: RoofEaves,
  { edgeId, x, degrees }: { edgeId: string; x: number; degrees: number },
): RoofEaveEnd[] {
  return endsOnLine(eaves, x, degrees).filter((end) => end.edgeId === edgeId && end.kind === 'end')
}

function expectOwnSouthEnd(
  project: Pick<Project, 'floors'>,
  roofId: string,
  { x, degrees }: { x: number; degrees: number },
): void {
  const south = { edgeId: 'south', x, degrees }
  const own = edgeEndsOn(eavesAlone(project, roofId), south)

  expect(own).toHaveLength(1)
  expectEaveEnds(edgeEndsOn(joinedEavesOf(project, roofId), south), own)
}

const sharingGable = gableEndedRoof('roof-sharing', { x: 5000, y: 0 }, { x: 10000, y: 4000 })

const SLIGHTLY_DIFFERENT_EAVES = [
  { eave: 'a shallower pitch', other: { ...sharingGable, pitch: 0.4 } },
  { eave: 'a plate 50 mm higher', other: { ...sharingGable, plateHeight: 2750 } },
].flatMap((variant) => [0, 17].map((degrees) => ({ ...variant, degrees })))

describe('joinedRoofEaves two gable roofs whose eave boxes end on one rake line at different heights', () => {
  it.each(SLIGHTLY_DIFFERENT_EAVES)(
    'keeps the south end of each, the other roof having $eave, turned by $degrees degrees',
    ({ other, degrees }) => {
      for (const project of bothOrders(turned(big, degrees), turned(other, degrees))) {
        expectOwnSouthEnd(project, big.id, { x: EAST_RAKE_LINE_X_MM, degrees })
        expectOwnSouthEnd(project, other.id, { x: EAST_RAKE_LINE_X_MM, degrees })
      }
    },
  )
})

/** Expects the roof to keep its two ends on the gable line at `x` and to have no other end. */
function expectOnlyEndsOnLine(
  project: Pick<Project, 'floors'>,
  { id }: { id: string },
  { x, degrees }: { x: number; degrees: number },
): void {
  const outer = endsOnLine(eavesAlone(project, id), x, degrees)

  expect(outer).toHaveLength(2)
  expectEaveEnds(turnedBack(joinedEavesOf(project, id).eaveEnds, degrees), outer)
}

describe('joinedRoofEaves two equal flush gable roofs that meet end to end', () => {
  it.each([0, 17])(
    'leaves no end at the joint and keeps those on the outer gables, turned by %i degrees',
    (degrees) => {
      const { left, right } = buttJoint('gable')

      for (const project of bothOrders(turned(left, degrees), turned(right, degrees))) {
        expectOnlyEndsOnLine(project, left, { x: 0, degrees })
        expectOnlyEndsOnLine(project, right, { x: 10000, degrees })
      }
    },
  )
})

/** A roof with eaves to the east and west, whose returns past its wall ends lie on x = 0. */
const under = roofOfCorners('roof-under', [
  { point: { x: 0, y: 0 }, kind: 'gable' },
  { point: { x: 4000, y: 0 }, kind: 'eave' },
  { point: { x: 4000, y: 2000 }, kind: 'gable' },
  { point: { x: 0, y: 2000 }, kind: 'eave' },
])

/** A taller, wider-eaved roof whose west rake line is x = 0, where its own eave ends face back. */
const over = {
  ...gableEndedRoof('roof-over', { x: 300, y: 0 }, { x: 4300, y: 2000 }),
  overhang: 800,
  plateHeight: 2900,
}

describe('joinedRoofEaves a roof whose returns another roof covers from a rake on their line', () => {
  it.each([0, 17])(
    'drops the returns although that roof has eave ends on their line, turned by %i degrees',
    (degrees) => {
      for (const project of bothOrders(turned(under, degrees), turned(over, degrees))) {
        const own = endsOnLine(eavesAlone(project, under.id), 0, degrees)
        const joined = endsOnLine(joinedEavesOf(project, under.id), 0, degrees)

        expect(own.map(({ kind }) => kind)).toEqual(['return', 'return'])
        expect(endsOnLine(eavesAlone(project, over.id), 0, degrees)).toHaveLength(2)
        expect(joined, JSON.stringify(joined)).toEqual([])
      }
    },
  )
})

/** The main roof of an L, its rakes as wide as its eaves. */
const mainOfL = { ...big, rakeOverhang: 400 }

/** The south arm of the L, its west eave wall flush with the west gable wall of the main roof. */
const flushWing = {
  ...roofOfCorners('roof-wing', [
    { point: { x: 0, y: -5000 }, kind: 'gable' },
    { point: { x: 4000, y: -5000 }, kind: 'eave' },
    { point: { x: 4000, y: 0 }, kind: 'gable' },
    { point: { x: 0, y: 0 }, kind: 'eave' },
  ]),
  rakeOverhang: 400,
}

const LOW_WINGS = [2620, 2700].flatMap((plateHeight) =>
  [0, 17].map((degrees) => ({ plateHeight, degrees })),
)

describe('joinedRoofEaves an L whose wing covers only the lower part of an eave end', () => {
  it.each(LOW_WINGS)(
    'keeps the main south end whole, the wing plate at $plateHeight mm, turned by $degrees degrees',
    ({ plateHeight, degrees }) => {
      const wing = { ...flushWing, plateHeight }

      for (const project of bothOrders(turned(mainOfL, degrees), turned(wing, degrees))) {
        expectOwnSouthEnd(project, mainOfL.id, { x: WEST_RAKE_LINE_OF_L_X_MM, degrees })
      }
    },
  )
})

const JOINT_X_MM = 5000

function expectOwnEndsAtJoint(
  project: Pick<Project, 'floors'>,
  roofId: string,
  degrees: number,
): void {
  const own = endsOnLine(eavesAlone(project, roofId), JOINT_X_MM, degrees)

  expect(own).toHaveLength(2)
  expectEaveEnds(endsOnLine(joinedEavesOf(project, roofId), JOINT_X_MM, degrees), own)
}

describe('joinedRoofEaves two flush gable roofs end to end with plates 50 mm apart', () => {
  it.each([0, 17])('keeps both ends of each at the joint, turned by %i degrees', (degrees) => {
    const { left, right } = buttJoint('gable')
    const higher = { ...right, plateHeight: 2750 }

    for (const project of bothOrders(turned(left, degrees), turned(higher, degrees))) {
      expectOwnEndsAtJoint(project, left.id, degrees)
      expectOwnEndsAtJoint(project, higher.id, degrees)
    }
  })
})

const RAKE_LINES_OF_L_X_MM = [WEST_RAKE_LINE_OF_L_X_MM, EAST_RAKE_LINE_OF_L_X_MM]

/** A roof across the south eave line of the main roof of the L, their gables on the same lines. */
const across = {
  ...gableEndedRoof('roof-across', { x: 0, y: -8000 }, { x: 10000, y: 0 }),
  rakeOverhang: 400,
}

const LOWER_ACROSS = [2650, 2550].flatMap((plateHeight) =>
  [0, 17].map((degrees) => ({ plateHeight, degrees })),
)

describe('joinedRoofEaves an eave end that another roof slopes across, against its top edge', () => {
  it.each(LOWER_ACROSS)(
    'keeps the end whole, the other plate at $plateHeight mm, turned by $degrees degrees',
    ({ plateHeight, degrees }) => {
      const lower = { ...across, plateHeight }

      for (const project of bothOrders(turned(mainOfL, degrees), turned(lower, degrees))) {
        const lowerEaves = joinedEavesOf(project, lower.id)

        for (const x of RAKE_LINES_OF_L_X_MM) {
          expectOwnSouthEnd(project, mainOfL.id, { x, degrees })
          expect(edgeEndsOn(lowerEaves, { edgeId: 'north', x, degrees })).toEqual([])
        }
      }
    },
  )

  it.each([0, 17])(
    'leaves neither roof an end there with the plates level, turned by %i degrees',
    (degrees) => {
      for (const project of bothOrders(turned(mainOfL, degrees), turned(across, degrees))) {
        const mainEaves = joinedEavesOf(project, mainOfL.id)
        const acrossEaves = joinedEavesOf(project, across.id)

        for (const x of RAKE_LINES_OF_L_X_MM) {
          expect(edgeEndsOn(mainEaves, { edgeId: 'south', x, degrees })).toEqual([])
          expect(edgeEndsOn(acrossEaves, { edgeId: 'north', x, degrees })).toEqual([])
        }
      }
    },
  )
})
