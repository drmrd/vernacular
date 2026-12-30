import {
  builtinBrickSizes,
  builtinCladdingPatterns,
  exteriorRegionRef,
  getEntry,
  inBrickSize,
  storyExteriorRef,
  surfaceKey,
  treatmentForPattern,
  type PatternFinish,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../core'

// The surfaces of the `every-roof-building` scenes that get a cladding, so that the front and the
// rear picture together show every kind of pattern a cladding has. A wall is named on each of its
// outdoor sides: both sides for the garden walls `wing-2` and `wing-3`, which have the open court on
// one side and the garden on the other.
const BUILDING_CLADDINGS: readonly (readonly [SurfaceRef, string])[] = [
  [storyExteriorRef('ground'), 'brick-flemish-bond'],
  [storyExteriorRef('upper'), 'clapboard'],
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

function claddingStore(
  claddings: readonly (readonly [SurfaceRef, string])[],
): Record<string, SurfaceTreatment> {
  return Object.fromEntries(
    claddings.map(([ref, claddingId]) => [surfaceKey(ref), claddingTreatment(claddingId)]),
  )
}

/** The paint store that clads the building of the `every-roof-building` scenes. */
export function cladBuildingPaintStore(): Record<string, SurfaceTreatment> {
  return claddingStore(BUILDING_CLADDINGS)
}

// The one story of the `image-textures` room. The hand-built shell has no plan geometry, so a story
// finish does not show on it.
const HARNESS_STORY = storyExteriorRef('demo')

/** The harness room in the cladding of that id, or undefined when no cladding has it. */
export function harnessCladdingPaintStore(
  claddingId: string,
): Record<string, SurfaceTreatment> | undefined {
  const cladding = getEntry(builtinCladdingPatterns, claddingId)
  return cladding && { [surfaceKey(HARNESS_STORY)]: treatmentForPattern(cladding) }
}

/** The harness room in Flemish bond at the listed brick size of that id, if there is one. */
export function harnessBrickSizePaintStore(
  sizeId: string,
): Record<string, SurfaceTreatment> | undefined {
  const size = getEntry(builtinBrickSizes, sizeId)
  const flemish = claddingTreatment('brick-flemish-bond') as PatternFinish
  return size && { [surfaceKey(HARNESS_STORY)]: inBrickSize(flemish, size) }
}

/** The harness room in brick, with a second cladding on its east wall. */
export function brickAndSidingPaintStore(): Record<string, SurfaceTreatment> {
  return claddingStore([
    [HARNESS_STORY, 'brick-flemish-bond'],
    [exteriorRegionRef('east', 'right'), 'clapboard'],
  ])
}

/** The stack of the chimney scenes in common bond. */
export function brickStackPaintStore(): Record<string, SurfaceTreatment> {
  return claddingStore([[{ kind: 'chimney', chimneyId: 'stack' }, 'brick-common-bond']])
}
