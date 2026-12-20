import type { ElementEditFields } from '../elements/element-edit'
import type { ElementHostFields } from '../elements/element-host'
import type { ElementRef } from '../elements/element-ref'
import { mapFloorLists, withoutIds } from '../elements/project-slices'
import type { Project } from '../model/types'
import { withoutItemsOnWalls } from './hosted-on-wall'

/** Removing openings. An opening moves with its host wall, so it has no move of its own. */
export const openingEdit: ElementEditFields = {
  remove(project: Project, ids: readonly string[]): Project {
    const named = new Set(ids)
    return mapFloorLists(project, 'openings', (openings) => withoutIds(openings, named))
  },
}

/** A removed wall takes the openings it hosts with it. */
export const openingHost: ElementHostFields = {
  withoutHosted(project: Project, removed: readonly ElementRef[]): Project {
    return mapFloorLists(project, 'openings', (openings) => withoutItemsOnWalls(openings, removed))
  },
}
