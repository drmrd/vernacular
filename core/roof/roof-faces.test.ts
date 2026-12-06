import { describe, expect, it } from 'vitest'
import { roofBody } from './roof-body'
import { roofFaces } from './roof-faces'
import { checkedRoof } from './roof-rules'
import {
  expectWellShapedFace,
  GABLE_KINDS,
  isSamePointSet,
  planArea,
  SHED_KINDS,
  sampleRoof,
} from './roof-samples-test-support'

const FLOOR = { defaultCeilingHeight: 2438 }

function facesOf(roof = sampleRoof()) {
  return roofFaces(roofBody(roof, FLOOR))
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
      const apex = corners.filter((corner) =>
        isSamePointSet([corner], [{ x: 3000, y: 3000, height: 4200 }]),
      )
      expect(apex).toHaveLength(1)
    }
  })

  it('leaves out the face of an eave too short to give one', () => {
    const sliver = sampleRoof(undefined, {
      overhang: 0,
      outline: [
        { id: 'south', start: { x: 0, y: 0 }, kind: 'eave' },
        { id: 'east', start: { x: 10000, y: 0 }, kind: 'eave' },
        { id: 'north', start: { x: 5000.0002, y: 4000 }, kind: 'eave' },
        { id: 'west', start: { x: 4999.9998, y: 4000 }, kind: 'eave' },
      ],
    })

    const faces = facesOf(sliver)

    expect(faces.map(({ edgeId }) => edgeId)).toEqual(['south', 'east', 'west'])
    expect(faces.every(({ corners }) => corners.length > 0)).toBe(true)
  })

  it('shares the apex corner among the faces of a near-straight eave corner', () => {
    const bent = checkedRoof(
      sampleRoof(undefined, {
        pitch: 5,
        overhang: 400,
        outline: [
          { id: 'a', start: { x: 0, y: 0 }, kind: 'eave' },
          { id: 'b', start: { x: 10000, y: -0.01 }, kind: 'eave' },
          { id: 'c', start: { x: 20000, y: 0 }, kind: 'eave' },
          { id: 'd', start: { x: 10000, y: 8000 }, kind: 'eave' },
        ],
      }),
    )

    const faces = facesOf(bent)

    const nearApex = faces.map(({ corners }) =>
      corners.filter((corner) => Math.hypot(corner.x - 10000, corner.y - 3507.8) < 1),
    )
    expect(nearApex.map((corners) => corners.length)).toEqual([1, 1, 1, 1])
    const [first, ...rest] = nearApex.flat()
    expect(rest.every((corner) => isSamePointSet([corner], [first ?? corner]))).toBe(true)
    for (const { corners } of faces) expectWellShapedFace(corners)
  })
})
