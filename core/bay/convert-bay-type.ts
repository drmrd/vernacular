import type { Bay } from '../model/bay'
import { withDefaultFacetWindows } from './bay-facet-windows'
import { bayForm, centerlineDepths, withOneDepth } from './bay-facets'
import { bayTypeNamed } from './bay-type-named'

/**
 * The bay as another type. It keeps its place, its size, and its default window, and takes the
 * angles or the facet count of the new type (ADR-0121). It keeps its facet windows between the
 * canted and the box forms, which both have three facets, and a change to or from a bow gives every
 * facet the default window. A bow has one depth, so it takes the greater depth of the two sides, and
 * a second depth that a bow carries is dropped unread (ADR-0300).
 */
export function convertedToBayType(bay: Bay, typeId: string): Bay {
  const { id, defaults } = bayTypeNamed(typeId)
  const converted: Bay = { ...bay, type: id }
  delete converted.sideAngle
  delete converted.endSideAngle
  delete converted.segments
  if (defaults.sideAngle !== undefined) converted.sideAngle = defaults.sideAngle
  if (defaults.segments !== undefined) converted.segments = defaults.segments
  const isToOrFromBow = bayForm(bay) === 'bow' || bayForm(converted) === 'bow'
  if (!isToOrFromBow) return converted
  const { start, end } = centerlineDepths(bay)
  return withDefaultFacetWindows(withOneDepth({ ...converted, depth: Math.max(start, end) }))
}
