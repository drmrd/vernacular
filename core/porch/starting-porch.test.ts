import { describe, expect, it } from 'vitest'
import type { Porch, PorchEdge } from '../model/porch'
import type { RoofEdgeKind } from '../model/roof'
import type { Point } from '../model/types'
import { porchPresetFor } from '../registries/porch-presets'
import { FRONT_FACE_Y_MM, storyWalls } from './porch-story-test-support'
import { startingPorch } from './starting-porch'

const PORCH_ID = 'porch-under-test'
const DECK_DROP_MM = 50

type Period = Parameters<typeof porchPresetFor>[0]

const FRONT_PORCH_CLOCKWISE: Point[] = [
  { x: 1000, y: FRONT_FACE_Y_MM },
  { x: 7000, y: FRONT_FACE_Y_MM },
  { x: 7000, y: -2500 },
  { x: 1000, y: -2500 },
]
const FRONT_PORCH_COUNTERCLOCKWISE: Point[] = [...FRONT_PORCH_CLOCKWISE].reverse()
const FRONT_FACE_START: Point = FRONT_PORCH_CLOCKWISE[0] as Point
const FRONT_FACE_END: Point = FRONT_PORCH_CLOCKWISE[1] as Point
const FAR_EDGE_START: Point = FRONT_PORCH_CLOCKWISE[2] as Point
const FAR_EDGE_END: Point = FRONT_PORCH_CLOCKWISE[3] as Point

function front(period: Period, corners = FRONT_PORCH_CLOCKWISE): Porch {
  return startingPorch({ id: PORCH_ID, corners, walls: storyWalls(), period })
}

interface EdgeFacts {
  id: string
  from: Point
  to: Point
  kind: PorchEdge['kind']
  roofKind: RoofEdgeKind
}

function roofKindOf(edge: PorchEdge): RoofEdgeKind {
  return edge.roofEdge ?? (edge.kind === 'attached' ? 'abutting' : 'eave')
}

function edgeFactsOf(porch: Porch): EdgeFacts[] {
  return porch.outline.map((edge, index) => ({
    id: edge.id,
    from: edge.start,
    to: (porch.outline[(index + 1) % porch.outline.length] as PorchEdge).start,
    kind: edge.kind,
    roofKind: roofKindOf(edge),
  }))
}

function samePoint(a: Point, b: Point): boolean {
  return a.x === b.x && a.y === b.y
}

function edgeAlong(porch: Porch, a: Point, b: Point): EdgeFacts {
  const found = edgeFactsOf(porch).find(
    (edge) =>
      (samePoint(edge.from, a) && samePoint(edge.to, b)) ||
      (samePoint(edge.from, b) && samePoint(edge.to, a)),
  )
  if (found === undefined) throw new Error('Expected an edge along the given corners')
  return found
}

function signedArea(porch: Porch): number {
  return (
    porch.outline.reduce((sum, edge, index) => {
      const next = (porch.outline[(index + 1) % porch.outline.length] as PorchEdge).start
      return sum + (edge.start.x * next.y - next.x * edge.start.y)
    }, 0) / 2
  )
}

function comparable(porch: Porch): unknown {
  const shape = (edge: EdgeFacts): string =>
    `${edge.from.x},${edge.from.y}>${edge.to.x},${edge.to.y} ${edge.kind} ${edge.roofKind}`
  return {
    edges: edgeFactsOf(porch).map(shape).sort(),
    steps: porch.steps,
    deckDrop: porch.deckDrop,
    supports: porch.supports,
    railing: porch.railing,
    roof: porch.roof,
  }
}

describe('startingPorch values', () => {
  it('marks the edge on the wall face attached and the three others open', () => {
    const porch = front('victorian')

    expect(porch.id).toBe(PORCH_ID)
    expect(porch.outline).toHaveLength(4)
    expect(edgeAlong(porch, FRONT_FACE_START, FRONT_FACE_END).kind).toBe('attached')
    expect(porch.outline.filter((edge) => edge.kind === 'open')).toHaveLength(3)
  })

  it('gives a Victorian porch round columns on piers, a railing, a shallow deck drop, and a hip roof', () => {
    const porch = front('victorian')

    expect(porch.deckDrop).toBe(DECK_DROP_MM)
    expect(porch.supports).toStrictEqual({
      shape: 'round',
      columnWidth: 150,
      maximumSpacing: 2400,
      pierHeight: 750,
      pierWidth: 400,
    })
    expect(porch.railing).toStrictEqual({ height: 750 })
    expect(porch.roof).toStrictEqual({ pitch: 0.25, overhang: 300 })
  })

  it('abuts the attached edge and gives the open edges eaves for a hip roof', () => {
    const kinds = edgeFactsOf(front('victorian')).map((edge) => [edge.kind, edge.roofKind])

    expect(kinds.filter(([kind]) => kind === 'attached')).toEqual([['attached', 'abutting']])
    expect(kinds.filter(([kind]) => kind === 'open')).toEqual([
      ['open', 'eave'],
      ['open', 'eave'],
      ['open', 'eave'],
    ])
  })

  it('takes the supports of a contemporary porch from its preset, with no pier', () => {
    const porch = front('contemporary')

    expect(porch.supports).toStrictEqual(porchPresetFor('contemporary').supports)
    expect(porch.supports?.pierHeight).toBe(0)
    expect(porch.railing).toBeUndefined()
  })

  it('gives a contemporary porch a shed roof with its eave opposite the wall', () => {
    const porch = front('contemporary')

    expect(porch.roof).toStrictEqual({ pitch: 0.2, overhang: 300 })
    expect(edgeAlong(porch, FRONT_FACE_START, FRONT_FACE_END).roofKind).toBe('abutting')
    expect(edgeAlong(porch, FAR_EDGE_START, FAR_EDGE_END).roofKind).toBe('eave')
    const sides = edgeFactsOf(porch).filter(
      (edge) =>
        edge.kind === 'open' && edge.id !== edgeAlong(porch, FAR_EDGE_START, FAR_EDGE_END).id,
    )
    expect(sides.map((edge) => edge.roofKind)).toEqual(['gable', 'gable'])
  })

  it('gives a postwar porch no supports, railing, roof, or steps', () => {
    const porch = front('postwar')

    expect(porch.deckDrop).toBe(DECK_DROP_MM)
    expect(porch.supports).toBeUndefined()
    expect(porch.railing).toBeUndefined()
    expect(porch.roof).toBeUndefined()
    expect(porch.steps).toEqual([])
  })

  it('copies the preset so that changing the porch leaves the preset as it was', () => {
    const before = structuredClone(porchPresetFor('victorian'))
    const porch = front('victorian')

    expect(porch.supports).not.toBe(porchPresetFor('victorian').supports)
    expect(porch.railing).not.toBe(porchPresetFor('victorian').railing)
    Object.assign(porch.supports ?? {}, { columnWidth: 1, pierWidth: 1 })
    Object.assign(porch.railing ?? {}, { height: 1 })
    Object.assign(porch.roof ?? {}, { pitch: 1, overhang: 1 })

    expect(porchPresetFor('victorian')).toStrictEqual(before)
  })

  it('stores no roof form and no preset id, only values', () => {
    const porch = front('victorian')

    expect(Object.keys(porch.roof ?? {}).sort()).toEqual(['overhang', 'pitch'])
    expect(JSON.stringify(porch)).not.toContain('victorian')
  })
})

describe('startingPorch steps and winding', () => {
  it.each<Period>(['victorian', 'contemporary', 'postwar'])(
    'gives a %s porch no steps',
    (period) => {
      expect(front(period).steps).toEqual([])
    },
  )

  it('gives the same porch for clockwise and counterclockwise corners, apart from ids', () => {
    const clockwise = front('victorian', FRONT_PORCH_CLOCKWISE)
    const counterclockwise = front('victorian', FRONT_PORCH_COUNTERCLOCKWISE)

    expect(signedArea(clockwise)).toBeGreaterThan(0)
    expect(signedArea(counterclockwise)).toBeGreaterThan(0)
    expect(comparable(clockwise)).toEqual(comparable(counterclockwise))
  })

  it('gives the porch and every edge a distinct id', () => {
    const porch = front('victorian')
    const ids = [PORCH_ID, ...porch.outline.map((edge) => edge.id)]

    expect(new Set(ids).size).toBe(ids.length)
  })

  it('throws for corners that enclose no area', () => {
    const line: Point[] = [
      { x: 0, y: -500 },
      { x: 1000, y: -500 },
      { x: 2000, y: -500 },
      { x: 3000, y: -500 },
    ]

    expect(() => front('victorian', line)).toThrow(/porch/)
  })
})
