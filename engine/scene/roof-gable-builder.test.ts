import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import {
  builtinSurfacePatterns,
  createWall,
  getEntry,
  patternTiling,
  patternTreatment,
  roofSceneNode,
  surfaceKey,
  type GableWallNode,
  type Project,
  type RoofSceneNode,
  type SurfaceRef,
} from '../../core'
import { GABLE_KINDS, sampleRoof } from '../../core/roof/roof-samples-test-support'
import { floorWith, wallOf } from '../../core/scene/roof-gable-wall-parts-test-support'
import type { SurfaceImagePlacement, SurfaceRole } from '../materials/material-provider'
import { PhysicalMaterialProvider } from '../materials/physical-material-provider'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'
import { materialGroups, type MaterialGroup } from '../testing'

import { pickScene } from './pick-scene'
import { materialNameOf, RecordingProvider } from './recording-provider-test-support'
import { buildGableWalls } from './roof-gable-builder'
import { cornersOf, expectCloseTo, paintOf, sampleGableRoofNode } from './roof-node-test-support'
import { frameSurfaceUvs } from './surface-uvs'
import { surfaceTableOf } from './wall-surface-table'
import { meshesOf } from './wall-test-support'

const NO_PAINT: Project['paint'] = undefined
const PIECES_ON_THE_SAMPLE = 4
const SAMPLE_THICKNESS = 114
const HALF_SAMPLE_THICKNESS = SAMPLE_THICKNESS / 2
const EDGE_X = 10000
const WALL_THICKNESS = 230
const HALF_WALL_THICKNESS = WALL_THICKNESS / 2
const MIDDLE_OF_FIRST_PIECE_MM = 1500
const PICK_HEIGHT_MM = 3000
const PICK_DISTANCE_MM = 1000
const CEILING_PICK_HEIGHT_MM = 6000
const MESH_GROUPS = 4

const wallFaceRef: SurfaceRef = { kind: 'wall-face', wallId: 'wall-under', side: 'right' }

/** The sample gable roof with only its east gable wall, overridden as asked. */
const eastWallOnly = (overrides: Partial<GableWallNode> = {}): RoofSceneNode => {
  const node = sampleGableRoofNode()
  return { ...node, gableWalls: [{ ...node.gableWalls[0]!, ...overrides }] }
}

/** The sample east gable wall over a 230 mm house wall drawn along the edge at plan `x`. */
const eastWallOver = (x: number): RoofSceneNode => {
  const house = createWall({ x, y: 0 }, { x, y: 6000 }, { thickness: WALL_THICKNESS })
  const node = roofSceneNode(sampleRoof(GABLE_KINDS), floorWith([house]))
  return { ...node, gableWalls: [wallOf(node, 'east')] }
}

const nameOfGroup = (mesh: THREE.Mesh, group: MaterialGroup): string =>
  (mesh.material as THREE.Material[])[group.materialIndex]!.name

const groupOfRole = (mesh: THREE.Mesh, role: SurfaceRole): MaterialGroup => {
  const found = materialGroups(mesh.geometry).find((group) => {
    const name = nameOfGroup(mesh, group)
    return name === role || name.startsWith(`${role}|`)
  })
  if (found === undefined) throw new Error(`no material group for the role ${role}`)
  return found
}

/** The vertex numbers a material group draws, whether or not the geometry is indexed. */
const verticesOf = (mesh: THREE.Mesh, group: MaterialGroup): number[] => {
  const index = mesh.geometry.getIndex()
  return Array.from({ length: group.count }, (_, offset) =>
    index === null ? group.start + offset : index.getX(group.start + offset),
  )
}

const positionsOfGroup = (mesh: THREE.Mesh, group: MaterialGroup): number[] => {
  const attribute = mesh.geometry.getAttribute('position')
  return verticesOf(mesh, group).flatMap((vertex) => [
    attribute.getX(vertex),
    attribute.getY(vertex),
    attribute.getZ(vertex),
  ])
}

const uvsOfGroup = (mesh: THREE.Mesh, group: MaterialGroup): number[] => {
  const attribute = mesh.geometry.getAttribute('uv')
  return verticesOf(mesh, group).flatMap((vertex) => [
    attribute.getX(vertex),
    attribute.getY(vertex),
  ])
}

const prismCorners = (halfThickness: number, ...ends: [number, number][]): string[] =>
  [EDGE_X - halfThickness, EDGE_X + halfThickness]
    .flatMap((x) => ends.map(([along, height]) => `${x},${along},${height}`))
    .sort()

const planXRange = (group: THREE.Group): [number, number] => {
  const xs = meshesOf(group).flatMap((mesh) => {
    const attribute = mesh.geometry.getAttribute('position')
    return Array.from({ length: attribute.count }, (_, vertex) => attribute.getX(vertex))
  })
  return [Math.min(...xs), Math.max(...xs)]
}

const pickFrom = (
  group: THREE.Group,
  origin: [number, number, number],
  direction: [number, number, number],
): SurfaceRef | null =>
  pickScene(
    new THREE.Raycaster(new THREE.Vector3(...origin), new THREE.Vector3(...direction)),
    group,
  ).surface

const CAP_INDEX_COUNT = 6
const JUNCTION_INDEX_COUNT = 18

describe('buildGableWalls', () => {
  it('builds one mesh for each part of each gable wall', () => {
    const node = sampleGableRoofNode()

    const group = buildGableWalls(node, new RecordingProvider(), NO_PAINT)

    expect(group).toBeInstanceOf(THREE.Group)
    expect(meshesOf(group)).toHaveLength(PIECES_ON_THE_SAMPLE)
  })

  it('builds each part of a square gable as a prism between its bottom and top', () => {
    const group = buildGableWalls(eastWallOnly(), new RecordingProvider(), NO_PAINT)

    expect(meshesOf(group).map(cornersOf).sort()).toEqual(
      [
        prismCorners(HALF_SAMPLE_THICKNESS, [0, 2700], [3000, 2700], [3000, 4200]),
        prismCorners(HALF_SAMPLE_THICKNESS, [3000, 2700], [3000, 4200], [6000, 2700]),
      ].sort(),
    )
  })

  it('puts the faces of a 230 mm wall under the edge 115 mm on each side of the edge line', () => {
    const node = eastWallOver(EDGE_X)

    const group = buildGableWalls(node, new RecordingProvider(), NO_PAINT)

    expect(planXRange(group)).toEqual([EDGE_X - HALF_WALL_THICKNESS, EDGE_X + HALF_WALL_THICKNESS])
  })

  it('moves the wall to the inside of the edge by its center offset', () => {
    const node = eastWallOver(EDGE_X - HALF_WALL_THICKNESS)

    const group = buildGableWalls(node, new RecordingProvider(), NO_PAINT)

    expect(planXRange(group)).toEqual([EDGE_X - WALL_THICKNESS, EDGE_X])
  })

  it('has one group each for the outside face, the inside face, the roof-plane face, and the other faces', () => {
    const node = eastWallOnly()

    const group = buildGableWalls(node, new RecordingProvider(), NO_PAINT)

    for (const mesh of meshesOf(group)) {
      const wall = node.gableWalls[0]!
      expect(materialGroups(mesh.geometry)).toHaveLength(MESH_GROUPS)
      expect(
        materialGroups(mesh.geometry)
          .map((each) => nameOfGroup(mesh, each))
          .sort(),
      ).toEqual(
        [
          materialNameOf('exteriorFace', wall.outside),
          materialNameOf('interiorFace', wall.inside),
          materialNameOf('top'),
          materialNameOf('junction'),
        ].sort(),
      )
    }
  })

  it('draws the face of each piece that lies on the roof plane with a depth-biased top material', () => {
    const group = buildGableWalls(eastWallOnly(), new NeutralMaterialProvider(), NO_PAINT)

    for (const mesh of meshesOf(group)) {
      const materials = mesh.material as THREE.Material[]
      const caps = materialGroups(mesh.geometry).filter(
        (each) => materials[each.materialIndex]!.name === 'top',
      )
      expect(caps).toHaveLength(1)
      expect(caps[0]!.count).toBeGreaterThan(0)
      expect(materials[caps[0]!.materialIndex]!.polygonOffset).toBe(true)
    }
  })

  it('draws the roof-plane cap once, in the top group, and not again in the junction group', () => {
    const group = buildGableWalls(eastWallOnly(), new NeutralMaterialProvider(), NO_PAINT)

    for (const mesh of meshesOf(group)) {
      const materials = mesh.material as THREE.Material[]
      const countOf = (name: string): number =>
        materialGroups(mesh.geometry)
          .filter((each) => materials[each.materialIndex]!.name === name)
          .reduce((total, each) => total + each.count, 0)
      expect(countOf('top')).toBe(CAP_INDEX_COUNT)
      expect(countOf('junction')).toBe(JUNCTION_INDEX_COUNT)
    }
  })

  it('draws a gable with the painted wall under it, and a gable with no wall under it as itself', () => {
    const [overWall, alone] = sampleGableRoofNode().gableWalls
    const gableWalls = [{ ...overWall!, outsideFallback: wallFaceRef }, alone!]
    const node = { ...sampleGableRoofNode(), gableWalls }

    const group = buildGableWalls(node, new RecordingProvider(), paintOf(wallFaceRef))

    const drawn = meshesOf(group).map((mesh) =>
      nameOfGroup(mesh, groupOfRole(mesh, 'exteriorFace')),
    )
    expect([...new Set(drawn)]).toEqual(
      [wallFaceRef, alone!.outside].map((ref) => materialNameOf('exteriorFace', ref)),
    )
  })

  it('draws the outside face with its own surface when it has its own paint', () => {
    const node = eastWallOnly({ outsideFallback: wallFaceRef })
    const paint = paintOf(wallFaceRef, node.gableWalls[0]!.outside)

    const group = buildGableWalls(node, new RecordingProvider(), paint)

    for (const mesh of meshesOf(group)) {
      const outside = nameOfGroup(mesh, groupOfRole(mesh, 'exteriorFace'))
      expect(outside).toBe(materialNameOf('exteriorFace', node.gableWalls[0]!.outside))
    }
  })
})

describe('the faces of a gable wall', () => {
  it('gives a pick on the outside face the outside surface', () => {
    const node = eastWallOnly()
    const group = buildGableWalls(node, new RecordingProvider(), NO_PAINT)

    const surface = pickFrom(
      group,
      [EDGE_X + PICK_DISTANCE_MM, PICK_HEIGHT_MM, -MIDDLE_OF_FIRST_PIECE_MM],
      [-1, 0, 0],
    )

    expect(surface).toEqual(node.gableWalls[0]!.outside)
  })

  it('gives a pick on the inside face the inside surface', () => {
    const node = eastWallOnly()
    const group = buildGableWalls(node, new RecordingProvider(), NO_PAINT)

    const surface = pickFrom(
      group,
      [EDGE_X - PICK_DISTANCE_MM, PICK_HEIGHT_MM, -MIDDLE_OF_FIRST_PIECE_MM],
      [1, 0, 0],
    )

    expect(surface).toEqual(node.gableWalls[0]!.inside)
  })

  it('gives a pick on a face that is neither the outside nor the inside no surface', () => {
    const group = buildGableWalls(eastWallOnly(), new RecordingProvider(), NO_PAINT)

    const surface = pickFrom(
      group,
      [EDGE_X, CEILING_PICK_HEIGHT_MM, -MIDDLE_OF_FIRST_PIECE_MM],
      [0, -1, 0],
    )

    expect(surface).toBeNull()
  })

  it('carries a surface table with the outside and inside surface on the groups of the two faces', () => {
    const node = eastWallOnly()

    const group = buildGableWalls(node, new RecordingProvider(), NO_PAINT)

    for (const mesh of meshesOf(group)) {
      const table = surfaceTableOf(mesh)
      const wall = node.gableWalls[0]!
      expect(table?.[groupOfRole(mesh, 'exteriorFace').materialIndex]).toEqual(wall.outside)
      expect(table?.[groupOfRole(mesh, 'interiorFace').materialIndex]).toEqual(wall.inside)
      expect(table?.[groupOfRole(mesh, 'junction').materialIndex]).toBeNull()
      expect(table?.[groupOfRole(mesh, 'top').materialIndex]).toBeNull()
    }
  })

  it('writes texture coordinates on both faces from the frame of the gable wall', () => {
    const node = eastWallOnly()
    const provider = new RecordingProvider()

    const group = buildGableWalls(node, provider, NO_PAINT)

    for (const mesh of meshesOf(group)) {
      for (const role of ['exteriorFace', 'interiorFace'] as const) {
        const faces = groupOfRole(mesh, role)
        const placement = provider.placement(role)!
        expectCloseTo(
          uvsOfGroup(mesh, faces),
          frameSurfaceUvs(positionsOfGroup(mesh, faces), node.gableWalls[0]!.frame, placement),
        )
      }
    }
  })

  it('writes the outside texture coordinates from the placement of the surface drawn there', () => {
    const node = eastWallOnly({ outsideFallback: wallFaceRef })
    const fallbackPlacement: SurfaceImagePlacement = {
      tileSize: { width: 900, height: 300 },
      rotationDeg: 0,
      floorElevation: 0,
    }
    const provider = new RecordingProvider((role, ref) =>
      role === 'exteriorFace' && ref !== undefined && surfaceKey(ref) === surfaceKey(wallFaceRef)
        ? fallbackPlacement
        : undefined,
    )

    const group = buildGableWalls(node, provider, paintOf(wallFaceRef))

    for (const mesh of meshesOf(group)) {
      const faces = groupOfRole(mesh, 'exteriorFace')
      expectCloseTo(
        uvsOfGroup(mesh, faces),
        frameSurfaceUvs(
          positionsOfGroup(mesh, faces),
          node.gableWalls[0]!.frame,
          fallbackPlacement,
        ),
      )
    }
  })

  it('writes the outside texture coordinates at the pattern size when the surface drawn there is a pattern', () => {
    const node = eastWallOnly({ outsideFallback: wallFaceRef })
    const slate = getEntry(builtinSurfacePatterns, 'slate')!
    const unitSize = 200
    const paint = {
      [surfaceKey(wallFaceRef)]: patternTreatment('slate', unitSize, slate.colors),
    }
    const placement: SurfaceImagePlacement = {
      tileSize: patternTiling(slate.motif, unitSize),
      rotationDeg: 0,
      floorElevation: 0,
    }

    const group = buildGableWalls(node, new PhysicalMaterialProvider({ paint }), paint)

    for (const mesh of meshesOf(group)) {
      const faces = groupOfRole(mesh, 'exteriorFace')
      expectCloseTo(
        uvsOfGroup(mesh, faces),
        frameSurfaceUvs(positionsOfGroup(mesh, faces), node.gableWalls[0]!.frame, placement),
      )
    }
  })

  it('builds no mesh for a gable wall with no parts', () => {
    const node = eastWallOnly({ parts: [] })

    const group = buildGableWalls(node, new RecordingProvider(), NO_PAINT)

    expect(meshesOf(group)).toHaveLength(0)
  })
})
