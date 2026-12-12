import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import type { Point, RoofFascia, RoofSceneNode, RoofSoffit, SurfaceRef } from '../../core'
import {
  SAMPLE_OVERHANG_MM,
  SAMPLE_PITCH,
  SAMPLE_PLATE_HEIGHT_MM,
  SAMPLE_RAKE_OVERHANG_MM,
} from '../../core/roof/roof-samples-test-support'

import { materialNameOf, RecordingProvider } from './recording-provider-test-support'
import { cornersOf, expectCloseTo, PRECISION, sampleGableRoofNode } from './roof-node-test-support'
import { buildRoofTrim } from './roof-trim-builder'
import { planSurfaceUvs, wallFaceUvs } from './surface-uvs'
import { meshesOf } from './wall-test-support'

const TRIANGLE_CORNERS = 3

type RoofEaveEnd = RoofSceneNode['eaveEnds'][number]
const SAMPLE_EAVE_END_COUNT = 8
const SAMPLE_TRIM_PIECE_COUNT = 4 + SAMPLE_EAVE_END_COUNT
const EAST_WALL_X = 10000

const positionsOf = (mesh: THREE.Mesh): number[] =>
  Array.from(mesh.geometry.getAttribute('position').array)

const keysOf = (corners: { plan: Point; height: number }[]): string[] =>
  corners.map(({ plan, height }) => `${plan.x},${plan.y},${height}`).sort()

const soffitCorners = (soffit: RoofSoffit): string[] =>
  keysOf(soffit.corners.map((plan) => ({ plan, height: soffit.height })))

const fasciaCorners = (fascia: RoofFascia): string[] =>
  keysOf(
    [fascia.bottom, fascia.top].flatMap((height) =>
      [fascia.from, fascia.to].map((plan) => ({ plan, height })),
    ),
  )

/** The plan direction that points to the right of the way a fascia runs: out of the roof outline. */
const outwardOf = (fascia: RoofFascia): Point => {
  const dx = fascia.to.x - fascia.from.x
  const dy = fascia.to.y - fascia.from.y
  const length = Math.hypot(dx, dy)
  return { x: dy / length, y: -dx / length }
}

const eaveEndCorners = (end: RoofEaveEnd): string[] =>
  keysOf(end.corners.map(({ x, y, height }) => ({ plan: { x, y }, height })))

/** The outward normal of an eave end: its corners run counterclockwise seen from outside. */
const outwardNormalOf = (end: RoofEaveEnd): THREE.Vector3 => {
  const [a, b, c] = end.corners
    .slice(0, TRIANGLE_CORNERS)
    .map(({ x, y, height }) => new THREE.Vector3(x, height, 0 - y))
  return b!.clone().sub(a!).cross(c!.clone().sub(a!)).normalize()
}

const meshWithCorners = (group: THREE.Group, corners: string[]): THREE.Mesh => {
  const mesh = meshesOf(group).find(
    (candidate) => cornersOf(candidate).join('|') === corners.join('|'),
  )
  if (mesh === undefined) throw new Error(`no mesh with the corners ${corners.join(' ')}`)
  return mesh
}

/** The unit normal of each triangle, as the winding gives it. */
const triangleNormals = (mesh: THREE.Mesh): THREE.Vector3[] => {
  const attribute = mesh.geometry.getAttribute('position')
  const index = mesh.geometry.getIndex()
  const count = index === null ? attribute.count : index.count
  const corner = (position: number): THREE.Vector3 =>
    new THREE.Vector3().fromBufferAttribute(
      attribute,
      index === null ? position : index.getX(position),
    )
  return Array.from({ length: count / TRIANGLE_CORNERS }, (_, triangle) => {
    const [a, b, c] = [0, 1, 2].map((offset) => corner(triangle * TRIANGLE_CORNERS + offset))
    return b!.clone().sub(a!).cross(c!.clone().sub(a!)).normalize()
  })
}

describe('buildRoofTrim', () => {
  it('builds one mesh for each soffit, each fascia, and each eave end', () => {
    const group = buildRoofTrim(sampleGableRoofNode(), new RecordingProvider())

    expect(group).toBeInstanceOf(THREE.Group)
    expect(meshesOf(group)).toHaveLength(SAMPLE_TRIM_PIECE_COUNT)
  })

  it('builds each soffit flat at its height', () => {
    const node = sampleGableRoofNode()
    const group = buildRoofTrim(node, new RecordingProvider())

    for (const soffit of node.soffits) {
      expect(cornersOf(meshWithCorners(group, soffitCorners(soffit)))).toEqual(
        soffitCorners(soffit),
      )
    }
  })

  it('faces every triangle of each soffit down', () => {
    const node = sampleGableRoofNode()
    const group = buildRoofTrim(node, new RecordingProvider())

    for (const soffit of node.soffits) {
      for (const normal of triangleNormals(meshWithCorners(group, soffitCorners(soffit)))) {
        expect(normal.y).toBeCloseTo(-1, PRECISION)
      }
    }
  })

  it('builds each fascia upright between its bottom and top along its line', () => {
    const node = sampleGableRoofNode()
    const group = buildRoofTrim(node, new RecordingProvider())

    for (const fascia of node.fascias) {
      expect(cornersOf(meshWithCorners(group, fasciaCorners(fascia)))).toEqual(
        fasciaCorners(fascia),
      )
    }
  })

  it('faces every triangle of each fascia out of the roof outline', () => {
    const node = sampleGableRoofNode()
    const group = buildRoofTrim(node, new RecordingProvider())

    for (const fascia of node.fascias) {
      const outward = outwardOf(fascia)
      for (const normal of triangleNormals(meshWithCorners(group, fasciaCorners(fascia)))) {
        expect(normal.x).toBeCloseTo(outward.x, PRECISION)
        expect(normal.z).toBeCloseTo(0 - outward.y, PRECISION)
      }
    }
  })

  it('draws every piece of trim with the trim surface of the roof', () => {
    const node = sampleGableRoofNode()

    const group = buildRoofTrim(node, new RecordingProvider())

    for (const mesh of meshesOf(group)) {
      expect((mesh.material as THREE.Material).name).toBe(materialNameOf('trim', node.trimSurface))
    }
  })

  it('carries the trim surface on every piece of trim', () => {
    const node = sampleGableRoofNode()

    const group = buildRoofTrim(node, new RecordingProvider())

    const surfaces: SurfaceRef[] = meshesOf(group).map(
      (mesh) => mesh.userData.surface as SurfaceRef,
    )
    expect(surfaces).toEqual(
      Array.from({ length: SAMPLE_TRIM_PIECE_COUNT }, () => node.trimSurface),
    )
  })

  it('writes the texture coordinates of each soffit as those of a ceiling', () => {
    const node = sampleGableRoofNode()
    const provider = new RecordingProvider()
    const group = buildRoofTrim(node, provider)

    for (const soffit of node.soffits) {
      const mesh = meshWithCorners(group, soffitCorners(soffit))
      expectCloseTo(
        mesh.geometry.getAttribute('uv').array,
        planSurfaceUvs(positionsOf(mesh), 'down', provider.placement('trim')!),
      )
    }
  })

  it('writes the texture coordinates of each fascia as those of a wall face', () => {
    const node = sampleGableRoofNode()
    const provider = new RecordingProvider()
    const group = buildRoofTrim(node, provider)

    for (const fascia of node.fascias) {
      const mesh = meshWithCorners(group, fasciaCorners(fascia))
      expectCloseTo(
        mesh.geometry.getAttribute('uv').array,
        wallFaceUvs(positionsOf(mesh), outwardOf(fascia), provider.placement('trim')!),
      )
    }
  })

  it('builds an empty group for a roof with no soffit, no fascia, and no eave end', () => {
    const node = { ...sampleGableRoofNode(), soffits: [], fascias: [], eaveEnds: [] }

    const group = buildRoofTrim(node, new RecordingProvider())

    expect(group.children).toHaveLength(0)
  })
})

describe('buildRoofTrim eave ends', () => {
  it('builds each eave end as a mesh on its corners with the trim surface of the roof', () => {
    const node = sampleGableRoofNode()
    const group = buildRoofTrim(node, new RecordingProvider())

    expect(node.eaveEnds).toHaveLength(SAMPLE_EAVE_END_COUNT)
    for (const end of node.eaveEnds) {
      const mesh = meshWithCorners(group, eaveEndCorners(end))
      expect(cornersOf(mesh)).toEqual(eaveEndCorners(end))
      expect((mesh.material as THREE.Material).name).toBe(materialNameOf('trim', node.trimSurface))
    }
  })

  it('faces every triangle of each eave end out of the eave box', () => {
    const node = sampleGableRoofNode()
    const group = buildRoofTrim(node, new RecordingProvider())

    for (const end of node.eaveEnds) {
      const outward = outwardNormalOf(end)
      for (const normal of triangleNormals(meshWithCorners(group, eaveEndCorners(end)))) {
        expect(normal.dot(outward)).toBeCloseTo(1, PRECISION)
      }
    }
  })

  it('writes the texture coordinates of each eave end as those of a wall face', () => {
    const node = sampleGableRoofNode()
    const provider = new RecordingProvider()
    const group = buildRoofTrim(node, provider)

    for (const end of node.eaveEnds) {
      const mesh = meshWithCorners(group, eaveEndCorners(end))
      const outward = outwardNormalOf(end)
      expectCloseTo(
        mesh.geometry.getAttribute('uv').array,
        wallFaceUvs(
          positionsOf(mesh),
          { x: outward.x, y: 0 - outward.z },
          provider.placement('trim')!,
        ),
      )
    }
  })

  it('closes the open end of an eave box where a ray from outside the rake enters it', () => {
    const group = buildRoofTrim(sampleGableRoofNode(), new RecordingProvider())
    const rakeX = EAST_WALL_X + SAMPLE_RAKE_OVERHANG_MM
    const planY = 0 - SAMPLE_OVERHANG_MM / 2
    const soffitHeight = SAMPLE_PLATE_HEIGHT_MM - SAMPLE_PITCH * SAMPLE_OVERHANG_MM - 200
    const roofHeight = SAMPLE_PLATE_HEIGHT_MM + SAMPLE_PITCH * planY
    const height = (soffitHeight + roofHeight) / 2
    const direction = new THREE.Vector3(-1, 0, 0)
    const origin = new THREE.Vector3(rakeX + SAMPLE_RAKE_OVERHANG_MM, height, 0 - planY)

    const [hit] = new THREE.Raycaster(origin, direction).intersectObject(group, true)

    expect(hit?.point.x).toBeCloseTo(rakeX, PRECISION)
    expect(hit?.face?.normal.dot(direction)).toBeLessThan(0)
  })
})
