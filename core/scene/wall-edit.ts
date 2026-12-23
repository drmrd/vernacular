import type { ElementEditFields } from '../elements/element-edit'
import { mapFloorLists, mapIds, withoutIds } from '../elements/project-slices'
import { pathEnd, pathStart, translatePath, wallPath } from '../geometry/wall-path'
import type { Point, Project, Wall } from '../model/types'

function translatedWall(wall: Wall, delta: Point): Wall {
  const path = translatePath(wallPath(wall), delta)
  return {
    ...wall,
    start: pathStart(path),
    end: pathEnd(path),
  }
}

/** Removing and moving walls. The kinds that stand on a wall drop their own elements with it. */
export const wallEdit: ElementEditFields = {
  remove(project: Project, ids: readonly string[]): Project {
    const named = new Set(ids)
    return mapFloorLists(project, 'walls', (walls) => withoutIds(walls, named))
  },
  translate(project: Project, ids: readonly string[], delta: Point): Project {
    const named = new Set(ids)
    return mapFloorLists(project, 'walls', (walls) =>
      mapIds(walls, named, (wall) => translatedWall(wall, delta)),
    )
  },
}
