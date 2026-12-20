import { describe, expect, it } from 'vitest'
import { createElementKindRegistry } from '../elements/element-kind'
import { createEmptyProject } from '../model/factories'
import type { Porch } from '../model/porch'
import type { Project } from '../model/types'
import { oneStory } from '../roof/joined-roof-samples-test-support'
import { wrapAroundPorch } from '../porch/porch-inside-corner-samples-test-support'
import { porchRoofBodies } from '../porch/porch-roof-bodies'
import { createPorch } from '../porch/create-porch'
import { nodesOf } from './nodes-of'
import { porchKind } from './porch-kind'
import { expectAreaOf, planeAreaOf, roofOfAlonePorch } from './porch-roof-node-test-support'
import { roofKind } from './roof-kind'
import type { RoofLine } from '../roof/roof-lines'
import type { RoofSceneNode } from './roof-scene-node'
import { createSceneGraphDeriver } from './scene-graph-deriver'

const registry = createElementKindRegistry([roofKind, porchKind])
const OVERLAP_TOLERANCE_MM = 1

/**
 * The wrap-around porch with a gable on the west side: both bodies end on x = -2000 and reach 300
 * past that line with the rake, so both cover the strip x in [-2300, -2000], y in [-2000, 0] of
 * the south plane. The pieces add up to 31_535_000 with that strip of 600_000 counted twice.
 */
const SOUTH_PLANE_AREA_MM2 = 30_935_000

function gabledAt(porch: Porch, edgeId: string): Porch {
  return {
    ...porch,
    outline: porch.outline.map((edge) =>
      edge.id === edgeId ? { ...edge, roofEdge: 'gable' as const } : edge,
    ),
  }
}

function overlapAlong(one: RoofLine, other: RoofLine): number {
  const length = Math.hypot(one.to.x - one.from.x, one.to.y - one.from.y)
  const along = (point: { x: number; y: number }) =>
    ((point.x - one.from.x) * (one.to.x - one.from.x) +
      (point.y - one.from.y) * (one.to.y - one.from.y)) /
    length
  const across = (point: { x: number; y: number }) =>
    ((point.x - one.from.x) * (one.to.y - one.from.y) -
      (point.y - one.from.y) * (one.to.x - one.from.x)) /
    length
  if (Math.abs(across(other.from)) > OVERLAP_TOLERANCE_MM) return 0
  if (Math.abs(across(other.to)) > OVERLAP_TOLERANCE_MM) return 0
  const [first, last] = [along(other.from), along(other.to)].sort((a, b) => a - b)
  return Math.max(0, Math.min(length, last ?? 0) - Math.max(0, first ?? 0))
}

/** The plan length over which two rake lines of the given roof nodes lie on each other. */
function rakeOverlapMm(nodes: readonly RoofSceneNode[]): number {
  const rakes = nodes.flatMap((node) => node.lines).filter((line) => line.kind === 'rake')
  return rakes.reduce(
    (total, rake, index) =>
      total + rakes.slice(index + 1).reduce((sum, other) => sum + overlapAlong(rake, other), 0),
    0,
  )
}

describe('the roof node of a wrap-around porch with a gable on the west side', () => {
  const roof = roofOfAlonePorch(gabledAt(wrapAroundPorch(), 'west'))

  it('lists one rake along the west side, not one for each body', () => {
    expect(rakeOverlapMm([roof])).toBeLessThan(OVERLAP_TOLERANCE_MM)
  })

  it('draws the strip of the south plane past the gable side once', () => {
    expectAreaOf(planeAreaOf(roof, ['south']), SOUTH_PLANE_AREA_MM2)
  })
})

/**
 * A free-standing L whose south arm is 2500 deep and whose west arm is 2500 wide, and which has a
 * gable on the whole west side.
 */
function lShapedPorch(): Porch {
  const corner = (id: string, x: number, y: number) => ({ id, start: { x, y } })
  return gabledAt(
    createPorch({
      id: 'porch-l-shaped',
      edges: [
        corner('south', 0, 0),
        corner('south-end', 8000, 0),
        corner('inner-north', 8000, 2500),
        corner('inner-east', 2500, 2500),
        corner('north-end', 2500, 7000),
        corner('west', 0, 7000),
      ],
      deckDrop: 450,
      plateHeight: 2400,
      roof: { pitch: 0.25, overhang: 300 },
    }),
    'west',
  )
}

describe('the roof node of a free-standing L porch with a gable on the west side', () => {
  const roof = roofOfAlonePorch(lShapedPorch())

  it('lists one rake along the west side, not one for each body', () => {
    expect(rakeOverlapMm([roof])).toBeLessThan(OVERLAP_TOLERANCE_MM)
  })

  it('has no eave or fascia of its own under the rake of the higher body', () => {
    const under = { x: -150, y: 2800 }
    const near = (from: { x: number; y: number }, to: { x: number; y: number }) =>
      Math.abs(from.y - under.y) < OVERLAP_TOLERANCE_MM &&
      Math.abs(to.y - under.y) < OVERLAP_TOLERANCE_MM
    expect(roof.fascias.some(({ from, to }) => near(from, to) && Math.min(from.x, to.x) < 0)).toBe(
      false,
    )
    expect(
      roof.lines.some(
        ({ kind, from, to }) => kind === 'eave' && near(from, to) && Math.min(from.x, to.x) < 0,
      ),
    ).toBe(false)
  })
})

describe('two house roofs whose gable sides lie on one line', () => {
  const [south, west] = porchRoofBodies(gabledAt(wrapAroundPorch(), 'west')).map((body, index) => ({
    ...body,
    id: `arm-${index}`,
  }))
  const empty = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  const project: Project = { ...empty, ...oneStory([south!, west!]) }
  const nodes = nodesOf(createSceneGraphDeriver(registry).derive(project), roofKind)

  it('list one rake along the side, not one for each roof', () => {
    expect(rakeOverlapMm(nodes)).toBeLessThan(OVERLAP_TOLERANCE_MM)
  })

  it('draw the strip of the south plane past the gable side once', () => {
    const area = nodes.reduce((sum, node) => sum + planeAreaOf(node, ['south']), 0)
    expectAreaOf(area, SOUTH_PLANE_AREA_MM2)
  })
})
