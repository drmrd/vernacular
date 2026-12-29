// Test-only data for the finish areas section suites.
import type { FinishRegion, FinishRegionPart, HeightRef, WallFaceId } from '../../core'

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
