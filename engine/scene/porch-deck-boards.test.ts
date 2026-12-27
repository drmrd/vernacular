import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import type { Point, PorchSceneNode } from '../../core'
import type { SurfaceImagePlacement, SurfaceRole } from '../materials/material-provider'

import { expectPlanUvs } from './cheek-wall-test-support'
import { buildPorchDeck } from './porch-deck-builder'
import { PORCH_BASE_ROLES, PORCH_MATERIAL_ROLES } from './porch-material-roles'
import {
  expectWallFaceUvs,
  planVerticesOf,
  samplePorchNode,
  uvOfVertex,
} from './porch-node-test-support'
import { RecordingProvider } from './recording-provider-test-support'
import { planSurfaceUvs } from './surface-uvs'
import { meshesOf } from './wall-test-support'

const UV_PRECISION = 4
const QUARTER_TURN_DEG = 90
const THIRTY_DEGREES_DEG = 30
const THIRTY_DEGREES = Math.PI / 6

const DECKING_TILE: SurfaceImagePlacement = {
  tileSize: { width: 400, height: 300 },
  rotationDeg: 0,
  floorElevation: 0,
}

const NORTH_AXIS: Point = { x: 0, y: 1 }
const SLANTED_AXIS: Point = { x: Math.cos(THIRTY_DEGREES), y: Math.sin(THIRTY_DEGREES) }

/** The sample porch, house to the north, then the same deck with its house edge turned. */
const PORCHES: [string, PorchSceneNode][] = [
  ['the house to the north', samplePorchNode()],
  ['the axis turned to plan y', { ...samplePorchNode(), axis: NORTH_AXIS }],
  ['the axis at 30 degrees', { ...samplePorchNode(), axis: SLANTED_AXIS }],
]

const squareTo = ({ x, y }: Point): Point => ({ x: y, y: 0 - x })

const deckTopOf = (node: PorchSceneNode, rotationDeg = 0): THREE.Mesh => {
  const provider = new RecordingProvider((role: SurfaceRole) =>
    role === PORCH_MATERIAL_ROLES.wood ? { ...DECKING_TILE, rotationDeg } : undefined,
  )
  return meshesOf(buildPorchDeck(node, provider))[0]!
}

/**
 * Between any two vertices of the top face, the first texture coordinate counts tile widths square
 * to `axis` and the second counts tile heights along it, whichever way each one increases.
 */
const expectTileLaidAlong = (top: THREE.Mesh, axis: Point): void => {
  const { width, height } = DECKING_TILE.tileSize
  const vertices = planVerticesOf(top)
  vertices.forEach((from, first) => {
    vertices.forEach((to, second) => {
      const step = { x: to.x - from.x, y: to.y - from.y }
      const [fromU, fromV] = uvOfVertex(top, first)
      const [toU, toV] = uvOfVertex(top, second)
      const across = Math.abs(step.x * axis.y - step.y * axis.x)
      const along = Math.abs(step.x * axis.x + step.y * axis.y)
      expect(Math.abs(toU - fromU)).toBeCloseTo(across / width, UV_PRECISION)
      expect(Math.abs(toV - fromV)).toBeCloseTo(along / height, UV_PRECISION)
    })
  })
}

/** Positive or negative by which way round the texture coordinates of the first triangle run. */
const windingOf = (uvs: ArrayLike<number>): number => {
  const [au, av, bu, bv, cu, cv] = [0, 1, 2, 3, 4, 5].map((index) => uvs[index]!)
  return Math.sign((bu! - au!) * (cv! - av!) - (cu! - au!) * (bv! - av!))
}

describe('the boards of a porch deck', () => {
  it.each(PORCHES)('run square to the house edge, with %s', (_, node) => {
    expectTileLaidAlong(deckTopOf(node), node.axis)
  })

  it.each(PORCHES)('turn a further quarter with a finish rotated by 90, with %s', (_, node) => {
    expectTileLaidAlong(deckTopOf(node, QUARTER_TURN_DEG), squareTo(node.axis))
  })

  it('turn the same way as a floor when the finish is rotated by 30 degrees', () => {
    const slanted = { ...samplePorchNode(), axis: SLANTED_AXIS }

    expectTileLaidAlong(deckTopOf(slanted, THIRTY_DEGREES_DEG), { x: 1, y: 0 })
  })

  it.each(PORCHES)('are not mirrored from a floor seen from above, with %s', (_, node) => {
    const top = deckTopOf(node)
    const positions = Array.from(top.geometry.getAttribute('position').array)

    expect(windingOf(top.geometry.getAttribute('uv').array)).toBe(
      windingOf(planSurfaceUvs(positions, 'up', DECKING_TILE)),
    )
  })
})

describe.each(['masonry', 'stone'] as const)('the pattern of a %s porch deck', (material) => {
  const node = { ...samplePorchNode({ deckMaterial: material }), axis: SLANTED_AXIS }
  const provider = new RecordingProvider((role: SurfaceRole) =>
    role === PORCH_MATERIAL_ROLES[material] || role === PORCH_BASE_ROLES[material]
      ? DECKING_TILE
      : undefined,
  )
  const [top, sides] = meshesOf(buildPorchDeck(node, provider)) as [THREE.Mesh, THREE.Mesh]

  it('runs square to the house edge on the top', () => {
    expectTileLaidAlong(top, SLANTED_AXIS)
  })

  it('stays upright on the sides and unturned on the underside', () => {
    expect(expectWallFaceUvs(sides, DECKING_TILE, UV_PRECISION)).toBeGreaterThan(0)
    expect(planVerticesOf(sides).some(({ height }) => height === node.levels.deckBottom)).toBe(true)
    expectPlanUvs(sides, DECKING_TILE)
  })
})
