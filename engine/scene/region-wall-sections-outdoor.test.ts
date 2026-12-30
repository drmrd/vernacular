import type * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import {
  colorFromHex,
  exteriorRegionRef,
  solidTreatment,
  surfaceKey,
  type Floor,
  type SurfaceRef,
} from '../../core'
import {
  houseFloor,
  houseProject,
  houseWall,
  houseWalls,
  southBay,
} from '../../core/bay/bay-house-test-support'
import {
  alongSpans,
  atEnd,
  atStart,
  bandPart,
  fromBottom,
  side,
} from '../../core/scene/finish-region-covers-test-support'

import { finish } from './indoor-wall-faces-test-support'
import { STORY, trianglesOf } from './outdoor-wall-faces-test-support'
import { materialNameOf } from './recording-provider-test-support'
import {
  SAGE,
  addStoryRegion,
  drawnOn,
  faceTriangles,
  wallsWithRegions,
  type FaceWindow,
} from './region-wall-sections-test-support'
import { FACET_SIGHTS, drawnAt } from './room-band-wall-face-test-support'

const BASE_TOP_MM = 900
const HEIGHT_MM = 2700
const CLADDING = solidTreatment(colorFromHex('#8b6f4e'), 'matte')

/** The house is 8000 by 6000 mm with walls 150 mm thick, so each outer face is 75 mm outside. */
const SOUTH: FaceWindow = { axis: 'y', at: -75, from: -75, to: 8075 }
const NORTH: FaceWindow = { axis: 'y', at: 6075, from: -75, to: 8075 }
const WEST: FaceWindow = { axis: 'x', at: -75, from: -75, to: 6075 }
const EAST: FaceWindow = { axis: 'x', at: 8075, from: -75, to: 6075 }

const outside = (ref: SurfaceRef) => materialNameOf('exteriorFace', ref)

/** The house with a cladding on its story. */
function cladHouse(floor: Floor = houseFloor()) {
  const project = houseProject(floor)
  finish(project, STORY, CLADDING)
  return project
}

/** A face with a region from the floor up to 900 mm, and another finish over it. */
function based(refs: { base: SurfaceRef; above: SurfaceRef }, baseCm2: number, aboveCm2: number) {
  return {
    [outside(refs.base)]: { areaCm2: baseCm2, bottom: 0, top: BASE_TOP_MM },
    [outside(refs.above)]: { areaCm2: aboveCm2, bottom: BASE_TOP_MM, top: HEIGHT_MM },
  }
}

const whole = (ref: SurfaceRef, areaCm2: number) => ({
  [outside(ref)]: { areaCm2, bottom: 0, top: HEIGHT_MM },
})

describe('the outdoor walls of a story with a base region', () => {
  it('draw it up to 900 on every side, under the cladding of the story or of the wall', () => {
    const project = cladHouse()
    const own = exteriorRegionRef('north', 'right')
    finish(project, own, SAGE)
    const base = addStoryRegion(project)

    const group = wallsWithRegions(project)

    const clad = { base, above: STORY }
    expect(drawnOn(group, SOUTH)).toEqual(based(clad, 73_350, 146_700))
    expect(drawnOn(group, EAST)).toEqual(based(clad, 55_350, 110_700))
    expect(drawnOn(group, WEST)).toEqual(based(clad, 55_350, 110_700))
    expect(drawnOn(group, NORTH)).toEqual(based({ base, above: own }, 73_350, 146_700))
  })

  it('draw the later of two regions where they overlap', () => {
    const project = cladHouse()
    const base = addStoryRegion(project)
    const part = bandPart({ bottom: fromBottom(600), top: fromBottom(1200) })
    const sill = addStoryRegion(project, { id: 'sill', part })

    const group = wallsWithRegions(project)

    expect(drawnOn(group, SOUTH)).toEqual({
      [outside(base)]: { areaCm2: 48_900, bottom: 0, top: 600 },
      [outside(sill)]: { areaCm2: 48_900, bottom: 600, top: 1200 },
      [outside(STORY)]: { areaCm2: 122_250, bottom: 1200, top: HEIGHT_MM },
    })
  })

  it('draw a base on the front and 600 mm round each corner, and none on the back', () => {
    const project = cladHouse()
    const run = alongSpans(
      side('south', 'right'),
      { ...side('east', 'right'), from: atStart(0), to: atStart(600) },
      { ...side('west', 'right'), from: atEnd(600) },
    )
    const base = addStoryRegion(project, { part: bandPart({ run }) })

    const group = wallsWithRegions(project)

    expect(drawnOn(group, SOUTH)).toEqual(based({ base, above: STORY }, 73_350, 146_700))
    expect(drawnOn(group, NORTH)).toEqual(whole(STORY, 220_050))
    for (const face of [EAST, WEST]) {
      expect(drawnOn(group, face)).toEqual({
        [outside(base)]: { areaCm2: 5_400, bottom: 0, top: BASE_TOP_MM },
        [outside(STORY)]: { areaCm2: 160_650, bottom: 0, top: HEIGHT_MM },
      })
      const along = faceTriangles(group, face)
        .filter(({ material }) => material === outside(base))
        .flatMap(({ corners }) => corners.map((corner) => Math.round(corner.along)))
      expect([Math.min(...along), Math.max(...along)]).toEqual([-75, 525])
    }
  })
})

/** The heights of the corners of what draws a surface, on either side of a wall. */
function heightsOf(group: THREE.Group, ref: SurfaceRef): number[] {
  return trianglesOf(group)
    .filter(({ material }) => material.endsWith(`|${surfaceKey(ref)}`))
    .flatMap(({ corners }) => corners.map(({ y }) => Math.round(y)))
}

describe('a base region where walls meet', () => {
  it('leaves no cladding under 900 at an outside corner or at a tee', () => {
    const garden = houseWall('garden', { x: 4000, y: 0 }, { x: 4000, y: -3000 })
    const project = cladHouse(houseFloor([], { walls: [...houseWalls(), garden] }))
    const base = addStoryRegion(project)

    const group = wallsWithRegions(project)

    expect(Math.min(...heightsOf(group, STORY))).toBe(BASE_TOP_MM)
    expect(Math.max(...heightsOf(group, base))).toBe(BASE_TOP_MM)
    for (const [from, to] of [
      [-75, 3925],
      [4075, 8075],
    ] as const) {
      expect(drawnOn(group, { ...SOUTH, from, to })).toEqual(
        based({ base, above: STORY }, 36_000, 72_000),
      )
    }
  })

  it('cuts the outer side of each facet of a bay', () => {
    const project = cladHouse(houseFloor([southBay()]))
    const base = addStoryRegion(project)

    const group = wallsWithRegions(project)

    for (const { facet, sight } of FACET_SIGHTS) {
      const drawn = [450, 2400].map((height) => drawnAt(group, sight, height).material.name)
      expect(drawn[0], facet).toContain(`|${surfaceKey(base)}`)
      expect(drawn[1], facet).toContain(`|${surfaceKey(STORY)}`)
    }
  })
})
