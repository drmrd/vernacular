import * as THREE from 'three'

import { worldToPlan, type RoofPoint } from '../../core'
import { readPositions } from '../testing'

import { addEdgeOverlay } from './edge-overlay'
import { ALONG_X, type Placement } from './wall-top-cut-test-support'

/** A line that the edge overlay draws, between two plan points at their heights. */
export interface OverlayLine {
  from: RoofPoint
  to: RoofPoint
}

/** The lines that the edge overlay draws on the mesh, placed as if its wall ran along plan x. */
export function edgeOverlayLines(mesh: THREE.Mesh, placement: Placement = ALONG_X): OverlayLine[] {
  addEdgeOverlay(mesh)
  mesh.updateMatrixWorld(true)
  const drawn = mesh.children.filter((child) => child instanceof THREE.LineSegments)
  return drawn.flatMap(({ geometry, matrixWorld }) => {
    const ends = readPositions(geometry as THREE.BufferGeometry).map(({ x, y, z }): RoofPoint => {
      const world = new THREE.Vector3(x, y, z).applyMatrix4(matrixWorld)
      return { ...placement.toLocal(worldToPlan(world)), height: world.y }
    })
    return ends.flatMap((from, index) => (index % 2 === 0 ? [{ from, to: ends[index + 1]! }] : []))
  })
}
