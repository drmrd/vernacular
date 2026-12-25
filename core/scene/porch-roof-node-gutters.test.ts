import { describe, expect, it } from 'vitest'
import { createElementKindRegistry } from '../elements/element-kind'
import type { Porch } from '../model/porch'
import {
  PORCH_GUTTER,
  withPorchGutters,
  withStoredValues,
} from '../porch/porch-gutter-samples-test-support'
import { wrapAroundPorch } from '../porch/porch-inside-corner-samples-test-support'
import { BOTH_WINDINGS, samplePorch } from '../porch/porch-samples-test-support'
import {
  edgeIdsOf,
  endAt,
  expectFacing,
  expectLining,
  expectTroughFloor,
  NO_PARTS,
} from '../roof/roof-gutter-samples-test-support'
import { nodesOf } from './nodes-of'
import { porchKind } from './porch-kind'
import { projectOf } from './porch-reuse-test-support'
import { roofOfAlonePorch } from './porch-roof-node-test-support'
import { roofKind } from './roof-kind'
import { createSceneGraphDeriver } from './scene-graph-deriver'

const ROOF_ID = 'porch-sample'
/** Plate 2700, pitch 0.25, and overhang 300 put the eave line at 2625. */
const HEIGHTS = { floor: 2525, eaveLine: 2625, backTop: 2662.5 }
const MANSARD_FLOOR_MM = 2420
const MANSARD_EAVE_LINE_MM = 2520
const MANSARD_BACK_TOP_MM = 2700
const MANSARD_PROFILE = { breaks: [{ height: 600, pitchAbove: 0.25 }] }
const DOWN_THE_PORCH_END = { x: 0, y: -1, z: 0 }

const EAVES = { south: PORCH_GUTTER, east: PORCH_GUTTER, west: PORCH_GUTTER }
const WRAP_AROUND_EAVES = Object.fromEntries(
  ['south', 'east-end', 'north-end', 'west'].map((edgeId) => [edgeId, PORCH_GUTTER]),
)

describe.each(BOTH_WINDINGS)(
  'the roof node of a porch with box gutters on its three eaves, stored %s',
  (_winding, stored) => {
    const node = () => roofOfAlonePorch(stored(withPorchGutters(samplePorch(), EAVES)))

    it('has a level trough floor along each eave, mitered at the two hips', () => {
      const { floors } = node().gutters

      expect(floors).toHaveLength(3)
      expectTroughFloor(floors, {
        edgeId: 'south',
        height: HEIGHTS.floor,
        corners: [
          { x: -300, y: -300 },
          { x: 6300, y: -300 },
          { x: 6150, y: -150 },
          { x: -150, y: -150 },
        ],
      })
      expectTroughFloor(floors, {
        edgeId: 'east',
        height: HEIGHTS.floor,
        corners: [
          { x: 6300, y: -300 },
          { x: 6300, y: 2400 },
          { x: 6150, y: 2400 },
          { x: 6150, y: -150 },
        ],
      })
      expectTroughFloor(floors, {
        edgeId: 'west',
        height: HEIGHTS.floor,
        corners: [
          { x: -300, y: 2400 },
          { x: -300, y: -300 },
          { x: -150, y: -150 },
          { x: -150, y: 2400 },
        ],
      })
    })

    it('has a front and a back lining on each eave', () => {
      const { sides } = node().gutters

      expect(sides).toHaveLength(6)
      expectLining(sides, ROOF_ID, {
        edgeId: 'south',
        kind: 'front',
        from: { x: 6300, y: -300 },
        to: { x: -300, y: -300 },
        bottom: HEIGHTS.floor,
        top: HEIGHTS.eaveLine,
      })
      expectLining(sides, ROOF_ID, {
        edgeId: 'south',
        kind: 'back',
        from: { x: -150, y: -150 },
        to: { x: 6150, y: -150 },
        bottom: HEIGHTS.floor,
        top: HEIGHTS.backTop,
      })
      expect(edgeIdsOf(sides)).toEqual(['east', 'east', 'south', 'south', 'west', 'west'])
    })

    it('closes the two troughs that reach the house wall', () => {
      const { ends } = node().gutters

      expect(ends.map((end) => end.atRake)).toEqual([false, false])
      const east = { edgeId: 'east', eave: { x: 6300, y: 2400 }, back: { x: 6150, y: 2400 } }
      const west = { edgeId: 'west', eave: { x: -300, y: 2400 }, back: { x: -150, y: 2400 } }
      for (const expected of [east, west]) {
        const end = endAt(ends, { ...expected, faces: DOWN_THE_PORCH_END }, HEIGHTS)
        expectFacing(end, DOWN_THE_PORCH_END)
      }
    })

    it('names the liner of each of the three eaves and draws a gutter line along each', () => {
      const { gutterLiners, lines } = node()

      expect(gutterLiners).toEqual({ south: 'terne', east: 'terne', west: 'terne' })
      expect(lines.filter((line) => line.kind === 'gutter')).toHaveLength(3)
    })
  },
)

describe('the roof node of a porch with a box gutter on its front alone', () => {
  const porch = withPorchGutters(samplePorch(), { south: PORCH_GUTTER })

  it('has one trough, closed at both hips', () => {
    const { gutters, gutterLiners } = roofOfAlonePorch(porch)

    expect(edgeIdsOf(gutters.floors)).toEqual(['south'])
    expect(edgeIdsOf(gutters.sides)).toEqual(['south', 'south'])
    expect(edgeIdsOf(gutters.ends)).toEqual(['south', 'south'])
    expect(gutterLiners).toEqual({ south: 'terne' })
  })

  it('runs the trough from rake to rake between gable ends', () => {
    const gabled = withStoredValues(porch, ['east', 'west'], { roofEdge: 'gable' })

    const { floors, ends } = roofOfAlonePorch(gabled).gutters

    expectTroughFloor(floors, {
      edgeId: 'south',
      height: HEIGHTS.floor,
      corners: [
        { x: -300, y: -300 },
        { x: 6300, y: -300 },
        { x: 6300, y: -150 },
        { x: -300, y: -150 },
      ],
    })
    expect(ends.map((end) => end.atRake)).toEqual([true, true])
  })
})

describe('the roof node of a mansard porch with box gutters', () => {
  const porch = withPorchGutters(
    samplePorch({ roof: { pitch: 3, overhang: 60, profile: MANSARD_PROFILE } }),
    EAVES,
  )

  it('narrows the troughs to the 60 mm overhang', () => {
    const { floors, sides } = roofOfAlonePorch(porch).gutters

    expect(floors).toHaveLength(3)
    expectTroughFloor(floors, {
      edgeId: 'south',
      height: MANSARD_FLOOR_MM,
      corners: [
        { x: -60, y: -60 },
        { x: 6060, y: -60 },
        { x: 6000, y: 0 },
        { x: 0, y: 0 },
      ],
    })
    expectLining(sides, ROOF_ID, {
      edgeId: 'south',
      kind: 'front',
      from: { x: 6060, y: -60 },
      to: { x: -60, y: -60 },
      bottom: MANSARD_FLOOR_MM,
      top: MANSARD_EAVE_LINE_MM,
    })
    expectLining(sides, ROOF_ID, {
      edgeId: 'south',
      kind: 'back',
      from: { x: 0, y: 0 },
      to: { x: 6000, y: 0 },
      bottom: MANSARD_FLOOR_MM,
      top: MANSARD_BACK_TOP_MM,
    })
  })
})

describe('the paint reference of the gutter lining on the roof node of a porch', () => {
  it.each<[string, Porch]>([
    ['a porch with box gutters', withPorchGutters(samplePorch(), EAVES)],
    [
      'a porch with two roof bodies and box gutters',
      withPorchGutters(wrapAroundPorch(), WRAP_AROUND_EAVES),
    ],
    ['a porch with no gutter', samplePorch()],
  ])('is the gutter surface of %s', (_label, porch) => {
    expect(roofOfAlonePorch(porch).gutterSurface).toStrictEqual({
      kind: 'porch-gutter',
      porchId: porch.id,
    })
  })
})

describe('the porch node of a porch whose stored gutters are not read', () => {
  it('has no trough along the house wall for an attached edge stored as an eave', () => {
    const porch = withStoredValues(samplePorch(), ['north'], {
      roofEdge: 'eave',
      gutter: PORCH_GUTTER,
    })

    const node = roofOfAlonePorch(porch)

    expect(node.gutters).toEqual(NO_PARTS)
    expect(node.gutterLiners).toEqual({})
  })

  it('has no roof node for a porch with gutters on its edges and no roof', () => {
    const porch = withPorchGutters(samplePorch(), EAVES)
    delete porch.roof
    const registry = createElementKindRegistry([roofKind, porchKind])

    const graph = createSceneGraphDeriver(registry)(projectOf([], [porch]))

    const nodes = nodesOf(graph, porchKind)
    expect(nodes).toHaveLength(1)
    expect(nodes[0]?.roof).toBeUndefined()
  })
})
