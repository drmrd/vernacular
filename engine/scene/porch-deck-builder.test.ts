import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import type { Point, PorchSceneNode } from '../../core'
import type { SurfaceImagePlacement, SurfaceRole } from '../materials/material-provider'

import { buildPorchDeck } from './porch-deck-builder'
import { PORCH_PART_ROLES } from './porch-part-roles'
import {
  positionOfVertex,
  samplePorchNode,
  triangleCenters,
  triangleIndicesOf,
  triangleNormals,
} from './porch-node-test-support'
import { materialNameOf, RecordingProvider } from './recording-provider-test-support'
import { cornersOf, expectCloseTo, PRECISION } from './roof-node-test-support'
import { planSurfaceUvs, wallFaceUvs } from './surface-uvs'
import { meshesOf } from './wall-test-support'

const DECK_TOP = -450
const DECK_BOTTOM = -600
const GRADE = -1200
const SAMPLE_APRON_COUNT = 3
const DECK_MESH_COUNT = 2
const SECOND_FLOOR_ELEVATION = 3000
const GRADE_DECK_DROP = 1200
const UV_FLOOR_ELEVATION = 3000
const FLAT_TOLERANCE = 1 / 10 ** PRECISION

const DECKING_TILE: SurfaceImagePlacement = {
  tileSize: { width: 400, height: 300 },
  rotationDeg: 0,
  floorElevation: UV_FLOOR_ELEVATION,
}
const TRIM_TILE: SurfaceImagePlacement = {
  tileSize: { width: 700, height: 350 },
  rotationDeg: 0,
  floorElevation: UV_FLOOR_ELEVATION,
}

/** A provider that lays a different tile on the deck role than on trim. */
const tiledProvider = (): RecordingProvider =>
  new RecordingProvider((role: SurfaceRole) => {
    if (role === PORCH_PART_ROLES.deck) return DECKING_TILE
    return role === 'trim' ? TRIM_TILE : undefined
  })

const positionsOf = (mesh: THREE.Mesh): number[] =>
  Array.from(mesh.geometry.getAttribute('position').array)

const uvsOf = (mesh: THREE.Mesh): ArrayLike<number> => mesh.geometry.getAttribute('uv').array

const keysOf = (points: Point[], height: number): string[] =>
  points.map(({ x, y }) => `${x},${y},${height}`).sort()

/** The plan direction a vertical face with this world normal looks toward. */
const planFacing = (normal: THREE.Vector3): Point => ({ x: normal.x, y: 0 - normal.z })

const deckOutlineOf = (node: PorchSceneNode): Point[] => node.deck!.outline

const centroidOf = (points: Point[]): Point => ({
  x: points.reduce((sum, point) => sum + point.x, 0) / points.length,
  y: points.reduce((sum, point) => sum + point.y, 0) / points.length,
})

/** The plan direction to the right of the way an apron runs: out of the deck outline. */
const outwardOf = (apron: PorchSceneNode['aprons'][number]): Point => {
  const dx = apron.to.x - apron.from.x
  const dy = apron.to.y - apron.from.y
  const length = Math.hypot(dx, dy)
  return { x: dy / length, y: -dx / length }
}

const apronCorners = (apron: PorchSceneNode['aprons'][number]): string[] =>
  [apron.bottom, apron.top].flatMap((height) => keysOf([apron.from, apron.to], height)).sort()

const apronMeshOf = (group: THREE.Group, apron: PorchSceneNode['aprons'][number]): THREE.Mesh => {
  const mesh = meshesOf(group)
    .slice(DECK_MESH_COUNT)
    .find((candidate) => cornersOf(candidate).join('|') === apronCorners(apron).join('|'))
  if (mesh === undefined) throw new Error(`no apron mesh with the corners ${apronCorners(apron)}`)
  return mesh
}

const nameOf = (mesh: THREE.Mesh): string => (mesh.material as THREE.Material).name

describe('buildPorchDeck', () => {
  it('builds the deck as two meshes followed by one apron for each open edge', () => {
    const node = samplePorchNode()

    const group = buildPorchDeck(node, new RecordingProvider())

    expect(group).toBeInstanceOf(THREE.Group)
    expect(meshesOf(group)).toHaveLength(DECK_MESH_COUNT + SAMPLE_APRON_COUNT)
  })

  it('builds the first mesh as the deck outline at the height of the deck top', () => {
    const node = samplePorchNode()

    const [top] = meshesOf(buildPorchDeck(node, new RecordingProvider()))

    expect(cornersOf(top!)).toEqual(keysOf(deckOutlineOf(node), DECK_TOP))
  })

  it('faces every triangle of the top face up', () => {
    const [top] = meshesOf(buildPorchDeck(samplePorchNode(), new RecordingProvider()))

    for (const normal of triangleNormals(top!)) {
      expect(normal.y).toBeCloseTo(1, PRECISION)
    }
  })

  it('builds the second mesh as a prism between the deck bottom and the deck top', () => {
    const node = samplePorchNode()

    const [, sides] = meshesOf(buildPorchDeck(node, new RecordingProvider()))

    expect(cornersOf(sides!)).toEqual(
      [
        ...keysOf(deckOutlineOf(node), DECK_BOTTOM),
        ...keysOf(deckOutlineOf(node), DECK_TOP),
      ].sort(),
    )
  })

  it('gives the prism an underside and sides, and no face that looks up', () => {
    const node = samplePorchNode()
    const [, sides] = meshesOf(buildPorchDeck(node, new RecordingProvider()))

    const normals = triangleNormals(sides!)

    expect(normals.some((normal) => normal.y < -1 + FLAT_TOLERANCE)).toBe(true)
    expect(normals.some((normal) => Math.abs(normal.y) < FLAT_TOLERANCE)).toBe(true)
    expect(normals.every((normal) => normal.y < FLAT_TOLERANCE)).toBe(true)
  })

  it('faces every side triangle of the prism out of the deck outline', () => {
    const node = samplePorchNode()
    const [, sides] = meshesOf(buildPorchDeck(node, new RecordingProvider()))
    const middle = centroidOf(deckOutlineOf(node))
    const normals = triangleNormals(sides!)
    const centers = triangleCenters(sides!)

    normals.forEach((normal, triangle) => {
      if (Math.abs(normal.y) > FLAT_TOLERANCE) return
      const outward = planFacing(normal)
      const center = centers[triangle]!
      const fromMiddle = { x: center.x - middle.x, y: 0 - center.z - middle.y }
      expect(outward.x * fromMiddle.x + outward.y * fromMiddle.y).toBeGreaterThan(0)
    })
  })

  it('draws the top face with the deck role of the floor surface and carries that surface', () => {
    const node = samplePorchNode()

    const [top] = meshesOf(buildPorchDeck(node, new RecordingProvider()))

    expect(nameOf(top!)).toBe(materialNameOf(PORCH_PART_ROLES.deck, node.surfaces.floor))
    expect(top!.userData.surface).toEqual(node.surfaces.floor)
  })

  it('draws the sides and underside with the trim surface and carries that surface', () => {
    const node = samplePorchNode()

    const [, sides] = meshesOf(buildPorchDeck(node, new RecordingProvider()))

    expect(nameOf(sides!)).toBe(materialNameOf('trim', node.surfaces.trim))
    expect(sides!.userData.surface).toEqual(node.surfaces.trim)
  })

  it('writes the texture coordinates of the top face as those of a floor facing up', () => {
    const [top] = meshesOf(buildPorchDeck(samplePorchNode(), tiledProvider()))

    expectCloseTo(uvsOf(top!), planSurfaceUvs(positionsOf(top!), 'up', DECKING_TILE))
  })

  it('writes the texture coordinates of each side as those of a wall face', () => {
    const [, sides] = meshesOf(buildPorchDeck(samplePorchNode(), tiledProvider()))
    const normals = triangleNormals(sides!)
    const uvs = uvsOf(sides!)

    triangleIndicesOf(sides!).forEach((corners, triangle) => {
      if (Math.abs(normals[triangle]!.y) > FLAT_TOLERANCE) return
      for (const vertex of corners) {
        const { x, y, z } = positionOfVertex(sides!, vertex)
        const [u, v] = wallFaceUvs([x, y, z], planFacing(normals[triangle]!), TRIM_TILE)
        expect(uvs[vertex * 2]).toBeCloseTo(u!, PRECISION)
        expect(uvs[vertex * 2 + 1]).toBeCloseTo(v!, PRECISION)
      }
    })
  })

  it('keeps the heights of the deck relative to its floor, whatever the floor elevation', () => {
    const node = samplePorchNode({}, SECOND_FLOOR_ELEVATION)

    const [top] = meshesOf(buildPorchDeck(node, new RecordingProvider()))

    expect(cornersOf(top!)).toEqual(keysOf(deckOutlineOf(node), DECK_TOP))
  })
})

describe('buildPorchDeck without a deck', () => {
  it('builds an empty group for a porch with no deck and no aprons', () => {
    const node = samplePorchNode()
    delete node.deck
    node.aprons = []

    const group = buildPorchDeck(node, new RecordingProvider())

    expect(meshesOf(group)).toHaveLength(0)
  })
})

describe('buildPorchDeck aprons', () => {
  it('builds each apron upright between the deck bottom and the grade along its edge', () => {
    const node = samplePorchNode()
    const group = buildPorchDeck(node, new RecordingProvider())

    expect(node.aprons).toHaveLength(SAMPLE_APRON_COUNT)
    for (const apron of node.aprons) {
      expect(apron.top).toBe(DECK_BOTTOM)
      expect(apron.bottom).toBe(GRADE)
      expect(cornersOf(apronMeshOf(group, apron))).toEqual(apronCorners(apron))
    }
  })

  it('faces every triangle of each apron out of the deck outline', () => {
    const node = samplePorchNode()
    const group = buildPorchDeck(node, new RecordingProvider())

    for (const apron of node.aprons) {
      const outward = outwardOf(apron)
      for (const normal of triangleNormals(apronMeshOf(group, apron))) {
        expect(normal.x).toBeCloseTo(outward.x, PRECISION)
        expect(normal.z).toBeCloseTo(0 - outward.y, PRECISION)
      }
    }
  })

  it('draws each apron with the trim surface and carries that surface', () => {
    const node = samplePorchNode()
    const group = buildPorchDeck(node, new RecordingProvider())

    for (const apron of node.aprons) {
      const mesh = apronMeshOf(group, apron)
      expect(nameOf(mesh)).toBe(materialNameOf('trim', node.surfaces.trim))
      expect(mesh.userData.surface).toEqual(node.surfaces.trim)
    }
  })

  it('writes the texture coordinates of each apron as those of a wall face', () => {
    const node = samplePorchNode()
    const group = buildPorchDeck(node, tiledProvider())

    for (const apron of node.aprons) {
      const mesh = apronMeshOf(group, apron)
      expectCloseTo(uvsOf(mesh), wallFaceUvs(positionsOf(mesh), outwardOf(apron), TRIM_TILE))
    }
  })

  it('builds no apron where the deck bottom is at the grade', () => {
    const node = samplePorchNode({ deckDrop: GRADE_DECK_DROP })

    const group = buildPorchDeck(node, new RecordingProvider())

    expect(node.aprons).toHaveLength(0)
    expect(meshesOf(group)).toHaveLength(DECK_MESH_COUNT)
  })
})
