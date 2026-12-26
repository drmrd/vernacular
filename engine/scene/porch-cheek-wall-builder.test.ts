import type * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import { flightBlocks, polygonArea, porchFlightSurface, type PorchSceneNode } from '../../core'
import type { Porch } from '../../core/model/porch'
import { unwalled, walled } from '../../core/porch/porch-cheek-walls-test-support'
import type { SurfaceRole } from '../materials/material-provider'

import {
  SLOPED_PROFILE,
  WALL_TILE,
  expectPlanUvs,
  signedVolumeOf,
  volumeOfProfile,
  wallCorners,
} from './cheek-wall-test-support'
import { PORCH_MATERIAL_ROLES } from './porch-material-roles'
import {
  blockCorners,
  expectMeshOnCorners,
  expectWallFaceUvs,
  PORCH_PRECISION,
  porchNodeOf,
} from './porch-node-test-support'
import { buildPorchSteps } from './porch-steps-builder'
import { materialNameOf, RecordingProvider } from './recording-provider-test-support'
import { meshesOf } from './wall-test-support'

type Flight = PorchSceneNode['flights'][number]

const onlyFlightOf = (node: PorchSceneNode): Flight => {
  expect(node.flights).toHaveLength(1)
  return node.flights[0]!
}

const meshBuiltFrom = (
  node: PorchSceneNode,
  provider: RecordingProvider = new RecordingProvider(),
): THREE.Mesh => {
  const meshes = meshesOf(buildPorchSteps(node, provider))
  expect(meshes).toHaveLength(1)
  return meshes[0]!
}

/** The corners of the blocks of a flight and of its two walls. */
const walledCorners = (flight: Flight) => {
  expect(flight.cheekWalls).toHaveLength(2)
  return [...blockCorners(flight), ...flight.cheekWalls.flatMap(wallCorners)]
}

const blockVolumeOf = (flight: Flight): number =>
  flightBlocks(flight).reduce(
    (volume, { footprint, bottom, top }) => volume + polygonArea(footprint) * (top - bottom),
    0,
  )

describe('buildPorchSteps for a flight with cheek walls', () => {
  it('draws both walls in the one mesh of the treads, on the surface of the flight', () => {
    const node = porchNodeOf(walled())
    const surface = porchFlightSurface(node.element.id, 'front-steps')

    const mesh = meshBuiltFrom(node)

    expectMeshOnCorners(mesh, walledCorners(onlyFlightOf(node)))
    expect((mesh.material as THREE.Material).name).toBe(
      materialNameOf(PORCH_MATERIAL_ROLES.stone, surface),
    )
    expect(mesh.userData.surface).toEqual(surface)
  })

  it('encloses the blocks of the treads and both walls, facing outward', () => {
    const node = porchNodeOf(walled())
    const flight = onlyFlightOf(node)
    const walls = 2 * volumeOfProfile(SLOPED_PROFILE, flight.bottom, 200)

    const volume = signedVolumeOf(meshBuiltFrom(node))

    expect(volume / (blockVolumeOf(flight) + walls)).toBeCloseTo(1, 4)
  })

  it('draws a masonry flight as its three tread blocks and two walls in the masonry role', () => {
    const node = porchNodeOf(walled({ material: 'masonry' }))
    const flight = onlyFlightOf(node)
    const surface = porchFlightSurface(node.element.id, 'front-steps')

    const mesh = meshBuiltFrom(node)

    expect(flightBlocks(flight)).toHaveLength(3)
    expectMeshOnCorners(mesh, walledCorners(flight))
    expect((mesh.material as THREE.Material).name).toBe(
      materialNameOf(PORCH_MATERIAL_ROLES.masonry, surface),
    )
  })

  it('writes wall-face coordinates on upright faces and plan ones on the sloped tops', () => {
    const provider = new RecordingProvider((role: SurfaceRole) =>
      role === PORCH_MATERIAL_ROLES.stone ? WALL_TILE : undefined,
    )

    const mesh = meshBuiltFrom(porchNodeOf(walled()), provider)

    expect(expectWallFaceUvs(mesh, WALL_TILE, PORCH_PRECISION)).toBeGreaterThan(0)
    expect(expectPlanUvs(mesh, WALL_TILE)).toBeGreaterThan(0)
  })

  it.each<[string, Porch]>([
    ['a stone flight that stores no walls', unwalled(walled())],
    ['a wood flight that stores walls', walled({ material: 'wood' })],
  ])('draws the blocks of the treads alone for %s', (_flight, porch) => {
    const node = porchNodeOf(porch)
    const flight = onlyFlightOf(node)

    const mesh = meshBuiltFrom(node)

    expectMeshOnCorners(mesh, blockCorners(flight))
    expect(signedVolumeOf(mesh) / blockVolumeOf(flight)).toBeCloseTo(1, 4)
  })
})
