import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import { roofSceneNode, wallFaceUv, worldToPlan, type Point, type RoofSceneNode } from '../../core'
import { roofOfCorners } from '../../core/roof/joined-roof-samples-test-support'
import { GABLE_KINDS, sampleRoof } from '../../core/roof/roof-samples-test-support'
import { floorWith, wallOf } from '../../core/scene/roof-gable-wall-parts-test-support'
import type { SurfaceImagePlacement } from '../materials/material-provider'
import { readPositions } from '../testing'

import { RecordingProvider } from './recording-provider-test-support'
import { buildGableWalls } from './roof-gable-builder'
import { expectCloseTo, groupOfRole } from './roof-node-test-support'
import { meshesOf } from './wall-test-support'

const UPPER_STORY_ELEVATION_MM = 3000
const IMAGE: SurfaceImagePlacement = {
  tileSize: { width: 900, height: 300 },
  rotationDeg: 0,
  floorElevation: UPPER_STORY_ELEVATION_MM,
}

/** A gable roof turned by the angle of a 3-4-5 triangle, so no gable end lies along an axis. */
const turnedGableRoof = () =>
  roofOfCorners('roof-turned', [
    { point: { x: 0, y: 0 }, kind: 'eave' },
    { point: { x: 8000, y: 6000 }, kind: 'gable' },
    { point: { x: 5000, y: 10000 }, kind: 'eave' },
    { point: { x: -3000, y: 4000 }, kind: 'gable' },
  ])

const EAST: Point = { x: 1, y: 0 }
const WEST: Point = { x: -1, y: 0 }
/** The way the turned east gable looks: the long side of the 3-4-5 triangle. */
const TURNED_EAST: Point = { x: 0.8, y: 0.6 }

const GABLES = [
  { place: 'an east edge along an axis', roof: sampleRoof(GABLE_KINDS), edge: 'east', out: EAST },
  { place: 'a west edge along an axis', roof: sampleRoof(GABLE_KINDS), edge: 'west', out: WEST },
  { place: 'an edge at an angle', roof: turnedGableRoof(), edge: 'east', out: TURNED_EAST },
]

/** The one gable wall on this edge, on a story above the world datum. */
function gableAlone(roof: ReturnType<typeof sampleRoof>, edgeId: string): RoofSceneNode {
  const node = roofSceneNode(roof, floorWith([], UPPER_STORY_ELEVATION_MM))
  return { ...node, gableWalls: [wallOf(node, edgeId)] }
}

/** Expects every vertex of the face to take the coordinate of a wall face that looks `outward`. */
function expectFaceReadsFrom(
  mesh: THREE.Mesh,
  role: 'exteriorFace' | 'interiorFace',
  outward: Point,
): void {
  const { start, count } = groupOfRole(mesh, role)
  const positions = readPositions(mesh.geometry)
  const index = mesh.geometry.getIndex()
  const uv = mesh.geometry.getAttribute('uv')
  const vertices = Array.from({ length: count }, (_, offset) =>
    index === null ? start + offset : index.getX(start + offset),
  )
  const expected = vertices.flatMap((vertex) => {
    const world = positions[vertex]!
    const point = { plan: worldToPlan(world), height: world.y + UPPER_STORY_ELEVATION_MM }
    const { u, v } = wallFaceUv(point, outward, IMAGE)
    return [u, v]
  })

  expect(vertices.length).toBeGreaterThan(0)
  expectCloseTo(
    vertices.flatMap((vertex) => [uv.getX(vertex), uv.getY(vertex)]),
    expected,
  )
}

describe('the texture frames of the two faces of a gable wall', () => {
  it.each(GABLES)(
    'runs one image to the right of the viewer on both faces of the gable on $place',
    ({ roof, edge, out }) => {
      const node = gableAlone(roof, edge)

      const group = buildGableWalls(node, new RecordingProvider(() => IMAGE), undefined)

      expect(meshesOf(group)).toHaveLength(node.gableWalls[0]!.parts.length)
      for (const mesh of meshesOf(group)) {
        expectFaceReadsFrom(mesh, 'exteriorFace', out)
        expectFaceReadsFrom(mesh, 'interiorFace', { x: -out.x, y: -out.y })
      }
    },
  )
})
