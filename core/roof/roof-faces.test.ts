import { describe, expect, it } from 'vitest'
import { polygonArea } from '../geometry/polygon'
import { roofBody } from './roof-body'
import { roofFaces } from './roof-faces'
import { GABLE_KINDS, isSamePointSet, SHED_KINDS, sampleRoof } from './roof-samples-test-support'

const FLOOR = { defaultCeilingHeight: 2438 }

function facesOf(roof = sampleRoof()) {
  return roofFaces(roofBody(roof, FLOOR))
}

function planArea(corners: readonly { x: number; y: number }[]): number {
  return Math.abs(polygonArea(corners.map(({ x, y }) => ({ x, y }))))
}

describe('roofFaces', () => {
  it('gives a hip roof one face for each side, in outline order', () => {
    const faces = facesOf()

    expect(faces.map(({ edgeId }) => edgeId)).toEqual(['south', 'east', 'north', 'west'])
    expect(faces.every(({ roofId }) => roofId === 'roof-sample')).toBe(true)
  })

  it('lifts the south face of a hip roof from its eave to the ridge', () => {
    const south = facesOf()[0]

    const expected = [
      { x: -400, y: -400, height: 2500 },
      { x: 10400, y: -400, height: 2500 },
      { x: 7000, y: 3000, height: 4200 },
      { x: 3000, y: 3000, height: 4200 },
    ]
    expect(isSamePointSet(south?.corners ?? [], expected)).toBe(true)
    expect(planArea(south?.corners ?? [])).toBeCloseTo(25_160_000)
  })

  it('ends the east face of a hip roof in a hip point', () => {
    const east = facesOf()[1]

    const expected = [
      { x: 10400, y: -400, height: 2500 },
      { x: 10400, y: 6400, height: 2500 },
      { x: 7000, y: 3000, height: 4200 },
    ]
    expect(isSamePointSet(east?.corners ?? [], expected)).toBe(true)
    expect(planArea(east?.corners ?? [])).toBeCloseTo(11_560_000)
  })

  it('covers the whole footprint of a hip roof', () => {
    const total = facesOf().reduce((sum, { corners }) => sum + planArea(corners), 0)

    expect(total).toBeCloseTo(73_440_000)
  })

  it('runs the south face of a gable roof out over the rake overhang', () => {
    const faces = facesOf(sampleRoof(GABLE_KINDS))

    const expected = [
      { x: -300, y: -400, height: 2500 },
      { x: 10300, y: -400, height: 2500 },
      { x: 10300, y: 3000, height: 4200 },
      { x: -300, y: 3000, height: 4200 },
    ]
    expect(faces).toHaveLength(2)
    expect(isSamePointSet(faces[0]?.corners ?? [], expected)).toBe(true)
  })

  it('spreads the one face of a shed roof across the footprint', () => {
    const faces = facesOf(sampleRoof(SHED_KINDS))

    const expected = [
      { x: -300, y: -400, height: 2500 },
      { x: 10300, y: -400, height: 2500 },
      { x: 10300, y: 6300, height: 5850 },
      { x: -300, y: 6300, height: 5850 },
    ]
    expect(faces).toHaveLength(1)
    expect(isSamePointSet(faces[0]?.corners ?? [], expected)).toBe(true)
  })

  it('meets four triangles at the middle of a square roof', () => {
    const square = sampleRoof(undefined, {
      overhang: 0,
      outline: [
        { id: 'south', start: { x: 0, y: 0 }, kind: 'eave' },
        { id: 'east', start: { x: 6000, y: 0 }, kind: 'eave' },
        { id: 'north', start: { x: 6000, y: 6000 }, kind: 'eave' },
        { id: 'west', start: { x: 0, y: 6000 }, kind: 'eave' },
      ],
    })

    const faces = facesOf(square)

    expect(faces).toHaveLength(4)
    for (const { corners } of faces) {
      expect(corners).toHaveLength(3)
      const apex = corners.filter(
        ({ x, y, height }) =>
          Math.abs(x - 3000) < 0.01 && Math.abs(y - 3000) < 0.01 && Math.abs(height - 4200) < 0.01,
      )
      expect(apex).toHaveLength(1)
    }
  })
})
