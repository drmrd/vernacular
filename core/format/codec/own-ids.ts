import type { Project } from '../../model/types'
import { withOwnFinishRegionIds } from './own-finish-region-ids'
import { withOwnFloorIds, type OwnFloorIds } from './own-floor-ids'

/**
 * A project whose floors and finish regions each have an id of their own, and whether a floor needed
 * a new id for that. The finish regions get their ids first, so that a copy of a region has one
 * original.
 */
export function withOwnIds(project: Project): OwnFloorIds {
  return withOwnFloorIds(withOwnFinishRegionIds(project))
}
