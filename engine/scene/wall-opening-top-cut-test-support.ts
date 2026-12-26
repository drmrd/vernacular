import type * as THREE from 'three'

import type { OpeningSceneNode, PlanarGraph, Point, RoofPoint } from '../../core'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'

import { buildWalls } from './wall-builder'
import { centeredOpening, meshesOf, SPLIT_X, VOID_WIDTH, WALL_LENGTH } from './wall-test-support'
import { ALONG_X, alongX, placedWall, type Placement } from './wall-top-cut-test-support'

export const SILL = 900
/** A head that lies under every cut of these walls. */
export const LOW_HEAD = 2100
export const VOID_LEFT = SPLIT_X - VOID_WIDTH / 2
export const VOID_RIGHT = SPLIT_X + VOID_WIDTH / 2

/** A wall from 0 to `WALL_LENGTH` with an opening from `sill` up to `head`, in its middle. */
export interface CutWindowWallCase {
  sill: number
  head: number
  topCut?: RoofPoint[][]
  /** Where a second wall from the far end runs to, which miters that end. */
  turnsTo?: Point
  /** The opening type, a double hung window unless named. */
  type?: string
  /** How far along the wall the middle of the opening is, the middle of the wall unless given. */
  center?: number
  /** Splits the wall at its middle; the edge past the split also covers these walls. */
  coveredPastTheSplit?: string[]
}

function placedWindow(
  { sill, head, type = 'double-hung-window', center = SPLIT_X }: CutWindowWallCase,
  placement: Placement,
): OpeningSceneNode {
  const origin = placement.toPlan({ x: 0, y: 0 })
  const turned = (local: Point): Point => {
    const { x, y } = placement.toPlan(local)
    return { x: x - origin.x, y: y - origin.y }
  }
  return centeredOpening({
    type,
    sillHeight: sill,
    height: head - sill,
    center: placement.toPlan({ x: center, y: 0 }),
    along: turned({ x: 1, y: 0 }),
    normal: turned({ x: 0, y: 1 }),
  })
}

/** One edge, or two where the wall turns, or two of one wall where it is split. */
function windowWallGraph(
  { turnsTo, coveredPastTheSplit: covers }: CutWindowWallCase,
  placement: Placement,
): PlanarGraph {
  const points: Point[] = [
    { x: 0, y: 0 },
    { x: WALL_LENGTH, y: 0 },
  ]
  if (turnsTo !== undefined) points.push(turnsTo)
  if (covers !== undefined) points.splice(1, 0, { x: SPLIT_X, y: 0 })
  return {
    vertices: points.map((point) => placement.toPlan(point)),
    edges: points.slice(1).map((_, index) => ({
      a: index,
      b: index + 1,
      wallId: covers === undefined ? `w${index + 1}` : 'w1',
      ...(covers !== undefined && index > 0 && { covers }),
    })),
  }
}

/** The meshes of the wall with the opening, one for each of its edges. */
export function buildCutWindowWalls(
  wall: CutWindowWallCase,
  placement: Placement = ALONG_X,
): THREE.Mesh[] {
  const { topCut, turnsTo } = wall
  const run = { ...alongX(0, WALL_LENGTH), ...(topCut !== undefined && { topCut }) }
  const walls = [placedWall(run, placement)]
  if (turnsTo !== undefined) {
    const next = { start: { x: WALL_LENGTH, y: 0 }, end: turnsTo }
    walls.push({ ...placedWall(next, placement), id: 'wall:w2' })
  }
  const group = buildWalls({
    graph: windowWallGraph(wall, placement),
    walls,
    openingsByWall: new Map([['w1', [placedWindow(wall, placement)]]]),
    materials: new NeutralMaterialProvider(),
  })
  return meshesOf(group).filter((mesh) => mesh.userData.entityId === 'wall:w1')
}

export function buildCutWindowWall(
  wall: CutWindowWallCase,
  placement: Placement = ALONG_X,
): THREE.Mesh {
  return buildCutWindowWalls(wall, placement)[0]!
}
