import { describe, expect, it } from 'vitest'
import type { RoofLineKind, RoofSceneNode } from '../../core'
import { HARNESS_FIXTURES } from './harness-fixtures'

type Corner = readonly [x: number, y: number, height: number]

const CORNER_TOLERANCE_MM = 0.01

function roofNodes(): readonly RoofSceneNode[] {
  const fixture = (
    HARNESS_FIXTURES as Record<string, (typeof HARNESS_FIXTURES)['shell'] | undefined>
  )['canted-bay-roof']
  expect(fixture, 'the canted-bay-roof harness fixture').toBeDefined()
  return (fixture?.elements.roof ?? []) as readonly RoofSceneNode[]
}

function roofNode(id: string): RoofSceneNode {
  const node = roofNodes().find((candidate) => candidate.id === id)
  expect(node, id).toBeDefined()
  return node as RoofSceneNode
}

function isCornerSet(
  actual: readonly { x: number; y: number; height: number }[],
  expected: readonly Corner[],
): boolean {
  return (
    actual.length === expected.length &&
    expected.every(([x, y, height]) =>
      actual.some(
        (point) =>
          Math.abs(point.x - x) <= CORNER_TOLERANCE_MM &&
          Math.abs(point.y - y) <= CORNER_TOLERANCE_MM &&
          Math.abs(point.height - height) <= CORNER_TOLERANCE_MM,
      ),
    )
  )
}

function lineCount(node: RoofSceneNode, kind: RoofLineKind): number {
  return node.lines.filter((line) => line.kind === kind).length
}

describe('the canted bay house of the scene harness', () => {
  it('holds two roof nodes, the bay on the ground floor and the hip on the upper floor', () => {
    expect(
      roofNodes()
        .map((node) => node.id)
        .sort(),
    ).toEqual(['roof:bay', 'roof:main'])
  })

  it('gives the bay roof three planes of one piece each, against the main wall', () => {
    const expected = new Map<string, readonly Corner[]>([
      [
        'bay-left',
        [
          [1375.736, 0, 2550],
          [2275.736, -900, 2550],
          [2648.528, 0, 3000],
        ],
      ],
      [
        'bay-front',
        [
          [2275.736, -900, 2550],
          [3724.264, -900, 2550],
          [3351.472, 0, 3000],
          [2648.528, 0, 3000],
        ],
      ],
      [
        'bay-right',
        [
          [3724.264, -900, 2550],
          [4624.264, 0, 2550],
          [3351.472, 0, 3000],
        ],
      ],
    ])
    const planes = roofNode('roof:bay').planes
    expect(planes.map((plane) => plane.edgeId).sort()).toEqual([...expected.keys()].sort())
    for (const plane of planes) {
      expect(plane.pieces, plane.edgeId).toHaveLength(1)
      expect(
        isCornerSet(plane.pieces[0] ?? [], expected.get(plane.edgeId) ?? []),
        plane.edgeId,
      ).toBe(true)
    }
  })

  it('gives the bay roof no gable wall and a top of 3000 mm', () => {
    const bay = roofNode('roof:bay')
    expect(bay.gableWalls).toHaveLength(0)
    expect(bay.top).toBeCloseTo(3000, 2)
  })

  it('draws the bay roof with three eaves, two hips, and three abutments', () => {
    const bay = roofNode('roof:bay')
    expect(lineCount(bay, 'eave')).toBe(3)
    expect(lineCount(bay, 'hip')).toBe(2)
    expect(lineCount(bay, 'abutment')).toBe(3)
  })

  it('keeps the main hip roof whole above the bay', () => {
    const main = roofNode('roof:main')
    expect(main.planes).toHaveLength(4)
    for (const plane of main.planes) expect(plane.pieces, plane.edgeId).toHaveLength(1)
    expect(main.top).toBeCloseTo(3700, 2)
  })
})
