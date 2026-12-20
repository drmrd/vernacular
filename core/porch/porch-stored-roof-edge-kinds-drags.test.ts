import { describe, expect, it } from 'vitest'
import type { RoofEdgeKind } from '../model/roof'
import type { Porch } from '../model/porch'
import { porchRoofBodies } from './porch-roof-bodies'
import {
  draggedOutline,
  edgeNamed,
  legPorch,
  rectanglePorch,
  roofKindOf,
} from './porch-stored-roof-edge-kinds-test-support'

function withRoofEdge(porch: Porch, edgeId: string, roofEdge: RoofEdgeKind): Porch {
  return {
    ...porch,
    outline: porch.outline.map((edge) => (edge.id === edgeId ? { ...edge, roofEdge } : edge)),
  }
}

describe('a handle dragged so that an edge of a rectangle comes onto the house', () => {
  const porch = rectanglePorch(-1000, false)
  const north = { kind: 'edge', edgeId: 'north' } as const
  const onTheFace = { x: 5000, y: 0 }

  it('attaches the edge and gives it the roof kind of an attached edge, not the eave it had', () => {
    const outline = draggedOutline(porch, north, onTheFace)

    expect(edgeNamed(outline, 'north').kind).toBe('attached')
    expect(roofKindOf(edgeNamed(outline, 'north'))).toBe('abutting')
  })

  it('leaves no slope of the roof that runs down toward the house wall', () => {
    const outline = draggedOutline(porch, north, onTheFace)

    const roofEdges = porchRoofBodies({ ...porch, outline }).flatMap((body) => body.outline)

    expect(roofEdges.filter((edge) => edge.id === 'north')).not.toHaveLength(0)
    expect(roofEdges.find((edge) => edge.id === 'north')?.kind).not.toBe('eave')
  })

  it('keeps the kinds that the person chose on the edges that stay open', () => {
    const chosen = withRoofEdge(withRoofEdge(porch, 'east', 'gable'), 'west', 'gable')

    const outline = draggedOutline(chosen, north, onTheFace)

    expect(edgeNamed(outline, 'east').roofEdge).toBe('gable')
    expect(edgeNamed(outline, 'west').roofEdge).toBe('gable')
  })

  it('gives the stored kinds back when the same drag goes on to the place where it started', () => {
    const chosen = withRoofEdge(porch, 'north', 'gable')

    const out = draggedOutline(chosen, north, onTheFace)
    const back = draggedOutline(chosen, north, { x: 5000, y: -1000 })

    expect(roofKindOf(edgeNamed(out, 'north'))).toBe('abutting')
    expect(back).toEqual(chosen.outline)
  })
})

describe('a handle dragged so that an edge of a rectangle leaves the house', () => {
  const porch = rectanglePorch(0, true)

  it('opens the edge and gives it the roof kind of an open edge, not the abutting kind it had', () => {
    const outline = draggedOutline(porch, { kind: 'edge', edgeId: 'north' }, { x: 5000, y: -500 })

    expect(edgeNamed(outline, 'north').kind).toBe('open')
    expect(roofKindOf(edgeNamed(outline, 'north'))).toBe('eave')
  })

  it('keeps the attached edge as it is stored when another edge is dragged', () => {
    const outline = draggedOutline(porch, { kind: 'edge', edgeId: 'south' }, { x: 5000, y: -3000 })

    expect(edgeNamed(outline, 'north').kind).toBe('attached')
    expect(edgeNamed(outline, 'north').roofEdge).toBe('abutting')
  })
})

describe('a handle dragged so that the leg of an L comes onto the house', () => {
  const porch = legPorch(-1000)
  const legEnd = { kind: 'edge', edgeId: 'leg-end' } as const

  it('attaches the end of the leg and gives it the roof kind of an attached edge', () => {
    const outline = draggedOutline(porch, legEnd, { x: 2000, y: 0 })

    expect(edgeNamed(outline, 'leg-end').kind).toBe('attached')
    expect(roofKindOf(edgeNamed(outline, 'leg-end'))).toBe('abutting')
  })

  it('opens the end of a leg that leaves the house and gives it the roof kind of an open edge', () => {
    const outline = draggedOutline(legPorch(0), legEnd, { x: 2000, y: -500 })

    expect(edgeNamed(outline, 'leg-end').kind).toBe('open')
    expect(roofKindOf(edgeNamed(outline, 'leg-end'))).toBe('eave')
  })

  it('keeps a kind that the person chose on the back of the bar, which the drag does not change', () => {
    const chosen = withRoofEdge(porch, 'bar-back', 'gable')

    const outline = draggedOutline(chosen, legEnd, { x: 2000, y: 0 })

    expect(edgeNamed(outline, 'bar-back').roofEdge).toBe('gable')
  })

  it('gives the stored kinds back when the same drag goes on to the place where it started', () => {
    const out = draggedOutline(porch, legEnd, { x: 2000, y: 0 })
    const back = draggedOutline(porch, legEnd, { x: 2000, y: -1000 })

    expect(roofKindOf(edgeNamed(out, 'leg-end'))).toBe('abutting')
    expect(back).toEqual(porch.outline)
  })
})
