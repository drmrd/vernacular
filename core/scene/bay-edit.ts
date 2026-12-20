import { slidAlongHostWall } from '../bay/slide-bay'
import type { ElementEditFields } from '../elements/element-edit'
import type { ElementHostFields } from '../elements/element-host'
import type { ElementRef } from '../elements/element-ref'
import { mapFloors, mapIds, mapOptionalFloorLists, withoutIds } from '../elements/project-slices'
import type { Floor, Point, Project } from '../model/types'
import { hostWallOf, withoutItemsOnWalls } from './hosted-on-wall'

function withBaysSlid(floor: Floor, named: ReadonlySet<string>, delta: Point): Floor {
  if (floor.bays === undefined) return floor
  const bays = mapIds(floor.bays, named, (bay) => slidAlongHostWall(bay, floor, delta))
  return bays === floor.bays ? floor : { ...floor, bays }
}

/** Removing bays, and sliding them along their host walls. */
export const bayEdit: ElementEditFields = {
  remove(project: Project, ids: readonly string[]): Project {
    const named = new Set(ids)
    return mapOptionalFloorLists(project, 'bays', (bays) => withoutIds(bays, named))
  },
  translate(project: Project, ids: readonly string[], delta: Point): Project {
    const named = new Set(ids)
    return mapFloors(project, (floor) => withBaysSlid(floor, named, delta))
  },
}

/** A bay stands on its host wall, and a removed wall takes its bays with it. */
export const bayHost: ElementHostFields = {
  hostOf(project: Project, id: string): ElementRef | undefined {
    const bays = project.floors.flatMap((floor) => floor.bays ?? [])
    return hostWallOf(bays, id)
  },
  withoutHosted(project: Project, removed: readonly ElementRef[]): Project {
    return mapOptionalFloorLists(project, 'bays', (bays) => withoutItemsOnWalls(bays, removed))
  },
}
