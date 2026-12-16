import { describe, it, expect } from 'vitest'
import { PerspectiveCamera, Raycaster, sceneOnce } from '../../engine/testing'

import { createFloor, planToWorld, roofSceneNode } from '../../core'
import { HIP_KINDS, sampleRoof } from '../../core/roof/roof-samples-test-support'
import { createSelectionStore } from '../selection/selection-store'
import { createSurfaceSelectionStore } from '../selection/surface-selection-store'
import { commitSelectionAt } from './scene-selection'
import { centerClick, pickIn, stubCanvas } from './scene-pick-test-support'
import type { Point, RoofSceneNode, SurfaceRef } from '../../core'
import { sceneGraph } from '../../core/scene/scene-node-test-support'

// A click on a roof in the 3D view decides the paint scope (ADR-0271): the first click on a roof
// targets the whole roof, and a click on a plane of the roof that is already selected targets
// that plane alone. Each click is the canvas center, looking straight down at a plan point.

const FLOOR = createFloor('Ground', { id: 'f1', elevation: 0, defaultCeilingHeight: 2700 })
const OVERHEAD = 12000
const NEIGHBOR_OFFSET = 20000
const SOUTH_SLOPE: Point = { x: 5000, y: 1000 }

const roofNamed = (id: string, offset = 0): RoofSceneNode =>
  roofSceneNode(
    sampleRoof(HIP_KINDS, {
      id,
      outline: sampleRoof().outline.map((edge) => ({
        ...edge,
        start: { x: edge.start.x + offset, y: edge.start.y },
      })),
    }),
    FLOOR,
  )

const first = roofNamed('roof-first')
const neighbor = roofNamed('roof-neighbor', NEIGHBOR_OFFSET)

const wholeRoof = (roofId: string): SurfaceRef => ({ kind: 'roof-plane', roofId })
const southPlane = (roofId: string): SurfaceRef => ({
  kind: 'roof-plane',
  roofId,
  edgeId: 'south',
})

/** Clicks the south slope of the roof at `offset` along plan x, with `selected` roofs selected first. */
function clickSouthSlope(selected: readonly RoofSceneNode[], offset = 0) {
  const root = sceneOnce(
    sceneGraph({
      nodes: [{ id: 'floor:f1', kind: 'floor', name: 'Ground', elevation: 0 }],
      elements: { roof: [first, neighbor] },
    }),
  ).root
  root.updateMatrixWorld(true)
  const selection = createSelectionStore()
  const surfaceSelection = createSurfaceSelectionStore()
  selected.forEach((roof) => selection.select(roof.element))
  const spot = { x: SOUTH_SLOPE.x + offset, y: SOUTH_SLOPE.y }
  const eye = planToWorld(spot, OVERHEAD)
  const target = planToWorld(spot, 0)
  const camera = new PerspectiveCamera(50, 1, 1, 100000)
  camera.position.set(eye.x, eye.y, eye.z)
  camera.lookAt(target.x, target.y, target.z)
  camera.updateMatrixWorld(true)

  commitSelectionAt(centerClick(), {
    domElement: stubCanvas(),
    camera,
    raycaster: new Raycaster(),
    pick: pickIn(root),
    selection,
    surfaceSelection,
  })
  return { selection, surfaceSelection }
}

describe('commitSelectionAt on a roof', () => {
  it('targets the whole roof when the click lands on a roof that is not selected', () => {
    const { selection, surfaceSelection } = clickSouthSlope([])

    expect(selection.getSelectedIds()).toEqual(new Set([first.id]))
    expect(surfaceSelection.getActiveSurface()).toStrictEqual(wholeRoof(first.roofId))
  })

  it('targets the plane when the click lands on a plane of the roof that is already selected', () => {
    const { surfaceSelection } = clickSouthSlope([first])

    expect(surfaceSelection.getActiveSurface()).toStrictEqual(southPlane(first.roofId))
  })

  it('targets the other roof whole when the click lands on a plane of an unselected roof', () => {
    const { selection, surfaceSelection } = clickSouthSlope([first], NEIGHBOR_OFFSET)

    expect(selection.getSelectedIds()).toEqual(new Set([neighbor.id]))
    expect(surfaceSelection.getActiveSurface()).toStrictEqual(wholeRoof(neighbor.roofId))
  })
})
