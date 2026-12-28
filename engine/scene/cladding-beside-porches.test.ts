import type * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import {
  DEFAULT_PORCH_CHEEK_WALLS,
  colorFromHex,
  exteriorRegionRef,
  solidTreatment,
  storyExteriorRef,
  surfaceKey,
  type Floor,
  type Porch,
  type Project,
  type SurfaceRef,
} from '../../core'
import { HOUSE_FLOOR_ID, houseProject } from '../../core/bay/bay-house-test-support'
import { PORCH_GUTTER, withPorchGutters } from '../../core/porch/porch-gutter-samples-test-support'
import { sampleFlight } from '../../core/porch/porch-samples-test-support'

import { pickScene } from './pick-scene'
import { drawnAt, lookOf, sceneOfHouse } from './room-band-wall-face-test-support'
import { level, type Sight } from './room-slab-band-test-support'
import {
  frontPorch,
  houseRoof,
  houseWithPorch,
} from '../../core/scene/walls-beside-porches-test-support'

const CLADDING = '#883322'
/** The ground lies 650 below the deck of the porch. */
const GRADE_MM = -800
const AT_EYE_LEVEL_MM = 1300
const paint = {
  [surfaceKey(storyExteriorRef(HOUSE_FLOOR_ID))]: solidTreatment(colorFromHex(CLADDING), 'matte'),
}
const SOUTH_FACE = exteriorRegionRef('south', 'right')
const GUTTERS = { south: PORCH_GUTTER, west: PORCH_GUTTER }

/** The scene of the story with one cladding for all its outdoor faces. */
function cladScene(floor: Floor): THREE.Object3D {
  const house = houseProject(floor)
  const project: Project = { ...house, paint, site: { ...house.site, gradeElevation: GRADE_MM } }
  return sceneOfHouse(project, { paint }).root
}

/** A look at the south wall from the deck of the porch, or from the yard. */
const ontoTheHouse = (x: number, y = -1000): Sight => ({ from: { x, y }, to: { x, y: 0 } })

interface ClickedFace {
  height: number
  face: SurfaceRef
}

/** Checks that the face at the end of the sight has the cladding, and that a click there takes it. */
function expectClad(root: THREE.Object3D, sight: Sight, { height, face }: ClickedFace): void {
  expect(lookOf(drawnAt(root, sight, height).material).color, `at ${height}`).toBe(CLADDING)
  expect(pickScene(level(sight, height), root).surface, `at ${height}`).toEqual(face)
}

describe('the cladding of a wall that the house roof cuts, behind a porch roof', () => {
  const house = houseWithPorch(withPorchGutters(frontPorch(), GUTTERS), {
    roofs: [houseRoof(2300)],
  })

  it('covers the wall from the floor to the porch roof, past the line of the house roof', () => {
    const root = cladScene(house)

    // The eave of the house roof is at 2300, and the porch roof meets the wall at 2650.
    for (const height of [100, AT_EYE_LEVEL_MM, 2280, 2400, 2640]) {
      expectClad(root, ontoTheHouse(2600), { height, face: SOUTH_FACE })
    }
  })

  it('leaves a click on the porch roof to the porch', () => {
    const picked = pickScene(level(ontoTheHouse(2600), 2690), cladScene(house))

    expect(picked.element).toEqual({ kind: 'porch', id: 'porch' })
  })

  it('covers both faces of a garden wall that ends under the trough', () => {
    const root = cladScene(house)
    const fromTheWest = { from: { x: 800, y: -2300 }, to: { x: 1500, y: -2300 } }
    const fromTheEast = { from: { x: 2200, y: -2300 }, to: { x: 1500, y: -2300 } }
    const underTheTrough = 2200

    const [west, east] = [fromTheWest, fromTheEast].map(
      (sight) => pickScene(level(sight, underTheTrough), root).surface,
    )

    expectClad(root, fromTheWest, { height: underTheTrough, face: west! })
    expectClad(root, fromTheEast, { height: underTheTrough, face: east! })
    expect([west, east]).toEqual([
      exteriorRegionRef('garden', 'right'),
      exteriorRegionRef('garden', 'left'),
    ])
  })
})

/** The front porch with a stone flight between cheek walls on its east side, next to the house. */
function porchWithStepsByTheHouse(): Porch {
  const flight = sampleFlight('side', 'east', 1400)
  const steps = [{ ...flight, material: 'stone', cheekWalls: DEFAULT_PORCH_CHEEK_WALLS }]
  return { ...frontPorch(), steps }
}

describe('the cladding of a wall behind porch steps', () => {
  const OVER_THE_FLIGHT = ontoTheHouse(5200, -3000)

  it('covers the wall over the flight', () => {
    const root = cladScene(houseWithPorch(porchWithStepsByTheHouse()))

    for (const height of [300, AT_EYE_LEVEL_MM, 2000]) {
      expectClad(root, OVER_THE_FLIGHT, { height, face: SOUTH_FACE })
    }
  })

  it('leaves a click on the flight to the steps, which keep their stone', () => {
    const root = cladScene(houseWithPorch(porchWithStepsByTheHouse()))
    const onTheFlight = -400

    const picked = pickScene(level(OVER_THE_FLIGHT, onTheFlight), root)

    expect(picked.surface).toEqual({
      kind: 'porch-part',
      porchId: 'porch',
      part: 'steps',
      stepsId: 'side',
    })
    expect(lookOf(drawnAt(root, OVER_THE_FLIGHT, onTheFlight).material).color).not.toBe(CLADDING)
  })
})
