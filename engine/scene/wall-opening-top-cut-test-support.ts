import type * as THREE from 'three'

import type { OpeningSceneNode, Point, RoofPoint } from '../../core'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'

import { buildWalls } from './wall-builder'
import { centeredOpening, meshesOf, SPLIT_X, WALL_LENGTH } from './wall-test-support'
import { ALONG_X, alongX, placedWall, type Placement } from './wall-top-cut-test-support'

/** A wall from 0 to `WALL_LENGTH` with an opening in its middle, from `sill` up to `head`. */
export interface CutWindowWallCase {
  sill: number
  head: number
  topCut?: RoofPoint[][]
  /** Where a second wall from the far end runs to, which miters that end. */
  turnsTo?: Point
  /** The opening type, a double hung window unless named. */
  type?: string
}

function placedWindow(
  { sill, head, type = 'double-hung-window' }: CutWindowWallCase,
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
    center: placement.toPlan({ x: SPLIT_X, y: 0 }),
    along: turned({ x: 1, y: 0 }),
    normal: turned({ x: 0, y: 1 }),
  })
}

export function buildCutWindowWall(
  wall: CutWindowWallCase,
  placement: Placement = ALONG_X,
): THREE.Mesh {
  const ends = [
    { x: 0, y: 0 },
    { x: WALL_LENGTH, y: 0 },
  ]
  if (wall.turnsTo !== undefined) ends.push(wall.turnsTo)
  const { topCut } = wall
  const run = { ...alongX(0, WALL_LENGTH), ...(topCut !== undefined && { topCut }) }
  const walls = [placedWall(run, placement)]
  if (wall.turnsTo !== undefined) {
    const next = { start: ends[1]!, end: wall.turnsTo }
    walls.push({ ...placedWall(next, placement), id: 'wall:w2' })
  }
  const group = buildWalls({
    graph: {
      vertices: ends.map((end) => placement.toPlan(end)),
      edges: walls.map((_, index) => ({ a: index, b: index + 1, wallId: `w${index + 1}` })),
    },
    walls,
    openingsByWall: new Map([['w1', [placedWindow(wall, placement)]]]),
    materials: new NeutralMaterialProvider(),
  })
  return meshesOf(group).find((mesh) => mesh.userData.entityId === 'wall:w1')!
}
