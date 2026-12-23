import { withoutPaintOfLostFacets } from '../bay/bay-facet-paint'
import { baysSlidAlongHostWalls } from '../bay/slide-bay'
import type { ElementEditFields } from '../elements/element-edit'
import type { ElementHostFields } from '../elements/element-host'
import type { ElementRef } from '../elements/element-ref'
import { mapFloors, mapOptionalFloorLists, withoutIds } from '../elements/project-slices'
import type { Bay } from '../model/bay'
import type { Floor, Point, Project } from '../model/types'
import { hostWallOf, withoutItemsOnWalls } from './hosted-on-wall'

function withBaysSlid(floor: Floor, named: ReadonlySet<string>, delta: Point): Floor {
  if (floor.bays === undefined) return floor
  const bays = baysSlidAlongHostWalls({ ...floor, bays: floor.bays }, named, delta)
  return bays === floor.bays ? floor : { ...floor, bays }
}

/** The project with only the bays that `kept` keeps, and without the paint of the facets of the others. */
function withBaysKept(project: Project, kept: (bays: Bay[]) => Bay[]): Project {
  return withoutPaintOfLostFacets(project, mapOptionalFloorLists(project, 'bays', kept))
}

/** Removing bays, and sliding them along their host walls. */
export const bayEdit: ElementEditFields = {
  remove(project: Project, ids: readonly string[]): Project {
    const named = new Set(ids)
    return withBaysKept(project, (bays) => withoutIds(bays, named))
  },
  translate(project: Project, ids: readonly string[], delta: Point): Project {
    const named = new Set(ids)
    return mapFloors(project, (floor) => withBaysSlid(floor, named, delta))
  },
}

/** A bay stands on its host wall, and a removed wall takes its bays, and their paint, with it. */
export const bayHost: ElementHostFields = {
  hostOf(project: Project, id: string): ElementRef | undefined {
    const bays = project.floors.flatMap((floor) => floor.bays ?? [])
    return hostWallOf(bays, id)
  },
  withoutHosted(project: Project, removed: readonly ElementRef[]): Project {
    return withBaysKept(project, (bays) => withoutItemsOnWalls(bays, removed))
  },
}
