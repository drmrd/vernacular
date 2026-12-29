import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import { linePath, type SurfaceRef, type WallFaceCovers, type WallSceneNode } from '../../core'

import type { GeometrySection } from './geometry-utils'
import { withFinishRegions } from './region-wall-sections'
import { worldPositions } from './surface-uvs-test-support'
import { horizontalWall } from './wall-test-support'

const WALL_END_MM = 8000
const PARTITION_X_MM = 4000
const HEIGHT_MM = 2700
const FACE_Y_MM = 75
const BAND_TOP_MM = 900

const WALL = horizontalWall({
  id: 'wall:south',
  path: linePath({ x: 0, y: 0 }, { x: WALL_END_MM, y: 0 }),
  thickness: 150,
  height: HEIGHT_MM,
}) as WallSceneNode

const pieceFrom = (fromX: number, toX: number) => ({
  host: WALL,
  path: linePath({ x: fromX, y: 0 }, { x: toX, y: 0 }),
})
const LEFT_PIECE = pieceFrom(0, PARTITION_X_MM)
const RIGHT_PIECE = pieceFrom(PARTITION_X_MM, WALL_END_MM)

const SIDE = { kind: 'wall-face', wallId: 'south', side: 'left' } as const
const OTHER_SIDE = { kind: 'wall-face', wallId: 'south', side: 'right' } as const
const ROOM: SurfaceRef = {
  kind: 'room-walls',
  floorId: 'ground',
  roomId: 'left',
  roomRecordId: 'left-room',
}
const REGION: SurfaceRef = { kind: 'finish-region', regionId: 'wainscot', scope: 'room' }

/** A band of 900 mm on the face toward the left room, from corner to corner. */
const WAINSCOT: WallFaceCovers = {
  wallId: 'south',
  side: 'left',
  covers: [
    {
      surface: REGION,
      pieces: [
        [
          { x: 75, y: 0 },
          { x: 3925, y: 0 },
          { x: 3925, y: BAND_TOP_MM },
          { x: 75, y: BAND_TOP_MM },
        ],
      ],
    },
  ],
}

/** The whole height of the face between two x, as two triangles that face up the plan. */
function faceQuad(fromX: number, toX: number, faceY: number): number[] {
  const at = (x: number, height: number) => ({ plan: { x, y: faceY }, height })
  const [low, high] = [at(fromX, 0), at(toX, HEIGHT_MM)]
  return worldPositions(low, high, at(toX, 0), low, at(fromX, HEIGHT_MM), high)
}

const roomFace = (fromX: number, toX: number): GeometrySection => ({
  role: 'interiorFace',
  positions: faceQuad(fromX, toX, FACE_Y_MM),
  ref: ROOM,
  pickRef: SIDE,
})
const outerFace: GeometrySection = {
  role: 'exteriorFace',
  positions: faceQuad(-75, 4000, -FACE_Y_MM),
  ref: OTHER_SIDE,
}
const reveal: GeometrySection = { role: 'reveal', positions: faceQuad(1000, 1100, FACE_Y_MM) }

/** The area of the triangles, and which way each faces along the world axes. */
function measure(sections: readonly GeometrySection[]) {
  const values = sections.flatMap(({ positions }) => positions)
  const corner = (index: number) => new THREE.Vector3().fromArray(values, index * 3)
  const normals = Array.from({ length: values.length / 9 }, (_, triangle) => {
    const [a, b, c] = [0, 1, 2].map((offset) => corner(triangle * 3 + offset))
    return b!.sub(a!).cross(c!.sub(a!))
  })
  return {
    areaMm2: Math.round(normals.reduce((sum, normal) => sum + normal.length() / 2, 0)),
    facings: new Set(
      normals.map((normal) =>
        normal
          .normalize()
          .toArray()
          .map((value) => Math.round(value) + 0)
          .join(),
      ),
    ),
  }
}

const drawing = (sections: readonly GeometrySection[], { kind }: SurfaceRef) =>
  sections.filter((section) => section.ref?.kind === kind)

describe('withFinishRegions', () => {
  it('gives back the array it was given when there is no cover', () => {
    const sections = [roomFace(75, 3925), outerFace, reveal]

    expect(withFinishRegions(sections, LEFT_PIECE, [])).toBe(sections)
  })

  it('names the region on its part of a face, and keeps the whole side of the wall apart', () => {
    const cut = withFinishRegions([roomFace(75, 3925)], LEFT_PIECE, [WAINSCOT])

    expect(cut).toHaveLength(2)
    const [band] = drawing(cut, REGION)
    const [field] = drawing(cut, ROOM)
    expect(band).toMatchObject({ role: 'interiorFace', ref: REGION, pickRef: REGION, face: SIDE })
    expect(field).toMatchObject({ role: 'interiorFace', ref: ROOM, pickRef: SIDE })
    expect(field).not.toHaveProperty('face')
  })

  it('keeps the side of a face that draws no finish of its own beside the region', () => {
    const plain: GeometrySection = {
      role: 'interiorFace',
      positions: faceQuad(75, 3925, FACE_Y_MM),
      ref: SIDE,
    }

    const cut = withFinishRegions([plain], LEFT_PIECE, [WAINSCOT])

    const [band] = drawing(cut, REGION)
    const [field] = drawing(cut, SIDE)
    expect(band?.face).toEqual(SIDE)
    expect(field?.ref).toEqual(SIDE)
    expect(field?.face).toBeUndefined()
  })

  it('cuts the face into parts of its own area that face the way it faced', () => {
    const before = measure([roomFace(75, 3925)])

    const cut = withFinishRegions([roomFace(75, 3925)], LEFT_PIECE, [WAINSCOT])

    expect(measure(cut)).toEqual(before)
    expect(measure(drawing(cut, REGION)).areaMm2).toBe(3850 * BAND_TOP_MM)
  })

  it('leaves the other side of the wall and a reveal as they were', () => {
    const cut = withFinishRegions([roomFace(75, 3925), outerFace, reveal], LEFT_PIECE, [WAINSCOT])

    expect(cut).toContainEqual(outerFace)
    expect(cut).toContainEqual(reveal)
    expect(cut).toHaveLength(4)
  })

  it('leaves a piece of the wall that the cover does not reach as one section', () => {
    const sections = [roomFace(4075, 7925)]

    expect(withFinishRegions(sections, RIGHT_PIECE, [WAINSCOT])).toEqual(sections)
  })
})
