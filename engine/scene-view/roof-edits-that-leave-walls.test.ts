import type * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import {
  createFurnitureInstance,
  roofParametersOf,
  setRoofParameters,
  type Opening,
  type Roof,
  type RoofParameters,
} from '../../core'
import { houseFloor, HOUSE_FLOOR_ID } from '../../core/bay/bay-house-test-support'
import { roofAt, roofFromTheOuterFaces } from '../../core/scene/opening-stones-test-support'
import { UNDER_THE_ROOF } from '../scene/wall-top-cut-test-support'
import {
  STONE_STORY,
  lintelTop,
  onScreen,
  windowWith,
} from './scene-view-opening-stones-test-support'
import type { SceneView } from './scene-view'
import { builtObjects } from './scene-view-test-support'

const WALL_TOP_MM = 2700
const PLATE_MM = 2850
const PITCH = 0.5
/** The plate is so high that the roof cuts no wall top, and its eaves still hang below them. */
const ROOF: Roof = { ...roofFromTheOuterFaces(), pitch: PITCH, plateHeight: PLATE_MM }

const SOFA = createFurnitureInstance({
  id: 'sofa',
  assetRef: { scope: 'project', contentHash: 'sofac0de' },
  position: { x: 1500, y: 2000 },
  footprint: { width: 2000, depth: 900 },
})

interface HouseOptions {
  southWindow?: Partial<Opening>
  roof?: Roof
}

/** A window in each wall of a house, and a sofa, under a roof with an overhang. */
function houseOnScreen({ southWindow = {}, roof = ROOF }: HouseOptions = {}) {
  const openings = [
    windowWith(southWindow),
    windowWith({ id: 'east-window', hostWallId: 'east', position: 3000 }),
    windowWith({ id: 'north-window', hostWallId: 'north' }),
    windowWith({ id: 'west-window', hostWallId: 'west', position: 3000 }),
  ]
  const floor = houseFloor([], { openings, furniture: [SOFA], roofs: [roof] })
  const screen = onScreen(floor, STONE_STORY)
  const editRoof = (change: Partial<RoofParameters>): void => {
    const parameters = { ...roofParametersOf(roof), ...change }
    screen.dispatcher.dispatch(setRoofParameters(HOUSE_FLOOR_ID, roof.id, parameters))
    screen.show()
  }
  return { ...screen, editRoof }
}

const nameOf = ({ userData }: THREE.Object3D): string =>
  `${userData.element.kind} ${userData.element.id}`

/** The elements with an object that the edit replaced, each once. The view gets a new root too. */
function rebuiltBy(view: SceneView, edit: () => void): string[] {
  const before = new Set(builtObjects(view.root))
  edit()
  const added = builtObjects(view.root).filter((object) => !before.has(object))
  return [...new Set(added.map(nameOf))]
}

/** So far out from the outer face, where the plate line is, that the lintel lies under the eave. */
const LINTEL_FRONT_MM = 350
/** The head is at 2500, so the plain lintel ends at the top of the wall. */
const UNDER_THE_EAVE: Partial<Opening> = {
  height: 1600,
  lintel: { kind: 'stone', projection: LINTEL_FRONT_MM },
}

const loweredTo = (roof: { plateHeight: number; pitch: number }): number =>
  roof.plateHeight - LINTEL_FRONT_MM * roof.pitch - UNDER_THE_ROOF

describe('an edit of a roof that cuts no wall top', () => {
  it.each<[string, Partial<RoofParameters>]>([
    ['pitch', { pitch: 0.55 }],
    ['plate height', { plateHeight: 2870 }],
    ['overhang', { overhang: 450 }],
  ])('rebuilds the roof alone on a new %s where every stone stays clear', (_name, change) => {
    const { view, editRoof } = houseOnScreen()

    expect(rebuiltBy(view, () => editRoof(change))).toEqual(['roof roof'])
  })

  it('rebuilds the window whose lintel it lowers, and no wall and no other window', () => {
    const { view, editRoof } = houseOnScreen({ southWindow: UNDER_THE_EAVE })

    const rebuilt = rebuiltBy(view, () => editRoof({ pitch: 0.55 }))

    expect(new Set(rebuilt)).toEqual(new Set(['roof roof', 'opening w']))
    expect(lintelTop(view.root)).toBeCloseTo(loweredTo({ plateHeight: PLATE_MM, pitch: 0.55 }), 2)
  })

  it('brings the whole lintel back when it lifts the roof clear, and rebuilds no wall', () => {
    const { view, editRoof } = houseOnScreen({ southWindow: UNDER_THE_EAVE })
    expect(lintelTop(view.root)).toBeCloseTo(loweredTo({ plateHeight: PLATE_MM, pitch: PITCH }), 2)

    const rebuilt = rebuiltBy(view, () => editRoof({ plateHeight: 2900 }))

    expect(new Set(rebuilt)).toEqual(new Set(['roof roof', 'opening w']))
    expect(lintelTop(view.root)).toBeCloseTo(WALL_TOP_MM, 2)
  })

  it('rebuilds no window where it leaves the roofing over a lowered lintel as it is', () => {
    const { view, editRoof } = houseOnScreen({ southWindow: UNDER_THE_EAVE })

    expect(rebuiltBy(view, () => editRoof({ overhang: 450 }))).toEqual(['roof roof'])
  })
})

const WALLS = ['wall south', 'wall east', 'wall north', 'wall west']

describe('an edit of a roof with its plate at the wall tops', () => {
  it.each<[string, Partial<RoofParameters>]>([
    ['pitch', { pitch: 0.55 }],
    ['plate height', { plateHeight: WALL_TOP_MM + 20 }],
    ['overhang', { overhang: 450 }],
    ['overhang that ends just past the outer faces', { overhang: 50 }],
  ])('rebuilds no wall on a new %s where the plate lies on the outer faces', (_name, change) => {
    const { view, editRoof } = houseOnScreen({ roof: roofFromTheOuterFaces() })

    expect(rebuiltBy(view, () => editRoof(change))).toEqual(['roof roof'])
  })

  it.each<[string, Partial<RoofParameters>]>([
    ['pitch', { pitch: 0.55 }],
    ['plate height', { plateHeight: WALL_TOP_MM + 20 }],
  ])('rebuilds the walls on a new %s where the roof cuts them', (_name, change) => {
    const { view, editRoof } = houseOnScreen({ roof: roofAt(WALL_TOP_MM) })

    expect(rebuiltBy(view, () => editRoof(change))).toEqual(expect.arrayContaining(WALLS))
  })

  it('rebuilds no wall on a new overhang where the roof cuts them', () => {
    const { view, editRoof } = houseOnScreen({ roof: roofAt(WALL_TOP_MM) })

    expect(rebuiltBy(view, () => editRoof({ overhang: 450 }))).toEqual(['roof roof'])
  })
})
