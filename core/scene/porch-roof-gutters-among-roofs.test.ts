import { describe, expect, it } from 'vitest'
import { createElementKindRegistry } from '../elements/element-kind'
import type { PlanPrimitive, PlanStyle } from '../elements/plan-primitive'
import type { Porch } from '../model/porch'
import type { Roof, RoofGutter } from '../model/roof'
import type { Point } from '../model/types'
import { PORCH_GUTTER, withPorchGutters } from '../porch/porch-gutter-samples-test-support'
import { wrapAroundPorch } from '../porch/porch-inside-corner-samples-test-support'
import { samplePorch } from '../porch/porch-samples-test-support'
import {
  mainRoof,
  sampleFloor,
  UPPER_FLOOR_ELEVATION_MM,
} from '../roof/joined-roof-samples-test-support'
import { straightPorch, withoutPlateHeight } from '../roof/porch-run-on-test-support'
import { edgeIdsOf, NO_PARTS } from '../roof/roof-gutter-samples-test-support'
import { isSameLineSet, isSamePointSet, type PlanLine } from '../roof/roof-samples-test-support'
import { nodesOf } from './nodes-of'
import { porchKind } from './porch-kind'
import { porchRoofPrimitives } from './porch-plan-lines'
import { projectOf, roofNodeOfId, roofNodesTwice, withChanged } from './porch-reuse-test-support'
import { roofOfPorchBeside } from './porch-roof-node-test-support'
import { roofKind } from './roof-kind'
import type { RoofSceneNode } from './roof-scene-node'
import { createSceneGraphDeriver } from './scene-graph-deriver'

const HOUSE_ID = 'roof-sample'
/** A porch at the wall height and the house plate both put the eave line at 2500. */
const LIKE_FLOOR_MM = 2400
/** The house eave line in plan, where a porch roof that runs on stops having a trough. */
const HOUSE_EAVE_LINE_MM = -400
const WIDER_GUTTER: RoofGutter = { ...PORCH_GUTTER, width: 200 }
const OTHER_DECK_DROP_MM = 300

function withGutterOnEveryEave(roof: Roof): Roof {
  const outline = roof.outline.map((edge) =>
    edge.kind === 'eave' ? { ...edge, gutter: PORCH_GUTTER } : edge,
  )
  return { ...roof, outline }
}

/** A porch at the wall height whose pitch and overhang are those of the house roof. */
function porchLikeTheHouse(gutter: RoofGutter): Porch {
  const porch = withoutPlateHeight(straightPorch(4000, 10000))
  const gutters = { south: gutter, east: gutter, west: gutter }
  return withPorchGutters({ ...porch, roof: { pitch: 0.5, overhang: 400 } }, gutters)
}

function houseNodeBeside(house: Roof, porch: Porch): RoofSceneNode {
  const project = projectOf([house], [porch])
  return roofNodeOfId(roofNodesTwice(project, project).after, HOUSE_ID)
}

function bothNodes(house: Roof, porch: Porch) {
  return { porch: roofOfPorchBeside([house], porch), house: houseNodeBeside(house, porch) }
}

function floorHeightsOf(node: RoofSceneNode): number[] {
  return [...new Set(node.gutters.floors.map(({ height }) => Math.round(height)))]
}

describe('a porch trough that runs into a house trough', () => {
  it('is open to it, with no end on either, when the two troughs are alike', () => {
    const house = withGutterOnEveryEave(mainRoof())

    const nodes = bothNodes(house, porchLikeTheHouse(PORCH_GUTTER))

    expect(new Set(edgeIdsOf(nodes.porch.gutters.floors))).toEqual(
      new Set(['east', 'south', 'west']),
    )
    expect(floorHeightsOf(nodes.porch)).toEqual([LIKE_FLOOR_MM])
    expect(floorHeightsOf(nodes.house)).toEqual([LIKE_FLOOR_MM])
    expect(nodes.porch.gutters.ends).toEqual([])
    expect(nodes.house.gutters.ends).toEqual([])
  })

  it('is closed off from it, with two ends on each, when the porch trough is wider', () => {
    const house = withGutterOnEveryEave(mainRoof())

    const nodes = bothNodes(house, porchLikeTheHouse(WIDER_GUTTER))

    expect(nodes.porch.gutters.ends).toHaveLength(2)
    expect(nodes.house.gutters.ends).toHaveLength(2)
  })

  it('ends at a house roof that has no gutter, which gets no gutter part', () => {
    const nodes = bothNodes(mainRoof(), porchLikeTheHouse(PORCH_GUTTER))

    expect(nodes.porch.gutters.ends).toHaveLength(2)
    expect(nodes.house.gutters).toEqual(NO_PARTS)
  })
})

describe('the troughs of a porch roof that runs on into the house roof', () => {
  const eaves = ['south', 'east-end', 'north-end', 'west']
  const porch = withPorchGutters(
    wrapAroundPorch(),
    Object.fromEntries(eaves.map((edgeId) => [edgeId, PORCH_GUTTER])),
  )

  it.each([
    { edgeId: 'east-end', axis: 'y' as const },
    { edgeId: 'north-end', axis: 'x' as const },
  ])('stop the $edgeId trough at the house eave line, with an end there', ({ edgeId, axis }) => {
    const { gutters } = roofOfPorchBeside([mainRoof()], porch)

    const floorCorners = gutters.floors
      .filter((floor) => floor.edgeId === edgeId)
      .flatMap(({ corners }) => corners)
    const ends = gutters.ends.filter((end) => end.edgeId === edgeId)

    expect(Math.max(...floorCorners.map((corner) => corner[axis]))).toBeCloseTo(HOUSE_EAVE_LINE_MM)
    expect(ends).toHaveLength(1)
    for (const corner of ends[0]?.corners ?? []) {
      expect(corner[axis]).toBeCloseTo(HOUSE_EAVE_LINE_MM)
    }
  })
})

const HOST = 'ground'
const UPPER = 'upper'
const LIGHT_HIDDEN: PlanStyle = { stroke: 'lightHiddenLine', dash: 'hidden' }

/** The back of each trough of the sample porch, 150 in from its eave line. */
const BACK_LINES: PlanLine[] = [
  { from: { x: -150, y: -150 }, to: { x: 6150, y: -150 } },
  { from: { x: 6150, y: -150 }, to: { x: 6150, y: 2400 } },
  { from: { x: -150, y: 2400 }, to: { x: -150, y: -150 } },
]

const TROUGH_FLOORS: Point[][] = [
  [
    { x: -300, y: -300 },
    { x: 6300, y: -300 },
    { x: 6150, y: -150 },
    { x: -150, y: -150 },
  ],
  [
    { x: 6300, y: -300 },
    { x: 6300, y: 2400 },
    { x: 6150, y: 2400 },
    { x: 6150, y: -150 },
  ],
  [
    { x: -300, y: 2400 },
    { x: -300, y: -300 },
    { x: -150, y: -150 },
    { x: -150, y: 2400 },
  ],
]

/** The roof lines and fills of the gutted sample porch in the plan of the named floor. */
function planOfGutteredPorch(floorId: string): readonly PlanPrimitive[] {
  const gutters = { south: PORCH_GUTTER, east: PORCH_GUTTER, west: PORCH_GUTTER }
  const porch = withPorchGutters(samplePorch(), gutters)
  const floors = [
    sampleFloor(HOST, 0, { porches: [porch] }),
    sampleFloor(UPPER, UPPER_FLOOR_ELEVATION_MM),
  ]
  const derive = createSceneGraphDeriver(createElementKindRegistry([roofKind, porchKind]))
  const [node] = nodesOf(derive({ ...projectOf([], []), floors }), porchKind)
  if (node === undefined) throw new Error('no porch node')
  return porchRoofPrimitives(node, { floorId })
}

function drawnAlong(primitives: readonly PlanPrimitive[], line: PlanLine): PlanStyle[] {
  return primitives
    .filter(({ shape, points }) => {
      const [from, to] = points
      return shape === 'polyline' && isSameLineSet([{ from: from!, to: to! }], [line])
    })
    .map(({ style }) => style)
}

function filledOn(primitives: readonly PlanPrimitive[], corners: Point[]): PlanStyle[] {
  return primitives
    .filter(({ shape, points }) => shape === 'polygon' && isSamePointSet(points, corners))
    .map(({ style }) => style)
}

describe('the gutters of a porch roof in the plan', () => {
  it('draws one dashed, lighter hidden line along the back of each trough on the host floor', () => {
    const primitives = planOfGutteredPorch(HOST)

    for (const line of BACK_LINES) {
      expect(drawnAlong(primitives, line), JSON.stringify(line)).toEqual([LIGHT_HIDDEN])
    }
  })

  it('fills each trough floor in the plan of the floor above', () => {
    const primitives = planOfGutteredPorch(UPPER)

    for (const corners of TROUGH_FLOORS) {
      expect(filledOn(primitives, corners), JSON.stringify(corners)).toEqual([
        { fill: 'surfaceFill' },
      ])
    }
  })
})

describe('reusing the house roof node beside a porch with gutters', () => {
  const porch = porchLikeTheHouse(PORCH_GUTTER)
  const project = projectOf([withGutterOnEveryEave(mainRoof())], [porch])

  function houseNodesAfter(changed: Porch) {
    const { before, after } = roofNodesTwice(project, withChanged(project, { porch: changed }))
    return { before: roofNodeOfId(before, HOUSE_ID), after: roofNodeOfId(after, HOUSE_ID) }
  }

  it('gives a new house node when the porch gutter width changes where the troughs meet', () => {
    const { before, after } = houseNodesAfter(porchLikeTheHouse(WIDER_GUTTER))

    expect(after).not.toBe(before)
    expect(after.gutters.ends).toHaveLength(2)
  })

  it('keeps the house node when the porch changes only its deck drop', () => {
    const { before, after } = houseNodesAfter({ ...porch, deckDrop: OTHER_DECK_DROP_MM })

    expect(after).toBe(before)
  })
})
