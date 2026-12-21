import {
  BUILTIN_ELEMENT_KINDS,
  createEmptyProject,
  createFloor,
  createPorch,
  deriveSceneGraph,
  type Point,
  type Porch,
  type PorchSupports,
  type SceneGraph,
} from '../../core'
import { closedWalls } from './harness-wall-runs'

// The `porch-inside-corner` scene: an L-shaped one-story house with a porch in the angle between its
// main block and its wing. The porch is the inside-corner sample of the core porch tests
// (`insideCornerPorch`), turned a quarter turn counterclockwise about the origin with the house, so
// that the angle opens to the south and east, toward the harness camera. The porch runs 3000 along
// the main block, 2000 deep, then turns as a bay 2000 wide along the wing, so it has an inside
// corner at (2000, 3000) between two open edges, where its roof takes a valley that runs up to the
// inside corner of the house at (0, 5000). The house has no roof, and its walls stand above the
// porch roof, so the porch roof and its valley show whole.

const GROUND_FLOOR_ID = 'ground'
/** Tall enough that the porch roof, 2900 high at the walls, meets them below their tops. */
const WALL_HEIGHT_MM = 3200
const GRADE_BELOW_FLOOR_MM = 600
const DECK_DROP_MM = 450
const PLATE_HEIGHT_MM = 2400
const ROOF_PITCH = 0.25
const ROOF_OVERHANG_MM = 300
/** The square supports of the core samples (`SAMPLE_SUPPORTS`), so the roof stands on columns. */
const SAMPLE_SUPPORTS: PorchSupports = {
  shape: 'square',
  columnWidth: 150,
  maximumSpacing: 2400,
  pierHeight: 0,
  pierWidth: 300,
}

/**
 * The wall center lines of the house, 100 inside its outer faces. The main block lies west of
 * x = 0 from y = 0 to 8000, the wing north of y = 5000 from x = 0 to 4000, and the inside corner of
 * the L is at (0, 5000).
 */
const HOUSE_OUTLINE: readonly Point[] = [
  { x: -100, y: 100 },
  { x: -100, y: 5100 },
  { x: 3900, y: 5100 },
  { x: 3900, y: 7900 },
  { x: -2900, y: 7900 },
  { x: -2900, y: 100 },
]

/**
 * The porch of the core sample `insideCornerPorch`, turned with the house, on the square supports
 * of the samples. Its attached edges lie on the outer wall faces.
 */
function insideCornerPorch(): Porch {
  return createPorch({
    id: 'porch-inside-corner',
    edges: [
      { id: 'south', start: { x: 2000, y: 0 } },
      { id: 'bay-west', start: { x: 2000, y: 3000 } },
      { id: 'bay-south', start: { x: 4000, y: 3000 } },
      { id: 'wing-wall', start: { x: 4000, y: 5000 }, kind: 'attached' },
      { id: 'main-wall', start: { x: 0, y: 5000 }, kind: 'attached' },
      { id: 'west-end', start: { x: 0, y: 0 } },
    ],
    deckDrop: DECK_DROP_MM,
    plateHeight: PLATE_HEIGHT_MM,
    supports: SAMPLE_SUPPORTS,
    roof: { pitch: ROOF_PITCH, overhang: ROOF_OVERHANG_MM },
  })
}

function insideCornerPorchScene(): SceneGraph {
  const floor = createFloor('Ground', {
    id: GROUND_FLOOR_ID,
    defaultCeilingHeight: WALL_HEIGHT_MM,
    walls: closedWalls(HOUSE_OUTLINE, 'house'),
  })
  const project = {
    ...createEmptyProject({
      name: 'Porch in an inside corner',
      units: 'metric',
      period: 'victorian',
      appVersion: 'harness',
    }),
    floors: [{ ...floor, porches: [insideCornerPorch()] }],
    site: { gradeElevation: -GRADE_BELOW_FLOOR_MM },
  }
  return deriveSceneGraph(project, BUILTIN_ELEMENT_KINDS)
}

/** The inside-corner porch fixture, spread into `HARNESS_FIXTURES`. */
export const INSIDE_CORNER_PORCH_HARNESS_FIXTURES = {
  // eslint-disable-next-line @typescript-eslint/naming-convention -- scene id is a URL query value, not a code identifier
  'porch-inside-corner': insideCornerPorchScene(),
} as const
