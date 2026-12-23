import {
  boxGutterPresetFor,
  createRoof,
  roofPresetFor,
  twoPlaneRoofPresetFor,
  type PeriodId,
  type Point,
  type Roof,
  type RoofEdge,
  type RoofEdgeKind,
  type RoofGutter,
} from '../../core'
import { BOW_WINDOW, CANTED_BAY, ORIEL, outerCornersOf } from './every-roof-building-bays'
import {
  MAIN_DEPTH_MM,
  MAIN_WIDTH_MM,
  WING_DEPTH_MM,
  WING_FAR_MM,
} from './every-roof-building-plan'

// The roofs of the `every-roof-building` scene, with the pitch, the overhang, the gambrel, and the
// gutters of the period, as the Roof tool and the roof inspector give them.

const CROSS_GABLE = { left: 3000, front: -1000, right: 7000, back: 3500 }
const COVERED_ROOF = { left: 4000, front: 4000, right: 6000, back: 6000 }

const ALL_EAVES: readonly RoofEdgeKind[] = ['eave', 'eave', 'eave', 'eave']

interface Rectangle {
  readonly left: number
  readonly front: number
  readonly right: number
  readonly back: number
}

/** The corners of a rectangle, counterclockwise from its front left. */
function cornersOf({ left, front, right, back }: Rectangle): Point[] {
  return [
    { x: left, y: front },
    { x: right, y: front },
    { x: right, y: back },
    { x: left, y: back },
  ]
}

function plainRoof(
  period: PeriodId,
  id: string,
  sides: { readonly corners: readonly Point[]; readonly kinds: readonly RoofEdgeKind[] },
): Roof {
  const { pitch, overhang } = roofPresetFor(period)
  const edges = sides.corners.map((start, index) => ({
    id: `${id}-${index}`,
    start,
    kind: sides.kinds[index] ?? 'eave',
  }))
  return createRoof({ id, pitch, overhang, edges })
}

/** A roof whose last side, from its last corner back to its first, runs along a wall. */
function roofAgainstAWall(period: PeriodId, id: string, corners: readonly Point[]): Roof {
  const lastSide = corners.length - 1
  const kinds = corners.map((_, side) => (side === lastSide ? 'abutting' : 'eave'))
  return plainRoof(period, id, { corners, kinds })
}

function withGutter(edge: RoofEdge, gutter: RoofGutter): RoofEdge {
  return edge.kind === 'eave' ? { ...edge, gutter } : edge
}

/** The gambrel over the upper story, with gables east and west and a box gutter on both eaves. */
function mainGambrel(period: PeriodId): Roof {
  const { width, depth, liner } = boxGutterPresetFor(period)
  const roof = plainRoof(period, 'main-gambrel', {
    corners: cornersOf({ left: 0, front: 0, right: MAIN_WIDTH_MM, back: MAIN_DEPTH_MM }),
    kinds: ['eave', 'gable', 'eave', 'gable'],
  })
  return {
    ...roof,
    ...twoPlaneRoofPresetFor(period, 'gambrel'),
    outline: roof.outline.map((edge) => withGutter(edge, { kind: 'box', width, depth, liner })),
  }
}

/** The covered roof is one nobody sees: it pins a roof that the main roof covers entirely. */
export function upperRoofs(period: PeriodId): Roof[] {
  return [
    plainRoof(period, 'covered-roof', { corners: cornersOf(COVERED_ROOF), kinds: ALL_EAVES }),
    mainGambrel(period),
    plainRoof(period, 'cross-gable', {
      corners: cornersOf(CROSS_GABLE),
      kinds: ['gable', 'eave', 'gable', 'eave'],
    }),
    roofAgainstAWall(period, 'oriel-roof', outerCornersOf(ORIEL)),
  ]
}

export function groundRoofs(period: PeriodId): Roof[] {
  const wing = { left: MAIN_WIDTH_MM, front: 0, right: WING_FAR_MM, back: WING_DEPTH_MM }
  return [
    roofAgainstAWall(period, 'wing-roof', cornersOf(wing)),
    roofAgainstAWall(period, 'bay-roof', outerCornersOf(CANTED_BAY)),
    roofAgainstAWall(period, 'bow-roof', outerCornersOf(BOW_WINDOW)),
  ]
}
