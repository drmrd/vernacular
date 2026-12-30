// Test-only data for the finish areas section suites.
import type { FinishRegion, FinishRegionPart, HeightRef, Point, WallFaceId } from '../../core'
import type { CeilingPlan } from '../paint/ceiling-plan'

const faceOf = (wallId: string): WallFaceId => ({ wallId, side: 'left' })

export const SOUTH = faceOf('south')
export const EAST = faceOf('east')
export const NORTH = faceOf('north')
export const WEST = faceOf('west')
/** A wall that is not in the list of walls of the scope. */
export const LOST = faceOf('gone')

const FACE_LENGTH_MM = 4000

export const WALLS = [
  { face: SOUTH, name: 'South wall', lengthMm: FACE_LENGTH_MM },
  { face: EAST, name: 'East wall', lengthMm: FACE_LENGTH_MM },
  { face: NORTH, name: 'North wall', lengthMm: FACE_LENGTH_MM },
  { face: WEST, name: 'West wall', lengthMm: FACE_LENGTH_MM },
]

const cornerAt = (x: number, y: number): Point => ({ x, y })
const SOUTH_WEST = cornerAt(0, 0)
const SOUTH_EAST = cornerAt(FACE_LENGTH_MM, 0)
const NORTH_EAST = cornerAt(FACE_LENGTH_MM, FACE_LENGTH_MM)
const NORTH_WEST = cornerAt(0, FACE_LENGTH_MM)
const CORNERS = [SOUTH_WEST, SOUTH_EAST, NORTH_EAST, NORTH_WEST]

/** The square ceiling over the four walls, each of which starts at the corner of its index. */
export const CEILING: CeilingPlan = {
  outline: CORNERS,
  holes: [],
  walls: WALLS.map((wall, index) => ({
    ...wall,
    from: CORNERS[index]!,
    to: CORNERS[(index + 1) % CORNERS.length]!,
  })),
}

export const FLOOR_LEVEL: HeightRef = { from: 'bottom', mm: 0 }
export const DADO_HEIGHT: HeightRef = { from: 'bottom', mm: 900 }

export function bandOf(changes: Partial<Extract<FinishRegionPart, { kind: 'band' }>> = {}) {
  const run = { kind: 'all' } as const
  return { kind: 'band' as const, run, bottom: FLOOR_LEVEL, top: DADO_HEIGHT, ...changes }
}

export function areaOf(id: string, name: string, part: FinishRegionPart = bandOf()) {
  const region: FinishRegion = {
    id,
    name,
    scope: { kind: 'room', roomRecordId: 'parlor' },
    parts: [part],
  }
  return { region, problems: [] }
}

export const DADO = areaOf('dado', 'Dado')
