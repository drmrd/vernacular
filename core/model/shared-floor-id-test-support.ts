// A plan file edited by hand: the block of the ground floor was copied to make an upper story, and
// its name, elevation, and walls were changed, but the floor id was left as it was.

import { createEmptyProject, createFloor, createWall } from './factories'
import type { Floor, Project } from './types'

export const SHARED_FLOOR_ID = 'floor-ground'

const UPPER_ELEVATION_MM = 3000
const GROUND_LENGTH_MM = 4000
const UPPER_LENGTH_MM = 2500

/** A wall along the x axis. Both stories give it one id, which floors of their own may share. */
function frontWall(length: number) {
  return createWall({ x: 0, y: 0 }, { x: length, y: 0 }, { id: 'wall-front' })
}

export function groundStory(): Floor {
  return createFloor('Ground floor', {
    id: SHARED_FLOOR_ID,
    walls: [frontWall(GROUND_LENGTH_MM)],
  })
}

export function upperStory(name = 'Upper floor'): Floor {
  return createFloor(name, {
    id: SHARED_FLOOR_ID,
    elevation: UPPER_ELEVATION_MM,
    walls: [frontWall(UPPER_LENGTH_MM)],
  })
}

export function projectWithFloors(...floors: Floor[]): Project {
  const project = createEmptyProject({
    name: 'Test house',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  project.floors = floors
  return project
}

/** The bytes of the file as a text editor leaves them. */
export function planFileBytes(project: Project): Uint8Array {
  return new TextEncoder().encode(JSON.stringify(project))
}
