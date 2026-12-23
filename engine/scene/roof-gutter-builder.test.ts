import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import { gutterLinerFor, type RoofGutterParts, type RoofSceneNode } from '../../core'
import { HOUSE_GUTTER } from '../../core/roof/roof-gutter-samples-test-support'
import type { SurfaceImagePlacement } from '../materials/material-provider'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'

import { RecordingProvider } from './recording-provider-test-support'
import { buildRoofGutters } from './roof-gutter-builder'
import { gutteredHipRoofNode } from './roof-gutter-node-test-support'
import { expectCloseTo, PRECISION, sampleHipRoofNode } from './roof-node-test-support'
import { planSurfaceUvs, wallFaceUvs } from './surface-uvs'
import { meshesOf } from './wall-test-support'

const TRIANGLE_CORNERS = 3
/** Two floors, a front and a back side on each, and four ends on the hips. */
const PIECE_COUNT = 10
/** How far a face must stand from a plane so that it and its edge lines do not share it. */
const CLEAR_MM = 0.5
/**
 * A lining piece further than this from its part would no longer close its trough. A corner on a
 * hip moves furthest, about 2.6 mm, when the front and the end that meet there each stand 1 mm in.
 */
const NEAR_MM = 3

interface Corner {
  x: number
  y: number
  height: number
}

/** One lining piece of a node: its edge, its corners, and the way it faces in the scene. */
interface Piece {
  edgeId: string
  corners: readonly Corner[]
  normal: THREE.Vector3
}

/** A node with a 200 by 125 mm copper trough to the south and a 150 by 100 mm EPDM one east. */
const node = gutteredHipRoofNode({
  south: { ...HOUSE_GUTTER, liner: 'copper' },
  east: { kind: 'box', width: 150, depth: 100, liner: 'epdm' },
})

const toWorld = ({ x, y, height }: Corner): THREE.Vector3 => new THREE.Vector3(x, height, 0 - y)

const faceNormalOf = (corners: readonly Corner[]): THREE.Vector3 => {
  const [a, b, c] = corners.slice(0, TRIANGLE_CORNERS).map(toWorld)
  return b!.clone().sub(a!).cross(c!.clone().sub(a!)).normalize()
}

function floorPieces({ floors }: RoofGutterParts): Piece[] {
  return floors.map(({ edgeId, corners, height }) => ({
    edgeId,
    corners: corners.map((point) => ({ ...point, height })),
    normal: new THREE.Vector3(0, 1, 0),
  }))
}

/** A side faces the right-hand side of the way it runs, which is into its trough. */
function sidePieces({ sides }: RoofGutterParts): Piece[] {
  return sides.map(({ edgeId, from, to, bottom, top }) => ({
    edgeId,
    corners: [bottom, top].flatMap((height) => [from, to].map((point) => ({ ...point, height }))),
    normal: new THREE.Vector3(to.y - from.y, 0, to.x - from.x).normalize(),
  }))
}

/** The corners of an end run counterclockwise seen from inside its trough. */
function endPieces({ ends }: RoofGutterParts): Piece[] {
  return ends.map(({ edgeId, corners }) => ({ edgeId, corners, normal: faceNormalOf(corners) }))
}

function worldVerticesOf(mesh: THREE.Mesh): THREE.Vector3[] {
  mesh.updateWorldMatrix(true, false)
  const attribute = mesh.geometry.getAttribute('position')
  return Array.from({ length: attribute.count }, (_, vertex) =>
    new THREE.Vector3().fromBufferAttribute(attribute, vertex).applyMatrix4(mesh.matrixWorld),
  )
}

const isNearOneOf = (point: THREE.Vector3, others: readonly THREE.Vector3[]): boolean =>
  others.some((other) => point.distanceTo(other) < NEAR_MM)

/** The mesh of a piece: each stands within a clearance of the other, corner for corner. */
function meshOf(group: THREE.Group, piece: Piece): THREE.Mesh {
  const corners = piece.corners.map(toWorld)
  const mesh = meshesOf(group).find((candidate) => {
    const vertices = worldVerticesOf(candidate)
    return (
      vertices.every((vertex) => isNearOneOf(vertex, corners)) &&
      corners.every((corner) => isNearOneOf(corner, vertices))
    )
  })
  if (mesh === undefined) throw new Error(`no mesh for a piece of the ${piece.edgeId} trough`)
  return mesh
}

/** The unit normal of each triangle, as the winding gives it. */
function triangleNormalsOf(mesh: THREE.Mesh): THREE.Vector3[] {
  const vertices = worldVerticesOf(mesh)
  const index = mesh.geometry.getIndex()
  const order = index === null ? vertices.map((_, at) => at) : Array.from(index.array)
  return Array.from({ length: order.length / TRIANGLE_CORNERS }, (_, triangle) => {
    const [a, b, c] = [0, 1, 2].map((at) => vertices[order[triangle * TRIANGLE_CORNERS + at]!]!)
    return b!.clone().sub(a!).cross(c!.clone().sub(a!)).normalize()
  })
}

const colorOf = (mesh: THREE.Mesh): number =>
  (mesh.material as THREE.MeshStandardMaterial).color.getHex()

const linerColorOf = (edgeId: string): number =>
  new THREE.Color(gutterLinerFor(node.gutterLiners[edgeId]!).color).getHex()

function expectFacing(group: THREE.Group, pieces: readonly Piece[]): void {
  expect(pieces.length).toBeGreaterThan(0)
  for (const piece of pieces) {
    const normals = triangleNormalsOf(meshOf(group, piece))
    expect(normals.length).toBeGreaterThan(0)
    for (const normal of normals) {
      expect(normal.dot(piece.normal)).toBeCloseTo(1, PRECISION)
    }
  }
}

/** How far each vertex of a piece stands from the plane of its part, toward the way it faces. */
function standOffsOf(group: THREE.Group, piece: Piece): number[] {
  const onPlane = toWorld(piece.corners[0]!)
  return worldVerticesOf(meshOf(group, piece)).map((vertex) =>
    vertex.sub(onPlane).dot(piece.normal),
  )
}

function expectClearOfItsPlane(group: THREE.Group, pieces: readonly Piece[]): void {
  expect(pieces.length).toBeGreaterThan(0)
  for (const piece of pieces) {
    expect(Math.min(...standOffsOf(group, piece))).toBeGreaterThan(CLEAR_MM)
  }
}

function expectOnItsPlane(group: THREE.Group, pieces: readonly Piece[]): void {
  expect(pieces.length).toBeGreaterThan(0)
  for (const piece of pieces) {
    for (const standOff of standOffsOf(group, piece)) {
      expect(standOff).toBeCloseTo(0, PRECISION)
    }
  }
}

describe('buildRoofGutters', () => {
  const group = buildRoofGutters(node, new NeutralMaterialProvider())

  it('builds one mesh for each floor, each side, and each end', () => {
    const { gutters } = node

    expect(group).toBeInstanceOf(THREE.Group)
    expect(meshesOf(group)).toHaveLength(PIECE_COUNT)
    expect(gutters.floors.length + gutters.sides.length + gutters.ends.length).toBe(PIECE_COUNT)
  })

  it('builds each floor on its corners, facing up', () => {
    expectFacing(group, floorPieces(node.gutters))
  })

  it('builds each side upright on its line, facing into the trough', () => {
    expectFacing(group, sidePieces(node.gutters))
  })

  it('builds each end on its corners, facing into the trough', () => {
    expectFacing(group, endPieces(node.gutters))
  })

  it('carries the lining surface of the roof on every mesh', () => {
    const surfaces = meshesOf(group).map((mesh) => mesh.userData.surface as unknown)

    expect(surfaces).toEqual(Array.from({ length: PIECE_COUNT }, () => node.gutterSurface))
  })

  it('draws each trough in the color of the liner of its edge when nothing is painted', () => {
    const { gutters } = node
    const pieces = [...floorPieces(gutters), ...sidePieces(gutters), ...endPieces(gutters)]

    for (const piece of pieces) {
      expect(colorOf(meshOf(group, piece))).toBe(linerColorOf(piece.edgeId))
    }
    expect(linerColorOf('south')).not.toBe(linerColorOf('east'))
  })

  it('stands each front side inside its trough, each back side on its line, and each floor level', () => {
    const { gutters } = node
    const sidesOf = (kind: 'front' | 'back'): Piece[] =>
      sidePieces({ ...gutters, sides: gutters.sides.filter((side) => side.kind === kind) })

    expectClearOfItsPlane(group, sidesOf('front'))
    expectOnItsPlane(group, [...floorPieces(gutters), ...sidesOf('back')])
  })

  it('stands each end inside its trough, out of the plane of a wall or of the eave end', () => {
    expectClearOfItsPlane(group, endPieces(node.gutters))
  })

  it('builds no mesh for a roof with no gutter', () => {
    const bare: RoofSceneNode = sampleHipRoofNode()

    expect(meshesOf(buildRoofGutters(bare, new NeutralMaterialProvider()))).toEqual([])
  })
})

/** An image on every lining, above a floor datum, so that a wrong normal or facing moves it. */
const LINING_PLACEMENT: SurfaceImagePlacement = {
  tileSize: { width: 700, height: 350 },
  rotationDeg: 0,
  floorElevation: 3000,
}

const positionsOf = (mesh: THREE.Mesh): number[] =>
  Array.from(mesh.geometry.getAttribute('position').array)

const uvsOf = (mesh: THREE.Mesh): ArrayLike<number> => mesh.geometry.getAttribute('uv').array

/** A side or an end takes its image as a wall face that looks the way the piece faces. */
function expectWallFaceUvs(group: THREE.Group, pieces: readonly Piece[]): void {
  expect(pieces.length).toBeGreaterThan(0)
  for (const piece of pieces) {
    const mesh = meshOf(group, piece)
    const outward = { x: piece.normal.x, y: 0 - piece.normal.z }
    expectCloseTo(uvsOf(mesh), wallFaceUvs(positionsOf(mesh), outward, LINING_PLACEMENT))
  }
}

describe('buildRoofGutters with an image on the lining', () => {
  const group = buildRoofGutters(node, new RecordingProvider(() => LINING_PLACEMENT))

  it('writes the texture coordinates of each floor as those of a floor seen from above', () => {
    const pieces = floorPieces(node.gutters)

    expect(pieces.length).toBeGreaterThan(0)
    for (const piece of pieces) {
      const mesh = meshOf(group, piece)
      expectCloseTo(uvsOf(mesh), planSurfaceUvs(positionsOf(mesh), 'up', LINING_PLACEMENT))
    }
  })

  it('writes the texture coordinates of each side as those of a wall face into the trough', () => {
    expectWallFaceUvs(group, sidePieces(node.gutters))
  })

  it('writes the texture coordinates of each end as those of a wall face into the trough', () => {
    expectWallFaceUvs(group, endPieces(node.gutters))
  })
})
