import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import { colorFromHex, solidTreatment, surfaceKey, type Project, type SurfaceRef } from '../../core'
import {
  alongSpans,
  atStart,
  bandPart,
  fromBottom,
  side,
} from '../../core/scene/finish-region-covers-test-support'
import type { FinishRegionPart } from '../../core/model/finish-regions'
import {
  ONE_ROOM,
  TWO_ROOMS,
  houseUnder,
  type UpperLine,
} from '../../core/scene/outer-wall-faces-test-support'
import { UPPER } from '../../core/scene/sides-over-ceiling-test-support'
import type { SurfaceImages } from '../materials/surface-image'
import { withPaintEntries } from '../scene-view/scene-view-test-support'

import { finish } from './indoor-wall-faces-test-support'
import { pickScene } from './pick-scene'
import { addStoryRegion } from './region-wall-sections-test-support'
import {
  ABOVE_THE_FLOOR_MM,
  FACET_SIGHTS,
  IN_THE_BAND_MM,
  IN_THE_ORIEL_BAND_MM,
  TWO_WALLS_IN_LINE,
  drawnAt,
  expectTheSamePattern,
  fromMinusY,
  houseWithOriel,
  lookOf,
  sceneOfHouse,
} from './room-band-wall-face-test-support'
import { level, type Sight } from './room-slab-band-test-support'

// The edge of the floor structure under an upper story draws the finish regions that the wall face
// above it draws at its lowest edge.

const CLADDING_HEX = '#225588'
const REGION_HEX = '#883322'
const STORY: SurfaceRef = { kind: 'story-exterior', floorId: UPPER }
const solid = (hex: string) => solidTreatment(colorFromHex(hex), 'matte')

/** Clads the upper story of the house and adds one region on its outside. */
function cladWithRegion(project: Project, part: FinishRegionPart) {
  finish(project, STORY, solid(CLADDING_HEX))
  const treatment = solid(REGION_HEX)
  const region = addStoryRegion(project, { floorId: UPPER, part, treatment })
  return { project, region }
}

const storyWithRegion = (part: FinishRegionPart, lines: UpperLine[] = ONE_ROOM) =>
  cladWithRegion(houseUnder(lines), part)

function sceneWithRegions(project: Project, images?: SurfaceImages): THREE.Object3D {
  const { paint, finishRegions } = project
  const imaged = images && { images, paint: { ...paint, ...withPaintEntries(images).paint } }
  return sceneOfHouse(project, { paint, finishRegions, ...imaged }).root
}

const colorsAt = (root: THREE.Object3D, sight: Sight, heights: readonly number[]) =>
  heights.map((height) => lookOf(drawnAt(root, sight, height).material).color)

const ACROSS_THE_JOINT = [IN_THE_BAND_MM, ABOVE_THE_FLOOR_MM]

const inTheBandAt = (root: THREE.Object3D, places: readonly number[]) =>
  places.flatMap((x) => colorsAt(root, fromMinusY(x), [IN_THE_BAND_MM]))

describe('the edge between stories under a finish region', () => {
  it('draws the region when the face above draws it at its lowest edge', () => {
    const { project } = storyWithRegion(bandPart())

    const root = sceneWithRegions(project)

    expect(colorsAt(root, fromMinusY(750), ACROSS_THE_JOINT)).toEqual([REGION_HEX, REGION_HEX])
  })

  it('draws the story cladding when the region starts higher on the face', () => {
    const { project } = storyWithRegion(bandPart({ bottom: fromBottom(300) }))

    const root = sceneWithRegions(project)

    const heights = [...ACROSS_THE_JOINT, 3600]
    expect(colorsAt(root, fromMinusY(750), heights)).toEqual([
      CLADDING_HEX,
      CLADDING_HEX,
      REGION_HEX,
    ])
  })

  it('draws under each wall what the face of that wall draws', () => {
    const part = bandPart({ run: alongSpans(side('upper-0', 'right')) })
    const { project } = storyWithRegion(part, TWO_WALLS_IN_LINE)

    const root = sceneWithRegions(project)

    expect(colorsAt(root, fromMinusY(750), ACROSS_THE_JOINT)).toEqual([REGION_HEX, REGION_HEX])
    expect(colorsAt(root, fromMinusY(2250), ACROSS_THE_JOINT)).toEqual([CLADDING_HEX, CLADDING_HEX])
  })

  it.each([
    { reach: 'stops short of', toMm: 1000, edge: CLADDING_HEX },
    { reach: 'reaches past', toMm: 2000, edge: REGION_HEX },
  ])('draws one finish along a wall when the region $reach its middle', ({ toMm, edge }) => {
    const span = { ...side('upper-0', 'right'), from: atStart(0), to: atStart(toMm) }
    const { project } = storyWithRegion(bandPart({ run: alongSpans(span) }))

    const root = sceneWithRegions(project)

    expect(colorsAt(root, fromMinusY(500), [ABOVE_THE_FLOOR_MM])).toEqual([REGION_HEX])
    expect(inTheBandAt(root, [500, 1500, 2500])).toEqual([edge, edge, edge])
  })

  // The second wall runs from x = 3000 to x = 1500, so its middle is at x = 2250.
  it.each([
    { reach: 'holds', fromMm: 500, toMm: 1000, onTheFaceAt: 2250, edge: REGION_HEX },
    { reach: 'does not hold', fromMm: 0, toMm: 500, onTheFaceAt: 2750, edge: CLADDING_HEX },
  ])(
    'looks at the middle of a wall drawn backward when the region $reach it',
    ({ fromMm, toMm, onTheFaceAt, edge }) => {
      const span = { ...side('upper-1', 'left'), from: atStart(fromMm), to: atStart(toMm) }
      const part = bandPart({ run: alongSpans(span) })
      const { project } = storyWithRegion(part, TWO_WALLS_IN_LINE)

      const root = sceneWithRegions(project)

      const above = colorsAt(root, fromMinusY(onTheFaceAt), [ABOVE_THE_FLOOR_MM])
      expect(above).toEqual([REGION_HEX])
      expect(inTheBandAt(root, [1750, 2250, 2750])).toEqual([edge, edge, edge])
    },
  )

  // One wall from x = 6000 to x = 0 is the front of both rooms, and the region lies on its first half.
  it('looks at the middle of each face of a wall drawn backward past two rooms', () => {
    const span = { ...side('upper-0', 'left'), from: atStart(0), to: atStart(3000) }
    const part = bandPart({ run: alongSpans(span) })
    const lines: UpperLine[] = [[6000, 0, 0, 0], ...TWO_ROOMS.slice(1)]
    const { project } = storyWithRegion(part, lines)

    const root = sceneWithRegions(project)

    expect(inTheBandAt(root, [1500, 4500])).toEqual([CLADDING_HEX, REGION_HEX])
  })

  it('gives a click on it the region that it draws', () => {
    const { project, region } = storyWithRegion(bandPart())

    const root = sceneWithRegions(project)

    const ray = level(fromMinusY(750), IN_THE_BAND_MM)
    expect(pickScene(ray, root).surface).toEqual(region)
  })

  it.each(FACET_SIGHTS)('draws the region under $facet of a bay', ({ sight }) => {
    const { project } = cladWithRegion(houseWithOriel(), bandPart())

    const root = sceneWithRegions(project)

    const heights = [IN_THE_ORIEL_BAND_MM, ABOVE_THE_FLOOR_MM]
    expect(colorsAt(root, sight, heights)).toEqual([REGION_HEX, REGION_HEX])
  })

  it('carries the image of the region on from the face above', () => {
    const { project, region } = storyWithRegion(bandPart())
    const appearance = { texture: new THREE.Texture(), tileSize: { width: 700, height: 400 } }

    const root = sceneWithRegions(project, {
      [surfaceKey(region)]: { appearance, rotationDeg: 30 },
    })

    expectTheSamePattern(root, fromMinusY(750), {
      band: IN_THE_BAND_MM,
      wall: ABOVE_THE_FLOOR_MM,
    })
  })
})
