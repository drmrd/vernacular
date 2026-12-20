import { resolvePeriod } from '../architecture-era/resolve-period'
import type { Project } from '../model/types'
import { roofPresetFor } from '../registries/roof-presets'
import { deriveFloorPlanGeometry } from '../topology/floor-plan-geometry'
import { storyCover, type StoryCover, type StoryCoverRefusal } from './cover-story'

export type FloorStoryCoverRefusal = StoryCoverRefusal | 'has-roofs'

/**
 * The roof bodies that cover a floor of a project, with the pitch and overhang of its period, or the
 * reason it gets none. A floor that already has a roof gets none; its rooms are the ones the scene
 * graph derives, so core and the editor see the same outlines. A room whose purpose is open to the
 * sky, such as a Courtyard or Light Well, is left uncovered.
 */
export function floorStoryCover(
  project: Project,
  floorId: string,
): StoryCover<FloorStoryCoverRefusal> {
  const floor = project.floors.find((candidate) => candidate.id === floorId)
  if (floor?.roofs?.length) return { refusal: 'has-roofs' }
  const rooms = floor ? deriveFloorPlanGeometry(floor, { records: project.roomRecords }).rooms : []
  const { pitch, overhang } = roofPresetFor(resolvePeriod(project, floorId))
  return storyCover(
    rooms.filter((room) => room.openToSky !== true).map((room) => room.outerPolygon),
    { pitch, overhang },
    rooms.filter((room) => room.openToSky === true),
  )
}
