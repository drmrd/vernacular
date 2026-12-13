import type { ElementEditFields } from '../elements/element-edit'
import { mapFloors, mapIds, withoutIds } from '../elements/project-slices'
import { translatePoint } from '../geometry/point'
import { pathEnd, pathStart, wallPath } from '../geometry/wall-path'
import type { Floor, Point, Project, Wall } from '../model/types'

function withoutWalls(floor: Floor, named: ReadonlySet<string>): Floor {
  const walls = withoutIds(floor.walls, named)
  if (walls === floor.walls) {
    return floor
  }
  const openings = floor.openings.filter((opening) => !named.has(opening.hostWallId))
  return { ...floor, walls, openings }
}

function translatedWall(wall: Wall, delta: Point): Wall {
  const path = wallPath(wall)
  return {
    ...wall,
    start: translatePoint(pathStart(path), delta),
    end: translatePoint(pathEnd(path), delta),
  }
}

/** Removing and moving walls. A removed wall takes the openings it hosts with it. */
export const wallEdit: ElementEditFields = {
  remove(project: Project, ids: readonly string[]): Project {
    const named = new Set(ids)
    return mapFloors(project, (floor) => withoutWalls(floor, named))
  },
  translate(project: Project, ids: readonly string[], delta: Point): Project {
    const named = new Set(ids)
    return mapFloors(project, (floor) => {
      const walls = mapIds(floor.walls, named, (wall) => translatedWall(wall, delta))
      return walls === floor.walls ? floor : { ...floor, walls }
    })
  },
}
