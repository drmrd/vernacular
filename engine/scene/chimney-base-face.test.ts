import { describe, expect, it } from 'vitest'

import {
  chimneyKind,
  createChimney,
  createEmptyProject,
  createFloor,
  deriveSceneGraph,
  nodesOf,
  type Chimney,
  type ChimneySceneNode,
  type Project,
} from '../../core'
import type { SurfaceImagePlacement, SurfaceRole } from '../materials/material-provider'

import { buildChimneySegment } from './chimney-builder'
import {
  triangleArea,
  trianglesOf,
  triangleNormal,
  type DrawnVertex,
} from './chimney-node-test-support'
import { meshesOf } from './opening-motion-test-support'
import { RecordingProvider } from './recording-provider-test-support'

const GROUND = 'floor-ground'
const UPPER = 'floor-upper'
const TOP = 'floor-top'
const UPPER_ELEVATION_MM = 3000
const TOP_ELEVATION_MM = 6000
const STACK_WIDTH_MM = 610
const STACK_DEPTH_MM = 400
const FOOTPRINT_AREA_MM2 = STACK_WIDTH_MM * STACK_DEPTH_MM
const TURN_RADIANS = Math.PI / 6
// How far above its base a bottom face may lie and still count as the face of the base.
const BASE_BAND_MM = 1
// The inset of ADR-0150 is 0.1 mm: far above the 32-bit resolution of a height, far below what shows as a gap.
const LEAST_LIFT_MM = 0.05
const MOST_LIFT_MM = 0.5
// Within half a square millimeter: a mesh holds its corners as 32-bit numbers, which moves a turned corner.
const AREA_PRECISION = 0
const MASONRY_PLACEMENT: SurfaceImagePlacement = {
  tileSize: { width: 450, height: 150 },
  rotationDeg: 0,
  floorElevation: 0,
}

const masonryProvider = (): RecordingProvider =>
  new RecordingProvider((role: SurfaceRole) => (role === 'masonry' ? MASONRY_PLACEMENT : undefined))

function stack(baseFloorId: string, rotation = 0): Chimney {
  return createChimney({
    id: 'stack',
    position: { x: 2000, y: 1500 },
    width: STACK_WIDTH_MM,
    depth: STACK_DEPTH_MM,
    rotation,
    baseFloorId,
  })
}

function houseWith(floorIds: readonly string[], chimney: Chimney): Project {
  const elevations: Record<string, number> = {
    [GROUND]: 0,
    [UPPER]: UPPER_ELEVATION_MM,
    [TOP]: TOP_ELEVATION_MM,
  }
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  project.floors = floorIds.map((id) => createFloor(id, { id, elevation: elevations[id]! }))
  project.chimneys = [chimney]
  return project
}

function segmentsOf(project: Project): readonly ChimneySceneNode[] {
  return nodesOf(deriveSceneGraph(project), chimneyKind)
}

/** The triangles at the base of the segment that face down, as the vertices the builder draws. */
function baseFacesOf(node: ChimneySceneNode): DrawnVertex[][] {
  return meshesOf(buildChimneySegment(node, masonryProvider()))
    .flatMap(trianglesOf)
    .filter(
      (triangle) =>
        triangle.every(
          ({ position: [, height] }) =>
            height >= node.bottom && height <= node.bottom + BASE_BAND_MM,
        ) && triangleNormal(triangle)[1] < 0,
    )
}

const areaOf = (triangles: DrawnVertex[][]): number =>
  triangles.reduce((sum, triangle) => sum + triangleArea(triangle), 0)

const planCornersOf = (triangles: DrawnVertex[][]): string[] =>
  [
    ...new Set(
      triangles.flatMap((triangle) =>
        triangle.map(({ position: [x, , z] }) => `${Math.round(x)},${Math.round(0 - z)}`),
      ),
    ),
  ].sort()

const cornersOf = (node: ChimneySceneNode): string[] =>
  node.corners.map(({ x, y }) => `${Math.round(x)},${Math.round(y)}`).sort()

describe('the bottom face of every segment of a stack', () => {
  it('closes the base of a stack on one floor with a face of the footprint that faces down', () => {
    const [node, ...others] = segmentsOf(houseWith([GROUND], stack(GROUND)))

    const faces = baseFacesOf(node!)

    expect(others).toEqual([])
    expect(node!.cap).toBeDefined()
    expect(faces.length).toBeGreaterThan(0)
    expect(areaOf(faces)).toBeCloseTo(FOOTPRINT_AREA_MM2, AREA_PRECISION)
    expect(planCornersOf(faces)).toEqual(cornersOf(node!))
  })

  it('closes a turned stack on its turned corners', () => {
    const [node] = segmentsOf(houseWith([GROUND], stack(GROUND, TURN_RADIANS)))

    const faces = baseFacesOf(node!)

    expect(faces.length).toBeGreaterThan(0)
    expect(areaOf(faces)).toBeCloseTo(FOOTPRINT_AREA_MM2, AREA_PRECISION)
    expect(planCornersOf(faces)).toEqual(cornersOf(node!))
  })

  it('closes every segment when the stack rises through three floors', () => {
    const nodes = segmentsOf(houseWith([GROUND, UPPER, TOP], stack(GROUND)))

    expect(nodes.map((node) => node.floorId)).toEqual([GROUND, UPPER, TOP])
    for (const node of nodes) {
      const faces = baseFacesOf(node)
      expect(areaOf(faces), node.floorId).toBeCloseTo(FOOTPRINT_AREA_MM2, AREA_PRECISION)
      expect(planCornersOf(faces), node.floorId).toEqual(cornersOf(node))
    }
  })

  it('closes both segments of a stack based on the middle floor of three', () => {
    const nodes = segmentsOf(houseWith([GROUND, UPPER, TOP], stack(UPPER)))

    expect(nodes.map((node) => node.floorId)).toEqual([UPPER, TOP])
    for (const node of nodes) {
      expect(areaOf(baseFacesOf(node)), node.floorId).toBeCloseTo(
        FOOTPRINT_AREA_MM2,
        AREA_PRECISION,
      )
    }
  })
})

describe('the height of the bottom face of a segment', () => {
  it.each([
    ['on the ground floor', GROUND],
    ['on an upper floor', UPPER],
  ])(
    'lies a little above the base %s, so that a ceiling at the same height wins',
    (_, baseFloorId) => {
      const [node] = segmentsOf(houseWith([GROUND, UPPER], stack(baseFloorId)))

      const heights = baseFacesOf(node!).flatMap((triangle) =>
        triangle.map(({ position: [, height] }) => height - node!.bottom),
      )

      expect(heights.length).toBeGreaterThan(0)
      for (const lift of heights) {
        expect(lift).toBeGreaterThanOrEqual(LEAST_LIFT_MM)
        expect(lift).toBeLessThanOrEqual(MOST_LIFT_MM)
      }
    },
  )
})
