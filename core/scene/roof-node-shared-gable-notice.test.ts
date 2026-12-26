import { describe, expect, it } from 'vitest'
import type { Roof } from '../model/roof'
import type { Project } from '../model/types'
import { rectangleRoof } from '../roof/joined-gable-end-walls-test-support'
import { oneStory, placedOf, sampleFloor } from '../roof/joined-roof-samples-test-support'
import { placedRoofBodies } from '../roof/placed-roof-bodies'
import { othersOf } from '../roof/visible-roof-faces-test-support'
import { roofSceneNode } from './roof-scene-node'

const HIGH_PLATE_MM = 3300
/** Half a micrometer under the sample plate, so within the length tolerance of it. */
const NEARLY_EQUAL_PLATE_MM = 2699.9995
/** Low enough that the slopes of a roof on the ground floor still rise above an upper plate. */
const LOW_UPPER_ELEVATION_MM = 1000

/**
 * Gables to the west and the east. The west gable stands on x = 0 and faces west; at pitch 0.5 the
 * roof rises from the plate, 2700, at y = 0 and y = 8000 to 4700 at y = 4000.
 */
function longGable(): Roof {
  return rectangleRoof('long', { southWest: { x: 0, y: 0 }, northEast: { x: 6000, y: 8000 } }, [
    'eave',
    'gable',
    'eave',
    'gable',
  ])
}

/**
 * A second roof whose two gables stand on the lines of the long roof's gables, face the same ways,
 * and lie inside their spans. With the higher plate its surface runs 100 above the long roof.
 */
function shortGable(plateHeight?: number): Roof {
  const roof = rectangleRoof(
    'short',
    { southWest: { x: 0, y: 1000 }, northEast: { x: 6000, y: 7000 } },
    ['eave', 'gable', 'eave', 'gable'],
  )
  return plateHeight === undefined ? roof : { ...roof, plateHeight }
}

/** A roof on the same line whose gable faces east, away from the long roof. */
function facingGable(): Roof {
  const roof = rectangleRoof(
    'facing',
    { southWest: { x: -4000, y: 1000 }, northEast: { x: 0, y: 7000 } },
    ['eave', 'gable', 'eave', 'gable'],
  )
  return { ...roof, plateHeight: HIGH_PLATE_MM }
}

/**
 * A hip that straddles the line of the west gables and stays under the long roof, so the wall on
 * the line comes out of it. It has no gable.
 */
function lowHip(): Roof {
  return rectangleRoof(
    'low',
    { southWest: { x: -3000, y: 3000 }, northEast: { x: 2000, y: 5000 } },
    ['eave', 'eave', 'eave', 'eave'],
  )
}

/**
 * A roof whose slopes lie in the planes of the long roof's slopes. Its gables stand on either side of
 * the line of the long roof's west gable.
 */
function straddlingGable(): Roof {
  return rectangleRoof(
    'straddling',
    { southWest: { x: -3000, y: 0 }, northEast: { x: 3000, y: 8000 } },
    ['eave', 'gable', 'eave', 'gable'],
  )
}

/**
 * A shed in the long roof's south slope that crosses the line of the west gables along only part of
 * the short gable.
 */
function southShed(): Roof {
  return rectangleRoof('shed', { southWest: { x: -3000, y: 0 }, northEast: { x: 3000, y: 2000 } }, [
    'eave',
    'gable',
    'gable',
    'gable',
  ])
}

function edgesAboveAnotherRoof(project: Pick<Project, 'floors'>, roof: Roof): readonly string[] {
  const placed = placedOf(project, roof.id)
  const joined = { placed, others: othersOf(placedRoofBodies(project), placed) }
  const floor = project.floors.find(({ id }) => id === placed.floorId)!
  return roofSceneNode(roof, floor, joined).edgesAboveAnotherRoof
}

/** The listed edges of each roof, by roof id, on one floor that holds the roofs in order. */
function listedEdges(roofs: Roof[]): Record<string, readonly string[]> {
  const project = oneStory(roofs)
  return Object.fromEntries(roofs.map((roof) => [roof.id, edgesAboveAnotherRoof(project, roof)]))
}

describe('the roof notice for two gables that share a line and face one way', () => {
  it.each<[string, Roof[]]>([
    ['the higher plate, listed second', [longGable(), shortGable(HIGH_PLATE_MM)]],
    ['the higher plate, listed first', [shortGable(HIGH_PLATE_MM), longGable()]],
    ['an equal plate, listed second', [longGable(), shortGable()]],
    ['an equal plate, listed first', [shortGable(), longGable()]],
  ])('lists no edge of either roof, the shorter one with %s', (_case, roofs) => {
    expect(listedEdges(roofs)).toEqual({ long: [], short: [] })
  })

  it('lists the gable whose wall also comes out of a third roof, and not its neighbor', () => {
    const listed = listedEdges([longGable(), shortGable(HIGH_PLATE_MM), lowHip()])

    expect(listed.long).toEqual(['west'])
    expect(listed.short).toEqual([])
  })

  it('still lists a gable that comes out of a roof whose gable on that line faces the other way', () => {
    const listed = listedEdges([longGable(), facingGable()])

    expect(listed.facing).toEqual(['east'])
  })

  it('still lists the gables that rise out of a roof of another floor on the same lines', () => {
    const upper = shortGable()
    const project = {
      floors: [
        sampleFloor('ground', 0, { roofs: [longGable()] }),
        sampleFloor('upper', LOW_UPPER_ELEVATION_MM, { roofs: [upper] }),
      ],
    }

    expect([...edgesAboveAnotherRoof(project, upper)].sort()).toEqual(['east', 'west'])
  })

  it.each<[string, Roof[]]>([
    ['before', [straddlingGable(), longGable(), shortGable(HIGH_PLATE_MM)]],
    ['after', [longGable(), straddlingGable(), shortGable(HIGH_PLATE_MM)]],
  ])(
    'lists a gable on a slope shared with a roof that has no gable on its line, listed %s the roof that has one',
    (_order, roofs) => {
      expect(listedEdges(roofs).short).toEqual(['west'])
    },
  )

  it.each<[string, Roof[]]>([
    ['before', [southShed(), longGable(), shortGable(HIGH_PLATE_MM)]],
    ['after', [longGable(), southShed(), shortGable(HIGH_PLATE_MM)]],
  ])(
    'lists a gable that shares a slope along only part of its wall with a roof that has no gable on its line, listed %s the roof that has one',
    (_order, roofs) => {
      expect(listedEdges(roofs).short).toEqual(['west'])
    },
  )

  it('counts a slope a fraction of a millimeter lower as shared with the roof that has a gable on the line', () => {
    const nearlyLevel = { ...straddlingGable(), plateHeight: NEARLY_EQUAL_PLATE_MM }

    expect(listedEdges([nearlyLevel, longGable(), shortGable(HIGH_PLATE_MM)]).short).toEqual([
      'west',
    ])
  })
})
