import type * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import { porchFlightSurface, type PorchSceneNode, type Project } from '../../core'
import { porchWithAMasonryAndAPlainFlight } from '../../core/porch/porch-samples-test-support'

import { PORCH_MATERIAL_ROLES } from './porch-material-roles'
import { heightRangeOf, PORCH_PRECISION, porchNodeOf } from './porch-node-test-support'
import { buildPorchSteps } from './porch-steps-builder'
import { materialNameOf, RecordingProvider } from './recording-provider-test-support'
import { paintOf } from './roof-node-test-support'
import { meshesOf } from './wall-test-support'

const node: PorchSceneNode = porchNodeOf(porchWithAMasonryAndAPlainFlight())
const masonryFlight = porchFlightSurface(node.element.id, 'masonry-steps')
const plainFlight = porchFlightSurface(node.element.id, 'plain-steps')
const wholeSteps = node.surfaces.steps
const { masonry, wood } = PORCH_MATERIAL_ROLES
const UPPER_FLOOR_ELEVATION = 3000

const drawnAs = (paint: Project['paint']): string[] =>
  meshesOf(buildPorchSteps(node, new RecordingProvider(), paint)).map(
    (mesh) => (mesh.material as THREE.Material).name,
  )

describe('the flights of porch steps as paint surfaces', () => {
  it.each([
    ['with no paint', undefined],
    ['with a finish on the steps', paintOf(wholeSteps)],
    ['with a finish on one flight', paintOf(masonryFlight)],
  ])('carry the surface of their own flight for a click %s', (_name, paint) => {
    const group = buildPorchSteps(node, new RecordingProvider(), paint)

    const surfaces = meshesOf(group).map((mesh) => mesh.userData.surface)

    expect(surfaces).toEqual([masonryFlight, plainFlight])
  })

  it('are drawn on their own surfaces in the look of their material when no paint is given', () => {
    const group = buildPorchSteps(node, new RecordingProvider())

    const names = meshesOf(group).map((mesh) => (mesh.material as THREE.Material).name)

    expect(names).toEqual([
      materialNameOf(masonry, masonryFlight),
      materialNameOf(wood, plainFlight),
    ])
  })

  it('take the finish of the steps when they have none, each in the role of its material', () => {
    expect(drawnAs(paintOf(wholeSteps))).toEqual([
      materialNameOf(masonry, wholeSteps),
      materialNameOf(wood, wholeSteps),
    ])
  })

  it.each([
    [
      'the masonry flight',
      masonryFlight,
      [materialNameOf(masonry, masonryFlight), materialNameOf(wood, wholeSteps)],
    ],
    [
      'the wood flight',
      plainFlight,
      [materialNameOf(masonry, wholeSteps), materialNameOf(wood, plainFlight)],
    ],
  ])('put the finish of %s over the finish of the steps', (_name, painted, names) => {
    expect(drawnAs(paintOf(painted, wholeSteps))).toEqual(names)
  })

  it('keep the neutral look on a flight with no finish beside a painted flight', () => {
    expect(drawnAs(paintOf(masonryFlight))).toEqual([
      materialNameOf(masonry, masonryFlight),
      materialNameOf(wood, plainFlight),
    ])
  })

  it('close the riser under the deck of a porch over another story in their own finish', () => {
    const upperPorch = porchNodeOf(porchWithAMasonryAndAPlainFlight(), UPPER_FLOOR_ELEVATION, {
      overStory: true,
    })
    const paint = paintOf(masonryFlight, wholeSteps)

    const meshes = meshesOf(buildPorchSteps(upperPorch, new RecordingProvider(), paint))

    expect(meshes.map((mesh) => (mesh.material as THREE.Material).name)).toEqual([
      materialNameOf(masonry, masonryFlight),
      materialNameOf(wood, wholeSteps),
    ])
    for (const mesh of meshes) {
      expect(heightRangeOf(mesh)[1]).toBeCloseTo(upperPorch.levels.deckBottom, PORCH_PRECISION)
    }
  })
})
