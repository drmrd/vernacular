import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import { colorFromHex, solidTreatment, surfaceKey, type Project, type SurfaceRef } from '../../core'
import {
  alongSpans,
  bandPart,
  fromBottom,
  side,
} from '../../core/scene/finish-region-covers-test-support'
import type { FinishRegionPart } from '../../core/model/finish-regions'
import {
  ONE_ROOM,
  houseUnder,
  type UpperLine,
} from '../../core/scene/outer-wall-faces-test-support'
import { UPPER } from '../../core/scene/sides-over-ceiling-test-support'
import type { SurfaceImages } from '../materials/surface-image'
import { withPaintEntries } from '../scene-view/scene-view-test-support'

import { finish } from './indoor-wall-faces-test-support'
import { addStoryRegion } from './region-wall-sections-test-support'
import {
  ABOVE_THE_FLOOR_MM,
  IN_THE_BAND_MM,
  TWO_WALLS_IN_LINE,
  drawnAt,
  expectTheSamePattern,
  fromMinusY,
  lookOf,
  sceneOfHouse,
} from './room-band-wall-face-test-support'
import type { Sight } from './room-slab-band-test-support'

// The edge of the floor structure under an upper story draws the finish regions that the wall face
// above it draws at its lowest edge.

const CLADDING_HEX = '#225588'
const REGION_HEX = '#883322'
const STORY: SurfaceRef = { kind: 'story-exterior', floorId: UPPER }
const solid = (hex: string) => solidTreatment(colorFromHex(hex), 'matte')

/** A clad upper story with one region on its outside. */
function storyWithRegion(part: FinishRegionPart, lines: UpperLine[] = ONE_ROOM) {
  const project = houseUnder(lines)
  finish(project, STORY, solid(CLADDING_HEX))
  const treatment = solid(REGION_HEX)
  const region = addStoryRegion(project, { floorId: UPPER, part, treatment })
  return { project, region }
}

function sceneWithRegions(project: Project, images?: SurfaceImages): THREE.Object3D {
  const { paint, finishRegions } = project
  const imaged = images && { images, paint: { ...paint, ...withPaintEntries(images).paint } }
  return sceneOfHouse(project, { paint, finishRegions, ...imaged }).root
}

const colorsAt = (root: THREE.Object3D, sight: Sight, heights: readonly number[]) =>
  heights.map((height) => lookOf(drawnAt(root, sight, height).material).color)

const ACROSS_THE_JOINT = [IN_THE_BAND_MM, ABOVE_THE_FLOOR_MM]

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
