import { setPorchOutline, setPorchOutlineAndSteps } from '../commands/handlers/porch-commands'
import {
  porchDispatcher,
  projectWithPorches,
} from '../commands/handlers/porch-commands-test-support'
import { GROUND_FLOOR_ID } from '../commands/handlers/roof-commands-test-support'
import { createWall } from '../model/factories'
import type { Porch, PorchEdge } from '../model/porch'
import type { RoofEdgeKind } from '../model/roof'
import type { Point, Project, Wall } from '../model/types'
import { porchArmPlacement, type PorchArmPlacement } from './porch-arm'
import { startingPorch } from './starting-porch'

export const PORCH_ID = 'porch-front'
const WALL_THICKNESS_MM = 200
const HOUSE_WIDTH_MM = 8000
const HOUSE_DEPTH_MM = 6000
/** The outer faces of the west, south, and east walls, and how far south the porch reaches. */
const WEST_FACE_X = -WALL_THICKNESS_MM / 2
const SOUTH_FACE_Y = -WALL_THICKNESS_MM / 2
const EAST_FACE_X = HOUSE_WIDTH_MM + WALL_THICKNESS_MM / 2
const PORCH_FRONT_Y = -2100

/** The roof edge kind of each open edge, under the rounded corner where the edge starts. */
export type OpenKinds = ReadonlyMap<string, RoofEdgeKind>
type KindEntries = [string, RoofEdgeKind][]

export function kindsOf(...entries: KindEntries): OpenKinds {
  return new Map(entries)
}

export function rectangle(
  [west, south]: [number, number],
  [east, north]: [number, number],
): Point[] {
  return [
    { x: west, y: south },
    { x: east, y: south },
    { x: east, y: north },
    { x: west, y: north },
  ]
}

/** Walls on the center lines of an 8000 by 6000 house, their outer faces 100 mm outside them. */
function houseWalls(): Wall[] {
  const corners = rectangle([0, 0], [HOUSE_WIDTH_MM, HOUSE_DEPTH_MM])
  return corners.map((corner, index) =>
    createWall(corner, corners[(index + 1) % corners.length]!, {
      id: `wall-${index}`,
      thickness: WALL_THICKNESS_MM,
    }),
  )
}

export function drawnPorch(corners: readonly Point[]): Porch {
  return startingPorch({ id: PORCH_ID, corners, walls: houseWalls(), period: 'contemporary' })
}

/** A shed porch along the whole south face, its eave on the front and a gable at each end. */
export const SHED = drawnPorch(rectangle([WEST_FACE_X, PORCH_FRONT_Y], [EAST_FACE_X, SOUTH_FACE_Y]))

export const FRONT = '-100,-2100'
export const EAST_END = '8100,-2100'
export const WEST_END = '-100,-100'

function cornerKey({ x, y }: Point): string {
  return `${Math.round(x)},${Math.round(y)}`
}

export function openKinds(outline: readonly PorchEdge[]): OpenKinds {
  return new Map(
    outline
      .filter((edge) => edge.kind === 'open')
      .map((edge) => [cornerKey(edge.start), edge.roofEdge ?? 'eave']),
  )
}

function withOpenKinds(porch: Porch, kinds: OpenKinds): PorchEdge[] {
  return porch.outline.map((edge) => {
    const kind = kinds.get(cornerKey(edge.start))
    return kind === undefined ? edge : { ...edge, roofEdge: kind }
  })
}

export function projectWithShed(): Project {
  const project = projectWithPorches({ ground: [SHED] })
  const [floor] = project.floors
  if (floor === undefined) throw new Error('The project has a ground floor')
  floor.walls = houseWalls()
  return project
}

function joined(placement: PorchArmPlacement): { outline: PorchEdge[]; steps: Porch['steps'] } {
  if (!('outline' in placement)) throw new Error(`Expected an outline, got ${placement.refusal}`)
  return placement
}

export function addArm(project: Project, arm: readonly Point[]) {
  return joined(porchArmPlacement(project, { floorId: GROUND_FLOOR_ID, porchId: PORCH_ID }, arm))
}

function projectWithShedSetTo(kinds: OpenKinds): Project {
  const project = projectWithShed()
  const { status } = porchDispatcher(project).dispatch(
    setPorchOutline(GROUND_FLOOR_ID, PORCH_ID, withOpenKinds(SHED, kinds)),
  )
  if (status !== 'applied') throw new Error(`Expected the roof edges to be set, got ${status}`)
  return project
}

/** The arm added after the roof edges of the shed were set as the roof side buttons set them. */
export function addArmAfterSetting(arm: readonly Point[], kinds: OpenKinds) {
  return addArm(projectWithShedSetTo(kinds), arm)
}

/** The second arm added once the first one is stored, on a shed whose roof edges were set. */
export function addSecondArmAfterSetting(
  [first, second]: readonly [readonly Point[], readonly Point[]],
  kinds: OpenKinds,
) {
  const project = projectWithShedSetTo(kinds)
  const storeFirst = setPorchOutlineAndSteps(GROUND_FLOOR_ID, PORCH_ID, addArm(project, first))
  const { status } = porchDispatcher(project).dispatch(storeFirst)
  if (status !== 'applied') throw new Error(`Expected the first arm to be stored, got ${status}`)
  return addArm(project, second)
}
