// Finish areas that name the facets of a bay, for the tests of commands that change a bay.

import type { Bay } from '../../model/bay'
import type {
  FaceSpan,
  FinishRegion,
  FinishRegionPart,
  HeightRef,
  WallFaceId,
} from '../../model/finish-regions'
import type { Project } from '../../model/types'
import { facetWallId } from '../../scene/bay-node-id'
import { GROUND_FLOOR_ID, projectWithBays } from '../handlers/bay-commands-test-support'
import { exteriorScope } from './finish-region-fixture'

const BOTTOM: HeightRef = { from: 'bottom', mm: 0 }
const DADO_TOP: HeightRef = { from: 'bottom', mm: 900 }

/** A side of the wall that hosts the sample bays. */
export const SOUTH_SIDE: WallFaceId = { wallId: 'south', side: 'right' }

export function facetSide(
  facet: number,
  side: WallFaceId['side'] = 'right',
  bayId = 'bay-1',
): WallFaceId {
  return { wallId: facetWallId(bayId, facet), side }
}

/** The whole right side of each of the given facets of `bay-1`. */
export function facetSides(...facets: number[]): WallFaceId[] {
  return facets.map((facet) => facetSide(facet))
}

/** A band up to a dado height on the listed stretches. */
export function spanBand(...spans: FaceSpan[]): FinishRegionPart {
  return { kind: 'band', run: { kind: 'faces', spans }, bottom: BOTTOM, top: DADO_TOP }
}

/** A band up to a dado height on every face but those left out. With none, it has no list. */
export function allBand(...except: WallFaceId[]): FinishRegionPart {
  const run = { kind: 'all' as const, ...(except.length > 0 && { except }) }
  return { kind: 'band', run, bottom: BOTTOM, top: DADO_TOP }
}

/** The area `wainscot` on the outside of the ground floor, with the given parts. */
export function outsideArea(...parts: FinishRegionPart[]): FinishRegion {
  return { id: 'wainscot', scope: exteriorScope(GROUND_FLOOR_ID), parts }
}

/** A project with the bays on its ground floor and the given finish areas. */
export function projectWithAreas(bays: Bay[], finishRegions: FinishRegion[]): Project {
  return { ...projectWithBays({ ground: bays }), finishRegions }
}
