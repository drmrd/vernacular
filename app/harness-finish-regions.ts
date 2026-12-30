import {
  builtinSurfacePatterns,
  finishRegionRef,
  getEntry,
  surfaceKey,
  treatmentForPattern,
  type FinishRegion,
  type SurfaceTreatment,
} from '../core'

/** The finish regions of one harness state, and the finish of each. */
interface HarnessFinishRegions {
  regions: readonly FinishRegion[]
  paint: Record<string, SurfaceTreatment>
}

const BAND_TOP_MM = 900

/** A band of 900 mm from the floor up, around the whole scope, in the built-in pattern of that id. */
function bandAroundScope(
  { id, scope }: Pick<FinishRegion, 'id' | 'scope'>,
  patternId: string,
): HarnessFinishRegions {
  const region: FinishRegion = {
    id,
    scope,
    parts: [
      {
        kind: 'band',
        run: { kind: 'all' },
        bottom: { from: 'bottom', mm: 0 },
        top: { from: 'bottom', mm: BAND_TOP_MM },
      },
    ],
  }
  const pattern = getEntry(builtinSurfacePatterns, patternId)!
  return {
    regions: [region],
    paint: { [surfaceKey(finishRegionRef(region))]: treatmentForPattern(pattern) },
  }
}

const NAMED_FINISH_REGIONS: ReadonlyMap<string | null, HarnessFinishRegions> = new Map([
  [
    'wainscot',
    bandAroundScope(
      { id: 'wainscot', scope: { kind: 'room', roomRecordId: 'left-room' } },
      'beadboard',
    ),
  ],
  [
    'brick-base',
    bandAroundScope(
      { id: 'brick-base', scope: { kind: 'story-exterior', floorId: 'ground' } },
      'brick-common-bond',
    ),
  ],
])

/**
 * Resolves the `&regions=` harness query parameter: `wainscot` lines the left room of the
 * `adjacent-rooms-finishes` scene in beadboard, and `brick-base` puts brick around the ground story
 * of the `every-roof-building` scenes. Any other value gives no region.
 */
export function resolveHarnessFinishRegions(
  regionsParam: string | null,
): HarnessFinishRegions | undefined {
  return NAMED_FINISH_REGIONS.get(regionsParam)
}
