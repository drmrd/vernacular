import type { Project } from '../model/types'
import { roofSurfaceHeightAt } from '../roof/roof-surface-height'
import type { RoofHeightQuery } from './chimney-extent'

/** A roof height query over the roofs of the project's floors. */
export function roofHeightQueryFor(project: Pick<Project, 'floors'>): RoofHeightQuery {
  return (point) => roofSurfaceHeightAt(project, point)
}
