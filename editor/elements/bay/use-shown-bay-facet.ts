import { useEffect, useState } from 'react'
import {
  exteriorRegionRef,
  storyExteriorRef,
  surfaceKey,
  takesCladding,
  type Bay,
  type SurfaceRef,
} from '../../../core'
import { useActiveSurface, useSurfaceSelection } from '../../../bridge'
import { isFacetFaceOfBay } from '../../paint/entity-surface'
import { sideOnWall } from '../../plan/wall-face-options'
import { facetTarget, shownFacet, type CladdableFacet, type ShownFacet } from './bay-facet-finish'

export interface ShownBayFacet extends ShownFacet {
  /** The surface that the controls finish: the story while that or nothing is active, else the
   *  facet. */
  readonly surface: SurfaceRef
  readonly selectSurface: (surface: SurfaceRef) => void
  readonly selectFacet: (facet: CladdableFacet, hasCladding: boolean) => void
}

type WallFaceRef = Extract<SurfaceRef, { kind: 'wall-face' }>

/** Whether a surface is the outside of a facet of the bay, also of one that is gone or indoors. */
function isFacetRegionOfBay(surface: SurfaceRef | null, bay: Bay): surface is WallFaceRef {
  return surface !== null && isFacetFaceOfBay(surface, bay.id) && takesCladding(surface)
}

/** The surface to make active in place of a facet region that the section does not show, or
 *  undefined when the active surface can stay. */
function replacementFor(
  active: SurfaceRef | null,
  bay: Bay,
  shownSurface: SurfaceRef | undefined,
): SurfaceRef | undefined {
  if (!isFacetRegionOfBay(active, bay)) return undefined
  if (shownSurface === undefined) {
    return { kind: 'wall-face', wallId: active.wallId, side: active.side }
  }
  return surfaceKey(active) === surfaceKey(shownSurface) ? undefined : shownSurface
}

/**
 * Makes the surface that the section shows active in place of the outside of a facet of this bay
 * that the section offers no more, as after a bow lost segments, because "Apply texture" writes to
 * the active surface. When no facet stands outdoors, the whole side of the same facet takes over. A
 * room side of a facet stays active, as after a click on it in 3D. A face of another wall or bay
 * stays too: the selection may be about to change it.
 */
function useReplaceLostRegion(bay: Bay, shownSurface: SurfaceRef | undefined): void {
  const active = useActiveSurface()
  const surfaceSelection = useSurfaceSelection()
  const replacement = replacementFor(active, bay, shownSurface)
  useEffect(() => {
    if (replacement !== undefined) surfaceSelection.select(replacement)
  }, [surfaceSelection, replacement])
}

/**
 * The facet that the finish section of a bay shows, or undefined when no facet stands outdoors. The
 * facet of the active face is kept as the chosen one, so that it stays when the story, which has no
 * facet of its own, becomes active.
 */
export function useShownBayFacet(
  bay: Bay,
  facets: readonly CladdableFacet[],
  floorId: string,
): ShownBayFacet | undefined {
  const active = useActiveSurface()
  const surfaceSelection = useSurfaceSelection()
  const [chosenIndex, setChosenIndex] = useState<number>()
  const isStory = active === null || active.kind === 'story-exterior'
  const facetAndSide = shownFacet(facets, active, chosenIndex)
  const shown = facetAndSide && {
    ...facetAndSide,
    surface: isStory
      ? storyExteriorRef(floorId)
      : exteriorRegionRef(facetAndSide.facet.wallId, facetAndSide.side),
  }
  useReplaceLostRegion(bay, shown?.surface)
  if (shown === undefined) return undefined

  const { facet, surface } = shown
  const isActive = sideOnWall(active, facet.wallId) !== undefined
  if (isActive && facet.index !== chosenIndex) setChosenIndex(facet.index)

  return {
    ...shown,
    selectSurface: (target) => surfaceSelection.select(target),
    selectFacet: (chosen, hasCladding) => {
      setChosenIndex(chosen.index)
      const target = { facet: chosen, side: chosen.sides[0] }
      surfaceSelection.select(facetTarget(target, surface, { floorId, hasCladding }))
    },
  }
}
