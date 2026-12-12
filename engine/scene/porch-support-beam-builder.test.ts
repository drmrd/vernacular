import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import type { Point, PorchSceneNode } from '../../core'

import { samplePorchNode } from './porch-node-test-support'
import { buildPorchSupports } from './porch-support-builder'
import { materialNameOf, RecordingProvider } from './recording-provider-test-support'
import { PRECISION } from './roof-node-test-support'
import { meshesOf } from './wall-test-support'

const SAMPLE_BEAM_COUNT = 3

type Beam = PorchSceneNode['beams'][number]

const worldVerticesOf = (mesh: THREE.Mesh): THREE.Vector3[] => {
  mesh.updateWorldMatrix(true, false)
  const attribute = mesh.geometry.getAttribute('position')
  return Array.from({ length: attribute.count }, (_, vertex) =>
    new THREE.Vector3().fromBufferAttribute(attribute, vertex).applyMatrix4(mesh.matrixWorld),
  )
}

/** The eight corners of a beam: its line widened by half its width to each side, in world space. */
const beamCorners = (beam: Beam): THREE.Vector3[] => {
  const along = { x: beam.to.x - beam.from.x, y: beam.to.y - beam.from.y }
  const length = Math.hypot(along.x, along.y)
  const half = beam.width / 2
  const side: Point = { x: (0 - along.y / length) * half, y: (along.x / length) * half }
  return [beam.bottom, beam.top].flatMap((height) =>
    [beam.from, beam.to].flatMap((end) =>
      [-1, 1].map(
        (sign) => new THREE.Vector3(end.x + sign * side.x, height, 0 - (end.y + sign * side.y)),
      ),
    ),
  )
}

const nearestDistance = (vertex: THREE.Vector3, among: THREE.Vector3[]): number =>
  Math.min(...among.map((other) => vertex.distanceTo(other)))

const middleOf = (vertices: THREE.Vector3[]): THREE.Vector3 =>
  new THREE.Box3().setFromPoints(vertices).getCenter(new THREE.Vector3())

const beamMeshesOf = (group: THREE.Group, node: PorchSceneNode): THREE.Mesh[] =>
  meshesOf(group).filter(
    (mesh) => (mesh.material as THREE.Material).name === materialNameOf('trim', node.surfaces.trim),
  )

const meshOfBeam = (meshes: THREE.Mesh[], beam: Beam): THREE.Mesh => {
  const middle = middleOf(beamCorners(beam))
  const nearest = [...meshes].sort(
    (a, b) =>
      middleOf(worldVerticesOf(a)).distanceTo(middle) -
      middleOf(worldVerticesOf(b)).distanceTo(middle),
  )[0]
  if (nearest === undefined) throw new Error(`no beam mesh for ${beam.edgeId}`)
  return nearest
}

const build = (node: PorchSceneNode): THREE.Group =>
  buildPorchSupports(node, new RecordingProvider())

describe('buildPorchSupports beams', () => {
  it('builds one beam mesh for each beam of the porch', () => {
    const node = samplePorchNode()

    expect(node.beams).toHaveLength(SAMPLE_BEAM_COUNT)
    expect(beamMeshesOf(build(node), node)).toHaveLength(SAMPLE_BEAM_COUNT)
  })

  it('builds each beam as a box along its line, as wide as the beam, from its bottom to its top', () => {
    const node = samplePorchNode()
    const meshes = beamMeshesOf(build(node), node)

    for (const beam of node.beams) {
      const vertices = worldVerticesOf(meshOfBeam(meshes, beam))
      const corners = beamCorners(beam)
      for (const vertex of vertices) {
        expect(nearestDistance(vertex, corners)).toBeCloseTo(0, PRECISION)
      }
      for (const corner of corners) {
        expect(nearestDistance(corner, vertices)).toBeCloseTo(0, PRECISION)
      }
    }
  })

  it('draws each beam with the trim role of the trim surface and carries that surface', () => {
    const node = samplePorchNode()

    for (const mesh of beamMeshesOf(build(node), node)) {
      expect(mesh.userData.surface).toEqual(node.surfaces.trim)
    }
  })

  it('builds no beam whose top is not above its bottom', () => {
    const node = samplePorchNode()
    node.beams[0]!.top = node.beams[0]!.bottom
    node.beams[1]!.top = node.beams[1]!.bottom - 1

    expect(beamMeshesOf(build(node), node)).toHaveLength(SAMPLE_BEAM_COUNT - 2)
  })
})

describe('buildPorchSupports without supports', () => {
  it('builds an empty group for a node with no columns, piers, or beams', () => {
    const node = samplePorchNode()
    node.columns = []
    node.piers = []
    node.beams = []

    expect(meshesOf(build(node))).toHaveLength(0)
  })
})
