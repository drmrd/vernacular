import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import { linePath, type OpeningPose, type OpeningSceneNode, type WallSceneNode } from '../../core'
import { sceneGraph, sceneNode } from '../../core/scene/scene-node-test-support'
import { readPositions, sceneOnce } from '../testing'
import { countFrees, totalFrees } from './dispose-count-test-support'
import { openingFillSashOf } from './opening-fill-builder'
import { applyOpeningPose } from './opening-motion'
import {
  doubleHungWindow,
  expectSameBox,
  fillOf,
  meshesOf,
  rootWith,
  singleSwingDoor,
  worldBoxOf,
} from './opening-motion-test-support'
import { createSelectionOutlineGroup, reconcileSelectionOutline } from './selection-outline'

const SHUT: OpeningPose = { primary: 0 }
const HALF_OPEN: OpeningPose = { primary: 0.5 }
const OPEN: OpeningPose = { primary: 1 }
const HUNDREDTHS = 100

function sceneWith(node: OpeningSceneNode, { outlineFirst }: { outlineFirst: boolean }) {
  const root = rootWith(node)
  const outline = createSelectionOutlineGroup()
  const scene = new THREE.Group().add(...(outlineFirst ? [outline, root] : [root, outline]))
  /** Poses the opening and draws one frame, as the renderer updates the matrices for it. */
  const show = (pose: OpeningPose) => {
    applyOpeningPose(root, node, pose)
    scene.updateMatrixWorld()
  }
  const select = () => reconcileSelectionOutline(root, new Set([node.id]), outline)
  return { root, outline, scene, fill: fillOf(root, node), show, select }
}

/**
 * The ends of each outline mesh where its matrix puts them now. Nothing here updates a matrix,
 * so an outline that is a frame late reads as late.
 */
function drawnLines(outline: THREE.Group): THREE.Vector3[][] {
  return (outline.children as THREE.LineSegments[]).map(({ geometry, matrixWorld }) =>
    readPositions(geometry).map(({ x, y, z }) =>
      new THREE.Vector3(x, y, z).applyMatrix4(matrixWorld),
    ),
  )
}

const drawnBoxOf = (outline: THREE.Group) =>
  new THREE.Box3().setFromPoints(drawnLines(outline).flat())

function keyOfBox({ min, max }: THREE.Box3): string {
  return [...min.toArray(), ...max.toArray()]
    .map((value) => Math.round(value * HUNDREDTHS) / HUNDREDTHS)
    .join(',')
}

const lineBoxes = (outline: THREE.Group) =>
  drawnLines(outline)
    .map((ends) => keyOfBox(new THREE.Box3().setFromPoints(ends)))
    .sort()

const meshBoxes = (meshes: THREE.Mesh[]) => meshes.map((mesh) => keyOfBox(worldBoxOf(mesh))).sort()

describe.each([
  ['drawn before the door', true],
  ['drawn after the door', false],
])('the selection outline of a door, %s', (_name, outlineFirst) => {
  const selectedShutDoor = () => {
    const door = sceneWith(singleSwingDoor(), { outlineFirst })
    door.show(SHUT)
    door.select()
    door.show(SHUT)
    return door
  }

  it('follows the leaf as it swings open and shut again', () => {
    const { outline, fill, show } = selectedShutDoor()
    const shutBox = worldBoxOf(fill)

    show(OPEN)
    const open = drawnBoxOf(outline)
    expectSameBox(open, worldBoxOf(fill))
    expect(keyOfBox(open)).not.toBe(keyOfBox(shutBox))

    show(SHUT)
    expectSameBox(drawnBoxOf(outline), shutBox)
  })

  it('is on the leaf in the last frame of a movement', () => {
    const { outline, fill, show } = selectedShutDoor()

    show(HALF_OPEN)

    expectSameBox(drawnBoxOf(outline), worldBoxOf(fill))
  })

  it('lies on a door that was already open when it was selected', () => {
    const { outline, fill, show, select } = sceneWith(singleSwingDoor(), { outlineFirst })
    show(OPEN)

    select()
    show(OPEN)

    expectSameBox(drawnBoxOf(outline), worldBoxOf(fill))
  })
})

describe('measuring the selection outline of a door', () => {
  it('finds it on the leaf, before and after the frame that draws the movement', () => {
    const node = singleSwingDoor()
    const { root, outline, scene, fill, show, select } = sceneWith(node, { outlineFirst: true })
    show(SHUT)
    select()

    applyOpeningPose(root, node, OPEN)
    const beforeTheFrame = worldBoxOf(outline)
    scene.updateMatrixWorld()
    const afterTheFrame = worldBoxOf(outline)

    expectSameBox(beforeTheFrame, worldBoxOf(fill))
    expectSameBox(afterTheFrame, worldBoxOf(fill))
  })
})

describe('the selection outline of a double-hung window', () => {
  it('follows the raised sash and leaves the fixed parts where they are', () => {
    const { outline, fill, show, select } = sceneWith(doubleHungWindow(), { outlineFirst: true })
    show({})
    select()
    show({})
    const isFixed = (mesh: THREE.Mesh) => openingFillSashOf(mesh) !== 'lower'
    const fixedBoxes = meshBoxes(meshesOf(fill).filter(isFixed))
    const shutBoxes = lineBoxes(outline)
    expect(shutBoxes).toEqual(meshBoxes(meshesOf(fill)))

    show({ lower: 1 })

    const raisedBoxes = lineBoxes(outline)
    expect(raisedBoxes).toEqual(meshBoxes(meshesOf(fill)))
    expect(raisedBoxes).toEqual(expect.arrayContaining(fixedBoxes))
    expect(raisedBoxes).not.toEqual(shutBoxes)
  })
})

describe('clearing the selection outline of an open door', () => {
  it('removes the lines and frees their geometry', () => {
    const { root, outline, show, select } = sceneWith(singleSwingDoor(), { outlineFirst: true })
    select()
    show(OPEN)
    const geometries = (outline.children as THREE.LineSegments[]).map(({ geometry }) => geometry)
    const frees = countFrees(geometries)

    reconcileSelectionOutline(root, new Set(), outline)

    expect(geometries.length).toBeGreaterThan(0)
    expect(outline.children).toEqual([])
    expect(totalFrees(frees)).toBe(geometries.length)
  })
})

describe('the selection outline of a wall', () => {
  it('lies on the wall', () => {
    const wall = sceneNode<WallSceneNode>({
      id: 'wall:w1',
      kind: 'wall',
      floorId: 'g',
      path: linePath({ x: 0, y: 0 }, { x: 2000, y: 0 }),
      thickness: 120,
      height: 2400,
    })
    const floor = { id: 'floor:g', kind: 'floor' as const, name: 'G', elevation: 0 }
    const { root } = sceneOnce(sceneGraph({ nodes: [floor], walls: [wall] }))
    const outline = createSelectionOutlineGroup()
    const scene = new THREE.Group().add(outline, root)

    reconcileSelectionOutline(root, new Set([wall.id]), outline)
    scene.updateMatrixWorld()

    const corners = [new THREE.Vector3(0, 0, -60), new THREE.Vector3(2000, 2400, 60)]
    expectSameBox(drawnBoxOf(outline), new THREE.Box3().setFromPoints(corners))
  })
})
