import { requireStackApart } from '../chimney/chimney-overlap'
import type { ElementEditFields } from '../elements/element-edit'
import { mapIds, withoutIds, withoutUnsetKeys } from '../elements/project-slices'
import { translatePoint } from '../geometry/point'
import { surfaceKey, withoutPaintKeys } from '../model/paint'
import type { Point, Project } from '../model/types'

/** Removing and moving chimney stacks, which belong to no floor. */
export const chimneyEdit: ElementEditFields = {
  remove(project: Project, ids: readonly string[]): Project {
    const named = new Set(ids)
    const chimneys = project.chimneys ?? []
    const remaining = withoutIds(chimneys, named)
    if (remaining === chimneys) {
      return project
    }
    const paintKeys = new Set(ids.map((chimneyId) => surfaceKey({ kind: 'chimney', chimneyId })))
    const paint = withoutPaintKeys(project.paint, (key) => paintKeys.has(key))
    return withoutUnsetKeys<Project>({
      ...project,
      chimneys: remaining.length > 0 ? remaining : undefined,
      paint,
    })
  },
  translate(project: Project, ids: readonly string[], delta: Point): Project {
    const chimneys = project.chimneys ?? []
    const named = new Set(ids)
    const chimneysAfter = mapIds(chimneys, named, (chimney) => ({
      ...chimney,
      position: translatePoint(chimney.position, delta),
    }))
    if (chimneysAfter === chimneys) return project
    const moved = { ...project, chimneys: chimneysAfter }
    for (const chimney of chimneysAfter) {
      if (named.has(chimney.id)) requireStackApart(chimney, moved, project)
    }
    return moved
  },
}
