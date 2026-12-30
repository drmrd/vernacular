import { describe, expect, it } from 'vitest'
import { deriveRoofGeometry } from '../index'
import type { RoofGutter } from '../model/roof'
import type { Point } from '../model/types'
import { PORCH_GUTTER, withPorchGutters } from '../porch/porch-gutter-samples-test-support'
import { entryBayPorch, wrapAroundPorch } from '../porch/porch-inside-corner-samples-test-support'
import { porchRoofBodies } from '../porch/porch-roof-bodies'
import { SAMPLE_PORCH_CONTEXT, samplePorch } from '../porch/porch-samples-test-support'
import { totalArea } from '../roof/joined-roof-samples-test-support'
import {
  edgeIdsOf,
  endAt,
  expectFacing,
  expectLining,
  expectTroughFloor,
  type ExpectedLining,
} from '../roof/roof-gutter-samples-test-support'
import { roofOfAlonePorch } from './porch-roof-node-test-support'
import type { RoofSceneNode } from './roof-scene-node'

/** Plate 2400, pitch 0.25, and overhang 300 put the eave line at 2325. */
const HEIGHTS = { floor: 2225, eaveLine: 2325, backTop: 2362.5 }
/** 150 wide, 8600 long on the eave line and 8300 on the back line, mitered at both hips. */
const WEST_TROUGH_AREA_MM2 = 1_267_500

const WRAP_AROUND_EDGES = ['south', 'east-end', 'north-end', 'west']
const BAY_EDGES = ['bay-west', 'bay-front', 'bay-east']

function onEach(edgeIds: readonly string[]): Record<string, RoofGutter> {
  return Object.fromEntries(edgeIds.map((edgeId) => [edgeId, PORCH_GUTTER]))
}

const wrapped = () =>
  roofOfAlonePorch(withPorchGutters(wrapAroundPorch(), onEach(WRAP_AROUND_EDGES)))
const bayed = () =>
  roofOfAlonePorch(withPorchGutters(entryBayPorch(), onEach(['front-west', ...BAY_EDGES])))

function namesOfEdges(parts: readonly { edgeId: string }[]): string[] {
  return [...new Set(edgeIdsOf(parts))]
}

describe('the roof node of a wrap-around porch with box gutters on its four eaves', () => {
  it('has a trough floor on each eave, the west one over both bodies', () => {
    const { floors } = wrapped().gutters

    expect(namesOfEdges(floors)).toEqual(['east-end', 'north-end', 'south', 'west'])
    const west = floors.filter((floor) => floor.edgeId === 'west')
    const reach = west.flatMap((floor) => floor.corners.map((corner) => corner.y))
    expect(Math.min(...reach)).toBeCloseTo(-2300)
    expect(Math.max(...reach)).toBeCloseTo(6300)
    expect(totalArea(west.map((floor) => floor.corners))).toBeCloseTo(WEST_TROUGH_AREA_MM2, 0)
  })

  it('lines the west trough with one front and one back side from end to end', () => {
    const { sides } = wrapped().gutters

    expectLining(sides, 'porch-wrap-around', {
      edgeId: 'west',
      kind: 'front',
      from: { x: -2300, y: -2300 },
      to: { x: -2300, y: 6300 },
      bottom: HEIGHTS.floor,
      top: HEIGHTS.eaveLine,
    })
    expectLining(sides, 'porch-wrap-around', {
      edgeId: 'west',
      kind: 'back',
      from: { x: -2150, y: 6150 },
      to: { x: -2150, y: -2150 },
      bottom: HEIGHTS.floor,
      top: HEIGHTS.backTop,
    })
  })

  it('closes the troughs at the two house walls and nowhere else', () => {
    const { ends } = wrapped().gutters

    expect(edgeIdsOf(ends)).toEqual(['east-end', 'north-end'])
    const downTheEastEnd = { x: 0, y: -1, z: 0 }
    const westAlongTheNorthEnd = { x: -1, y: 0, z: 0 }
    const expected = [
      {
        edgeId: 'east-end',
        eave: { x: 10300, y: 0 },
        back: { x: 10150, y: 0 },
        faces: downTheEastEnd,
      },
      {
        edgeId: 'north-end',
        eave: { x: 0, y: 6300 },
        back: { x: 0, y: 6150 },
        faces: westAlongTheNorthEnd,
      },
    ]
    for (const end of expected) {
      expectFacing(endAt(ends, end, HEIGHTS), end.faces)
    }
  })

  it('keeps the liner of each side', () => {
    const porch = withPorchGutters(wrapAroundPorch(), {
      ...onEach(WRAP_AROUND_EDGES),
      south: { ...PORCH_GUTTER, liner: 'copper' },
    })

    const liners = WRAP_AROUND_EDGES.map((id) => [id, id === 'south' ? 'copper' : 'terne'])
    expect(roofOfAlonePorch(porch).gutterLiners).toStrictEqual(Object.fromEntries(liners))
  })

  it('has the trough of the front alone for a gutter on the front alone', () => {
    const porch = withPorchGutters(wrapAroundPorch(), onEach(['south']))

    const { gutters, gutterLiners } = roofOfAlonePorch(porch)

    expect(namesOfEdges(gutters.floors)).toEqual(['south'])
    expect(edgeIdsOf(gutters.sides)).toEqual(['south', 'south'])
    expect(gutterLiners).toEqual({ south: 'terne' })
  })
})

describe('the roof node of an entry-bay porch with box gutters on its front and bay', () => {
  it('has a trough floor on each side of the bay', () => {
    const { floors } = bayed().gutters

    expect(namesOfEdges(floors)).toEqual([...BAY_EDGES, 'front-west'].sort())
    expectTroughFloor(floors, {
      edgeId: 'bay-front',
      height: HEIGHTS.floor,
      corners: [
        { x: 2700, y: -3800 },
        { x: 5300, y: -3800 },
        { x: 5150, y: -3650 },
        { x: 2850, y: -3650 },
      ],
    })
  })

  const baySides: Pick<ExpectedLining, 'edgeId' | 'kind' | 'from' | 'to'>[] = [
    { edgeId: 'bay-west', kind: 'front', from: { x: 2700, y: -3800 }, to: { x: 2700, y: -2300 } },
    { edgeId: 'bay-west', kind: 'back', from: { x: 2850, y: -2150 }, to: { x: 2850, y: -3650 } },
    { edgeId: 'bay-front', kind: 'front', from: { x: 5300, y: -3800 }, to: { x: 2700, y: -3800 } },
    { edgeId: 'bay-front', kind: 'back', from: { x: 2850, y: -3650 }, to: { x: 5150, y: -3650 } },
    { edgeId: 'bay-east', kind: 'front', from: { x: 5300, y: -2300 }, to: { x: 5300, y: -3800 } },
    { edgeId: 'bay-east', kind: 'back', from: { x: 5150, y: -3650 }, to: { x: 5150, y: -2150 } },
  ]

  it.each(baySides)('lines $edgeId with a $kind side', (side) => {
    const top = side.kind === 'front' ? HEIGHTS.eaveLine : HEIGHTS.backTop

    expectLining(bayed().gutters.sides, 'porch-entry-bay', { ...side, bottom: HEIGHTS.floor, top })
  })

  it('names the liner of the front and of each side of the bay', () => {
    expect(bayed().gutterLiners).toStrictEqual(
      Object.fromEntries(['front-west', ...BAY_EDGES].map((edgeId) => [edgeId, 'terne'])),
    )
  })

  it('keeps the front lining in two parts with the bay between them', () => {
    const front = bayed().gutters.sides.filter(
      (side) => side.edgeId === 'front-west' && side.kind === 'front',
    )

    const reaches = front
      .map((side) => [side.from.x, side.to.x].sort((a, b) => a - b))
      .sort(([a = 0], [b = 0]) => a - b)
    expect(reaches).toEqual([
      [-300, 2700],
      [5300, 8300],
    ])
  })

  it('has no end at an inside corner', () => {
    const { ends } = bayed().gutters

    expect(edgeIdsOf(ends)).toEqual(['front-west', 'front-west'])
    const xs = ends.flatMap((end) => end.corners.map((corner) => corner.x))
    expect(xs.filter((x) => x > -149 && x < 8149)).toEqual([])
  })
})

function keysOf({ gutters }: RoofSceneNode): string[] {
  const keyOf = (points: readonly Point[]) =>
    points
      .map(({ x, y }) => `${Math.round(x)},${Math.round(y)}`)
      .sort()
      .join(' ')
  return [
    ...gutters.floors.map((floor) => `floor ${keyOf(floor.corners)}`),
    ...gutters.sides.map((side) => `${side.kind} ${keyOf([side.from, side.to])}`),
  ]
}

describe('the gutter parts of a porch roof of several bodies', () => {
  it.each([
    ['wrap-around', wrapped],
    ['entry-bay', bayed],
  ])('are each there once on the %s porch', (_label, node) => {
    const keys = keysOf(node())

    expect(new Set(keys).size).toBe(keys.length)
  })
})

describe('the roof node of a porch with one roof body and box gutters', () => {
  it('has the gutter parts and liners of that body unchanged', () => {
    const porch = withPorchGutters(samplePorch(), onEach(['south', 'east', 'west']))
    const [body, ...others] = porchRoofBodies(porch)

    const node = roofOfAlonePorch(porch)

    expect(others).toEqual([])
    expect(node.gutters).toEqual(deriveRoofGeometry(body!, SAMPLE_PORCH_CONTEXT.floor).gutters)
    expect(node.gutterLiners).toStrictEqual({ south: 'terne', east: 'terne', west: 'terne' })
  })
})
