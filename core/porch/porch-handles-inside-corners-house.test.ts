import { describe, expect, it } from 'vitest'
import type { Porch } from '../model/porch'
import type { Point } from '../model/types'
import { porchResized, type PorchHandle } from './porch-handles'
import { expectStarts, idsOf, wrapAround } from './porch-handles-inside-corners-test-support'
import { porchHandleChangeRefusal } from './porch-house-overlap'
import { FLOOR_ID, projectWith } from './porch-placement-across-a-corner-test-support'

type Handle = Pick<PorchHandle, 'kind' | 'edgeId'>

const PROJECT = projectWith({})

function dragged(porch: Porch, handle: Handle, to: Point): Porch {
  const outline = porchResized(porch, handle, to)
  if (outline === undefined) throw new Error('The drag gives no outline')
  return { ...porch, outline }
}

function refusalOf(before: Porch, handle: Handle, to: Point) {
  return porchHandleChangeRefusal(PROJECT, FLOOR_ID, before, dragged(before, handle, to))
}

/** The wrap-around of the example building with its inside corner 600 mm inside the house. */
function wrapAroundInTheHouse(): Porch {
  const porch = wrapAround()
  const moved = new Map<string, Point>([
    ['south-wall', { x: 10000, y: 600 }],
    ['west-wall', { x: 600, y: 600 }],
    ['north-end', { x: 600, y: 6000 }],
  ])
  return {
    ...porch,
    outline: porch.outline.map((edge) => ({ ...edge, start: moved.get(edge.id) ?? edge.start })),
  }
}

describe('porchHandleChangeRefusal for a porch with inside corners on the faces of the house', () => {
  const porch = wrapAround()

  it.each([
    [
      'the edge on the west face moved into the house',
      { kind: 'edge', edgeId: 'west-wall' },
      { x: 500, y: 3000 },
    ],
    [
      'the edge on the south face moved into the house',
      { kind: 'edge', edgeId: 'south-wall' },
      { x: 5000, y: 500 },
    ],
    [
      'the inside corner moved into the house',
      { kind: 'corner', edgeId: 'west-wall' },
      { x: 500, y: 500 },
    ],
  ] as const)('refuses %s', (_name, handle, to) => {
    expect(refusalOf(porch, handle, to)).toBe('inside-the-house')
  })

  it.each([
    [
      'the end of the west arm moved along the west face',
      { kind: 'corner', edgeId: 'north-end' },
      { x: 0, y: 3000 },
    ],
    [
      'the end of the west arm moved past the north-west corner of the house',
      { kind: 'corner', edgeId: 'north-end' },
      { x: 0, y: 7000 },
    ],
    [
      'the south side moved toward the house',
      { kind: 'edge', edgeId: 'south' },
      { x: 4000, y: -1000 },
    ],
    [
      'the west side moved away from the house',
      { kind: 'edge', edgeId: 'west' },
      { x: -3000, y: 3000 },
    ],
  ] as const)('accepts %s', (_name, handle, to) => {
    expect(refusalOf(porch, handle, to)).toBeUndefined()
  })
})

describe('porchHandleChangeRefusal for a wrap-around that already stands 600 mm inside the house', () => {
  const before = wrapAroundInTheHouse()

  it('refuses a change that sends the edge on the west face farther into the house', () => {
    expect(refusalOf(before, { kind: 'edge', edgeId: 'west-wall' }, { x: 800, y: 3000 })).toBe(
      'inside-the-house',
    )
  })

  it.each([
    ['back toward the face', { x: 300, y: 3000 }],
    ['out of the house', { x: 0, y: 3000 }],
    ['not at all', { x: 600, y: 3000 }],
  ] as const)('accepts a change that moves the edge on the west face %s', (_name, to) => {
    expect(refusalOf(before, { kind: 'edge', edgeId: 'west-wall' }, to)).toBeUndefined()
  })
})

describe('porchResized that folds an arm away on the other side', () => {
  it('folds the south arm away when the end of the east side is dragged in line with the west face', () => {
    const resized = porchResized(
      wrapAround(),
      { kind: 'edge', edgeId: 'east-end' },
      { x: 0, y: -1000 },
    )

    expectStarts(resized, [
      { x: -2000, y: -2000 },
      { x: 0, y: -2000 },
      { x: 0, y: 6000 },
      { x: -2000, y: 6000 },
    ])
    expect(idsOf(resized)).toEqual(['south', 'east-end', 'north-end', 'west'])
  })
})

describe('porchResized of a porch stored clockwise', () => {
  const counterclockwise = wrapAround()
  const clockwise: Porch = {
    ...counterclockwise,
    outline: [...counterclockwise.outline]
      .reverse()
      .map((edge, index) => ({ ...edge, id: `cw-${index}` })),
  }

  it('folds the west arm away and gives the four corners of the south arm, counterclockwise', () => {
    // The first edge of the clockwise outline runs along the end of the west arm.
    const resized = porchResized(clockwise, { kind: 'edge', edgeId: 'cw-0' }, { x: -1000, y: 0 })

    expect(resized).toHaveLength(4)
    expect(new Set((resized ?? []).map((edge) => `${edge.start.x},${edge.start.y}`))).toEqual(
      new Set(['-2000,0', '-2000,-2000', '10000,-2000', '10000,0']),
    )
    expect(new Set(idsOf(resized)).size).toBe(4)
  })
})
