import { resolvePeriod } from '../architecture-era/resolve-period'
import type { Project } from '../model/types'
import { roofPresetFor } from '../registries/roof-presets'
import { roomsInsideDrawnWalls } from '../topology/drawn-wall-rooms'
import { storyCover, type StoryCover, type StoryCoverRefusal } from './cover-story'
import { repeatsRoofFootprint } from './roof-footprint'

export type FloorStoryCoverRefusal = StoryCoverRefusal | 'has-roofs'

/**
 * The roof bodies that cover a floor of a project, with the pitch and overhang of its period, or the
 * reason it gets none. A floor that already has a roof with the outline of one of them gets none, so
 * a second cover does not repeat the first. The rooms are the ones inside the
 * drawn walls, because the roof over a bay is a roof that the user draws (ADR-0280). A room whose
 * purpose is open to the sky, such as a Courtyard or Light Well, is left uncovered.
 */
export function floorStoryCover(
  project: Project,
  floorId: string,
): StoryCover<FloorStoryCoverRefusal> {
  const floor = project.floors.find((candidate) => candidate.id === floorId)
  const rooms = floor ? roomsInsideDrawnWalls(project, floor) : []
  const { pitch, overhang } = roofPresetFor(resolvePeriod(project, floorId))
  const cover = storyCover(
    rooms.filter((room) => room.openToSky !== true).map((room) => room.outerPolygon),
    { pitch, overhang },
    rooms.filter((room) => room.openToSky === true),
  )
  const standing = floor?.roofs ?? []
  const repeats =
    'roofs' in cover && cover.roofs.some((roof) => repeatsRoofFootprint(roof, standing))
  return repeats ? { refusal: 'has-roofs' } : cover
}
