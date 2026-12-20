import { describe, expect, it } from 'vitest'
import { createElementKindRegistry } from '../elements/element-kind'
import { createEmptyProject } from '../model/factories'
import type { Porch } from '../model/porch'
import type { Project } from '../model/types'
import { createPorch } from '../porch/create-porch'
import { teePorch } from '../porch/porch-inside-corner-samples-test-support'
import { porchRoofBodies } from '../porch/porch-roof-bodies'
import { oneStory } from '../roof/joined-roof-samples-test-support'
import { mirroredAcrossX, partsOf, type RoofParts } from './mirrored-porch-roof-test-support'
import { nodesOf } from './nodes-of'
import { porchKind } from './porch-kind'
import { expectAreaOf, planeAreaOf, roofOfAlonePorch } from './porch-roof-node-test-support'
import { roofKind } from './roof-kind'
import type { RoofSceneNode } from './roof-scene-node'
import { createSceneGraphDeriver } from './scene-graph-deriver'

const registry = createElementKindRegistry([roofKind, porchKind])

/**
 * A free-standing L: a south arm [0, 8000] by [0, 2500] and a west arm [0, 2500] by [0, 7000], with
 * a plate at 2400, a pitch of 0.25, and every overhang 300. Under the eaves and rakes the roof
 * covers [-300, 8300] by [-300, 2800], and [-300, 2800] by [2800, 7300] besides: 8600 * 3100 +
 * 3100 * 4500 = 40_610_000 square millimeters in plan. The rake of the gable hangs 300 over the lower
 * slope of the other arm for 1550, from 0 to 625 above it, so 465_000 of the roof lies over other
 * roof at another height. Every plane drawn once adds up to the two together.
 */
const PLANES_AREA_MM2 = 40_610_000 + 300 * 1550

function lShapedPorch(gableEdgeId: string): Porch {
  const corner = (id: string, x: number, y: number) => ({ id, start: { x, y } })
  const porch = createPorch({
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
  })
  return {
    ...porch,
    outline: porch.outline.map((edge) =>
      edge.id === gableEdgeId ? { ...edge, roofEdge: 'gable' as const } : edge,
    ),
  }
}

function nodesOfHouseRoofs(porch: Porch): readonly RoofSceneNode[] {
  const roofs = porchRoofBodies(porch).map((body, index) => ({ ...body, id: `arm-${index}` }))
  const empty = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  const project: Project = { ...empty, ...oneStory(roofs) }
  return nodesOf(createSceneGraphDeriver(registry).derive(project), roofKind)
}

function planesOf(nodes: readonly RoofSceneNode[]): number {
  return nodes.reduce(
    (sum, node) =>
      sum +
      planeAreaOf(
        node,
        node.planes.flatMap(({ edgeId }) => (edgeId === undefined ? [] : [edgeId])),
      ),
    0,
  )
}

/**
 * With the gable on the north side of the south arm, its rake reaches 300 past the arm over the
 * slope of the west arm along [0, 2500], and that strip of 2500 by 300 mm, with the corner it ends
 * in, is drawn by both arms. With the gable on the east side of the west arm, its rake reaches over
 * the slope of the south arm in the same way. Where the two lie in one plane the roof has one surface,
 * and where the rake hangs over a lower slope it has two, as under every rake overhang.
 */
describe.each([
  ['north side of the south arm', 'inner-north'],
  ['east side of the west arm', 'inner-east'],
])(
  'an L with a gable on the %s, whose rake lies across the slope of the other arm',
  (_name, edge) => {
    it('draws every part of the roof once as a free-standing porch', () => {
      const roof = roofOfAlonePorch(lShapedPorch(edge))

      expectAreaOf(planesOf([roof]), PLANES_AREA_MM2)
    })

    it('draws every part of the roof once as two house roofs', () => {
      const nodes = nodesOfHouseRoofs(lShapedPorch(edge))

      expectAreaOf(planesOf(nodes), PLANES_AREA_MM2)
    })
  },
)

/**
 * The T at 8000: a front arm [0, 8000] by [-2000, 0] and a stem [3000, 5000] by [-2000, 4000] that
 * crosses it, a plate at 2400, a pitch of 0.25, and every overhang 300. With a gable on the open
 * east side of the stem, its rake at x = 5300 lies across the slope of the front arm, so the roof
 * covers [-300, 8300] by [-2300, 0], [5000, 8300] by [0, 300], and [3000, 5300] by [0, 4300]
 * except for the 300 by 300 square the last two share: 19_780_000 + 990_000 + 9_890_000 - 90_000
 * = 30_570_000 square millimeters in plan. The rake also hangs 300 over the lower rear slope of the
 * front arm for 1300, at another height. Every plane drawn once adds up to the two together.
 */
const TEE_PLANES_AREA_MM2 = 30_570_000 + 300 * 1300

function teeWithGableOnTheOpenSideOfItsStem(): Porch {
  const porch = teePorch(8000)
  return {
    ...porch,
    outline: porch.outline.map((edge) =>
      edge.id === 'side-open' ? { ...edge, roofEdge: 'gable' as const } : edge,
    ),
  }
}

describe.each([
  ['the T', teeWithGableOnTheOpenSideOfItsStem],
  ['its mirror image', () => mirroredAcrossX(teeWithGableOnTheOpenSideOfItsStem())],
])('%s with a gable on the open side of its stem', (_name, porch) => {
  it('draws every part of the roof once', () => {
    expectAreaOf(planesOf([roofOfAlonePorch(porch())]), TEE_PLANES_AREA_MM2)
  })
})

describe('the mirror image of the T with a gable on the open side of its stem', () => {
  const tee = partsOf(roofOfAlonePorch(teeWithGableOnTheOpenSideOfItsStem()))
  const mirror = partsOf(
    roofOfAlonePorch(mirroredAcrossX(teeWithGableOnTheOpenSideOfItsStem())),
    true,
  )

  it.each<[string, keyof RoofParts]>([
    ['planes', 'planes'],
    ['rakes, eaves, ridges, and the other lines', 'lines'],
    ['fascias', 'fascias'],
    ['soffits', 'soffits'],
    ['eave ends', 'eaveEnds'],
  ])('has the %s of the T, turned about the mirror line', (_name, part) => {
    expect(mirror[part]).toStrictEqual(tee[part])
  })
})
