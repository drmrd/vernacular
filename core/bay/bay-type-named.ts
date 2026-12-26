import type { Bay } from '../model/bay'
import { builtinBayTypes, type BayType } from '../registries/bay-types'
import { getEntry } from '../registries/registry'

/** The bay type with this id. Throws for an id that the registry does not hold. */
export function bayTypeNamed(id: string): BayType {
  const bayType = getEntry(builtinBayTypes, id)
  if (bayType === undefined) throw new Error(`Bay type "${id}" is not registered`)
  return bayType
}

/** The type of this bay. One that the registry does not hold is treated as the canted bay. */
export function bayTypeOf(bay: Bay): BayType {
  return getEntry(builtinBayTypes, bay.type) ?? bayTypeNamed('canted-bay')
}
