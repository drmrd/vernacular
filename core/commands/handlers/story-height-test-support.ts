// Invented plans for the tests of the story height command.

import { createEmptyProject, createFloor } from '../../model/factories'
import type { Floor, Project } from '../../model/types'

const SUB_CELLAR_ELEVATION_MM = -5376
const CELLAR_ELEVATION_MM = -2688
const UPPER_ELEVATION_MM = 2688
const ATTIC_ELEVATION_MM = 5376
const LOW_ELEVATION_MM = 2400
const CEILING_HEIGHT_MM = 2438

export function floorAt(id: string, elevation: number): Floor {
  return createFloor(id, { id, elevation, defaultCeilingHeight: CEILING_HEIGHT_MM })
}

export const SUB_CELLAR = floorAt('sub-cellar', SUB_CELLAR_ELEVATION_MM)
export const CELLAR = floorAt('cellar', CELLAR_ELEVATION_MM)
export const CELLAR_WING = floorAt('cellar-wing', CELLAR_ELEVATION_MM)
export const GROUND = floorAt('ground', 0)
export const ANNEX = floorAt('annex', 0)
export const UPPER = floorAt('upper', UPPER_ELEVATION_MM)
export const WING = floorAt('wing', UPPER_ELEVATION_MM)
export const ATTIC = floorAt('attic', ATTIC_ELEVATION_MM)

export const TWO_STORIES = [GROUND, UPPER]
export const THREE_STORIES = [GROUND, UPPER, ATTIC]
/** Two level floors that a stored file holds 88 mm too low for the ceiling below them. */
export const LOW_HOUSE = [
  GROUND,
  floorAt('upper', LOW_ELEVATION_MM),
  floorAt('wing', LOW_ELEVATION_MM),
]

export function planOf(floors: readonly Floor[]): Project {
  const project = createEmptyProject({
    name: 'Sample plan',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  project.floors = structuredClone([...floors])
  return project
}

export const elevationsOf = ({ floors }: Project) =>
  floors.map(({ id, elevation }) => [id, elevation])
