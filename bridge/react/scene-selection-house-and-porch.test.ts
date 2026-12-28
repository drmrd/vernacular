import { describe, expect, it } from 'vitest'
import { PerspectiveCamera, Raycaster, sceneOnce } from '../../engine/testing'

import {
  colorFromHex,
  deriveSceneGraph,
  exteriorRegionRef,
  solidTreatment,
  storyExteriorRef,
  surfaceKey,
  type Project,
  type SurfaceRef,
} from '../../core'
import { HOUSE_FLOOR_ID, houseProject } from '../../core/bay/bay-house-test-support'
import {
  frontPorch,
  houseRoof,
  houseWithPorch,
} from '../../core/scene/walls-beside-porches-test-support'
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

// The click rule of a porch (ADR-0301) and the one of a clad story (ADR-0296) in one scene: a porch
// is aimed at as a whole first, and a wall gives its story until the story has a cladding.

const STORY = storyExteriorRef(HOUSE_FLOOR_ID)
const SOUTH_FACE = exteriorRegionRef('south', 'right')
const WHOLE_ROOF: SurfaceRef = { kind: 'porch-roof', porchId: 'porch' }
const SOUTH_PLANE: SurfaceRef = { ...WHOLE_ROOF, edgeId: 'south' }

interface Look {
  eye: Spot
  at: Spot
}

/** Level looks from the deck at the wall behind it, and from above at the front of the porch roof. */
const WALL_BEHIND_THE_PORCH: Look = {
  eye: { plan: { x: 2600, y: -1000 }, height: 1300 },
  at: { plan: { x: 2600, y: 0 }, height: 1300 },
}
const PORCH_ROOF: Look = {
  eye: { plan: { x: 3000, y: -1500 }, height: 12000 },
  at: { plan: { x: 3000, y: -1500 }, height: 0 },
}

/** Clicks one after another in the 3D view of the house, and the paint target after each of them. */
function targetsOf(looks: readonly Look[], paint?: Project['paint']): (SurfaceRef | null)[] {
  const floor = houseWithPorch(frontPorch(), { roofs: [houseRoof(2300)] })
  const graph = deriveSceneGraph({ ...houseProject(floor), paint })
  const { root } = sceneOnce(graph, { paint })
  root.updateMatrixWorld(true)
  const surfaceSelection = createSurfaceSelectionStore()
  const deps = {
    domElement: stubCanvas(),
    raycaster: new Raycaster(),
    pick: pickIn(root),
    selection: createSelectionStore(),
    surfaceSelection,
    readScene: () => ({ graph, paint }),
  }
  return looks.map(({ eye, at }) => {
    const camera = cameraLooking(new PerspectiveCamera(), eye, at)
    commitSelectionAt(centerClick(), { ...deps, camera })
    return surfaceSelection.getActiveSurface()
  })
}

const BACK_AND_FORTH = [
  WALL_BEHIND_THE_PORCH,
  PORCH_ROOF,
  PORCH_ROOF,
  WALL_BEHIND_THE_PORCH,
  PORCH_ROOF,
]

describe('clicks back and forth between a porch roof and the wall behind the porch', () => {
  it('start each time on the whole roof and on the story, while the story is bare', () => {
    expect(targetsOf(BACK_AND_FORTH)).toEqual([STORY, WHOLE_ROOF, SOUTH_PLANE, STORY, WHOLE_ROOF])
  })

  it('go to the face of the wall while the story has a cladding', () => {
    const paint = { [surfaceKey(STORY)]: solidTreatment(colorFromHex('#8a9a7b'), 'matte') }

    expect(targetsOf(BACK_AND_FORTH, paint)).toEqual([
      SOUTH_FACE,
      WHOLE_ROOF,
      SOUTH_PLANE,
      SOUTH_FACE,
      WHOLE_ROOF,
    ])
  })

  it('go to the face of a bare wall on a second click on it', () => {
    expect(targetsOf([PORCH_ROOF, WALL_BEHIND_THE_PORCH, WALL_BEHIND_THE_PORCH])).toEqual([
      WHOLE_ROOF,
      STORY,
      SOUTH_FACE,
    ])
  })
})
