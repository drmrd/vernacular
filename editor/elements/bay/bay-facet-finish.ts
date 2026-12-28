import {
  exteriorRegionRef,
  facetWallId,
  outdoorSidesOf,
  sameContentAtEveryDepth,
  storyExteriorRef,
  surfaceKey,
  type Bay,
  type OutdoorFace,
  type Project,
  type SurfaceEntryChange,
  type SurfaceRef,
} from '../../../core'
import { sideOnWall } from '../../plan/wall-face-options'
import { facetsFromTheLeft, type NamedBayFacet } from './bay-facet-names'

/** A facet of a bay with at least one side outdoors. */
export interface CladdableFacet extends NamedBayFacet {
  readonly wallId: string
  /** The sides that stand outdoors, left before right. */
  readonly sides: readonly ['left' | 'right', ...('left' | 'right')[]]
}

/** The facets of a bay that have an outdoor face, from the left. */
export function claddableFacets(bay: Bay, faces: readonly OutdoorFace[]): CladdableFacet[] {
  return facetsFromTheLeft(bay).flatMap((facet) => {
    const wallId = facetWallId(bay.id, facet.index)
    const [first, ...others] = outdoorSidesOf(faces, wallId)
    return first === undefined ? [] : [{ ...facet, wallId, sides: [first, ...others] as const }]
  })
}

export interface ShownFacet {
  readonly facet: CladdableFacet
  /** The outdoor side of the facet that a choice clads. */
  readonly side: 'left' | 'right'
}

/** The held side of a facet if it stands outdoors, else the first side that does. */
export function heldOrFirstSide(
  { sides }: CladdableFacet,
  heldSide: 'left' | 'right' | undefined,
): 'left' | 'right' {
  return sides.find((side) => side === heldSide) ?? sides[0]
}

/**
 * The facet that the finish section shows: the one with the active face, else the chosen one, else
 * the one nearest the start of the host wall. An active face that looks into the room gives way to
 * an outdoor side of its facet.
 */
export function shownFacet(
  facets: readonly CladdableFacet[],
  active: SurfaceRef | null,
  chosenIndex: number | undefined,
): ShownFacet | undefined {
  const [nearestStart] = [...facets].sort((one, other) => one.index - other.index)
  const facet =
    facets.find(({ wallId }) => sideOnWall(active, wallId) !== undefined) ??
    facets.find(({ index }) => index === chosenIndex) ??
    nearestStart
  if (facet === undefined) return undefined
  return { facet, side: heldOrFirstSide(facet, sideOnWall(active, facet.wallId)) }
}

/**
 * The surface that choosing a facet makes active: its outdoor face, or the outside of the story
 * while that is active and has no cladding, so that the first cladding goes to the whole story.
 */
export function facetTarget(
  { facet, side }: ShownFacet,
  active: SurfaceRef | null,
  story: { floorId: string; hasCladding: boolean },
): SurfaceRef {
  return active?.kind === 'story-exterior' && !story.hasCladding
    ? storyExteriorRef(story.floorId)
    : exteriorRegionRef(facet.wallId, side)
}

/**
 * The changes that give every facet of a bay the cladding of the shown one on the same side, or take
 * their own off them when it has none. Facets that are indoors now are among them, and facets that
 * match already are not.
 */
export function matchingFacetEntries(
  { facet, side }: ShownFacet,
  bay: Bay,
  paint: Project['paint'],
): SurfaceEntryChange[] {
  const treatment = paint?.[surfaceKey(exteriorRegionRef(facet.wallId, side))]
  return facetsFromTheLeft(bay)
    .map(({ index }) => exteriorRegionRef(facetWallId(bay.id, index), side))
    .filter((surface) => !sameContentAtEveryDepth(paint?.[surfaceKey(surface)], treatment))
    .map((surface) => (treatment === undefined ? { surface } : { surface, treatment }))
}
