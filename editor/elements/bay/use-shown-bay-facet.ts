import { useEffect, useState } from 'react'
import {
  exteriorRegionRef,
  outdoorExtentOf,
  pathLength,
  rawWallId,
  storyExteriorRef,
  surfaceKey,
  takesCladding,
  type Bay,
  type OutdoorFace,
  type SurfaceRef,
  type WallSceneNode,
} from '../../../core'
import { useActiveSurface, useSurfaceSelection } from '../../../bridge'
import { isFacetFaceOfBay } from '../../paint/entity-surface'
import { sideOnWall } from '../../plan/wall-face-options'
import {
  facetTarget,
  heldOrFirstSide,
  shownFacet,
  type CladdableFacet,
  type ShownFacet,
} from './bay-facet-finish'

export interface ShownBayFacet extends ShownFacet {
  /** The surface that the controls finish: the story while that or nothing is active, else the
   *  facet. */
  readonly surface: SurfaceRef
  readonly selectSurface: (surface: SurfaceRef) => void
  readonly selectFacet: (facet: CladdableFacet, hasCladding: boolean) => void
}

type WallFaceRef = Extract<SurfaceRef, { kind: 'wall-face' }>

/** The bay whose finish section is open, with what stands around it. */
export interface BayOnStory {
  readonly bay: Bay
  readonly floorId: string
  /** The walls of the scene graph, which hold the facets of the bay. */
  readonly walls: readonly WallSceneNode[]
  /** The outdoor faces of the story of the bay. */
  readonly faces: readonly OutdoorFace[]
}

/** Whether a wall face stands outdoors over its whole length, so that its region is all of it. */
function isAllOutdoors({ wallId, side }: WallFaceRef, { walls, faces }: BayOnStory): boolean {
  return walls.some(
    (wall) =>
      rawWallId(wall) === wallId &&
      outdoorExtentOf(faces, { wallId, side, lengthMm: pathLength(wall.path) }) === 'whole',
  )
}

/** Whether the section shows the region of a facet in place of this surface: the outside of a facet
 *  of the bay, also of one that is gone or indoors, or a whole side of one that is all outdoors. */
function givesWayToRegion(
  surface: SurfaceRef | null,
  bayOnStory: BayOnStory,
): surface is WallFaceRef {
  return (
    surface?.kind === 'wall-face' &&
    isFacetFaceOfBay(surface, bayOnStory.bay.id) &&
    (takesCladding(surface) || isAllOutdoors(surface, bayOnStory))
  )
}

/** The surface to make active in place of a facet face that the section does not show, or undefined
 *  when the active surface can stay. */
function replacementFor(
  active: SurfaceRef | null,
  bayOnStory: BayOnStory,
  shownSurface: SurfaceRef | undefined,
): SurfaceRef | undefined {
  if (!givesWayToRegion(active, bayOnStory)) return undefined
  if (shownSurface === undefined) {
    return { kind: 'wall-face', wallId: active.wallId, side: active.side }
  }
  return surfaceKey(active) === surfaceKey(shownSurface) ? undefined : shownSurface
}

/**
 * Makes the surface that the section shows active in place of the outside of a facet of this bay
 * that the section offers no more, as after a bow lost segments, because "Apply texture" writes to
 * the active surface. When no facet stands outdoors, the whole side of the same facet takes over,
 * and it gives way to the region again when that side stands outdoors over its whole length, as
 * after an undo of the room around the bay. A room side of a facet stays active, as after a click on
 * it in 3D, and so does a side that is partly outdoors. A face of another wall or bay stays too: the
 * selection may be about to change it.
 */
function useReplaceLostRegion(bayOnStory: BayOnStory, shownSurface: SurfaceRef | undefined): void {
  const active = useActiveSurface()
  const surfaceSelection = useSurfaceSelection()
  const replacement = replacementFor(active, bayOnStory, shownSurface)
  useEffect(() => {
    if (replacement !== undefined) surfaceSelection.select(replacement)
  }, [surfaceSelection, replacement])
}

/** The facet that was active or chosen last, with the side that the section showed of it. */
interface ChosenFacet {
  readonly index: number
  readonly side: 'left' | 'right'
}

/** The facet and side of the active face, else those of the chosen facet. */
function facetAndSideOf(
  facets: readonly CladdableFacet[],
  active: SurfaceRef | null,
  chosen: ChosenFacet | undefined,
): ShownFacet | undefined {
  const shown = shownFacet(facets, active, chosen?.index)
  if (shown === undefined) return undefined
  const heldSide = sideOnWall(active, shown.facet.wallId) ?? chosen?.side
  return { facet: shown.facet, side: heldOrFirstSide(shown.facet, heldSide) }
}

/**
 * The facet that the finish section of a bay shows, or undefined when no facet stands outdoors. The
 * facet of the active face is kept as the chosen one with its side, so that both stay when the
 * story, which has no facet of its own, becomes active. Another facet is chosen on that side too
 * where it stands outdoors.
 */
export function useShownBayFacet(
  bayOnStory: BayOnStory,
  facets: readonly CladdableFacet[],
): ShownBayFacet | undefined {
  const { floorId } = bayOnStory
  const active = useActiveSurface()
  const surfaceSelection = useSurfaceSelection()
  const [chosen, setChosen] = useState<ChosenFacet>()
  const isStory = active === null || active.kind === 'story-exterior'
  const facetAndSide = facetAndSideOf(facets, active, chosen)
  const shown = facetAndSide && {
    ...facetAndSide,
    surface: isStory
      ? storyExteriorRef(floorId)
      : exteriorRegionRef(facetAndSide.facet.wallId, facetAndSide.side),
  }
  useReplaceLostRegion(bayOnStory, shown?.surface)
  if (shown === undefined) return undefined

  const { facet, side, surface } = shown
  const isActive = sideOnWall(active, facet.wallId) !== undefined
  const isChosen = facet.index === chosen?.index && side === chosen.side
  if (isActive && !isChosen) setChosen({ index: facet.index, side })

  return {
    ...shown,
    selectSurface: (target) => surfaceSelection.select(target),
    selectFacet: (next, hasCladding) => {
      const target = { facet: next, side: heldOrFirstSide(next, side) }
      setChosen({ index: next.index, side: target.side })
      surfaceSelection.select(facetTarget(target, surface, { floorId, hasCladding }))
    },
  }
}
