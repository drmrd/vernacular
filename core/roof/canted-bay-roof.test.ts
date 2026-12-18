import { describe, expect, it } from 'vitest'
import { createRoof, deriveRoofGeometry, roofFormOf } from '../index'
import type { Roof, RoofEdgeKind } from '../model/roof'
import { between, ofKind } from './joined-roof-lines-test-support'
import { isSameLineSet, isSamePointSet } from './roof-samples-test-support'

const FLOOR = { defaultCeilingHeight: 2700 }

type Corner = [x: number, y: number, height: number]

function bayRoof(
  overhang: number,
  starts: readonly [number, number][],
  ids = ['left', 'front', 'right', 'wall'],
): Roof {
  const kinds: RoofEdgeKind[] = ['eave', 'eave', 'eave', 'abutting']
  return createRoof({
    id: 'bay',
    pitch: 0.5,
    overhang,
    rakeOverhang: overhang,
    edges: starts.flatMap(([x, y], index) => {
      const id = ids[index]
      const kind = kinds[index]
      return id === undefined || kind === undefined ? [] : [{ id, start: { x, y }, kind }]
    }),
  })
}

function corners(list: readonly Corner[]) {
  return list.map(([x, y, height]) => ({ x, y, height }))
}

function cornersOfFace(roof: Roof, edgeId: string) {
  const face = deriveRoofGeometry(roof, FLOOR).faces.find(
    (candidate) => candidate.edgeId === edgeId,
  )
  return face?.corners ?? []
}

describe('a hip roof over a canted bay 2400 mm wide at the wall, 600 deep, with a 1200 mm front', () => {
  const roof = bayRoof(300, [
    [0, 0],
    [600, -600],
    [1800, -600],
    [2400, 0],
  ])
  const geometry = deriveRoofGeometry(roof, FLOOR)

  it('reads three eaves and one abutting edge as a hip roof', () => {
    expect(roofFormOf(roof.outline)).toBe('hip')
  })

  it('gives three facets: a triangle on each canted side and a trapezoid in front', () => {
    expect(geometry.faces.map((face) => face.edgeId).sort()).toEqual(['front', 'left', 'right'])
    const expected: Record<string, Corner[]> = {
      left: [
        [-424.264, 0, 2550],
        [475.736, -900, 2550],
        [848.528, 0, 3000],
      ],
      front: [
        [475.736, -900, 2550],
        [1924.264, -900, 2550],
        [1551.472, 0, 3000],
        [848.528, 0, 3000],
      ],
      right: [
        [1924.264, -900, 2550],
        [2824.264, 0, 2550],
        [1551.472, 0, 3000],
      ],
    }
    for (const [edgeId, list] of Object.entries(expected)) {
      expect(isSamePointSet(cornersOfFace(roof, edgeId), corners(list)), edgeId).toBe(true)
    }
  })

  it('gives no facet to the side against the wall', () => {
    expect(geometry.faces.some((face) => face.edgeId === 'wall')).toBe(false)
  })

  it('meets the wall along three abutment lines, the middle one level at 3000 mm', () => {
    const expected = [
      between([-424.264, 0, 2550], [848.528, 0, 3000]),
      between([848.528, 0, 3000], [1551.472, 0, 3000]),
      between([1551.472, 0, 3000], [2824.264, 0, 2550]),
    ]
    const actual = ofKind(geometry.lines, 'abutment')
    expect(actual).toHaveLength(3)
    expect(isSameLineSet(actual, expected)).toBe(true)
  })

  it('has two hips from the front corners to the wall, and no ridge, valley, or rake', () => {
    const expected = [
      between([475.736, -900, 2550], [848.528, 0, 3000]),
      between([1924.264, -900, 2550], [1551.472, 0, 3000]),
    ]
    const hips = ofKind(geometry.lines, 'hip')
    expect(hips).toHaveLength(2)
    expect(isSameLineSet(hips, expected)).toBe(true)
    for (const kind of ['ridge', 'valley', 'rake'] as const) {
      expect(ofKind(geometry.lines, kind), kind).toHaveLength(0)
    }
  })

  it('has a soffit and a fascia under each of the three eaves and no gable-end wall', () => {
    expect(geometry.soffits).toHaveLength(3)
    expect(geometry.fascias).toHaveLength(3)
    expect(geometry.gableEndWalls).toHaveLength(0)
  })

  it('does not overhang the wall', () => {
    const expected = [
      { x: -424.264, y: 0 },
      { x: 475.736, y: -900 },
      { x: 1924.264, y: -900 },
      { x: 2824.264, y: 0 },
    ]
    expect(isSamePointSet(geometry.footprint, expected)).toBe(true)
    for (const corner of geometry.footprint) expect(corner.y).toBeLessThanOrEqual(0)
  })
})

describe('a canted bay with a front narrower than its hips reach', () => {
  const roof = bayRoof(0, [
    [0, 0],
    [900, -900],
    [1500, -900],
    [2400, 0],
  ])
  const geometry = deriveRoofGeometry(roof, FLOOR)

  it('still gives three facets, the front one a triangle', () => {
    const expected: Record<string, Corner[]> = {
      left: [
        [0, 0, 2700],
        [900, -900, 2700],
        [1200, -175.736, 3062.132],
        [1200, 0, 3124.264],
      ],
      front: [
        [900, -900, 2700],
        [1500, -900, 2700],
        [1200, -175.736, 3062.132],
      ],
      right: [
        [1500, -900, 2700],
        [2400, 0, 2700],
        [1200, 0, 3124.264],
        [1200, -175.736, 3062.132],
      ],
    }
    expect(geometry.faces).toHaveLength(3)
    for (const [edgeId, list] of Object.entries(expected)) {
      expect(isSamePointSet(cornersOfFace(roof, edgeId), corners(list)), edgeId).toBe(true)
    }
  })

  it('runs a hip from the front apex to the wall', () => {
    const hip = between([1200, -175.736, 3062.132], [1200, 0, 3124.264])
    expect(ofKind(geometry.lines, 'hip').some((line) => isSameLineSet([line], [hip]))).toBe(true)
    expect(ofKind(geometry.lines, 'ridge')).toHaveLength(0)
  })
})
