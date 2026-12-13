import type { ElementEditFields } from '../elements/element-edit'
import { mapIds, withoutIds } from '../elements/project-slices'
import { translatePoint } from '../geometry/point'
import { surfaceKey, withoutPaintEntry } from '../model/paint'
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
    const paint = ids.reduce(
      (current, chimneyId) =>
        withoutPaintEntry(current, surfaceKey({ kind: 'chimney', chimneyId })),
      project.paint,
    )
    const next: Project = { ...project }
    delete next.chimneys
    delete next.paint
    if (remaining.length > 0) {
      next.chimneys = remaining
    }
    if (paint !== undefined) {
      next.paint = paint
    }
    return next
  },
  translate(project: Project, ids: readonly string[], delta: Point): Project {
    const chimneys = project.chimneys ?? []
    const moved = mapIds(chimneys, new Set(ids), (chimney) => ({
      ...chimney,
      position: translatePoint(chimney.position, delta),
    }))
    return moved === chimneys ? project : { ...project, chimneys: moved }
  },
}
