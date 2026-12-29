import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import {
  colorFromHex,
  facetWallId,
  roomSurfaceRef,
  solidTreatment,
  type Point,
  type Project,
  type SurfaceRef,
} from '../../core'
import { houseFloor, houseProject } from '../../core/bay/bay-house-test-support'
import { SKEWED_BOX } from '../../core/bay/bay-two-depths-face-test-support'
import { PORCH_GUTTER, withPorchGutters } from '../../core/porch/porch-gutter-samples-test-support'
import { border } from '../../core/scene/finish-region-ceiling-covers-test-support'
import { bandPart, fromTop } from '../../core/scene/finish-region-covers-test-support'
import {
  frontPorch,
  houseRoof,
  houseWithPorch,
} from '../../core/scene/walls-beside-porches-test-support'

import { finish, finishRoomWalls } from './indoor-wall-faces-test-support'
import { STORY } from './outdoor-wall-faces-test-support'
import { pickScene } from './pick-scene'
import { addRegion, addStoryRegion } from './region-wall-sections-test-support'
import { drawnAt, lookOf, sceneOfHouse } from './room-band-wall-face-test-support'
import { level, type Sight } from './room-slab-band-test-support'
import { worldAt } from './wall-winding-test-support'

const FIELD = '#883322'
const LOWER = '#3344bb'
const UPPER = '#338844'
const matte = (hex: string) => solidTreatment(colorFromHex(hex), 'matte')

/** From 600 under the top of the walls, which are 2700 high, to the top. */
const FRIEZE = bandPart({ bottom: fromTop(600), top: fromTop(0) })

/** The scene of the house on its lot, with the finishes and the finish regions of the project. */
function drawn({ site, ...project }: Project): THREE.Object3D {
  const { paint, finishRegions } = project
  const onItsLot = { ...project, site: { ...site, gradeElevation: -800 } }
  return sceneOfHouse(onItsLot, { paint, finishRegions }).root
}

/** The color at the end of the sight at each height, with the surface that a click there names. */
function seenAt(root: THREE.Object3D, sight: Sight, heights: readonly number[]) {
  return heights.map((height) => ({
    color: lookOf(drawnAt(root, sight, height).material).color,
    surface: pickScene(level(sight, height), root).surface,
  }))
}

/** What {@link seenAt} gives for a face with a region along its foot and one along its top. */
const banded = (foot: SurfaceRef, field: SurfaceRef, top: SurfaceRef) => ({
  foot: { color: LOWER, surface: foot },
  field: { color: FIELD, surface: field },
  top: { color: UPPER, surface: top },
})

describe('finish regions on the outside of a house that a roof cuts beside a porch roof', () => {
  const GUTTERS = { south: PORCH_GUTTER, west: PORCH_GUTTER }

  function cladHouse() {
    const porch = withPorchGutters(frontPorch(), GUTTERS)
    const project = houseProject(houseWithPorch(porch, { roofs: [houseRoof(2300)] }))
    finish(project, STORY, matte(FIELD))
    const base = addStoryRegion(project, { treatment: matte(LOWER) })
    const frieze = addStoryRegion(project, { id: 'frieze', part: FRIEZE, treatment: matte(UPPER) })
    const outside: SurfaceRef = {
      kind: 'wall-face',
      wallId: 'south',
      side: 'right',
      region: 'exterior',
    }
    return { root: drawn(project), bands: banded(base, outside, frieze), frieze }
  }

  it('run on behind the porch up to its roof, past the line of the house roof', () => {
    const { root, bands } = cladHouse()
    const fromTheDeck: Sight = { from: { x: 2600, y: -1000 }, to: { x: 2600, y: 0 } }

    const seen = seenAt(root, fromTheDeck, [100, 1300, 2280, 2640])

    expect(seen).toEqual([bands.foot, bands.field, bands.top, bands.top])
    expect(pickScene(level(fromTheDeck, 2690), root).element).toEqual({
      kind: 'porch',
      id: 'porch',
    })
  })

  it('end under the trough of the porch on a garden wall', () => {
    const { root, bands, frieze } = cladHouse()
    const underTheEave: Sight = { from: { x: 800, y: -2300 }, to: { x: 1500, y: -2300 } }

    const [below] = seenAt(root, underTheEave, [2200])
    const [above] = seenAt(root, underTheEave, [2250])

    expect(below).toEqual(bands.top)
    expect(above!.surface).not.toEqual(frieze)
  })
})

/** The room of the house, with a box bay whose front is not along the south wall. */
function papered(): Project {
  const project = houseProject(houseFloor([SKEWED_BOX.bay]))
  finishRoomWalls(project, { x: 4000, y: 3000 }, matte(FIELD))
  return project
}

const ROOM_POINT: Point = { x: 4000, y: 3000 }

describe('finish regions of a room with a bay whose front is not along the wall', () => {
  it('cover the inner face of each side of the bay and of its front', () => {
    const project = papered()
    const treatment = matte(LOWER)
    const wainscot = addRegion(project, { at: ROOM_POINT, treatment })
    const root = drawn(project)
    const sights: Sight[] = [
      { from: { x: 4000, y: -300 }, to: { x: 3000, y: -300 } },
      { from: { x: 4000, y: -300 }, to: { x: 4000, y: -1000 } },
      { from: { x: 4000, y: -300 }, to: { x: 5000, y: -300 } },
    ]

    sights.forEach((sight, facet) => {
      const seen = seenAt(root, sight, [450])

      expect(seen, facetWallId('bay-1', facet)).toEqual([{ color: LOWER, surface: wainscot }])
    })
  })

  it('run a border of the ceiling along the slanted front of the bay', () => {
    const project = papered()
    const cornice = addRegion(project, { id: 'cornice', at: ROOM_POINT, part: border() })
    const root = drawn(project)
    const [room] = sceneOfHouse(project).graph.rooms
    const surfaceOver = (point: Point) =>
      pickScene(new THREE.Raycaster(worldAt(point, 1000), new THREE.Vector3(0, 1, 0)), root).surface

    // The inner face of the front runs from 525 to 550 in front of the center line of the wall.
    const byTheFront = [3500, 4000, 4500].map((x) => surfaceOver({ x, y: -130 }))
    const pastTheBorder = [3700, 4000, 4300].map((x) => surfaceOver({ x, y: -40 }))

    expect(byTheFront).toEqual([cornice, cornice, cornice])
    const ceiling = roomSurfaceRef('room-ceiling', room!)
    expect(pastTheBorder).toEqual([ceiling, ceiling, ceiling])
  })
})
