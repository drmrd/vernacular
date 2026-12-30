import { sameContentAtEveryDepth } from '../commands/same-content'
import { withoutUnsetKeys } from '../elements/project-slices'
import {
  SURFACE_KEY_SEPARATOR,
  surfaceKeyOwnerId,
  withoutPaintKeys,
  type SurfaceTreatment,
} from '../model/paint'
import type { Bay } from '../model/bay'
import type { Floor, Project } from '../model/types'
import { facetOfWallId, facetWallId } from '../scene/bay-node-id'
import { facetsAtThePlaceOf, type FacetCounts } from './bay-facet-place'
import { facetLengths } from './bay-facets'
import { convertedToBayType } from './convert-bay-type'

/** The bay and the index of the facet whose face `key` paints, or undefined for any other key. */
function paintedFacet(key: string): { bayId: string; index: number } | undefined {
  if (key.split(SURFACE_KEY_SEPARATOR)[0] !== 'wall-face') return undefined
  return facetOfWallId(surfaceKeyOwnerId(key))
}

/** How many facets each bay on `floors` has, by bay id. */
function facetCountByBayId(floors: readonly Floor[]): Map<string, number> {
  const counts = new Map<string, number>()
  for (const bay of floors.flatMap((floor) => floor.bays ?? [])) {
    counts.set(bay.id, Math.max(counts.get(bay.id) ?? 0, facetLengths(bay).length))
  }
  return counts
}

/**
 * Whether a paint key paints a face of a facet that does not exist on `after`, of a bay that
 * stood on `before`: a facet of a bay that is gone, or past the facet count of the bay now. The
 * keys of every other bay stay.
 */
export function isPaintOfLostFacet(
  before: readonly Floor[],
  after: readonly Floor[],
): (key: string) => boolean {
  const had = facetCountByBayId(before)
  const has = facetCountByBayId(after)
  return (key) => {
    const facet = paintedFacet(key)
    return facet !== undefined && had.has(facet.bayId) && facet.index >= (has.get(facet.bayId) ?? 0)
  }
}

/** `after` without the paint of the facets that it lost from `before` (see {@link isPaintOfLostFacet}). */
export function withoutPaintOfLostFacets(before: Project, after: Project): Project {
  const paint = withoutPaintKeys(after.paint, isPaintOfLostFacet(before.floors, after.floors))
  if (paint === after.paint) return after
  return withoutUnsetKeys<Project>({ ...after, paint })
}

type PaintedProject = Readonly<Pick<Project, 'floors' | 'paint'>>

type PaintEntry = [key: string, treatment: SurfaceTreatment]

/** The start of the paint keys of one facet. The side and the region of a face follow it. */
function facetPaintKeyPrefix(bayId: string, facet: number): string {
  return ['wall-face', facetWallId(bayId, facet), ''].join(SURFACE_KEY_SEPARATOR)
}

/** The entries under `oldPrefix`, each with its key moved under `newPrefix`. */
function entriesUnderPrefix(
  entries: readonly PaintEntry[],
  oldPrefix: string,
  newPrefix: string,
): PaintEntry[] {
  return entries
    .filter(([key]) => key.startsWith(oldPrefix))
    .map(([key, treatment]) => [newPrefix + key.slice(oldPrefix.length), treatment])
}

/** The paint entries of a bay, each under the facet of the new shape that takes it (ADR-0306). */
function movedToTheirPlaces(
  entries: readonly PaintEntry[],
  bayId: string,
  counts: FacetCounts,
): PaintEntry[] {
  const newFacets = Array.from({ length: counts.now }, (_, facet) => facet)
  return newFacets.flatMap((facet) => {
    const newPrefix = facetPaintKeyPrefix(bayId, facet)
    // The preferred old facet comes last, because the last entry of a key wins.
    return facetsAtThePlaceOf(facet, counts)
      .reverse()
      .flatMap((old) => entriesUnderPrefix(entries, facetPaintKeyPrefix(bayId, old), newPrefix))
  })
}

/** Whether two bays have the id, as a damaged file can hold. Both then show the same paint entries. */
export function isIdOfTwoBays(floors: readonly Floor[], bayId: string): boolean {
  const bays = floors.flatMap((floor) => floor.bays ?? [])
  return bays.filter((bay) => bay.id === bayId).length > 1
}

export function facetCounts(before: Bay, after: Bay): FacetCounts {
  return { was: facetLengths(before).length, now: facetLengths(after).length }
}

/**
 * The paint of the project after `before`, a bay of it, takes the shape of `after`. No paint moves
 * where another bay has the same id, because that would repaint the other bay.
 */
export function paintAfterReshape(
  { floors, paint }: PaintedProject,
  before: Bay,
  after: Bay,
): Project['paint'] {
  const counts = facetCounts(before, after)
  if (paint === undefined || counts.was === counts.now) return paint
  if (isIdOfTwoBays(floors, before.id)) return paint
  const isOfTheBay = (key: string) => paintedFacet(key)?.bayId === before.id
  const entries = Object.entries(paint).filter(([key]) => isOfTheBay(key))
  const moved = movedToTheirPlaces(entries, before.id, counts)
  const others = withoutPaintKeys(paint, isOfTheBay)
  return moved.length === 0 ? others : { ...others, ...Object.fromEntries(moved) }
}

/** The facets of the new shape in the same part of the bay as old facet `facet`: an end or the front. */
function facetsOfTheSamePart(facet: number, { was, now }: FacetCounts): number[] {
  if (facet === 0) return [0]
  if (facet === was - 1) return [now - 1]
  return Array.from({ length: now - 2 }, (_, front) => front + 1)
}

/**
 * How many facets of a bay of the project have paint that the same part of the bay, its start end,
 * its front, or its other end, no longer shows once the bay takes the type.
 */
export function facetsLosingPaint(project: PaintedProject, bay: Bay, typeId: string): number {
  if (isIdOfTwoBays(project.floors, bay.id)) return 0
  const after = convertedToBayType(bay, typeId)
  const counts = facetCounts(bay, after)
  const entries = Object.entries(project.paint ?? {})
  const newEntries = Object.entries(paintAfterReshape(project, bay, after) ?? {})
  const losesPaint = (facet: number) => {
    const prefix = facetPaintKeyPrefix(bay.id, facet)
    // Under the key of the old facet, so that a face compares with the same face.
    const shown = facetsOfTheSamePart(facet, counts).flatMap((newFacet) =>
      entriesUnderPrefix(newEntries, facetPaintKeyPrefix(bay.id, newFacet), prefix),
    )
    return entries
      .filter(([key]) => key.startsWith(prefix))
      .some((entry) => !shown.some((other) => sameContentAtEveryDepth(entry, other)))
  }
  return Array.from({ length: counts.was }, (_, facet) => facet).filter(losesPaint).length
}
