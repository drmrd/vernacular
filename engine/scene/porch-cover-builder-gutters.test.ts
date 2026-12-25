import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import {
  colorFromHex,
  solidTreatment,
  surfaceKey,
  type GutterLiner,
  type PorchSceneNode,
  type Project,
  type RoofSceneNode,
  type SurfaceRef,
} from '../../core'
import type { Porch } from '../../core/model/porch'
import type { RoofGutter } from '../../core/model/roof'
import { PORCH_GUTTER, withPorchGutters } from '../../core/porch/porch-gutter-samples-test-support'
import { wrapAroundPorch } from '../../core/porch/porch-inside-corner-samples-test-support'
import { samplePorch } from '../../core/porch/porch-samples-test-support'
import type { MaterialProvider } from '../materials/material-provider'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'
import { PhysicalMaterialProvider } from '../materials/physical-material-provider'
import { gutterFloorRole, gutterLiningRole } from '../materials/role-appearance'

import { addEdgeOverlay } from './edge-overlay'
import { pickScene } from './pick-scene'
import { buildPorchCover } from './porch-cover-builder'
import { heightRangeOf, planVerticesOf, porchNodeOf } from './porch-node-test-support'
import { materialNameOf, RecordingProvider } from './recording-provider-test-support'
import { buildRoofGutters } from './roof-gutter-builder'
import { meshesOf } from './wall-test-support'

const TROUGH_FLOOR = 2525
const EAVE_LINE = 2625
const BACK_TOP = 2662.5
/** The lining stands about 1 mm into its trough, a few where two pieces meet on a hip. */
const NEAR_MM = 3
const LINING_PAINT_HEX = '#2f6f4f'
const PICK_HEIGHT_MM = 6000

const gutterOf = (liner: GutterLiner): RoofGutter => ({ ...PORCH_GUTTER, liner })

/** Gutters on the three eaves of the sample porch: copper on the front, terne on the two ends. */
const guttered = (): Porch =>
  withPorchGutters(samplePorch(), {
    south: gutterOf('copper'),
    east: gutterOf('terne'),
    west: gutterOf('terne'),
  })

/** A liner for each eave of the wrap-around porch, so that the material tells the eaves apart. */
const WRAP_AROUND_LINERS: readonly (readonly [string, GutterLiner])[] = [
  ['south', 'copper'],
  ['east-end', 'terne'],
  ['north-end', 'lead'],
  ['west', 'epdm'],
]

const lining = (porch: Porch): SurfaceRef => ({ kind: 'porch-gutter', porchId: porch.id })

function roofOf(node: PorchSceneNode): RoofSceneNode {
  expect(node.roof).toBeDefined()
  return node.roof!
}

function partsOf({ gutters }: RoofSceneNode): readonly { edgeId: string }[] {
  return [...gutters.floors, ...gutters.sides, ...gutters.ends]
}

const coverOf = (
  node: PorchSceneNode,
  materials: MaterialProvider = new RecordingProvider(),
  paint?: Project['paint'],
): THREE.Group => buildPorchCover(node, materials, paint)

const surfaceOf = (mesh: THREE.Mesh): SurfaceRef | undefined =>
  mesh.userData.surface as SurfaceRef | undefined

const liningMeshesOf = (group: THREE.Group): THREE.Mesh[] =>
  meshesOf(group).filter((mesh) => surfaceOf(mesh)?.kind === 'porch-gutter')

/** The material of every mesh that is no lining, in a fixed order. */
const otherMaterialsOf = (group: THREE.Group): string[] =>
  meshesOf(group)
    .filter((mesh) => surfaceOf(mesh)?.kind !== 'porch-gutter')
    .map((mesh) => (mesh.material as THREE.Material).name)
    .sort()

/** The lining meshes drawn with the neutral materials of one liner, the trough floors included. */
const linedWith = (group: THREE.Group, porch: Porch, liner: GutterLiner): THREE.Mesh[] => {
  const names = [gutterFloorRole(liner), gutterLiningRole(liner)].map((role) =>
    materialNameOf(role, lining(porch)),
  )
  return liningMeshesOf(group).filter((mesh) =>
    names.includes((mesh.material as THREE.Material).name),
  )
}

/** The segments that the edge overlay draws on the meshes, each written in world millimeters. */
function drawnLinesOn(root: THREE.Group, meshesIn: () => THREE.Mesh[]): string[] {
  addEdgeOverlay(root)
  root.updateMatrixWorld(true)
  const lines = meshesIn().flatMap((mesh) =>
    mesh.children.filter((child) => child instanceof THREE.LineSegments),
  )
  return lines
    .flatMap((line) => {
      const positions = line.geometry.getAttribute('position')
      return Array.from({ length: positions.count }, (_, vertex) =>
        new THREE.Vector3()
          .fromBufferAttribute(positions, vertex)
          .applyMatrix4(line.matrixWorld)
          .toArray()
          .map((value) => value.toFixed(1))
          .join(','),
      )
    })
    .sort()
}

describe('buildPorchCover of a porch with box gutters', () => {
  it('adds one lining mesh for each gutter part of its roof, each on the porch-gutter surface', () => {
    const porch = guttered()
    const node = porchNodeOf(porch)
    const parts = partsOf(roofOf(node))

    const meshes = liningMeshesOf(coverOf(node))

    expect(parts.length).toBeGreaterThan(0)
    expect(meshes).toHaveLength(parts.length)
    expect(meshes.map(surfaceOf)).toEqual(parts.map(() => lining(porch)))
  })

  it('leaves the other meshes of the cover as many and of the same kinds as with no gutter', () => {
    const bare = coverOf(porchNodeOf(samplePorch()))

    const cover = coverOf(porchNodeOf(guttered()))

    expect(liningMeshesOf(bare)).toEqual([])
    expect(liningMeshesOf(cover).length).toBeGreaterThan(0)
    expect(otherMaterialsOf(cover)).toEqual(otherMaterialsOf(bare))
    expect(meshesOf(cover)).toHaveLength(meshesOf(bare).length + liningMeshesOf(cover).length)
  })

  it('draws each trough with the material of its liner when nothing is painted', () => {
    const porch = guttered()
    const node = porchNodeOf(porch)
    const parts = partsOf(roofOf(node))
    const onFront = parts.filter((part) => part.edgeId === 'south').length

    const cover = coverOf(node)

    const copper = linedWith(cover, porch, 'copper')
    expect(copper).toHaveLength(onFront)
    expect(linedWith(cover, porch, 'terne')).toHaveLength(parts.length - onFront)
    for (const { y } of copper.flatMap(planVerticesOf)) {
      expect(y).toBeLessThan(-150 + NEAR_MM)
    }
  })

  it('draws every trough with the saved lining finish of the porch', () => {
    const porch = guttered()
    const node = porchNodeOf(porch)
    const paint = {
      [surfaceKey(lining(porch))]: solidTreatment(colorFromHex(LINING_PAINT_HEX), 'matte'),
    }

    const meshes = liningMeshesOf(coverOf(node, new PhysicalMaterialProvider({ paint }), paint))

    expect(meshes).toHaveLength(partsOf(roofOf(node)).length)
    const painted = new THREE.Color(LINING_PAINT_HEX).getHex()
    for (const mesh of meshes) {
      expect((mesh.material as THREE.MeshStandardMaterial).color.getHex()).toBe(painted)
    }
  })

  it('sets each trough into the top of the roof, between its floor and the top of its back', () => {
    const cover = coverOf(porchNodeOf(guttered()))

    const ranges = liningMeshesOf(cover).map((mesh) => heightRangeOf(mesh).map(Math.round))

    const floors = Array.from({ length: 3 }, () => [TROUGH_FLOOR, TROUGH_FLOOR])
    const fronts = Array.from({ length: 3 }, () => [TROUGH_FLOOR, EAVE_LINE])
    /** Three back sides, and the end at the house wall of each of the two side troughs. */
    const backsAndEnds = Array.from({ length: 5 }, () => [TROUGH_FLOOR, Math.round(BACK_TOP)])
    expect(ranges.sort(([, a = 0], [, b = 0]) => a - b)).toEqual([
      ...floors,
      ...fronts,
      ...backsAndEnds,
    ])
  })

  it('draws the lines of the lining as the roof of a house draws them', () => {
    const node = porchNodeOf(guttered())
    const gutters = buildRoofGutters(roofOf(node), new NeutralMaterialProvider())
    const expected = drawnLinesOn(gutters, () => meshesOf(gutters))
    const cover = coverOf(node, new NeutralMaterialProvider())

    const drawn = drawnLinesOn(cover, () => liningMeshesOf(cover))

    expect(expected.length).toBeGreaterThan(0)
    expect(drawn).toEqual(expected)
  })

  it('gives the porch-gutter surface to a pick on the floor of a trough', () => {
    const porch = guttered()
    const cover = coverOf(porchNodeOf(porch))
    cover.updateMatrixWorld(true)
    const overTheFrontTrough = new THREE.Vector3(3000, PICK_HEIGHT_MM, 225)

    const picked = pickScene(
      new THREE.Raycaster(overTheFrontTrough, new THREE.Vector3(0, -1, 0)),
      cover,
    )

    expect(picked.surface).toEqual(lining(porch))
  })

  it('lines the troughs of all four eaves of a wrap-around porch', () => {
    const porch = withPorchGutters(
      wrapAroundPorch(),
      Object.fromEntries(WRAP_AROUND_LINERS.map(([id, liner]) => [id, gutterOf(liner)])),
    )
    const node = porchNodeOf(porch)

    const cover = coverOf(node)

    for (const [edgeId, liner] of WRAP_AROUND_LINERS) {
      const parts = partsOf(roofOf(node)).filter((part) => part.edgeId === edgeId)
      expect(parts.length, edgeId).toBeGreaterThan(0)
      expect(linedWith(cover, porch, liner), edgeId).toHaveLength(parts.length)
    }
  })

  it('builds no lining for a porch with no roof', () => {
    const porch = guttered()
    delete porch.roof

    const node = porchNodeOf(porch)

    expect(node.roof).toBeUndefined()
    expect(liningMeshesOf(coverOf(node))).toEqual([])
  })
})
