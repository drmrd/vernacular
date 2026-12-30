import { planToWorld, worldToPlan, type CeilingCovers } from '../../core'

import { cutSectionByCovers, firstVertexOf } from './cut-section-by-covers'
import type { GeometrySection } from './geometry-utils'

/**
 * The flat section of a ceiling cut by the covers on it: a section for each cover, and one for what
 * no cover holds. A region is part of the ceiling and never a mesh below it (ADR-0326).
 */
export function withCeilingRegions(
  section: GeometrySection,
  covers: CeilingCovers['covers'],
): GeometrySection[] {
  const height = firstVertexOf(section).y
  return cutSectionByCovers(section, covers, {
    toPlane: worldToPlan,
    toWorld: (point) => planToWorld(point, height),
  }).map((cell) =>
    cell.surface === undefined ? cell.section : { ...cell.section, ref: cell.surface },
  )
}
