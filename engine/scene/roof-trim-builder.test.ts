import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import type { Point, RoofFascia, RoofSoffit, SurfaceRef } from '../../core'

import { materialNameOf, RecordingProvider } from './recording-provider-test-support'
import { sampleGableRoofNode } from './roof-node-test-support'
import { buildRoofTrim } from './roof-trim-builder'
import { planSurfaceUvs, wallFaceUvs } from './surface-uvs'

const TRIANGLE_CORNERS = 3
const PRECISION = 5
const TRIM_PIECES_ON_THE_SAMPLE = 4

const meshesOf = (group: THREE.Group): THREE.Mesh[] =>
  group.children.filter((child): child is THREE.Mesh => child instanceof THREE.Mesh)

const positionsOf = (mesh: THREE.Mesh): number[] =>
  Array.from(mesh.geometry.getAttribute('position').array)

/** "plan x,plan y,height" of each distinct vertex; plan y runs along negative world z. */
const cornersOf = (mesh: THREE.Mesh): string[] => {
  const attribute = mesh.geometry.getAttribute('position')
  const keys = Array.from({ length: attribute.count }, (_, vertex) =>
    [attribute.getX(vertex), 0 - attribute.getZ(vertex), attribute.getY(vertex)]
      .map((value) => String(Math.round(value)))
      .join(','),
  )
  return [...new Set(keys)].sort()
}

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

const expectCloseTo = (actual: ArrayLike<number>, expected: ArrayLike<number>): void => {
  expect(actual).toHaveLength(expected.length)
  Array.from(actual).forEach((value, index) =>
    expect(value).toBeCloseTo(expected[index]!, PRECISION),
  )
}

describe('buildRoofTrim', () => {
  it('builds one mesh for each soffit and each fascia', () => {
    const group = buildRoofTrim(sampleGableRoofNode(), new RecordingProvider())

    expect(group).toBeInstanceOf(THREE.Group)
    expect(meshesOf(group)).toHaveLength(TRIM_PIECES_ON_THE_SAMPLE)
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
      Array.from({ length: TRIM_PIECES_ON_THE_SAMPLE }, () => node.trimSurface),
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

  it('builds an empty group for a roof with no soffit and no fascia', () => {
    const node = { ...sampleGableRoofNode(), soffits: [], fascias: [] }

    const group = buildRoofTrim(node, new RecordingProvider())

    expect(group.children).toHaveLength(0)
  })
})
