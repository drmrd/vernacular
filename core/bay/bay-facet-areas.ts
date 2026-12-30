import type { Bay } from '../model/bay'
import type {
  FaceRun,
  FaceSpan,
  FinishRegion,
  FinishRegionPart,
  WallFaceId,
} from '../model/finish-regions'
import type { Project } from '../model/types'
import { facetOfWallId, facetWallId } from '../scene/bay-node-id'
import { sameItems } from '../scene/same-items'
import { facetCounts, isIdOfTwoBays } from './bay-facet-paint'
import type { FacetCounts, FacetPlaces } from './bay-facet-place'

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

/** The wall sides of a list, with each side of a facet moved to every new facet that takes it. */
function movedFaces<Face extends WallFaceId>(
  faces: readonly Face[],
  { bayId, counts, placesOf }: FacetChange,
  takenFacet: TakenFacet,
): Face[] {
  const newFacets = Array.from({ length: counts.now }, (_, facet) => facet)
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
 * loses every stretch keeps the first one, on the first facet number that the bay does not have.
 */
function movedSpans(spans: readonly FaceSpan[], change: FacetChange): FaceSpan[] {
  const moved = movedFaces(spans, change, firstListed)
  if (moved.length > 0) return moved
  const wallId = facetWallId(change.bayId, change.counts.now)
  return spans.slice(0, 1).map((span) => ({ ...span, wallId }))
}

function movedRun(run: FaceRun, change: FacetChange): FaceRun {
  const faces = run.kind === 'faces' ? run.spans : run.except
  if (!faces?.some(({ wallId }) => facetOfWallId(wallId)?.bayId === change.bayId)) return run
  if (run.kind === 'faces') return { ...run, spans: movedSpans(run.spans, change) }
  const except = movedFaces(faces, change, firstWhenAllAreListed)
  return except.length > 0 ? { ...run, except } : { kind: 'all' }
}

function movedPart(part: FinishRegionPart, change: FacetChange): FinishRegionPart {
  if (!('run' in part)) return part
  const run = movedRun(part.run, change)
  return run === part.run ? part : { ...part, run }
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
  { before, after }: Readonly<Record<'before' | 'after', Bay>>,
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
