import { describe, it, expect } from 'vitest'
import { PerspectiveCamera, Raycaster, sceneOnce } from '../../engine/testing'

import { createFloor, porchSceneNode } from '../../core'
import { SAMPLE_PORCH_CONTEXT, samplePorch } from '../../core/porch/porch-samples-test-support'
import { createSelectionStore } from '../selection/selection-store'
import { createSurfaceSelectionStore } from '../selection/surface-selection-store'
import { commitSelectionAt } from './scene-selection'
import {
  cameraLooking,
  centerClick,
  pickIn,
  stubCanvas,
  type Spot,
} from './scene-pick-test-support'
import type { SurfaceRef } from '../../core'
import { sceneGraph } from '../../core/scene/scene-node-test-support'

// The porch form of the roof click rule (ADR-0301). Each click is the canvas center, looking
// straight down from an eye spot in millimeters.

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

const ABOVE_THE_ROOF = 12000
const UNDER_THE_CEILING = FLOOR_ELEVATION + 1000
const SOUTH_SLOPE: Spot = { plan: { x: 3000, y: 200 }, height: ABOVE_THE_ROOF }
const EAST_SLOPE: Spot = { plan: { x: 5800, y: 1800 }, height: ABOVE_THE_ROOF }
const DECK: Spot = { plan: { x: 3000, y: 1200 }, height: UNDER_THE_CEILING }

const wholeRoof: SurfaceRef = { kind: 'porch-roof', porchId }
const southPlane: SurfaceRef = { kind: 'porch-roof', porchId, edgeId: 'south' }
const eastPlane: SurfaceRef = { kind: 'porch-roof', porchId, edgeId: 'east' }
const deck: SurfaceRef = { kind: 'porch-floor', porchId }

/** What the stores hold before the click: the porch selected or not, and the paint target. */
interface Before {
  selected: boolean
  active?: SurfaceRef
}

const NOTHING: Before = { selected: false }
const selectedWith = (active: SurfaceRef): Before => ({ selected: true, active })

function storesWith({ selected, active }: Before) {
  const selection = createSelectionStore()
  const surfaceSelection = createSurfaceSelectionStore()
  if (selected) selection.select(porch.element)
  if (active !== undefined) surfaceSelection.select(active)
  return { selection, surfaceSelection }
}

function clickPorch(eye: Spot, before = NOTHING) {
  const root = sceneOnce(
    sceneGraph({
      nodes: [{ id: 'floor:f1', kind: 'floor', name: 'Ground', elevation: FLOOR_ELEVATION }],
      elements: { porch: [porch] },
    }),
  ).root
  root.updateMatrixWorld(true)
  const stores = storesWith(before)
  const camera = cameraLooking(new PerspectiveCamera(), eye, { plan: eye.plan, height: 0 })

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

  it('targets the whole roof on a click on an unselected porch whose roof is still the target', () => {
    const { surfaceSelection } = clickPorch(SOUTH_SLOPE, { selected: false, active: wholeRoof })

    expect(surfaceSelection.getActiveSurface()).toEqual(wholeRoof)
  })

  it('targets the whole roof on the first roof click of a porch selected by its deck', () => {
    const { surfaceSelection } = clickPorch(SOUTH_SLOPE, selectedWith(deck))

    expect(surfaceSelection.getActiveSurface()).toEqual(wholeRoof)
  })

  it('targets the plane on a click on the roof that is already the target', () => {
    const { surfaceSelection } = clickPorch(SOUTH_SLOPE, selectedWith(wholeRoof))

    expect(surfaceSelection.getActiveSurface()).toEqual(southPlane)
  })

  it('targets another plane of the roof on a click while one of its planes is the target', () => {
    const { surfaceSelection } = clickPorch(EAST_SLOPE, selectedWith(southPlane))

    expect(surfaceSelection.getActiveSurface()).toEqual(eastPlane)
  })

  it('targets the deck on a click on the deck of an unselected porch', () => {
    const { surfaceSelection } = clickPorch(DECK)

    expect(surfaceSelection.getActiveSurface()).toEqual(deck)
  })
})
