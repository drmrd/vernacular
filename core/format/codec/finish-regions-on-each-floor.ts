import type { FinishRegion, FinishRegionScope } from '../../model/finish-regions'
import { takeFreeIdFrom } from './free-id'
import type { CopiedId } from './painted-ids'
import { regionIdsInUse } from './region-ids-in-use'

/** The new ids of the floors and of the room records that a region can belong to. */
export interface CopiedOwners {
  readonly floors: readonly CopiedId[]
  readonly roomRecords: readonly CopiedId[]
}

/** The finish regions of every floor, and the new id of each copy. */
export interface PlacedFinishRegions {
  readonly regions: FinishRegion[]
  readonly copies: readonly CopiedId[]
}

/**
 * The regions, with a copy for each copy of the floor or the room record that a region belongs to.
 * A copy gets a new id, which follows from the document and is none that a finish still names. It
 * stands beside its original, because the order of the list decides which region lies on top.
 */
export function finishRegionsOnEachFloor(
  regions: readonly FinishRegion[],
  owners: CopiedOwners,
  paintedRegionIds: readonly string[],
): PlacedFinishRegions {
  const taken = regionIdsInUse(regions, paintedRegionIds)
  const placed: FinishRegion[] = []
  const copies: CopiedId[] = []
  for (const region of regions) {
    placed.push(region)
    for (const scope of scopesOfCopies(region.scope, owners)) {
      const copyId = takeFreeIdFrom(region.id, taken)
      copies.push({ originalId: region.id, copyId })
      placed.push({ ...region, id: copyId, scope })
    }
  }
  return { regions: placed, copies }
}

function scopesOfCopies(
  scope: FinishRegionScope,
  { floors, roomRecords }: CopiedOwners,
): readonly FinishRegionScope[] {
  return scope.kind === 'room'
    ? copyIdsOf(scope.roomRecordId, roomRecords).map((roomRecordId) => ({ ...scope, roomRecordId }))
    : copyIdsOf(scope.floorId, floors).map((floorId) => ({ ...scope, floorId }))
}

function copyIdsOf(ownerId: string, copies: readonly CopiedId[]): readonly string[] {
  return copies.filter(({ originalId }) => originalId === ownerId).map(({ copyId }) => copyId)
}
