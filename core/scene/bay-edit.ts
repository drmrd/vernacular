import type { ElementEditFields } from '../elements/element-edit'
import type { ElementHostFields } from '../elements/element-host'
import type { ElementRef } from '../elements/element-ref'
import { mapOptionalFloorLists, withoutIds } from '../elements/project-slices'
import type { Project } from '../model/types'
import { hostWallOf, withoutItemsOnWalls } from './hosted-on-wall'

/** Removing bays. A bay moves with its host wall, so it has no move of its own. */
export const bayEdit: ElementEditFields = {
  remove(project: Project, ids: readonly string[]): Project {
    const named = new Set(ids)
    return mapOptionalFloorLists(project, 'bays', (bays) => withoutIds(bays, named))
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
