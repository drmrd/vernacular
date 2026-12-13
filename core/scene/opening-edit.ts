import type { ElementEditFields } from '../elements/element-edit'
import { mapFloors, withoutIds } from '../elements/project-slices'
import type { Project } from '../model/types'

/** Removing openings. An opening moves with its host wall, so it has no move of its own. */
export const openingEdit: ElementEditFields = {
  remove(project: Project, ids: readonly string[]): Project {
    const named = new Set(ids)
    return mapFloors(project, (floor) => {
      const openings = withoutIds(floor.openings, named)
      return openings === floor.openings ? floor : { ...floor, openings }
    })
  },
}
