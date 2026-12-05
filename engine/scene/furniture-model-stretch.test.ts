import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import {
  createFloor,
  createFurnitureInstance,
  deriveFurnitureNode,
  type FurnitureFit,
  type FurnitureSceneNode,
} from '../../core'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'

import { assembleFloorRoot } from './floor-subgroups'
import { buildFurnitureMassing } from './furniture-builder'
import { buildFurnitureModelGroup, normalizeModelIntoBox } from './furniture-model'

const POSITION = { x: 3200, y: 1700 }
const FOOTPRINT = { width: 2000, depth: 500 }
const HEIGHT = 4000
const ELEVATION_Z = 2700
const CUBE_SIZE = 1000
const TURN_DEGREES = 30
const TOLERANCE_MM = 1

function cubeModel(): THREE.Group {
  const model = new THREE.Group()
  model.add(new THREE.Mesh(new THREE.BoxGeometry(CUBE_SIZE, CUBE_SIZE, CUBE_SIZE)))
  return model
}

function nodeWith(fit: FurnitureFit | undefined, rotation = 0): FurnitureSceneNode {
  const instance = createFurnitureInstance({
    assetRef: { scope: 'user', contentHash: 'stretch' },
    position: POSITION,
    footprint: FOOTPRINT,
    rotation,
    elevationZ: ELEVATION_Z,
    height: HEIGHT,
    ...(fit === undefined ? {} : { fit }),
  })
  return deriveFurnitureNode(createFloor('Ground'), instance)
}

function placedBounds(node: FurnitureSceneNode): THREE.Box3 {
  const group = buildFurnitureModelGroup(cubeModel(), node)
  group.updateMatrixWorld(true)
  return new THREE.Box3().setFromObject(group)
}

function sizeOf(box: THREE.Box3): THREE.Vector3 {
  return box.getSize(new THREE.Vector3())
}

describe('furniture model stretch fit', () => {
  it('stretches a model to the footprint and the height on all three axes', () => {
    const bounds = placedBounds(nodeWith('stretch'))
    const size = sizeOf(bounds)
    const center = bounds.getCenter(new THREE.Vector3())

    expect.soft(size.x).toBeCloseTo(FOOTPRINT.width, 0)
    expect.soft(size.z).toBeCloseTo(FOOTPRINT.depth, 0)
    expect.soft(size.y).toBeCloseTo(HEIGHT, 0)
    expect.soft(bounds.min.y).toBeCloseTo(ELEVATION_Z, 0)
    expect.soft(center.x).toBeCloseTo(POSITION.x, 0)
    expect.soft(center.z).toBeCloseTo(-POSITION.y, 0)
  })

  it('lands on the same world bounds as the furniture box for a piece turned 30 degrees', () => {
    const node = nodeWith('stretch', TURN_DEGREES)
    const box = buildFurnitureMassing(node, new NeutralMaterialProvider())
    const modelGroup = buildFurnitureModelGroup(cubeModel(), node)
    assembleFloorRoot({ id: 'floor:stretch', kind: 'floor', name: 'Ground', elevation: 0 }, [
      box,
      modelGroup,
    ]).updateMatrixWorld(true)

    const boxBounds = new THREE.Box3().setFromObject(box)
    const modelBounds = new THREE.Box3().setFromObject(modelGroup)

    for (const axis of ['x', 'y', 'z'] as const) {
      expect.soft(Math.abs(modelBounds.min[axis] - boxBounds.min[axis])).toBeLessThan(TOLERANCE_MM)
      expect.soft(Math.abs(modelBounds.max[axis] - boxBounds.max[axis])).toBeLessThan(TOLERANCE_MM)
    }
  })

  it.each([
    ['no fit', undefined],
    ['a contain node', 'contain' as const],
    ['an unknown fit value', 'cover' as never],
  ])('keeps the uniform fit for %s', (_label, fit) => {
    const size = sizeOf(placedBounds(nodeWith(fit)))

    expect.soft(size.x).toBeCloseTo(FOOTPRINT.depth, 0)
    expect.soft(size.y).toBeCloseTo(FOOTPRINT.depth, 0)
    expect.soft(size.z).toBeCloseTo(FOOTPRINT.depth, 0)
  })

  it('still returns null for a model that is flat on one axis when the fit is stretch', () => {
    const flat = new THREE.Group()
    flat.add(new THREE.Mesh(new THREE.BoxGeometry(CUBE_SIZE, 0, CUBE_SIZE)))

    expect(normalizeModelIntoBox(flat, nodeWith('stretch'))).toBeNull()
  })
})
