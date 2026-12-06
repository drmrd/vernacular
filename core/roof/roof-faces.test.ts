import { describe, expect, it } from 'vitest'
import { distance } from '../geometry/point'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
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

describe('roofFaces where corners of a near-straight eave land close together', () => {
  it('orders two corners that land on one face edge', () => {
    const bent = checkedRoof(
      sampleRoof(GABLE_KINDS, {
        overhang: 0,
        outline: [
          { id: 'south-east', start: { x: 8000, y: -0.01 }, kind: 'eave' },
          { id: 'east', start: { x: 12000, y: 0 }, kind: 'gable' },
          { id: 'north', start: { x: 12000, y: 6000 }, kind: 'eave' },
          { id: 'west', start: { x: 0, y: 6000 }, kind: 'gable' },
          { id: 'south-west', start: { x: 0, y: 0 }, kind: 'eave' },
          { id: 'south-middle', start: { x: 4000, y: -0.01 }, kind: 'eave' },
        ],
      }),
    )

    const faces = facesOf(bent)

    for (const { corners } of faces) expectWellShapedFace(corners)
    const north = faces.find(({ edgeId }) => edgeId === 'north')
    expect(north?.corners).toHaveLength(6)
    for (const ridgeEnd of [
      { x: 4000.00375, y: 2999.995 },
      { x: 7999.99625, y: 2999.995 },
    ]) {
      expect(
        (north?.corners ?? []).some((corner) => distance(corner, ridgeEnd) <= LENGTH_TOLERANCE_MM),
      ).toBe(true)
    }
  })

  it('shares one corner between neighbor faces where two corners end a hair apart', () => {
    const rounded = checkedRoof(
      sampleRoof(undefined, {
        pitch: 0.9857167584703181,
        overhang: 9,
        rakeOverhang: 245,
        plateHeight: 2882,
        outline: [
          {
            id: 'edge-0',
            start: { x: 2168.0248195666286, y: 3.0472709766177993e-156 },
            kind: 'eave',
          },
          { id: 'edge-1', start: { x: 1940.4069774797183, y: 967.0327709053793 }, kind: 'eave' },
          { id: 'edge-2', start: { x: 673.208470554829, y: 2060.8546706233656 }, kind: 'eave' },
          {
            id: 'edge-2-second',
            start: { x: -747.3686227999374, y: 1021.0316884346598 },
            kind: 'eave',
          },
          { id: 'edge-3', start: { x: -2167.943353554195, y: -18.79452146512879 }, kind: 'eave' },
          {
            id: 'edge-4',
            start: { x: -1613.8095797392546, y: -1447.7397067838967 },
            kind: 'gable',
          },
          {
            id: 'edge-5',
            start: { x: 373.09872921570525, y: -2135.6799752103634 },
            kind: 'abutting',
          },
          {
            id: 'edge-6',
            start: { x: 1282.9982756394081, y: -1747.640421529331 },
            kind: 'abutting',
          },
        ],
      }),
    )

    const faces = facesOf(rounded)

    for (const { corners } of faces) expectWellShapedFace(corners)

    const junction = { x: 269.96094, y: -731.707828 }
    const nearJunction = faces
      .map(({ corners }) => corners.filter((corner) => distance(corner, junction) < 0.01))
      .filter((corners) => corners.length > 0)
    expect(nearJunction.length).toBeGreaterThan(1)
    expect(nearJunction.map((corners) => corners.length).every((count) => count === 1)).toBe(true)
    const [first, ...rest] = nearJunction.flat()
    expect(rest.every((corner) => distance(corner, first ?? corner) <= LENGTH_TOLERANCE_MM)).toBe(
      true,
    )
  })
})
