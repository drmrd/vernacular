import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { addRoofs } from '../commands/handlers/roof-commands'
import {
  GROUND_FLOOR_ID,
  projectWithRoofs,
  roofDispatcher,
} from '../commands/handlers/roof-commands-test-support'
import { SUPPORTED_EXTENT_MM } from '../geometry/tolerance'
import { roofSurfaceHeightAt } from '../index'
import type { Roof } from '../model/roof'
import type { Point } from '../model/types'
import { coverStoryRoofs, type RoofStartingValues } from './cover-story'
import { deriveJoinedRoofGeometry } from './joined-roof-geometry'
import {
  between,
  hasLine,
  LENGTH_DIGITS,
  ofKind,
  planLength,
} from './joined-roof-lines-test-support'
import { oneStory, placedOf } from './joined-roof-samples-test-support'
import { placedRoofBodies } from './placed-roof-bodies'
import { acceptedRoof } from './roof-rules'
import { isSameLineSet, SAMPLE_OVERHANG_MM, SAMPLE_PITCH } from './roof-samples-test-support'
import { othersOf } from './visible-roof-faces-test-support'

const VALUES: RoofStartingValues = { pitch: SAMPLE_PITCH, overhang: SAMPLE_OVERHANG_MM }
const COVER_SEED = 2026121404
const RANDOM_POINT_RUNS = 100
const VALLEY_PLAN_LENGTH_MM = 3394.113

const LENGTH_ROOM_EAST = 10000
const LENGTH_ROOM_NORTH = 6000
const WING_ROOM_EAST = 4000
const WING_ROOM_NORTH = 10000

function rectangle(southWest: Point, northEast: Point): Point[] {
  return [
    southWest,
    { x: northEast.x, y: southWest.y },
    northEast,
    { x: southWest.x, y: northEast.y },
  ]
}

const LENGTH_ROOM = rectangle({ x: 0, y: 0 }, { x: LENGTH_ROOM_EAST, y: LENGTH_ROOM_NORTH })
const WING_ROOM = rectangle(
  { x: 0, y: LENGTH_ROOM_NORTH },
  { x: WING_ROOM_EAST, y: WING_ROOM_NORTH },
)
const L_ROOMS = [WING_ROOM, LENGTH_ROOM]

function coveringRoofs(): [Roof, Roof] {
  const roofs = coverStoryRoofs(L_ROOMS, VALUES)
  expect(roofs).toHaveLength(2)
  return roofs as [Roof, Roof]
}

describe('coverStoryRoofs over a right-angle story', () => {
  it('gives the larger body first, every edge an eave, accepted by the roof rules', () => {
    const [larger, smaller] = coveringRoofs()

    expect(larger.id).not.toBe(smaller.id)
    for (const roof of [larger, smaller]) {
      expect(roof.outline.map((edge) => edge.kind)).toEqual(['eave', 'eave', 'eave', 'eave'])
      expect('plateHeight' in roof).toBe(false)
      expect(roof.pitch).toBe(SAMPLE_PITCH)
      expect(roof.overhang).toBe(SAMPLE_OVERHANG_MM)
      expect(acceptedRoof(roof)).toEqual(roof)
    }
    expect(larger.outline.map((edge) => edge.start)).toEqual(LENGTH_ROOM)
    expect(smaller.outline.map((edge) => edge.start)).toEqual(
      rectangle({ x: 0, y: 0 }, { x: WING_ROOM_EAST, y: WING_ROOM_NORTH }),
    )
  })

  it('joins into one valley, the ridge of each body, and no line on the shared west plane', () => {
    const [larger, smaller] = coveringRoofs()
    const project = oneStory([larger, smaller])
    const placedLarger = placedOf(project, larger.id)
    const placedSmaller = placedOf(project, smaller.id)
    const bodies = placedRoofBodies(project)
    const largerLines = deriveJoinedRoofGeometry(placedLarger, othersOf(bodies, placedLarger)).lines
    const smallerLines = deriveJoinedRoofGeometry(
      placedSmaller,
      othersOf(bodies, placedSmaller),
    ).lines

    const valleys = ofKind(largerLines, 'valley')
    expect(isSameLineSet(valleys, [between([4400, 6400, 2500], [2000, 4000, 3700])])).toBe(true)
    expect(valleys).toHaveLength(1)
    expect(planLength(valleys[0] as (typeof valleys)[number])).toBeCloseTo(
      VALLEY_PLAN_LENGTH_MM,
      LENGTH_DIGITS,
    )
    expect(
      isSameLineSet(ofKind(largerLines, 'ridge'), [
        between([3000, 3000, 4200], [7000, 3000, 4200]),
      ]),
    ).toBe(true)
    expect(
      isSameLineSet(ofKind(smallerLines, 'ridge'), [
        between([2000, 4000, 3700], [2000, 8000, 3700]),
      ]),
    ).toBe(true)
    expect(ofKind(smallerLines, 'valley')).toEqual([])
    expect(hasLine(largerLines, between([2000, 4000, 3700], [0, 6000, 2700]))).toBe(false)
  })

  it('has a roof surface at every room corner and at random points in the rooms', () => {
    const project = oneStory(coveringRoofs())
    const corners = L_ROOMS.flat()
    for (const corner of corners) {
      expect(roofSurfaceHeightAt(project, corner), `${corner.x}, ${corner.y}`).toBeDefined()
    }
    const pointInRoom = fc
      .tuple(
        fc.constantFrom(...L_ROOMS),
        fc.double({ min: 0, max: 1, noNaN: true }),
        fc.double({ min: 0, max: 1, noNaN: true }),
      )
      .map(([room, across, along]): Point => {
        const [southWest, , northEast] = room as [Point, Point, Point]
        return {
          x: southWest.x + across * (northEast.x - southWest.x),
          y: southWest.y + along * (northEast.y - southWest.y),
        }
      })

    fc.assert(
      fc.property(pointInRoom, (point) => roofSurfaceHeightAt(project, point) !== undefined),
      { numRuns: RANDOM_POINT_RUNS, seed: COVER_SEED },
    )
  })

  it('gives no roof for a rectangle with a canted bay', () => {
    const bay: Point[] = [
      { x: 3000, y: 0 },
      { x: 4000, y: -1000 },
      { x: 6000, y: -1000 },
      { x: 7000, y: 0 },
    ]

    expect(coverStoryRoofs([LENGTH_ROOM, bay], VALUES)).toEqual([])
  })

  it('gives no roof for a right-angle story beyond the supported extent', () => {
    const farWing = rectangle(
      { x: 0, y: LENGTH_ROOM_NORTH },
      { x: WING_ROOM_EAST, y: SUPPORTED_EXTENT_MM + 1000 },
    )

    expect(coverStoryRoofs([LENGTH_ROOM, farWing], VALUES)).toEqual([])
  })

  it('gives roofs that one add roofs command puts on the floor and one undo takes away', () => {
    const project = projectWithRoofs()
    const dispatcher = roofDispatcher(project)
    const roofs = coveringRoofs()

    dispatcher.dispatch(addRoofs(GROUND_FLOOR_ID, roofs))
    expect(project.floors[0]?.roofs).toEqual(roofs)

    dispatcher.undo()
    expect('roofs' in (project.floors[0] ?? {})).toBe(false)
  })
})
