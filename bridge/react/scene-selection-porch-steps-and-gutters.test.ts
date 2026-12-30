import { describe, it, expect } from 'vitest'
import { PerspectiveCamera, Raycaster, sceneOnce } from '../../engine/testing'

import {
  DEFAULT_PORCH_CHEEK_WALLS,
  createFloor,
  porchFlightSurface,
  porchSceneNode,
  type SurfaceRef,
} from '../../core'
import type { Porch } from '../../core/model/porch'
import { PORCH_GUTTER, withPorchGutters } from '../../core/porch/porch-gutter-samples-test-support'
import {
  SAMPLE_PORCH_CONTEXT,
  sampleFlight,
  samplePorch,
} from '../../core/porch/porch-samples-test-support'
import { sceneGraph } from '../../core/scene/scene-node-test-support'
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

// The click rule of a porch (ADR-0301, ADR-0307) on a porch with stone steps, cheek walls, and box
// gutters: a flight belongs to the steps and a trough to the roof, as a plane does.

const FLOOR_ELEVATION = -SAMPLE_PORCH_CONTEXT.gradeElevation
const FLOOR = createFloor('Ground', {
  id: 'f1',
  elevation: FLOOR_ELEVATION,
  defaultCeilingHeight: SAMPLE_PORCH_CONTEXT.floor.defaultCeilingHeight,
})

function stoneSteppedPorch(): Porch {
  const [front, side] = [sampleFlight('front', 'south', 3000), sampleFlight('side', 'east', 1200)]
  const stone = { material: 'stone', cheekWalls: DEFAULT_PORCH_CHEEK_WALLS }
  const steps = [
    { ...front, ...stone },
    { ...side, ...stone },
  ]
  return withPorchGutters(samplePorch({ deckMaterial: 'stone', steps }), {
    south: PORCH_GUTTER,
    east: PORCH_GUTTER,
    west: PORCH_GUTTER,
  })
}

const porch = porchSceneNode(stoneSteppedPorch(), { floor: FLOOR, gradeElevation: 0 })
const porchId = porch.element.id

/** Where a click lands, and the eye that it comes from. */
interface Look {
  eye: Spot
  at: Spot
}

const ABOVE_THE_ROOF = 12000
const down = (x: number, y: number): Look => ({
  eye: { plan: { x, y }, height: ABOVE_THE_ROOF },
  at: { plan: { x, y }, height: 0 },
})

// The front flight is 1200 mm wide around x = 3000, with a wall of 200 mm inside each side.
const FRONT_TREAD = down(3000, -500)
const FRONT_CHEEK_WALL = down(2500, -500)
const SIDE_TREAD = down(6500, 1200)
const FRONT_TROUGH = down(3000, -225)
const SOUTH_SLOPE = down(3000, 200)
/** Level, from the yard, at the apron under the deck beside the front flight. */
const FRONT_BASE: Look = {
  eye: { plan: { x: 1000, y: -4000 }, height: 300 },
  at: { plan: { x: 1000, y: 0 }, height: 300 },
}

const wholeRoof: SurfaceRef = { kind: 'porch-roof', porchId }
const southPlane: SurfaceRef = { kind: 'porch-roof', porchId, edgeId: 'south' }
const lining: SurfaceRef = { kind: 'porch-gutter', porchId }
const deck: SurfaceRef = { kind: 'porch-floor', porchId }
const base: SurfaceRef = { kind: 'porch-part', porchId, part: 'base' }
const steps: SurfaceRef = { kind: 'porch-part', porchId, part: 'steps' }
const frontFlight = porchFlightSurface(porchId, 'front')
const sideFlight = porchFlightSurface(porchId, 'side')

/** The paint target after a click; the porch is selected before it when it has a target. */
function targetAfterClick({ eye, at }: Look, active?: SurfaceRef): SurfaceRef | null {
  const { root } = sceneOnce(
    sceneGraph({
      nodes: [{ id: 'floor:f1', kind: 'floor', name: 'Ground', elevation: FLOOR_ELEVATION }],
      elements: { porch: [porch] },
    }),
  )
  root.updateMatrixWorld(true)
  const selection = createSelectionStore()
  const surfaceSelection = createSurfaceSelectionStore()
  if (active !== undefined) {
    selection.select(porch.element)
    surfaceSelection.select(active)
  }
  commitSelectionAt(centerClick(), {
    domElement: stubCanvas(),
    camera: cameraLooking(new PerspectiveCamera(), eye, at),
    raycaster: new Raycaster(),
    pick: pickIn(root),
    selection,
    surfaceSelection,
  })
  expect(selection.getSelectedIds()).toEqual(new Set([porch.id]))
  return surfaceSelection.getActiveSurface()
}

describe('a click on a porch with stone steps, cheek walls, and box gutters', () => {
  it.each<[string, Look, SurfaceRef]>([
    ['the steps on a tread', FRONT_TREAD, steps],
    ['the steps on a cheek wall', FRONT_CHEEK_WALL, steps],
    ['the whole roof on a trough', FRONT_TROUGH, wholeRoof],
    ['the base on the apron under the deck', FRONT_BASE, base],
  ])('targets %s, on an unselected porch and on one whose deck is the target', (_, look, whole) => {
    expect(targetAfterClick(look)).toEqual(whole)
    expect(targetAfterClick(look, deck)).toEqual(whole)
  })

  it.each<[string, Look, SurfaceRef]>([
    ['a tread', FRONT_TREAD, frontFlight],
    ['a cheek wall', FRONT_CHEEK_WALL, frontFlight],
    ['a tread of the other flight', SIDE_TREAD, sideFlight],
  ])('targets the one flight on %s while the steps are the target', (_, look, flight) => {
    expect(targetAfterClick(look, steps)).toEqual(flight)
    expect(targetAfterClick(look, frontFlight)).toEqual(flight)
  })

  it('targets the lining on a trough while the roof or one of its planes is the target', () => {
    expect(targetAfterClick(FRONT_TROUGH, wholeRoof)).toEqual(lining)
    expect(targetAfterClick(FRONT_TROUGH, southPlane)).toEqual(lining)
  })

  it('targets the plane on a slope while the lining is the target', () => {
    expect(targetAfterClick(SOUTH_SLOPE, lining)).toEqual(southPlane)
  })
})
