import { describe, expect, it } from 'vitest'
import { JOIN_DISTANCE_MM } from '../geometry/tolerance'
import { createWall } from '../model/factories'
import type { PorchEdge } from '../model/porch'
import type { Wall } from '../model/types'
import { withAttachedEdges } from './porch-attachment'

const THICKNESS_MM = 230
const HALF_THICKNESS_MM = THICKNESS_MM / 2
const WALL_LENGTH_MM = 6000
const PORCH_WIDTH_MM = 4000
const PORCH_DEPTH_MM = 2000
const FIVE_MM = 5
// The built-in platform-framed assembly: 13 + 89 + 13 mm, which differs from THICKNESS_MM.
const PROFILE_ID = 'platform-framed-drywall'
const PROFILE_TOTAL_THICKNESS_MM = 115

type EdgeInput = Pick<PorchEdge, 'id' | 'start' | 'roofEdge'>

// Plan y points up, so the north edge of a rectangle is its top edge. A face line of a wall is
// a line parallel to its center line, half the thickness away on either side, and both count.
const EAST_WEST_WALL = wall('house', { x: 0, y: 0 }, { x: WALL_LENGTH_MM, y: 0 })

function wall(id: string, start: Wall['start'], end: Wall['end']): Wall {
  return createWall(start, end, { id, thickness: THICKNESS_MM })
}

/** The four edges of a rectangle, counterclockwise from the south edge. */
interface Bounds {
  west: number
  south: number
  east: number
  north: number
}

function rectangle({ west, south, east, north }: Bounds): EdgeInput[] {
  return [
    { id: 'south', start: { x: west, y: south } },
    { id: 'east', start: { x: east, y: south } },
    { id: 'north', start: { x: east, y: north } },
    { id: 'west', start: { x: west, y: north } },
  ]
}

function kindsById(edges: readonly PorchEdge[]): Record<string, PorchEdge['kind']> {
  return Object.fromEntries(edges.map((edge) => [edge.id, edge.kind]))
}

/** A porch south of the wall whose north edge sits `northY` millimeters from the center line. */
function porchSouthOfWall(northY: number, west = 1000, east = west + PORCH_WIDTH_MM): EdgeInput[] {
  return rectangle({ west, south: northY - PORCH_DEPTH_MM, east, north: northY })
}

describe('withAttachedEdges', () => {
  it('attaches the edge on the face line of a wall and leaves the other edges open', () => {
    const edges = withAttachedEdges(porchSouthOfWall(-HALF_THICKNESS_MM), [EAST_WEST_WALL])

    expect(kindsById(edges)).toEqual({
      south: 'open',
      east: 'open',
      north: 'attached',
      west: 'open',
    })
  })

  it('attaches an edge on the face line on the other side of the wall', () => {
    const edges = withAttachedEdges(
      rectangle({
        west: 1000,
        south: HALF_THICKNESS_MM,
        east: 5000,
        north: HALF_THICKNESS_MM + PORCH_DEPTH_MM,
      }),
      [EAST_WEST_WALL],
    )

    expect(kindsById(edges)).toEqual({
      south: 'attached',
      east: 'open',
      north: 'open',
      west: 'open',
    })
  })

  it('attaches an edge that is within the join distance of the face line', () => {
    const edges = withAttachedEdges(porchSouthOfWall(-HALF_THICKNESS_MM + JOIN_DISTANCE_MM / 2), [
      EAST_WEST_WALL,
    ])

    expect(kindsById(edges).north).toBe('attached')
  })

  it('leaves an edge open when it is 5 mm from the face line', () => {
    const edges = withAttachedEdges(porchSouthOfWall(-HALF_THICKNESS_MM + FIVE_MM), [
      EAST_WEST_WALL,
    ])

    expect(kindsById(edges).north).toBe('open')
  })

  it('leaves an edge on the face line open when it does not overlap the wall along its length', () => {
    const beyondTheWallEnd = WALL_LENGTH_MM + 1000
    const edges = withAttachedEdges(porchSouthOfWall(-HALF_THICKNESS_MM, beyondTheWallEnd), [
      EAST_WEST_WALL,
    ])

    expect(kindsById(edges).north).toBe('open')
  })

  it('attaches an edge on the face line that overlaps the wall for part of its length', () => {
    const edges = withAttachedEdges(porchSouthOfWall(-HALF_THICKNESS_MM, WALL_LENGTH_MM - 1000), [
      EAST_WEST_WALL,
    ])

    expect(kindsById(edges).north).toBe('attached')
  })

  it('leaves an edge on the center line of the wall open', () => {
    const edges = withAttachedEdges(porchSouthOfWall(0), [EAST_WEST_WALL])

    expect(Object.values(kindsById(edges))).toEqual(['open', 'open', 'open', 'open'])
  })

  it('attaches two edges of a rectangle in an inside corner of two walls', () => {
    const northSouthWall = wall('side', { x: 0, y: 0 }, { x: 0, y: WALL_LENGTH_MM })
    const edges = withAttachedEdges(
      rectangle({
        west: HALF_THICKNESS_MM,
        south: HALF_THICKNESS_MM,
        east: HALF_THICKNESS_MM + PORCH_WIDTH_MM,
        north: HALF_THICKNESS_MM + PORCH_DEPTH_MM,
      }),
      [EAST_WEST_WALL, northSouthWall],
    )

    expect(kindsById(edges)).toEqual({
      south: 'attached',
      east: 'open',
      north: 'open',
      west: 'attached',
    })
  })

  it('measures the face line from the construction profile thickness rather than the thickness field', () => {
    const profiledWall: Wall = { ...EAST_WEST_WALL, constructionProfile: PROFILE_ID }
    const profileFaceY = -PROFILE_TOTAL_THICKNESS_MM / 2

    const onProfileFace = withAttachedEdges(porchSouthOfWall(profileFaceY), [profiledWall])
    const onFieldFace = withAttachedEdges(porchSouthOfWall(-HALF_THICKNESS_MM), [profiledWall])

    expect(kindsById(onProfileFace).north).toBe('attached')
    expect(kindsById(onFieldFace).north).toBe('open')
  })

  it('leaves every edge open when the floor has no wall', () => {
    const edges = withAttachedEdges(porchSouthOfWall(-HALF_THICKNESS_MM), [])

    expect(Object.values(kindsById(edges))).toEqual(['open', 'open', 'open', 'open'])
  })

  it('passes ids, starts, and roof edge kinds through unchanged', () => {
    const input: EdgeInput[] = [
      { id: 'a', start: { x: 1000, y: -2115 }, roofEdge: 'gable' },
      { id: 'b', start: { x: 5000, y: -2115 } },
      { id: 'c', start: { x: 5000, y: -115 }, roofEdge: 'eave' },
      { id: 'd', start: { x: 1000, y: -115 }, roofEdge: 'abutting' },
    ]

    const edges = withAttachedEdges(input, [EAST_WEST_WALL])

    expect(edges.map(({ id, start, roofEdge }) => ({ id, start, roofEdge }))).toEqual(input)
  })
})
