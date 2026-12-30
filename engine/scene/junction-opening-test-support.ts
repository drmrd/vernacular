import type * as THREE from 'three'

import { linePath } from '../../core'
import type { OpeningSceneNode, Wall } from '../../core'
import { shift, subtract, unit } from '../../core/geometry/vector'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'
import { buildFloorWalls } from './wall-builder'
import { centeredOpening, horizontalWall, meshesOf } from './wall-test-support'

export const WALL_MM = 2438
export const DOOR_WIDTH = 813
export const DOOR_HEIGHT = 2032
export const DOOR_FROM = 160

/** An opening by its type and size, `from` the start of its wall in millimeters. */
export interface Cut {
  readonly type: string
  readonly from: number
  readonly width: number
  readonly height: number
  readonly sill: number
}

export const DOOR: Cut = {
  type: 'single-swing-door',
  from: DOOR_FROM,
  width: DOOR_WIDTH,
  height: DOOR_HEIGHT,
  sill: 0,
}

export function openingOn(wall: Wall, { type, from, width, height, sill }: Cut): OpeningSceneNode {
  const along = unit(subtract(wall.end, wall.start))
  return centeredOpening({
    type,
    hostWallId: wall.id,
    center: shift(wall.start, along, from + width / 2),
    along,
    normal: { x: -along.y, y: along.x },
    width,
    height,
    sillHeight: sill,
    hostThickness: wall.thickness,
  })
}

/** The wall meshes of a floor of these walls, `WALL_MM` high where `heights` names no other. */
export function meshesFor(
  walls: readonly Wall[],
  openings: OpeningSceneNode[] = [],
  heights: readonly number[] = [],
): THREE.Mesh[] {
  const nodes = walls.map((wall, index) =>
    horizontalWall({
      id: `wall:${wall.id}`,
      path: linePath(wall.start, wall.end),
      thickness: wall.thickness,
      height: heights[index] ?? WALL_MM,
    }),
  )
  const materials = new NeutralMaterialProvider()
  return meshesOf(buildFloorWalls({ walls: nodes, openings, materials }))
}

export const fillsOf = (meshes: readonly THREE.Mesh[]): THREE.Mesh[] =>
  meshes.filter((mesh) => mesh.userData.junctionKey !== undefined)
