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
import { drawPlan } from './draw-plan'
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

/** The plan of a story, drawn from the walls and the outdoor faces that its floor derives. */
export function planOf(floor: Floor, entries: readonly Entry[], roomRecords: RoomRecord[] = []) {
  const paint = Object.fromEntries(entries.map(([ref, finish]) => [surfaceKey(ref), finish]))
  const graph = deriveSceneGraph({ ...houseProject(floor), paint, roomRecords })
  const faces = outdoorFaces(graph.planGeometry![0]!)
  const recorder = recordingContext()
  drawPlan(recorder.ctx, {
    walls: graph.walls,
    openings: toDrawableOpenings(graph.openings, new Set()),
    viewport: VIEWPORT,
    width: 800,
    height: 600,
    selectedIds: new Set(),
    surfacePaint: {
      activeSurface: null,
      treatmentForFace: wallFaceFinish(paint, { floorId: floor.id, faces }),
    },
  })
  return recorder
}

type Plan = Pick<ReturnType<typeof planOf>, 'paintedPaths'>

export const stripsIn = (
  plan: Plan,
  finish: SurfaceTreatment,
  viewport: Viewport = VIEWPORT,
): Point[][] => fillsOf(plan, surfaceTintHex(finish), viewport)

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
