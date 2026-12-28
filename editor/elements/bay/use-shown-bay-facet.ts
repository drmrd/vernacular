import { useState } from 'react'
import { exteriorRegionRef, storyExteriorRef, type SurfaceRef } from '../../../core'
import { useActiveSurface, useSurfaceSelection } from '../../../bridge'
import { sideOnWall } from '../../plan/wall-face-options'
import { facetTarget, shownFacet, type CladdableFacet, type ShownFacet } from './bay-facet-finish'

export interface ShownBayFacet extends ShownFacet {
  /** The surface that the controls finish: the story while that or nothing is active, else the
   *  facet. */
  readonly surface: SurfaceRef
  readonly selectSurface: (surface: SurfaceRef) => void
  readonly selectFacet: (
    facet: CladdableFacet,
    story: { floorId: string; hasCladding: boolean },
  ) => void
}

/**
 * The facet that the finish section of a bay shows, or undefined when no facet stands outdoors. The
 * facet of the active face is kept as the chosen one, so that it stays when the story, which has no
 * facet of its own, becomes active.
 */
export function useShownBayFacet(
  facets: readonly CladdableFacet[],
  floorId: string,
): ShownBayFacet | undefined {
  const active = useActiveSurface()
  const surfaceSelection = useSurfaceSelection()
  const [chosenIndex, setChosenIndex] = useState<number>()
  const shown = shownFacet(facets, active, chosenIndex)
  if (shown === undefined) return undefined

  const { facet, side } = shown
  const isActive = sideOnWall(active, facet.wallId) !== undefined
  if (isActive && facet.index !== chosenIndex) setChosenIndex(facet.index)

  const isStory = active === null || active.kind === 'story-exterior'
  const surface = isStory ? storyExteriorRef(floorId) : exteriorRegionRef(facet.wallId, side)
  return {
    ...shown,
    surface,
    selectSurface: (target) => surfaceSelection.select(target),
    selectFacet: (chosen, story) => {
      setChosenIndex(chosen.index)
      const chosenSide = chosen.sides[0] as 'left' | 'right'
      surfaceSelection.select(facetTarget({ facet: chosen, side: chosenSide }, surface, story))
    },
  }
}
