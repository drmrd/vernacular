import {
  HOUSE_WALL_THICKNESS_MM,
  houseFloor,
  houseProject,
  houseWall,
  houseWalls,
} from '../../core/bay/bay-house-test-support'
import {
  colorFromHex,
  deriveSceneGraph,
  outdoorFaces,
  patternTreatment,
  pointInPolygon,
  solidTreatment,
  surfaceKey,
  surfaceTintHex,
} from '../../core'
import type { Floor, Point, SurfaceRef, SurfaceTreatment } from '../../core'
import type { RoomRecord } from '../../core/model/types'
import { drawPlan, type DrawPlanOptions } from './draw-plan'
import { recordingContext } from './draw-plan-test-fixtures'
import { toDrawableOpenings } from './drawable-openings'
import { fillsOf } from './face-strip-test-support'
import { DEFAULT_PLAN_SCALE, type Viewport } from './viewport'
import { wallFaceFinish } from './wall-face-finish'

const VIEWPORT: Viewport = { scale: DEFAULT_PLAN_SCALE }
export const HALF_WALL_MM = HOUSE_WALL_THICKNESS_MM / 2
// A finish reaches this far from its face on the screen.
const REACH_PX = 4.25
const PATTERN_SCALE_MM = 200
// The house is this wide and this deep.
const EAST_MM = 8000
const NORTH_MM = 6000
// A finish reaches this far from its face, as millimeters here.
export const REACH_MM = REACH_PX / DEFAULT_PLAN_SCALE
/** How far from the centerline of a house wall the middle of its finish strip lies. */
export const MID = HALF_WALL_MM + REACH_MM / 2

const solid = (hex: string): SurfaceTreatment => solidTreatment(colorFromHex(hex), 'matte')
export const FINISHES = {
  stucco: solid('#e3c9a0'),
  clapboard: solid('#6f8791'),
  stone: solid('#7d766c'),
  paint: solid('#9aa583'),
  pattern: patternTreatment('running-bond', PATTERN_SCALE_MM, [
    colorFromHex('#b4593d'),
    colorFromHex('#eeeae0'),
  ]),
}

type Entry = readonly [SurfaceRef, SurfaceTreatment]

export const storyCladding = (treatment: SurfaceTreatment): Entry => [
  { kind: 'story-exterior', floorId: 'ground' },
  treatment,
]
export const roomSide = (wallId: string): Entry => [
  { kind: 'wall-face', wallId, side: 'left' },
  FINISHES.paint,
]

/** The scene of a story, with the outdoor faces and the finish lookup that the plan takes from it. */
function sceneOf(floor: Floor, entries: readonly Entry[], roomRecords: RoomRecord[] = []) {
  const paint = Object.fromEntries(entries.map(([ref, finish]) => [surfaceKey(ref), finish]))
  const graph = deriveSceneGraph({ ...houseProject(floor), paint, roomRecords })
  const outdoor = { floorId: floor.id, faces: outdoorFaces(graph.planGeometry![0]!) }
  return { graph, outdoor, treatmentForFace: wallFaceFinish(paint, outdoor) }
}

function drawingOf(
  { graph }: ReturnType<typeof sceneOf>,
  viewport: Viewport,
  surfacePaint: NonNullable<DrawPlanOptions['surfacePaint']>,
) {
  const recorder = recordingContext()
  drawPlan(recorder.ctx, {
    walls: graph.walls,
    openings: toDrawableOpenings(graph.openings, new Set()),
    viewport,
    width: 800,
    height: 600,
    selectedIds: new Set(),
    surfacePaint,
  })
  return recorder
}

/** The plan of a story, drawn from the walls and the outdoor faces that its floor derives. */
export function planOf(floor: Floor, entries: readonly Entry[], roomRecords: RoomRecord[] = []) {
  const scene = sceneOf(floor, entries, roomRecords)
  const { treatmentForFace } = scene
  return drawingOf(scene, VIEWPORT, { activeSurface: null, treatmentForFace })
}

/** What the marks of a drawing come from, beside the finishes of the story. */
export interface MarkedPlan {
  readonly entries?: readonly Entry[]
  readonly active?: SurfaceRef
  readonly highlighted?: SurfaceRef
  readonly scale?: number
  /** Leaves the outdoor faces out of the layer, as a caller that builds the layer by hand does. */
  readonly withoutFaces?: boolean
}

/** The plan of a story with an active or a highlighted surface. */
export function markedPlanOf(floor: Floor, options: MarkedPlan) {
  const { entries = [], active = null, highlighted = null, scale = DEFAULT_PLAN_SCALE } = options
  const scene = sceneOf(floor, entries)
  return drawingOf(
    scene,
    { scale },
    {
      activeSurface: active,
      highlightedSurface: highlighted,
      treatmentForFace: scene.treatmentForFace,
      ...(options.withoutFaces ? {} : { outdoor: scene.outdoor }),
    },
  )
}

type Plan = Pick<ReturnType<typeof planOf>, 'paintedPaths'>

export const stripsIn = (
  plan: Plan,
  finish: SurfaceTreatment,
  viewport: Viewport = VIEWPORT,
): Point[][] => fillsOf(plan, surfaceTintHex(finish), viewport)

/** The brass of the marks and of the line along an active wall. */
export const ACCENT_HEX = '#b5894a'

/** The names of the places that a brass strip holds. */
export function markedAt(
  plan: Plan,
  places: Record<string, Point>,
  viewport: Viewport = VIEWPORT,
): string[] {
  const marks = fillsOf(plan, ACCENT_HEX, viewport)
  return Object.entries(places)
    .filter(([, at]) => marks.some((mark) => pointInPolygon(at, mark)))
    .map(([name]) => name)
}

/** For each place, the names of the finishes whose strips hold it. */
export function finishesAt(
  plan: Plan,
  places: Record<string, Point>,
  viewport: Viewport = VIEWPORT,
): Record<string, string[]> {
  const holding = (place: Point): string[] =>
    Object.entries(FINISHES).flatMap(([name, finish]) =>
      stripsIn(plan, finish, viewport)
        .filter((strip) => pointInPolygon(place, strip))
        .map(() => name),
    )
  return Object.fromEntries(Object.entries(places).map(([name, at]) => [name, holding(at)]))
}

/** The middle of the strip at the middle of each wall of the house, outdoors and in the room. */
export const OUTDOORS = {
  south: { x: 4000, y: -MID },
  east: { x: EAST_MM + MID, y: 3000 },
  north: { x: 4000, y: NORTH_MM + MID },
  west: { x: -MID, y: 3000 },
}
export const INDOORS = {
  south: { x: 4000, y: MID },
  east: { x: EAST_MM - MID, y: 3000 },
  north: { x: 4000, y: NORTH_MM - MID },
  west: { x: MID, y: 3000 },
}

export const onEveryWall = (...names: string[]) => ({
  south: names,
  east: names,
  north: names,
  west: names,
})

export const withWalls = (...walls: Floor['walls']): Floor =>
  houseFloor([], { walls: [...houseWalls(), ...walls] })

/** The walls that close a yard north of the house, against its north wall. */
export function yardWalls(): Floor['walls'] {
  const northEast = { x: EAST_MM, y: 9000 }
  const northWest = { x: 0, y: 9000 }
  return [
    houseWall('yard-east', { x: EAST_MM, y: NORTH_MM }, northEast),
    houseWall('yard-north', northEast, northWest),
    houseWall('yard-west', northWest, { x: 0, y: NORTH_MM }),
  ]
}
