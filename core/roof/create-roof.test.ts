import { describe, expect, it } from 'vitest'
import type { Point } from '../model/types'
import { createRoof } from './create-roof'
import { sampleRoof } from './roof-samples-test-support'

const CORNERS: [Point, Point, Point, Point] = [
  { x: 0, y: 0 },
  { x: 10000, y: 0 },
  { x: 10000, y: 6000 },
  { x: 0, y: 6000 },
]

function cornersOf(roof: { outline: { start: Point }[] }): Point[] {
  return roof.outline.map((edge) => edge.start)
}

describe('createRoof', () => {
  it('makes an edge with no kind an eave', () => {
    const roof = createRoof({
      edges: [{ start: CORNERS[0] }, { start: CORNERS[1], kind: 'gable' }, { start: CORNERS[2] }],
      pitch: 0.5,
      overhang: 400,
    })

    expect(roof.outline.map((edge) => edge.kind)).toEqual(['eave', 'gable', 'eave'])
  })

  it('keeps the ids it is given', () => {
    const roof = createRoof({
      id: 'main-roof',
      edges: [
        { start: CORNERS[0], id: 'front' },
        { start: CORNERS[1], id: 'side' },
        { start: CORNERS[2], id: 'back' },
      ],
      pitch: 0.5,
      overhang: 400,
    })

    expect(roof.id).toBe('main-roof')
    expect(roof.outline.map((edge) => edge.id)).toEqual(['front', 'side', 'back'])
  })

  it('makes unique ids for the roof and edges that have none', () => {
    const options = { edges: CORNERS.map((start) => ({ start })), pitch: 0.5, overhang: 400 }

    const first = createRoof(options)
    const second = createRoof(options)

    const ids = [
      first.id,
      second.id,
      ...first.outline.map((e) => e.id),
      ...second.outline.map((e) => e.id),
    ]
    expect(ids.every((id) => typeof id === 'string' && id.length > 0)).toBe(true)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('gives the rake the same overhang as the eave unless told otherwise', () => {
    const edges = CORNERS.map((start) => ({ start }))

    expect(createRoof({ edges, pitch: 0.5, overhang: 400 }).rakeOverhang).toBe(400)
    expect(createRoof({ edges, pitch: 0.5, overhang: 400, rakeOverhang: 300 }).rakeOverhang).toBe(
      300,
    )
  })

  it('keeps a rake overhang of zero rather than falling back to the eave overhang', () => {
    const edges = CORNERS.map((start) => ({ start }))

    expect(createRoof({ edges, pitch: 0.5, overhang: 400, rakeOverhang: 0 }).rakeOverhang).toBe(0)
  })

  it('carries the pitch, overhang, name, and plate height it is given', () => {
    const roof = createRoof({
      edges: CORNERS.map((start) => ({ start })),
      pitch: 0.75,
      overhang: 450,
      plateHeight: 2700,
      name: 'Main roof',
    })

    expect(roof).toMatchObject({ pitch: 0.75, overhang: 450, plateHeight: 2700, name: 'Main roof' })
  })

  it('leaves out the name and plate height when none is given', () => {
    const roof = createRoof({
      edges: CORNERS.map((start) => ({ start })),
      pitch: 0.5,
      overhang: 400,
    })

    expect('name' in roof).toBe(false)
    expect('plateHeight' in roof).toBe(false)
  })

  it('keeps the corner order it is given and checks nothing', () => {
    const clockwise = [...CORNERS].reverse()
    const roof = createRoof({
      edges: clockwise.map((start) => ({ start })),
      pitch: -1,
      overhang: Number.NaN,
    })

    expect(cornersOf(roof)).toEqual(clockwise)
    expect(roof.pitch).toBe(-1)
    expect(roof.overhang).toBeNaN()
  })
})

describe('sampleRoof', () => {
  it('describes a counterclockwise 10 m by 6 m hip with named edges', () => {
    const roof = sampleRoof()

    expect(roof.id).toBe('roof-sample')
    expect(roof.outline.map((edge) => edge.id)).toEqual(['south', 'east', 'north', 'west'])
    expect(cornersOf(roof)).toEqual(CORNERS)
    expect(roof.outline.every((edge) => edge.kind === 'eave')).toBe(true)
  })
})
