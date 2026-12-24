import { describe, expect, it } from 'vitest'
import type { Point } from '../model/types'
import { createPorch } from './create-porch'

const CORNERS: [Point, Point, Point, Point] = [
  { x: 0, y: 0 },
  { x: 6000, y: 0 },
  { x: 6000, y: 2400 },
  { x: 0, y: 2400 },
]
const DECK_DROP_MM = 450
const STEPS = {
  edgeId: 'front',
  position: 3000,
  width: 1200,
  treadDepth: 280,
}

describe('createPorch', () => {
  it('keeps the ids it is given for the porch, its edges, and its steps', () => {
    const porch = createPorch({
      id: 'front-porch',
      edges: [
        { start: CORNERS[0], id: 'front' },
        { start: CORNERS[1], id: 'side' },
        { start: CORNERS[2], id: 'back' },
      ],
      deckDrop: DECK_DROP_MM,
      steps: [{ ...STEPS, id: 'front-steps' }],
    })

    expect(porch.id).toBe('front-porch')
    expect(porch.outline.map((edge) => edge.id)).toEqual(['front', 'side', 'back'])
    expect(porch.steps.map((flight) => flight.id)).toEqual(['front-steps'])
  })

  it('makes unique ids for the porch, edges, and steps that have none', () => {
    const options = {
      edges: CORNERS.map((start) => ({ start })),
      deckDrop: DECK_DROP_MM,
      steps: [STEPS, STEPS],
    }

    const first = createPorch(options)
    const second = createPorch(options)

    const ids = [first, second].flatMap((porch) => [
      porch.id,
      ...porch.outline.map((edge) => edge.id),
      ...porch.steps.map((flight) => flight.id),
    ])
    expect(ids.every((id) => typeof id === 'string' && id.length > 0)).toBe(true)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('makes an edge with no kind open and keeps an attached edge attached', () => {
    const porch = createPorch({
      edges: [
        { start: CORNERS[0] },
        { start: CORNERS[1], kind: 'attached' },
        { start: CORNERS[2] },
      ],
      deckDrop: DECK_DROP_MM,
    })

    expect(porch.outline.map((edge) => edge.kind)).toEqual(['open', 'attached', 'open'])
  })

  it('gives an empty list of steps when none are given', () => {
    const porch = createPorch({
      edges: CORNERS.map((start) => ({ start })),
      deckDrop: DECK_DROP_MM,
    })

    expect(porch.steps).toEqual([])
  })

  it('keeps the plate height and the wall tie that it is given', () => {
    const porch = createPorch({
      edges: CORNERS.map((start) => ({ start })),
      deckDrop: DECK_DROP_MM,
      plateHeight: 2700,
      wallTie: 'ledger',
    })

    expect(porch.plateHeight).toBe(2700)
    expect(porch.wallTie).toBe('ledger')
  })

  it('keeps the material that it is given for the deck and for a flight', () => {
    const porch = createPorch({
      edges: CORNERS.map((start) => ({ start })),
      deckDrop: DECK_DROP_MM,
      deckMaterial: 'masonry',
      steps: [{ ...STEPS, material: 'masonry' }],
    })

    expect(porch.deckMaterial).toBe('masonry')
    expect(porch.steps[0]?.material).toBe('masonry')
  })

  it('writes no key for an optional field that is not given', () => {
    const porch = createPorch({
      edges: CORNERS.map((start) => ({ start })),
      deckDrop: DECK_DROP_MM,
    })
    const optional = ['name', 'plateHeight', 'wallTie', 'supports', 'railing', 'roof']

    expect(porch.deckDrop).toBe(DECK_DROP_MM)
    for (const key of [...optional, 'deckMaterial']) {
      expect(key in porch, key).toBe(false)
    }
  })
})
