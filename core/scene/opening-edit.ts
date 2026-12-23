import type { ElementEditFields } from '../elements/element-edit'
import type { ElementHostFields } from '../elements/element-host'
import type { ElementRef } from '../elements/element-ref'
import { mapFloorLists, withoutIds } from '../elements/project-slices'
import type { Project } from '../model/types'
import { hostWallOf, withoutItemsOnWalls } from './hosted-on-wall'

/** Removing openings. An opening moves with its host wall, so it has no move of its own. */
export const openingEdit: ElementEditFields = {
  remove(project: Project, ids: readonly string[]): Project {
    const named = new Set(ids)
    return mapFloorLists(project, 'openings', (openings) => withoutIds(openings, named))
  },
}

/** An opening stands on its host wall, and a removed wall takes its openings with it. */
export const openingHost: ElementHostFields = {
  hostOf(project: Project, id: string): ElementRef | undefined {
    const openings = project.floors.flatMap((floor) => floor.openings)
    return hostWallOf(openings, id)
  },
  withoutHosted(project: Project, removed: readonly ElementRef[]): Project {
    return mapFloorLists(project, 'openings', (openings) => withoutItemsOnWalls(openings, removed))
  },
}
