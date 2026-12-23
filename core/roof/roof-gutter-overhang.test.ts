import { describe, expect, it } from 'vitest'
import {
  edgeIdsOf,
  expectLining,
  expectTroughFloor,
  geometryOf,
  gutteredHipRoof,
  gutteredShortEaveRoof,
  NO_PARTS,
  withoutGutter,
} from './roof-gutter-samples-test-support'

const NARROW_OVERHANG_MM = 150

describe('a box gutter on an eave narrower than the gutter', () => {
  const geometry = () => geometryOf(gutteredHipRoof({ overhang: NARROW_OVERHANG_MM }))

  it('narrows the trough to the overhang, so the back lining stands on the plate line', () => {
    const { floors, sides } = geometry().gutters

    expect(edgeIdsOf(floors)).toEqual(['east', 'north', 'south', 'west'])
    expectTroughFloor(floors, {
      edgeId: 'south',
      height: 2800,
      corners: [
        { x: -150, y: -150 },
        { x: 10150, y: -150 },
        { x: 10000, y: 0 },
        { x: 0, y: 0 },
      ],
    })
    expectLining(sides, 'gutter-hip', {
      edgeId: 'south',
      kind: 'back',
      from: { x: 0, y: 0 },
      to: { x: 10000, y: 0 },
      bottom: 2800,
      top: 3000,
    })
    expectLining(sides, 'gutter-hip', {
      edgeId: 'south',
      kind: 'front',
      from: { x: 10150, y: -150 },
      to: { x: -150, y: -150 },
      bottom: 2800,
      top: 2925,
    })
  })
})

describe('a box gutter where an eave has no fascia', () => {
  it('builds no trough on a roof with no overhang, and leaves its faces whole', () => {
    const roof = gutteredHipRoof({ overhang: 0 })

    const geometry = geometryOf(roof)

    expect(geometry.gutters).toEqual(NO_PARTS)
    expect(geometry.faces).toEqual(geometryOf(withoutGutter(roof)).faces)
  })

  it('builds no trough on an eave cut short, and keeps the troughs of the other eaves', () => {
    const geometry = geometryOf(gutteredShortEaveRoof())
    const { floors, sides, ends } = geometry.gutters

    expect(edgeIdsOf(geometry.fascias)).toEqual(['east', 'south', 'west'])
    expect(edgeIdsOf(floors)).toEqual(['east', 'south', 'west'])
    expect(edgeIdsOf(sides)).toEqual(['east', 'east', 'south', 'south', 'west', 'west'])
    expect(edgeIdsOf(ends)).toEqual(['east', 'west'])
    expectTroughFloor(floors, {
      edgeId: 'south',
      height: 2675,
      corners: [
        { x: -400, y: -400 },
        { x: 6400, y: -400 },
        { x: 6200, y: -200 },
        { x: -200, y: -200 },
      ],
    })
    expectLining(sides, 'gutter-short-eave', {
      edgeId: 'east',
      kind: 'front',
      from: { x: 6400, y: 2600 },
      to: { x: 6400, y: -400 },
      bottom: 2675,
      top: 2800,
    })
  })
})
