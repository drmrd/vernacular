import { describe, expect, it } from 'vitest'
import { createElementKindRegistry } from '../elements/element-kind'
import { createEmptyProject } from '../model/factories'
import type { Porch } from '../model/porch'
import type { Roof } from '../model/roof'
import type { Project } from '../model/types'
import { oneStory } from '../roof/joined-roof-samples-test-support'
import { wrapAroundPorch } from '../porch/porch-inside-corner-samples-test-support'
import { porchRoofBodies } from '../porch/porch-roof-bodies'
import { nodesOf } from './nodes-of'
import { porchKind } from './porch-kind'
import { roofOfAlonePorch } from './porch-roof-node-test-support'
import type { GableWallPart } from './roof-gable-walls'
import { roofKind } from './roof-kind'
import type { RoofSceneNode } from './roof-scene-node'
import { createSceneGraphDeriver } from './scene-graph-deriver'

const registry = createElementKindRegistry([roofKind, porchKind])
const MARGIN_MM = 1

function gabledOnWest(porch: Porch): Porch {
  return {
    ...porch,
    outline: porch.outline.map((edge) =>
      edge.id === 'west' ? { ...edge, roofEdge: 'gable' as const } : edge,
    ),
  }
}

/** The two bodies of the wrap-around porch with a gable on the west side, as two house roofs. */
function houseRoofsWithWestPlate(westPlateMm: number | undefined): Roof[] {
  const [south, west] = porchRoofBodies(gabledOnWest(wrapAroundPorch())).map((body, index) => ({
    ...body,
    id: `arm-${index}`,
  }))
  return [south!, westPlateMm === undefined ? west! : { ...west!, plateHeight: westPlateMm }]
}

function nodesOfHouseRoofs(roofs: Roof[]): readonly RoofSceneNode[] {
  const empty = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  const project: Project = { ...empty, ...oneStory(roofs) }
  return nodesOf(createSceneGraphDeriver(registry)(project), roofKind)
}

/** A place on the wall: its plan position along the west side and its height above the floor. */
interface Spot {
  y: number
  height: number
}

/** The bottom and top of a part of the west side at plan `y`, when the part holds that place. */
function heightsAt({ corners }: GableWallPart, y: number) {
  const ys = corners.map((corner) => corner.point.y)
  if (y <= Math.min(...ys) + MARGIN_MM || y >= Math.max(...ys) - MARGIN_MM) return undefined
  const crossings = corners.flatMap((from, index) => {
    const to = corners[(index + 1) % corners.length]!
    const share = (y - from.point.y) / (to.point.y - from.point.y)
    if (!(share >= 0 && share <= 1)) return []
    const mix = (a: number, b: number) => a + (b - a) * share
    const x = mix(from.point.x, to.point.x)
    return [{ x, bottom: mix(from.bottom, to.bottom), top: mix(from.top, to.top) }]
  })
  crossings.sort((a, b) => a.x - b.x)
  const [near, far] = [crossings[0]!, crossings.at(-1)!]
  return { bottom: (near.bottom + far.bottom) / 2, top: (near.top + far.top) / 2 }
}

/**
 * How many gable-end wall parts of the west side hold the spot, edges excluded. The wall stands
 * on x = -2000 whichever way it is listed.
 */
function wallsHolding(nodes: readonly RoofSceneNode[], { y, height }: Spot): number {
  return nodes
    .flatMap((node) => node.gableWalls)
    .filter(({ from }) => Math.abs(from.x - -2000) < MARGIN_MM)
    .flatMap((wall) => wall.parts)
    .filter((part) => {
      const at = heightsAt(part, y)
      return at !== undefined && at.bottom + MARGIN_MM < height && height < at.top - MARGIN_MM
    }).length
}

/**
 * Both bodies end on x = -2000 with a plate at 2400 and a pitch of 0.25. The west body runs from
 * y = -2000 to 6000 with its ridge at y = 2000, so the wall over it is a triangle 8000 long that
 * rises 1000 above the plate, to 3275 at y = 2500. The south body is a shed that rises toward the house, from the
 * plate at y = -2000 to 500 above it at y = 0, and lies inside that triangle, so the wall is
 * drawn once.
 */
const EQUAL_PLATES: Array<[string, Spot, number]> = [
  ['under the south eave', { y: -1500, height: 2450 }, 1],
  ['under the south shed, near the house', { y: -100, height: 2850 }, 1],
  ['under the ridge of the west body', { y: 2500, height: 3200 }, 1],
  ['under the north slope', { y: 5000, height: 2500 }, 1],
  ['over the south shed', { y: -1000, height: 2800 }, 0],
  ['over the ridge', { y: 2500, height: 3400 }, 0],
]

/**
 * With the west body's plate at 3000, its wall is a triangle from 3000 up to 4000 and lies above
 * the south shed, whose wall is a triangle of its own between 2400 and 2900. They do not meet.
 */
const DIFFERENT_PLATES: Array<[string, Spot, number]> = [
  ['under the south eave of the shed', { y: -1500, height: 2450 }, 1],
  ['under the south shed, near the house', { y: -100, height: 2850 }, 1],
  ['over the south shed, below the west plate', { y: -1000, height: 2900 }, 0],
  ['over the west plate at the south eave', { y: -1500, height: 3050 }, 1],
  ['under the ridge of the west body', { y: 2500, height: 3800 }, 1],
  ['over the ridge', { y: 2500, height: 4000 }, 0],
]

describe('the gable-end wall of two house roofs whose gable sides lie on one line', () => {
  it.each(EQUAL_PLATES)(
    'is drawn once where the plates are level, %s',
    (_where, point, expected) => {
      const nodes = nodesOfHouseRoofs(houseRoofsWithWestPlate(undefined))

      expect(wallsHolding(nodes, point)).toBe(expected)
    },
  )

  it.each(DIFFERENT_PLATES)(
    'is drawn once where one plate is higher, %s',
    (_where, point, expected) => {
      const nodes = nodesOfHouseRoofs(houseRoofsWithWestPlate(3000))

      expect(wallsHolding(nodes, point)).toBe(expected)
    },
  )
})

describe('the gable-end wall of the two bodies of one porch whose gable sides lie on one line', () => {
  it.each(EQUAL_PLATES)('is drawn once, %s', (_where, point, expected) => {
    const roof = roofOfAlonePorch(gabledOnWest(wrapAroundPorch()))

    expect(wallsHolding([roof], point)).toBe(expected)
  })
})
