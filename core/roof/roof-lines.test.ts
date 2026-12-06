import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import type { HalfPlane } from '../geometry/convex-clip'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { dot } from '../geometry/vector'
import type { Roof, RoofEdgeKind } from '../model/roof'
import type { Point } from '../model/types'
import {
  multiBentEaveRoofArbitrary,
  nearStraightEaveRoofArbitrary,
  roofArbitrary,
} from './roof-arbitraries-test-support'
import { outsetHalfPlane, roofBody, type RoofPoint } from './roof-body'
import { roofFaces } from './roof-faces'
import { roofLines, type RoofLine, type RoofLineKind } from './roof-lines'
import {
  GABLE_KINDS,
  isSameLineSet,
  SHED_KINDS,
  sampleRoof,
  type PlanLine,
} from './roof-samples-test-support'

const FLOOR = { defaultCeilingHeight: 2438 }
const PROPERTY_RUNS = 1500
const BENT_EAVE_SEED = 20261205
/** Corner snapping in `roofFaces` leaves the ends of a line a few thousandths off its plane. */
const SNAPPED_CORNER_TOLERANCE_MM = 0.01
const LINE_KIND_OF_EDGE_KIND: Record<RoofEdgeKind, RoofLineKind> = {
  eave: 'eave',
  gable: 'rake',
  abutting: 'abutment',
}
const CREASE_KINDS: readonly RoofLineKind[] = ['ridge', 'hip', 'valley']

function linesOf(roof = sampleRoof()) {
  return roofLines(roofBody(roof, FLOOR))
}

function ofKind(lines: ReturnType<typeof linesOf>, kind: RoofLineKind): PlanLine[] {
  return lines.filter((line) => line.kind === kind)
}

function between(
  from: [x: number, y: number, height: number],
  to: [x: number, y: number, height: number],
): PlanLine {
  return {
    from: { x: from[0], y: from[1], height: from[2] },
    to: { x: to[0], y: to[1], height: to[2] },
  }
}

describe('roofLines', () => {
  it('runs the eaves of a hip roof around the footprint at the plate height less the drop', () => {
    const eaves = ofKind(linesOf(), 'eave')

    expect(
      isSameLineSet(eaves, [
        between([-400, -400, 2500], [10400, -400, 2500]),
        between([10400, -400, 2500], [10400, 6400, 2500]),
        between([10400, 6400, 2500], [-400, 6400, 2500]),
        between([-400, 6400, 2500], [-400, -400, 2500]),
      ]),
    ).toBe(true)
  })

  it('gives a hip roof one ridge as long as the length less the width', () => {
    const ridges = ofKind(linesOf(), 'ridge')

    expect(isSameLineSet(ridges, [between([3000, 3000, 4200], [7000, 3000, 4200])])).toBe(true)
  })

  it('runs a hip from each footprint corner of a hip roof to the end of the ridge', () => {
    const hips = ofKind(linesOf(), 'hip')

    expect(
      isSameLineSet(hips, [
        between([-400, -400, 2500], [3000, 3000, 4200]),
        between([10400, -400, 2500], [7000, 3000, 4200]),
        between([10400, 6400, 2500], [7000, 3000, 4200]),
        between([-400, 6400, 2500], [3000, 3000, 4200]),
      ]),
    ).toBe(true)
  })

  it('lists nine lines for a hip roof, each crease once', () => {
    expect(linesOf()).toHaveLength(9)
  })

  it('gives a gable roof two eaves, one ridge over the rake overhang, and four rakes', () => {
    const lines = linesOf(sampleRoof(GABLE_KINDS))

    expect(lines).toHaveLength(7)
    expect(ofKind(lines, 'eave')).toHaveLength(2)
    expect(
      isSameLineSet(ofKind(lines, 'ridge'), [between([-300, 3000, 4200], [10300, 3000, 4200])]),
    ).toBe(true)
    expect(ofKind(lines, 'rake')).toHaveLength(4)
    expect(
      isSameLineSet(ofKind(lines, 'rake'), [
        between([10300, -400, 2500], [10300, 3000, 4200]),
        between([10300, 3000, 4200], [10300, 6400, 2500]),
        between([-300, 6400, 2500], [-300, 3000, 4200]),
        between([-300, 3000, 4200], [-300, -400, 2500]),
      ]),
    ).toBe(true)
  })

  it('gives a shed roof against a wall an eave, two rakes, and an abutment with no crease', () => {
    const lines = linesOf(sampleRoof({ ...SHED_KINDS, north: 'abutting' }))

    expect(lines).toHaveLength(4)
    expect(
      isSameLineSet(ofKind(lines, 'eave'), [between([-300, -400, 2500], [10300, -400, 2500])]),
    ).toBe(true)
    expect(
      isSameLineSet(ofKind(lines, 'rake'), [
        between([10300, -400, 2500], [10300, 6000, 5700]),
        between([-300, 6000, 5700], [-300, -400, 2500]),
      ]),
    ).toBe(true)
    expect(
      isSameLineSet(ofKind(lines, 'abutment'), [between([-300, 6000, 5700], [10300, 6000, 5700])]),
    ).toBe(true)
  })

  it('gives a square roof four eaves and four hips meeting at a point, with no ridge', () => {
    const square = sampleRoof(undefined, {
      overhang: 0,
      outline: [
        { id: 'south', start: { x: 0, y: 0 }, kind: 'eave' },
        { id: 'east', start: { x: 6000, y: 0 }, kind: 'eave' },
        { id: 'north', start: { x: 6000, y: 6000 }, kind: 'eave' },
        { id: 'west', start: { x: 0, y: 6000 }, kind: 'eave' },
      ],
    })

    const lines = linesOf(square)

    expect(ofKind(lines, 'eave')).toHaveLength(4)
    expect(ofKind(lines, 'ridge')).toHaveLength(0)
    expect(
      isSameLineSet(ofKind(lines, 'hip'), [
        between([0, 0, 2700], [3000, 3000, 4200]),
        between([6000, 0, 2700], [3000, 3000, 4200]),
        between([6000, 6000, 2700], [3000, 3000, 4200]),
        between([0, 6000, 2700], [3000, 3000, 4200]),
      ]),
    ).toBe(true)
  })

  it('finds no valley in a single roof body', () => {
    const samples = [
      sampleRoof(),
      sampleRoof(GABLE_KINDS),
      sampleRoof(SHED_KINDS),
      sampleRoof({ ...SHED_KINDS, north: 'abutting' }),
    ]

    for (const roof of samples) {
      expect(ofKind(linesOf(roof), 'valley')).toHaveLength(0)
    }
  })
})

function containsLine(lines: readonly PlanLine[], expected: PlanLine): boolean {
  return lines.some((line) => isSameLineSet([line], [expected]))
}

/** The plan edges of a face; heights are left out because neighbors may differ by thousandths. */
function edgesOf(corners: readonly RoofPoint[]): PlanLine[] {
  const plan = corners.map(({ x, y }) => ({ x, y }))
  return plan.map((from, index) => ({ from, to: plan[(index + 1) % plan.length] ?? from }))
}

/** The edges that two faces of one roof both run along, each listed once. */
function edgesSharedBy(roof: Roof, firstEdgeId: string, secondEdgeId: string): PlanLine[] {
  const faces = roofFaces(roofBody(roof, FLOOR))
  const edgesOfFace = (edgeId: string) =>
    edgesOf(faces.find((face) => face.edgeId === edgeId)?.corners ?? [])
  const second = edgesOfFace(secondEdgeId)

  return edgesOfFace(firstEdgeId).filter((edge) => containsLine(second, edge))
}

function expectEveryLineLevel(lines: readonly PlanLine[]): void {
  for (const { from, to } of lines) {
    expect(Math.abs((from.height ?? 0) - (to.height ?? 0))).toBeLessThanOrEqual(
      SNAPPED_CORNER_TOLERANCE_MM,
    )
  }
}

describe('roofLines at a near-straight corner between two eaves', () => {
  it('keeps both halves of a barely bent eave as eaves, not ridges', () => {
    const bent = sampleRoof(undefined, {
      id: 'roof-bent',
      pitch: 0.05,
      outline: [
        { id: 'south', start: { x: 0, y: 0 }, kind: 'eave' },
        { id: 'south-second', start: { x: 5000, y: -0.01 }, kind: 'eave' },
        { id: 'east', start: { x: 10000, y: 0 }, kind: 'eave' },
        { id: 'north', start: { x: 10000, y: 6000 }, kind: 'eave' },
        { id: 'west', start: { x: 0, y: 6000 }, kind: 'eave' },
      ],
    })

    const eaves = ofKind(linesOf(bent), 'eave')

    expect(containsLine(eaves, between([-400, -400, 2680], [5000, -400.01, 2680]))).toBe(true)
    expect(containsLine(eaves, between([5000, -400.01, 2680], [10400, -400, 2680]))).toBe(true)
  })

  it('names the crease between two steep faces a hip and keeps every eave level', () => {
    const steep = sampleRoof(undefined, {
      id: 'roof-steep',
      pitch: 4.324406730685484,
      overhang: 1163,
      rakeOverhang: 0,
      plateHeight: 3739,
      outline: [
        { id: 'edge-0', start: { x: 9025.36370265379, y: 0 }, kind: 'eave' },
        { id: 'edge-1', start: { x: 7823.74948681624, y: 4499.57041646457 }, kind: 'eave' },
        { id: 'edge-2', start: { x: 1725.9729132133168, y: 8858.792664242374 }, kind: 'eave' },
        { id: 'edge-2-second', start: { x: 5375.66676440783, y: 4429.39506030031 }, kind: 'eave' },
      ],
    })
    const lines = linesOf(steep)
    const shared = edgesSharedBy(steep, 'edge-0', 'edge-2-second')

    expect(shared).toHaveLength(1)
    for (const edge of shared) expect(containsLine(ofKind(lines, 'hip'), edge)).toBe(true)
    expectEveryLineLevel(ofKind(lines, 'eave'))
  })
})

function outsetLinesOf(roof: Roof): (HalfPlane & { kind: RoofEdgeKind })[] {
  return roof.outline.map((edge, index) => ({
    kind: edge.kind,
    ...outsetHalfPlane(roof, edge, index),
  }))
}

function distanceToLine(point: Point, line: HalfPlane): number {
  return Math.abs(dot(point, line.normal) - line.offset)
}

function isOnLine(line: PlanLine, outset: HalfPlane): boolean {
  return (
    distanceToLine(line.from, outset) <= SNAPPED_CORNER_TOLERANCE_MM &&
    distanceToLine(line.to, outset) <= SNAPPED_CORNER_TOLERANCE_MM
  )
}

function expectOnOutsetLineOfItsKind(line: RoofLine, outsets: ReturnType<typeof outsetLinesOf>) {
  const ofItsKind = outsets.filter(({ kind }) => LINE_KIND_OF_EDGE_KIND[kind] === line.kind)

  expect(ofItsKind.some((outset) => isOnLine(line, outset))).toBe(true)
}

function expectMidpointOffFootprintBoundary(line: RoofLine, outsets: readonly HalfPlane[]) {
  const midpoint = { x: (line.from.x + line.to.x) / 2, y: (line.from.y + line.to.y) / 2 }

  for (const outset of outsets) {
    expect(distanceToLine(midpoint, outset)).toBeGreaterThan(LENGTH_TOLERANCE_MM)
  }
}

function expectLinesFitTheirKinds(roof: Roof): void {
  const outsets = outsetLinesOf(roof)

  for (const line of linesOf(roof)) {
    if (CREASE_KINDS.includes(line.kind)) expectMidpointOffFootprintBoundary(line, outsets)
    else expectOnOutsetLineOfItsKind(line, outsets)
    if (line.kind === 'eave') expectEveryLineLevel([line])
  }
}

describe.each([
  ['random convex roofs', roofArbitrary],
  ['one near-straight bent eave', nearStraightEaveRoofArbitrary],
  ['several near-straight bent eaves', multiBentEaveRoofArbitrary],
])('roofLines over %s', (_label, arbitrary) => {
  it('puts footprint lines on the outset line of their kind, level eaves, and creases inside', () => {
    const options = { numRuns: PROPERTY_RUNS, seed: BENT_EAVE_SEED }

    fc.assert(fc.property(arbitrary, expectLinesFitTheirKinds), options)
  })
})
