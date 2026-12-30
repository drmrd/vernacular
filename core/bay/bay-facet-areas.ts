import type {
  CeilingLine,
  CeilingPoint,
  FaceRun,
  FaceSpan,
  FinishRegion,
  FinishRegionPart,
  WallFaceId,
} from '../model/finish-regions'
import type { Bay } from '../model/bay'
import type { Project } from '../model/types'
import { facetOfWallId, facetWallId } from '../scene/bay-node-id'
import { MINIMUM_CORNERS } from '../scene/finish-region-covers'
import { sameItems } from '../scene/same-items'
import { facetsAtThePlaceOf, type FacetCounts, type FacetPlaces } from './bay-facet-place'
import { facetCounts, facetNumbers, isIdOfTwoBays, type BayReshape } from './bay-reshape'
import { convertedToBayType } from './convert-bay-type'

type AreasOfProject = Readonly<Required<Pick<Project, 'floors' | 'finishRegions'>>>

/** A bay whose number of facets changes. */
interface FacetChange {
  readonly bayId: string
  readonly counts: FacetCounts
  readonly placesOf: FacetPlaces
}

/**
 * The old facet that a new facet takes from a list of wall sides, or undefined for none. `places`
 * are the old facets at the place of the new one, the preferred one first.
 */
type TakenFacet = (
  places: readonly number[],
  isListed: (facet: number) => boolean,
) => number | undefined

const firstListed: TakenFacet = (places, isListed) => places.find(isListed)

const firstWhenAllAreListed: TakenFacet = (places, isListed) =>
  places.every(isListed) ? places[0] : undefined

/**
 * The first facet number that the bay does not have. A name that loses its facet takes this one, so
 * that it has no place on the changed bay.
 */
function wallIdWithNoPlace({ bayId, counts }: FacetChange): string {
  return facetWallId(bayId, counts.now)
}

/** The wall sides of a list, with each side of a facet moved to every new facet that takes it. */
function movedFaces<Face extends WallFaceId>(
  faces: readonly Face[],
  { bayId, counts, placesOf }: FacetChange,
  takenFacet: TakenFacet,
): Face[] {
  const newFacets = facetNumbers(counts.now)
  return faces.flatMap((face) => {
    const old = facetOfWallId(face.wallId)
    if (old?.bayId !== bayId) return [face]
    const isListed = (facet: number) =>
      faces.some(({ wallId, side }) => wallId === facetWallId(bayId, facet) && side === face.side)
    return newFacets
      .filter((facet) => takenFacet(placesOf(facet, counts), isListed) === old.index)
      .map((facet) => ({ ...face, wallId: facetWallId(bayId, facet) }))
  })
}

/**
 * The chosen stretches after the change. The editor shows nothing for an empty list, so a list that
 * loses every stretch keeps the first one, with no place on the bay.
 */
function movedSpans(spans: readonly FaceSpan[], change: FacetChange): FaceSpan[] {
  const moved = movedFaces(spans, change, firstListed)
  if (moved.length > 0) return moved
  const wallId = wallIdWithNoPlace(change)
  return spans.slice(0, 1).map((span) => ({ ...span, wallId }))
}

function movedRun(run: FaceRun, change: FacetChange): FaceRun {
  const faces = run.kind === 'faces' ? run.spans : run.except
  if (!faces?.some(({ wallId }) => facetOfWallId(wallId)?.bayId === change.bayId)) return run
  if (run.kind === 'faces') return { ...run, spans: movedSpans(run.spans, change) }
  const except = movedFaces(faces, change, firstWhenAllAreListed)
  return except.length > 0 ? { ...run, except } : { kind: 'all' }
}

/**
 * The wall that a single name goes to: the middle one of the new facets that take its facet, or one
 * with no place on the bay when none takes it.
 */
function movedWallId(wallId: string, change: FacetChange): string {
  const { bayId, counts, placesOf } = change
  const old = facetOfWallId(wallId)
  if (old?.bayId !== bayId) return wallId
  const takers = facetNumbers(counts.now).filter((facet) =>
    placesOf(facet, counts).includes(old.index),
  )
  const middle = Math.floor((takers.length - 1) / 2)
  const taker = takers[middle]
  return taker === undefined ? wallIdWithNoPlace(change) : facetWallId(bayId, taker)
}

/** A shape on a wall or a point on a ceiling, on the wall that its name goes to. */
function onMovedWall<Placed extends WallFaceId>(placed: Placed, change: FacetChange): Placed {
  const wallId = movedWallId(placed.wallId, change)
  return wallId === placed.wallId ? placed : { ...placed, wallId }
}

function movedLine(line: CeilingLine, change: FacetChange): CeilingLine {
  const from = onMovedWall(line.from, change)
  const to = onMovedWall(line.to, change)
  return from === line.from && to === line.to ? line : { ...line, from, to }
}

/**
 * The moved corners of a ceiling outline that have a place on the changed bay. When they are too few
 * for an outline, all corners stay, so that the user can repair the outline.
 */
function movedCorners(corners: readonly CeilingPoint[], change: FacetChange): CeilingPoint[] {
  const moved = corners.map((corner) => onMovedWall(corner, change))
  const placed = moved.filter(({ wallId }) => wallId !== wallIdWithNoPlace(change))
  return placed.length >= MINIMUM_CORNERS ? placed : moved
}

function movedPart(part: FinishRegionPart, change: FacetChange): FinishRegionPart {
  switch (part.kind) {
    case 'band':
    case 'ceiling-band': {
      const run = movedRun(part.run, change)
      return run === part.run ? part : { ...part, run }
    }
    case 'outline':
      return onMovedWall(part, change)
    case 'ceiling-side': {
      const lines = part.lines.map((line) => movedLine(line, change))
      return sameItems(lines, part.lines) ? part : { ...part, lines }
    }
    case 'ceiling-outline': {
      const corners = movedCorners(part.corners, change)
      return sameItems(corners, part.corners) ? part : { ...part, corners }
    }
  }
}

function movedRegion(region: FinishRegion, change: FacetChange): FinishRegion {
  const parts = region.parts.map((part) => movedPart(part, change))
  return sameItems(parts, region.parts) ? region : { ...region, parts }
}

/**
 * The finish regions of the project after `before`, a bay of it, takes the shape of `after`
 * (ADR-0306). The same list when no region changes.
 */
export function finishRegionsAfterReshape(
  { floors, finishRegions }: AreasOfProject,
  { before, after }: BayReshape,
  placesOf: FacetPlaces,
): FinishRegion[] {
  const counts = facetCounts(before, after)
  // With equal counts a name past the last facet would leave the list, so nothing may move.
  if (counts.was === counts.now) return finishRegions
  if (isIdOfTwoBays(floors, before.id)) return finishRegions
  const change = { bayId: before.id, counts, placesOf }
  const moved = finishRegions.map((region) => movedRegion(region, change))
  return sameItems(moved, finishRegions) ? finishRegions : moved
}

/**
 * Whether a part is not drawn because it names a facet that the bay does not have. Chosen stretches
 * are drawn while one of them has its wall. A line or a corner with no wall stops its whole part.
 */
function isPartWithNoPlace(
  part: FinishRegionPart,
  hasNoPlace: (face: WallFaceId) => boolean,
): boolean {
  switch (part.kind) {
    case 'band':
    case 'ceiling-band':
      return part.run.kind === 'faces' && part.run.spans.every(hasNoPlace)
    case 'outline':
      return hasNoPlace(part)
    case 'ceiling-side':
      return part.lines.some(({ from, to }) => hasNoPlace(from) || hasNoPlace(to))
    case 'ceiling-outline':
      return part.corners.some(hasNoPlace)
  }
}

/** Whether no part of a region is drawn on a bay with that many facets. */
function isRegionWithNoPlace({ parts }: FinishRegion, bayId: string, facetCount: number): boolean {
  const hasNoPlace = ({ wallId }: WallFaceId) => {
    const facet = facetOfWallId(wallId)
    return facet?.bayId === bayId && facet.index >= facetCount
  }
  return parts.every((part) => isPartWithNoPlace(part, hasNoPlace))
}

/**
 * How many finish areas of the project have a drawn part now and none once the bay takes the type
 * (ADR-0306).
 */
export function areasNoLongerDrawn(
  { floors, finishRegions = [] }: Readonly<Pick<Project, 'floors' | 'finishRegions'>>,
  bay: Bay,
  typeId: string,
): number {
  if (isIdOfTwoBays(floors, bay.id)) return 0
  const reshape = { before: bay, after: convertedToBayType(bay, typeId) }
  const { was, now } = facetCounts(reshape.before, reshape.after)
  const moved = finishRegionsAfterReshape({ floors, finishRegions }, reshape, facetsAtThePlaceOf)
  // Each area is compared with itself. Totals cannot be subtracted, because an area with no drawn
  // part can get one back when a corner with no place leaves its outline.
  return finishRegions.filter(
    (region, index) =>
      !isRegionWithNoPlace(region, bay.id, was) &&
      isRegionWithNoPlace(moved[index] as FinishRegion, bay.id, now),
  ).length
}
