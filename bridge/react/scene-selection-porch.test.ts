import { describe, it, expect } from 'vitest'
import { PerspectiveCamera, Raycaster, sceneOnce } from '../../engine/testing'

import { createFloor, planToWorld, porchSceneNode } from '../../core'
import { SAMPLE_PORCH_CONTEXT, samplePorch } from '../../core/porch/porch-samples-test-support'
import { createSelectionStore } from '../selection/selection-store'
import { createSurfaceSelectionStore } from '../selection/surface-selection-store'
import { commitSelectionAt } from './scene-selection'
import { centerClick, pickIn, stubCanvas } from './scene-pick-test-support'
import type { Point, SurfaceRef } from '../../core'
import { sceneGraph } from '../../core/scene/scene-node-test-support'

// The porch form of the roof click rule (ADR-0301). Each click is the canvas center, looking
// straight down at a plan point from a height in millimeters.

// The floor is raised so that grade is at zero: the scene's ground plane lies there, and it would
// otherwise hide the deck from a ray that comes down under the roof.
const FLOOR_ELEVATION = -SAMPLE_PORCH_CONTEXT.gradeElevation
const FLOOR = createFloor('Ground', {
  id: 'f1',
  elevation: FLOOR_ELEVATION,
  defaultCeilingHeight: SAMPLE_PORCH_CONTEXT.floor.defaultCeilingHeight,
})
const porch = porchSceneNode(samplePorch(), { floor: FLOOR, gradeElevation: 0 })
const porchId = samplePorch().id

interface Spot {
  at: Point
  eyeHeight: number
}

const ABOVE_THE_ROOF = 12000
const UNDER_THE_CEILING = FLOOR_ELEVATION + 1000
const SOUTH_SLOPE: Spot = { at: { x: 3000, y: 200 }, eyeHeight: ABOVE_THE_ROOF }
const EAST_SLOPE: Spot = { at: { x: 5800, y: 1800 }, eyeHeight: ABOVE_THE_ROOF }
const DECK: Spot = { at: { x: 3000, y: 1200 }, eyeHeight: UNDER_THE_CEILING }

const wholeRoof: SurfaceRef = { kind: 'porch-roof', porchId }
const southPlane: SurfaceRef = { kind: 'porch-roof', porchId, edgeId: 'south' }
const eastPlane: SurfaceRef = { kind: 'porch-roof', porchId, edgeId: 'east' }
const deck: SurfaceRef = { kind: 'porch-floor', porchId }

/** The stores before the click; with no `active` surface, the porch is not selected either. */
function storesWith(active?: SurfaceRef) {
  const selection = createSelectionStore()
  const surfaceSelection = createSurfaceSelectionStore()
  if (active !== undefined) {
    selection.select(porch.element)
    surfaceSelection.select(active)
  }
  return { selection, surfaceSelection }
}

function clickPorch({ at, eyeHeight }: Spot, active?: SurfaceRef) {
  const root = sceneOnce(
    sceneGraph({
      nodes: [{ id: 'floor:f1', kind: 'floor', name: 'Ground', elevation: FLOOR_ELEVATION }],
      elements: { porch: [porch] },
    }),
  ).root
  root.updateMatrixWorld(true)
  const stores = storesWith(active)
  const eye = planToWorld(at, eyeHeight)
  const target = planToWorld(at, eyeHeight - ABOVE_THE_ROOF)
  const camera = new PerspectiveCamera(50, 1, 1, 100000)
  camera.position.set(eye.x, eye.y, eye.z)
  camera.lookAt(target.x, target.y, target.z)
  camera.updateMatrixWorld(true)

  commitSelectionAt(centerClick(), {
    domElement: stubCanvas(),
    camera,
    raycaster: new Raycaster(),
    pick: pickIn(root),
    ...stores,
  })
  return stores
}

describe('commitSelectionAt on a porch', () => {
  it('selects the porch and targets its whole roof on a click on a plane of an unselected porch', () => {
    const { selection, surfaceSelection } = clickPorch(SOUTH_SLOPE)

    expect(selection.getSelectedIds()).toEqual(new Set([porch.id]))
    expect(surfaceSelection.getActiveSurface()).toEqual(wholeRoof)
  })

  it('targets the whole roof on the first roof click of a porch selected by its deck', () => {
    const { surfaceSelection } = clickPorch(SOUTH_SLOPE, deck)

    expect(surfaceSelection.getActiveSurface()).toEqual(wholeRoof)
  })

  it('targets the plane on a click on the roof that is already the target', () => {
    const { surfaceSelection } = clickPorch(SOUTH_SLOPE, wholeRoof)

    expect(surfaceSelection.getActiveSurface()).toEqual(southPlane)
  })

  it('targets another plane of the roof on a click while one of its planes is the target', () => {
    const { surfaceSelection } = clickPorch(EAST_SLOPE, southPlane)

    expect(surfaceSelection.getActiveSurface()).toEqual(eastPlane)
  })

  it('targets the deck on a click on the deck of an unselected porch', () => {
    const { surfaceSelection } = clickPorch(DECK)

    expect(surfaceSelection.getActiveSurface()).toEqual(deck)
  })
})
