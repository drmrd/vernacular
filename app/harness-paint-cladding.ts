import {
  builtinCladdingPatterns,
  exteriorRegionRef,
  getEntry,
  surfaceKey,
  treatmentForPattern,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../core'

// The surfaces of the `every-roof-building` scenes that get a cladding, so that the front and the
// rear picture together show every kind of pattern a cladding has. A wall is named on each of its
// outdoor sides: both for the two walls round the open court.
const BUILDING_CLADDINGS: readonly (readonly [SurfaceRef, string])[] = [
  [{ kind: 'story-exterior', floorId: 'ground' }, 'brick-flemish-bond'],
  [{ kind: 'story-exterior', floorId: 'upper' }, 'clapboard'],
  [{ kind: 'chimney', chimneyId: 'main-stack' }, 'brick-common-bond'],
  [{ kind: 'chimney', chimneyId: 'wing-stack' }, 'brick-english-bond'],
  [exteriorRegionRef('wing-2', 'left'), 'coursed-stone'],
  [exteriorRegionRef('wing-2', 'right'), 'coursed-stone'],
  [exteriorRegionRef('wing-3', 'left'), 'board-and-batten'],
  [exteriorRegionRef('wing-3', 'right'), 'board-and-batten'],
  [exteriorRegionRef('upper-2', 'right'), 'stucco'],
  [exteriorRegionRef('upper-0', 'right'), 'shingle-siding'],
]

function claddingTreatment(claddingId: string): SurfaceTreatment {
  const cladding = getEntry(builtinCladdingPatterns, claddingId)
  if (cladding === undefined) throw new Error(`No built-in cladding has the id "${claddingId}"`)
  return treatmentForPattern(cladding)
}

/** The paint store that clads the building of the `every-roof-building` scenes. */
export function cladBuildingPaintStore(): Record<string, SurfaceTreatment> {
  return Object.fromEntries(
    BUILDING_CLADDINGS.map(([ref, claddingId]) => [surfaceKey(ref), claddingTreatment(claddingId)]),
  )
}
