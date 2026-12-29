import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import {
  builtinInteriorWallCoverings,
  createOpening,
  getEntry,
  surfaceKey,
  treatmentForPattern,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../../core'
import { houseFloor } from '../../core/bay/bay-house-test-support'
import { boxRoof } from '../../core/commands/testing/box-roof'
import { loopWalls } from '../../core/scene/finish-region-ceiling-covers-test-support'
import { bandPart, fromBottom, fromTop } from '../../core/scene/finish-region-covers-test-support'
import { PhysicalMaterialProvider } from '../materials/physical-material-provider'
import type { SurfaceRole } from '../materials/material-provider'
import type { SurfaceImage } from '../materials/surface-image'
import { expectSameMeshes } from '../testing'

import { EAST_POINT, WEST_POINT, finish, wallsWithRooms } from './indoor-wall-faces-test-support'
import { trianglesOf } from './outdoor-wall-faces-test-support'
import { materialNameOf } from './recording-provider-test-support'
import {
  PAPER,
  PARTITION_OF_RIGHT_ROOM,
  SAGE,
  SOUTH_OF_LEFT_ROOM,
  SOUTH_OF_RIGHT_ROOM,
  WEST_OF_LEFT_ROOM,
  covered,
  dividedFloor,
  drawnOn,
  drawnWith,
  faceTriangles,
  wainscotHouse,
  wallsWithRegions,
  type FaceTriangle,
  type FaceWindow,
} from './region-wall-sections-test-support'
import { wallFaceUvs } from './surface-uvs'

const BAND_TOP_MM = 900
const HEIGHT_MM = 2700

const inside = (ref: SurfaceRef, role: SurfaceRole = 'interiorFace') => materialNameOf(role, ref)
const side = (wallId: string): SurfaceRef => ({ kind: 'wall-face', wallId, side: 'left' })

/** A face with the band on it: its area under the top of the band, and over it. */
function banded(
  refs: { region: SurfaceRef; field: SurfaceRef; role?: SurfaceRole },
  bandCm2: number,
  fieldCm2: number,
) {
  return {
    [inside(refs.region, refs.role)]: { areaCm2: bandCm2, bottom: 0, top: BAND_TOP_MM },
    [inside(refs.field, refs.role)]: { areaCm2: fieldCm2, bottom: BAND_TOP_MM, top: HEIGHT_MM },
  }
}

const opening = (type: 'single-swing-door' | 'double-hung-window', sillHeight: number) =>
  createOpening({
    type,
    hostWallId: 'south',
    position: 2000,
    width: type === 'single-swing-door' ? 900 : 1000,
    height: type === 'single-swing-door' ? 2032 : 1200,
    sillHeight,
  })

describe('the walls of a room with a wainscot', () => {
  it('draw the region up to 900 and the paper of the room over it, in the left room alone', () => {
    const { project, room, region } = wainscotHouse()

    const group = wallsWithRegions(project)

    expect(drawnOn(group, SOUTH_OF_LEFT_ROOM)).toEqual(
      banded({ region, field: room }, 34_650, 69_300),
    )
    expect(drawnOn(group, SOUTH_OF_RIGHT_ROOM)).toEqual({
      [inside(side('south'))]: { areaCm2: 103_950, bottom: 0, top: HEIGHT_MM },
    })
  })

  it('cut the right side of a partition, and a piece that begins partway along its wall', () => {
    const { project, room, region } = wainscotHouse(dividedFloor(), { at: EAST_POINT })

    const group = wallsWithRegions(project)

    expect(drawnOn(group, SOUTH_OF_RIGHT_ROOM)).toEqual(
      banded({ region, field: room }, 34_650, 69_300),
    )
    expect(drawnOn(group, PARTITION_OF_RIGHT_ROOM)).toEqual(
      banded({ region, field: room, role: 'exteriorFace' }, 52_650, 105_300),
    )
    expect(drawnOn(group, SOUTH_OF_LEFT_ROOM)).toEqual({
      [inside(side('south'))]: { areaCm2: 103_950, bottom: 0, top: HEIGHT_MM },
    })
  })

  it('draw the finish of a wall itself over the region', () => {
    const { project, region } = wainscotHouse()
    finish(project, side('south'), SAGE)

    const group = wallsWithRegions(project)

    expect(drawnOn(group, SOUTH_OF_LEFT_ROOM)).toEqual(
      banded({ region, field: side('south') }, 34_650, 69_300),
    )
  })

  it('cut the band at the sides of a door and leave its reveals as they were', () => {
    const floor = dividedFloor({ openings: [opening('single-swing-door', 0)] })
    const { project, room, region } = wainscotHouse(floor)
    const reveals = (group: THREE.Group) =>
      trianglesOf(group).filter(({ material }) => material === materialNameOf('reveal'))

    const group = wallsWithRegions(project)

    expect(drawnOn(group, SOUTH_OF_LEFT_ROOM)).toEqual(
      banded({ region, field: room }, 26_550, 59_112),
    )
    expect(reveals(group).length).toBeGreaterThan(0)
    expect(reveals(group)).toEqual(reveals(wallsWithRooms(project)))
  })

  it.each([
    { wall: 'a wall with a window', face: SOUTH_OF_LEFT_ROOM, band: 30_650, field: 61_300 },
    { wall: 'a wall with no opening', face: WEST_OF_LEFT_ROOM, band: 52_650, field: 105_300 },
  ])('cut $wall 900 above the floor of a story 3000 up', ({ face, band, field }) => {
    const openings = [opening('double-hung-window', 500)]
    const { project, room, region } = wainscotHouse(dividedFloor({ openings, elevation: 3000 }))

    const group = wallsWithRegions(project)

    expect(drawnOn(group, face)).toEqual(banded({ region, field: room }, band, field))
  })

  it('are what they were when the story has no region', () => {
    const { project } = wainscotHouse()

    expectSameMeshes(wallsWithRegions(project, { regions: [] }), wallsWithRooms(project))
  })
})

/** An L, counterclockwise: the corner between `step` and `rise` turns out into the room. */
function ellFloor() {
  const corners = {
    south: { x: 0, y: 0 },
    east: { x: 8000, y: 0 },
    step: { x: 8000, y: 3000 },
    rise: { x: 4000, y: 3000 },
    north: { x: 4000, y: 6000 },
    west: { x: 0, y: 6000 },
  }
  const walls = loopWalls(corners).map((wall) => ({ ...wall, thickness: 150 }))
  return houseFloor([], { walls })
}

const ELL_FACES: { where: string; face: FaceWindow; band: number; field: number }[] = [
  {
    where: 'between two inside corners',
    face: { axis: 'y', at: 75, from: 75, to: 7925 },
    band: 70_650,
    field: 141_300,
  },
  {
    where: 'past the junction to an outside corner',
    face: { axis: 'y', at: 2925, from: 3925, to: 7925 },
    band: 36_000,
    field: 72_000,
  },
  {
    where: 'from an outside corner to an inside one',
    face: { axis: 'x', at: 3925, from: 2925, to: 5925 },
    band: 27_000,
    field: 54_000,
  },
]

describe('a wainscot around an L', () => {
  it.each(ELL_FACES)('reaches the last vertex of a face $where', ({ face, band, field }) => {
    const { project, room, region } = wainscotHouse(ellFloor(), { at: { x: 2000, y: 1500 } })

    const group = wallsWithRegions(project)

    expect(drawnOn(group, face)).toEqual(banded({ region, field: room }, band, field))
  })
})

/** A roof with gables east and west, so the tops of those walls slope down under their rakes. */
function gableRoof() {
  const roof = boxRoof('roof', { widthMm: 8000, depthMm: 6000, pitch: 0.5 })
  const rakes = ['roof-east', 'roof-west']
  const outline = roof.outline.map((edge) =>
    rakes.includes(edge.id) ? { ...edge, kind: 'gable' as const } : edge,
  )
  return { ...roof, plateHeight: 2500, outline }
}

const WEST_WINDOW = createOpening({
  type: 'double-hung-window',
  hostWallId: 'west',
  position: 3000,
  width: 1000,
  height: 1200,
  sillHeight: 900,
})

/** The corners over the top of the band, as whole millimeters. */
function cornersOverTheBand(triangles: readonly FaceTriangle[]): string[] {
  const corners = triangles.flatMap((triangle) => triangle.corners)
  const over = corners.filter(({ up }) => up > BAND_TOP_MM + 1)
  return [...new Set(over.map(({ along, up }) => `${Math.round(along)},${Math.round(up)}`))].sort()
}

/** The west face of the left room with a flat top: 5850 by 2700 mm. */
const FLAT_WEST_FACE_CM2 = 157_950

describe('a band from 900 to the top of a wall under a roof', () => {
  it.each([
    ['with no opening', []],
    ['with a window', [WEST_WINDOW]],
  ])('ends at the slope, on a wall %s', (_, openings) => {
    const part = bandPart({ bottom: fromBottom(BAND_TOP_MM), top: fromTop(0) })
    const floor = dividedFloor({ openings, roofs: [gableRoof()] })
    const { project, room, region } = wainscotHouse(floor, { part })
    const uncut = faceTriangles(wallsWithRooms(project), WEST_OF_LEFT_ROOM)

    const cut = faceTriangles(wallsWithRegions(project), WEST_OF_LEFT_ROOM)

    const band = cut.filter(({ material }) => material === inside(region))
    const field = cut.filter(({ material }) => material === inside(room))
    expect(covered(uncut).areaCm2).toBeLessThan(FLAT_WEST_FACE_CM2)
    expect(covered(field)).toEqual({ areaCm2: 52_650, bottom: 0, top: BAND_TOP_MM })
    expect(covered(band)).toMatchObject({ bottom: BAND_TOP_MM, top: covered(uncut).top })
    expect(covered(band).areaCm2 + covered(field).areaCm2).toBe(covered(uncut).areaCm2)
    expect(cornersOverTheBand(band)).toEqual(expect.arrayContaining(cornersOverTheBand(uncut)))
  })
})

/** A face of each side of a wall, with the direction from it into its room, in plan. */
const TEXTURED_FACES = [
  {
    where: 'the left side of a wall',
    at: WEST_POINT,
    face: SOUTH_OF_LEFT_ROOM,
    role: 'interiorFace' as const,
    normal: { x: 0, y: 1 },
  },
  {
    where: 'the right side of a partition',
    at: EAST_POINT,
    face: PARTITION_OF_RIGHT_ROOM,
    role: 'exteriorFace' as const,
    normal: { x: 1, y: 0 },
  },
]

const beadboard = treatmentForPattern(getEntry(builtinInteriorWallCoverings, 'beadboard')!)

const AN_IMAGE: SurfaceImage = {
  appearance: { texture: new THREE.Texture(), tileSize: { width: 600, height: 300 } },
  rotationDeg: 90,
}

describe.each(TEXTURED_FACES)('the texture of a region on $where', ({ at, face, role, normal }) => {
  it.each<[string, SurfaceTreatment, SurfaceImage | undefined]>([
    ['a pattern', beadboard, undefined],
    ['an image', PAPER, AN_IMAGE],
  ])('lies on the face of the wall, for %s', (_, treatment, image) => {
    const { project, room, region } = wainscotHouse(dividedFloor(), { at, treatment })
    const materials = new PhysicalMaterialProvider({
      paint: project.paint!,
      images: image === undefined ? {} : { [surfaceKey(region)]: image },
      floorElevation: 3000,
    })

    const group = wallsWithRegions(project, { materials })

    for (const ref of [region, room]) {
      const material = materials.material(role, ref)
      const { positions, uvs } = drawnWith(group, material, face)
      const expected = wallFaceUvs(positions, normal, materials.placement(role, ref)!)
      expect(uvs.length).toBeGreaterThan(0)
      expect(uvs).toHaveLength(expected.length)
      const gaps = uvs.map((value, index) => Math.abs(value - expected[index]!))
      expect(Math.max(...gaps)).toBeLessThan(0.001)
    }
  })
})
