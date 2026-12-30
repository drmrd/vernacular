import type * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import type { PorchSceneNode, Project, SurfaceRef } from '../../core'
import { porchPartSurface } from '../../core/scene/porch-node-id'
import type { SurfaceRole } from '../materials/material-provider'

import { buildPorchDeck } from './porch-deck-builder'
import { meshesDrawnWith, positionsOf, samplePorchNode } from './porch-node-test-support'
import { materialNameOf, RecordingProvider } from './recording-provider-test-support'
import { paintOf } from './roof-node-test-support'
import { meshesOf } from './wall-test-support'

/** The sides of the deck of the sample porch and its three aprons. */
const BASE_MESH_COUNT = 4

const nodeOf = (deckMaterial: string): PorchSceneNode => samplePorchNode({ deckMaterial })

const baseSurfaceOf = (node: PorchSceneNode): SurfaceRef =>
  porchPartSurface(node.element.id, 'base')

const build = (node: PorchSceneNode, paint?: Project['paint']): THREE.Group =>
  buildPorchDeck(node, new RecordingProvider(), paint)

const baseMeshesOf = (group: THREE.Group): THREE.Mesh[] => meshesOf(group).slice(1)

const expectBaseDrawnWith = (group: THREE.Group, role: SurfaceRole, ref: SurfaceRef): void => {
  const base = baseMeshesOf(group)
  expect(base).toHaveLength(BASE_MESH_COUNT)
  expect(meshesDrawnWith(group, materialNameOf(role, ref))).toEqual(base)
}

const unpainted = (): Project['paint'] => undefined
const trimAndBasePainted = (node: PorchSceneNode): Project['paint'] =>
  paintOf(node.surfaces.trim, baseSurfaceOf(node))

const CASES = [
  ['wood', 'without paint', unpainted],
  ['wood', 'with paint', trimAndBasePainted],
  ['masonry', 'without paint', unpainted],
  ['masonry', 'with paint', trimAndBasePainted],
] as const

describe.each(CASES)('the meshes of a %s porch deck %s', (material, _painted, paintFor) => {
  const node = nodeOf(material)

  it('carry the base surface for a click on the sides and on each apron', () => {
    const surfaces = baseMeshesOf(build(node, paintFor(node))).map((mesh) => mesh.userData.surface)

    expect(surfaces).toEqual(Array(BASE_MESH_COUNT).fill(baseSurfaceOf(node)))
  })

  it('carry the floor surface on the top', () => {
    const [top] = meshesOf(build(node, paintFor(node)))

    expect(top!.userData.surface).toEqual(node.surfaces.floor)
  })
})

describe('the base of a wood porch deck', () => {
  const node = nodeOf('wood')

  it('is drawn in the trim role of its own surface when no paint is given', () => {
    const group = buildPorchDeck(node, new RecordingProvider())

    expectBaseDrawnWith(group, 'trim', baseSurfaceOf(node))
  })

  it('takes the finish of the trim when it has none of its own', () => {
    const group = build(node, paintOf(node.surfaces.trim))

    expectBaseDrawnWith(group, 'trim', node.surfaces.trim)
  })

  it('takes its own finish over the finish of the trim', () => {
    const group = build(node, trimAndBasePainted(node))

    expectBaseDrawnWith(group, 'trim', baseSurfaceOf(node))
  })
})

describe.each(['masonry', 'stone'] as const)('the base of a %s porch deck', (material) => {
  const node = nodeOf(material)

  it.each([
    ['with no paint', unpainted()],
    ['with a finish on the trim, which it does not take', paintOf(node.surfaces.trim)],
    ['with a finish of its own', paintOf(baseSurfaceOf(node))],
  ])('is drawn in the role of its material, on its own surface, %s', (_name, paint) => {
    expectBaseDrawnWith(build(node, paint), material, baseSurfaceOf(node))
  })

  it('stands on the same positions as the base of a wood deck', () => {
    const positions = (deckMaterial: string): number[][] =>
      baseMeshesOf(build(nodeOf(deckMaterial))).map(positionsOf)

    expect(positions(material)).toEqual(positions('wood'))
  })
})
