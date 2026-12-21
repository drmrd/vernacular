import { describe, expect, it } from 'vitest'

import { wrapAroundPorch } from '../../core/porch/porch-inside-corner-samples-test-support'

import { buildPorchCover } from './porch-cover-builder'
import { buildPorchDeck } from './porch-deck-builder'
import {
  expectFaceCoversOutline,
  meshesDrawnWith,
  planTrianglesOf,
  porchNodeOf,
  samplePorchNode,
  triangleNormals,
} from './porch-node-test-support'
import { materialNameOf, RecordingProvider } from './recording-provider-test-support'
import { meshesOf } from './wall-test-support'

const WRAP_AROUND_AREA_MM2 = 36_000_000
const SAMPLE_AREA_MM2 = 6000 * 2400
const NOT_UP = -0.5

const keyOf = (corners: { x: number; y: number }[]): string =>
  corners
    .map(({ x, y }) => `${Math.round(x)},${Math.round(y)}`)
    .sort()
    .join(' ')

describe('the faces of a wrap-around porch that starts at its outer corner', () => {
  const node = porchNodeOf(wrapAroundPorch())
  const deck = buildPorchDeck(node, new RecordingProvider())
  const outline = node.deck!.outline

  it('tiles the L with the top of the deck, facing up', () => {
    const [top] = meshesOf(deck)

    expectFaceCoversOutline(planTrianglesOf(top!), outline, {
      areaMm2: WRAP_AROUND_AREA_MM2,
      facing: 1,
    })
  })

  it('tiles the L with the underside of the deck, facing down', () => {
    const [, sides] = meshesOf(deck)
    const underside = planTrianglesOf(sides!).filter((triangle) => triangle.normal.y < NOT_UP)

    expectFaceCoversOutline(underside, outline, { areaMm2: WRAP_AROUND_AREA_MM2, facing: -1 })
  })

  it('tiles the L with the ceiling, facing down', () => {
    const cover = buildPorchCover(node, new RecordingProvider(), undefined)
    const [ceiling] = meshesDrawnWith(cover, materialNameOf('trim', node.surfaces.ceiling))

    expectFaceCoversOutline(planTrianglesOf(ceiling!), node.ceiling!.outline, {
      areaMm2: WRAP_AROUND_AREA_MM2,
      facing: -1,
    })
  })
})

describe('the faces of a convex porch', () => {
  const node = samplePorchNode()
  const corners = ['0,0', '6000,0', '6000,2400', '0,2400']

  it('splits the top of the deck into the two triangles of a fan from its first corner', () => {
    const [top] = meshesOf(buildPorchDeck(node, new RecordingProvider()))

    const triangles = planTrianglesOf(top!)

    expect(triangles.map((triangle) => keyOf(triangle.corners)).sort()).toStrictEqual(
      [
        [corners[0], corners[1], corners[2]],
        [corners[0], corners[2], corners[3]],
      ]
        .map((triangle) => [...triangle].sort().join(' '))
        .sort(),
    )
    expectFaceCoversOutline(triangles, node.deck!.outline, { areaMm2: SAMPLE_AREA_MM2, facing: 1 })
  })

  it('splits the ceiling into the same two triangles and faces them down', () => {
    const cover = buildPorchCover(node, new RecordingProvider(), undefined)
    const [ceiling] = meshesDrawnWith(cover, materialNameOf('trim', node.surfaces.ceiling))

    expect(triangleNormals(ceiling!)).toHaveLength(2)
    expectFaceCoversOutline(planTrianglesOf(ceiling!), node.ceiling!.outline, {
      areaMm2: SAMPLE_AREA_MM2,
      facing: -1,
    })
  })
})
