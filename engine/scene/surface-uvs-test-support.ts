import * as THREE from 'three'

import { planToWorld } from '../../core'
import type { Point } from '../../core'
import { materialGroups, readPositions } from '../testing'
import { surfaceTableOf } from './wall-surface-table'

export const worldPositions = (...points: { plan: Point; height: number }[]): number[] =>
  points.flatMap(({ plan, height }) => {
    const world = planToWorld(plan, height)
    return [world.x, world.y, world.z]
  })

export type Side = 'left' | 'right'

export interface FaceVertex {
  world: THREE.Vector3
  u: number
  v: number
}

/** The vertices of the long face on `side` where they stand, with the coordinates written for them. */
export function faceVertices(mesh: THREE.Mesh, side: Side): FaceVertex[] {
  const geometry = mesh.geometry as THREE.BufferGeometry
  const uv = geometry.getAttribute('uv')
  const positions = readPositions(geometry)
  const group = materialGroups(geometry).find((candidate) => {
    const ref = surfaceTableOf(mesh)?.[candidate.materialIndex]
    return ref?.kind === 'wall-face' && ref.side === side
  })
  if (uv === undefined) throw new Error('the wall mesh has no uv attribute')
  if (group === undefined) throw new Error(`the wall mesh has no ${side} face`)
  mesh.updateWorldMatrix(true, false)
  return positions.slice(group.start, group.start + group.count).map((position, offset) => ({
    world: new THREE.Vector3(position.x, position.y, position.z).applyMatrix4(mesh.matrixWorld),
    u: uv.getX(group.start + offset),
    v: uv.getY(group.start + offset),
  }))
}
