import { withOwnFloorIds, type OwnFloorIds, type RepairOffer } from '../../core'

const REPAIRED_COPY_SUFFIX = ' (repaired copy)'

/** The name of a repaired copy: "<name> (repaired copy)". */
export function repairedCopyName(name: string): string {
  return `${name}${REPAIRED_COPY_SUFFIX}`
}

/**
 * The document of the offer, under the name of a repaired copy and with an id of its own for each
 * floor and finish region: a document that breaks the format rules never reached that step of the
 * decode. The offer is not changed.
 */
export function repairedCopyOf({ document }: RepairOffer): OwnFloorIds {
  const name = repairedCopyName(document.meta.name)
  return withOwnFloorIds({ ...document, meta: { ...document.meta, name } })
}
