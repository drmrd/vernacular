import * as THREE from 'three'
import { expect } from 'vitest'

import {
  colorFromHex,
  createFloor,
  roofSceneNode,
  solidTreatment,
  surfaceKey,
  type GableWallNode,
  type Project,
  type RoofSceneNode,
  type SurfaceRef,
} from '../../core'
import { GABLE_KINDS, HIP_KINDS, sampleRoof } from '../../core/roof/roof-samples-test-support'
import type { SurfaceRole } from '../materials/material-provider'
import { materialGroups, type MaterialGroup } from '../testing'

import { pickScene } from './pick-scene'

const FLOOR_ID = 'f1'
const CEILING_HEIGHT = 2700

function sampleNodeOf(kinds: typeof HIP_KINDS): RoofSceneNode {
  const floor = createFloor('Ground', {
    id: FLOOR_ID,
    elevation: 0,
    defaultCeilingHeight: CEILING_HEIGHT,
  })
  return roofSceneNode(sampleRoof(kinds), floor)
}

/** The node of the sample hip roof (10 by 6 m, pitch 0.5) on a floor at elevation 0; a new object on every call. */
export function sampleHipRoofNode(): RoofSceneNode {
  return sampleNodeOf(HIP_KINDS)
}

/** The node of the sample gable roof (the short sides are gable ends) on a floor at elevation 0; a new object on every call. */
export function sampleGableRoofNode(): RoofSceneNode {
  return sampleNodeOf(GABLE_KINDS)
}

export const PRECISION = 5

export const expectCloseTo = (actual: ArrayLike<number>, expected: ArrayLike<number>): void => {
  expect(actual).toHaveLength(expected.length)
  Array.from(actual).forEach((value, index) =>
    expect(value).toBeCloseTo(expected[index]!, PRECISION),
  )
}

/** "plan x,plan y,height" of each distinct vertex, sorted; plan y runs along negative world z. */
export const cornersOf = (mesh: THREE.Mesh): string[] => {
  const attribute = mesh.geometry.getAttribute('position')
  const keys = Array.from({ length: attribute.count }, (_, vertex) =>
    [attribute.getX(vertex), 0 - attribute.getZ(vertex), attribute.getY(vertex)]
      .map((value) => String(Math.round(value)))
      .join(','),
  )
  return [...new Set(keys)].sort()
}

/** A paint map giving each of `refs` the same solid finish. */
export const paintOf = (...refs: SurfaceRef[]): Project['paint'] =>
  Object.fromEntries(
    refs.map((ref) => [surfaceKey(ref), solidTreatment(colorFromHex('#aa5522'), 'finish')]),
  )

/** The sample gable roof with only its east gable wall, overridden as asked. */
export const eastWallOnly = (overrides: Partial<GableWallNode> = {}): RoofSceneNode => {
  const node = sampleGableRoofNode()
  return { ...node, gableWalls: [{ ...node.gableWalls[0]!, ...overrides }] }
}

export const nameOfGroup = (mesh: THREE.Mesh, group: MaterialGroup): string =>
  (mesh.material as THREE.Material[])[group.materialIndex]!.name

export const groupOfRole = (mesh: THREE.Mesh, role: SurfaceRole): MaterialGroup => {
  const found = materialGroups(mesh.geometry).find((group) => {
    const name = nameOfGroup(mesh, group)
    return name === role || name.startsWith(`${role}|`)
  })
  if (found === undefined) throw new Error(`no material group for the role ${role}`)
  return found
}

/** The vertex numbers a material group draws, whether or not the geometry is indexed. */
export const verticesOf = (mesh: THREE.Mesh, group: MaterialGroup): number[] => {
  const index = mesh.geometry.getIndex()
  return Array.from({ length: group.count }, (_, offset) =>
    index === null ? group.start + offset : index.getX(group.start + offset),
  )
}

export const positionsOfGroup = (mesh: THREE.Mesh, group: MaterialGroup): number[] => {
  const attribute = mesh.geometry.getAttribute('position')
  return verticesOf(mesh, group).flatMap((vertex) => [
    attribute.getX(vertex),
    attribute.getY(vertex),
    attribute.getZ(vertex),
  ])
}

export const uvsOfGroup = (mesh: THREE.Mesh, group: MaterialGroup): number[] => {
  const attribute = mesh.geometry.getAttribute('uv')
  return verticesOf(mesh, group).flatMap((vertex) => [
    attribute.getX(vertex),
    attribute.getY(vertex),
  ])
}

/** The surface a click along the ray picks, or null. */
export const pickFrom = (
  group: THREE.Group,
  origin: [number, number, number],
  direction: [number, number, number],
): SurfaceRef | null =>
  pickScene(
    new THREE.Raycaster(new THREE.Vector3(...origin), new THREE.Vector3(...direction)),
    group,
  ).surface
