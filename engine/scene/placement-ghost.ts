import * as THREE from 'three'

import type { GhostPrism, PlacementGhost, Point } from '../../core'

import { disposeObject } from './dispose-object'
import { edgeLines } from './edge-lines'
import { COMPONENTS_PER_VERTEX } from './geometry-utils'
import { prismFaces } from './upright-sheets'

/** A snapped ghost shows firmly enough to read as where the placement goes. */
const SNAPPED_OPACITY = 0.45
/** A floating ghost is fainter, so the moment a snap takes is seen. */
const FLOATING_OPACITY = 0.2

/** The ghost each group draws now, so an equal ghost builds nothing new. */
const drawnGhosts = new WeakMap<THREE.Group, PlacementGhost>()

/**
 * An empty group for a placement ghost. It belongs beside the scene root, never under it, so
 * picking, aiming, the scene bounds, and the reconciler never see the ghost.
 */
export function createPlacementGhostGroup(): THREE.Group {
  return new THREE.Group()
}

function pointsEqual(a: readonly Point[], b: readonly Point[]): boolean {
  return (
    a.length === b.length &&
    a.every((point, index) => point.x === b[index]!.x && point.y === b[index]!.y)
  )
}

function prismsEqual(a: GhostPrism, b: GhostPrism): boolean {
  return a.bottom === b.bottom && a.top === b.top && pointsEqual(a.footprint, b.footprint)
}

function ghostsEqual(a: PlacementGhost, b: PlacementGhost): boolean {
  return (
    a.color === b.color &&
    a.snapped === b.snapped &&
    a.prisms.length === b.prisms.length &&
    a.prisms.every((prism, index) => prismsEqual(prism, b.prisms[index]!))
  )
}

/**
 * Unlit and see-through, tested against depth so the house hides what stands behind it, and
 * writing no depth so the ghost never hides itself or what lies behind it.
 */
function ghostMaterial({ color, snapped }: PlacementGhost): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: snapped ? SNAPPED_OPACITY : FLOATING_OPACITY,
    depthWrite: false,
    depthTest: true,
  })
}

/** A prism's mesh and its edges at full strength, so the steps read as steps. */
function prismObjects(
  { footprint, bottom, top }: GhostPrism,
  materials: { surface: THREE.Material; edges: THREE.Material },
): THREE.Object3D[] {
  const geometry = new THREE.BufferGeometry()
  const { positions } = prismFaces([...footprint], bottom, top)
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(positions, COMPONENTS_PER_VERTEX),
  )
  return [new THREE.Mesh(geometry, materials.surface), edgeLines(geometry, materials.edges)]
}

/**
 * Draws `ghost` into `group`, freeing what the group drew before; `null` empties it. An equal
 * ghost leaves the group as it is. Nothing in the group casts or receives a shadow.
 */
export function reconcilePlacementGhost(group: THREE.Group, ghost: PlacementGhost | null): void {
  const drawn = drawnGhosts.get(group)
  if (drawn !== undefined && ghost !== null && ghostsEqual(drawn, ghost)) return
  disposeObject(group)
  group.clear()
  drawnGhosts.delete(group)
  if (ghost === null) return
  const materials = {
    surface: ghostMaterial(ghost),
    edges: new THREE.LineBasicMaterial({ color: ghost.color }),
  }
  for (const prism of ghost.prisms) group.add(...prismObjects(prism, materials))
  drawnGhosts.set(group, ghost)
}
