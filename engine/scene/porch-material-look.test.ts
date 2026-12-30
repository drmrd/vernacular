import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import type { PorchSceneNode } from '../../core'
import {
  porchWithAMasonryAndAPlainFlight,
  sampleFlight,
} from '../../core/porch/porch-samples-test-support'

import { buildPorchDeck } from './porch-deck-builder'
import {
  meshesDrawnWith,
  porchNodeOf,
  positionsOf,
  samplePorchNode,
} from './porch-node-test-support'
import { buildPorchSteps } from './porch-steps-builder'
import { materialNameOf, RecordingProvider } from './recording-provider-test-support'
import { meshesOf } from './wall-test-support'

const FRONT_STEPS_POSITION_MM = 3000
/** The top of the deck of the sample porch, its sides, and its three aprons. */
const DECK_MESH_COUNT = 5

/** The sample porch with its deck and its one flight stored as `material`. */
const porchNodeStoredAs = (material: string): PorchSceneNode =>
  samplePorchNode({
    deckMaterial: material,
    steps: [{ ...sampleFlight('front-steps', 'south', FRONT_STEPS_POSITION_MM), material }],
  })

const deckMeshesOf = (node: PorchSceneNode): THREE.Mesh[] =>
  meshesOf(buildPorchDeck(node, new RecordingProvider()))

const flightMeshesOf = (node: PorchSceneNode): THREE.Mesh[] =>
  meshesOf(buildPorchSteps(node, new RecordingProvider()))

/** The role a mesh asked the recording provider for, whatever surface it asked with. */
const roleOf = (mesh: THREE.Mesh): string => (mesh.material as THREE.Material).name.split('|')[0]!

describe('porch deck top and flights in the look of their material', () => {
  it('draws the top of a masonry deck in the masonry role of the floor surface', () => {
    const node = porchNodeStoredAs('masonry')

    const group = buildPorchDeck(node, new RecordingProvider())
    const [top] = meshesOf(group)

    expect(meshesDrawnWith(group, materialNameOf('masonry', node.surfaces.floor))).toEqual([top])
  })

  it('draws no mesh of a masonry deck in the decking role', () => {
    const roles = deckMeshesOf(porchNodeStoredAs('masonry')).map(roleOf)

    expect(roles).not.toContain('decking')
  })

  it('draws each flight in the role of its own material, not of the deck', () => {
    const node = porchNodeOf(porchWithAMasonryAndAPlainFlight())

    const roles = flightMeshesOf(node).map(roleOf)

    expect(roles).toEqual(['masonry', 'decking'])
  })

  it('draws a deck and a flight of an unknown material in the decking role', () => {
    const node = porchNodeStoredAs('invented-material')

    expect(roleOf(deckMeshesOf(node)[0]!)).toBe('decking')
    expect(flightMeshesOf(node).map(roleOf)).toEqual(['decking'])
  })

  it('draws the deck top, sides, aprons, and flight of a stone porch in the stone role', () => {
    const node = porchNodeStoredAs('stone')

    expect(deckMeshesOf(node).map(roleOf)).toEqual(Array(DECK_MESH_COUNT).fill('stone'))
    expect(flightMeshesOf(node).map(roleOf)).toEqual(['stone'])
  })

  it('builds the deck top and the flight on the same positions for wood and for masonry', () => {
    const wood = porchNodeStoredAs('wood')
    const masonry = porchNodeStoredAs('masonry')

    expect(positionsOf(deckMeshesOf(masonry)[0]!)).toEqual(positionsOf(deckMeshesOf(wood)[0]!))
    expect(flightMeshesOf(masonry).map(positionsOf)).toEqual(flightMeshesOf(wood).map(positionsOf))
  })
})
