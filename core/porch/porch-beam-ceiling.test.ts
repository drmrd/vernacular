import { describe, expect, it } from 'vitest'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { Porch } from '../model/porch'
import type { Point } from '../model/types'
import { porchBeams, porchCeiling } from './porch-beam-ceiling'
import { porchLevels, type PorchContext } from './porch-levels'
import { SAMPLE_PORCH_CONTEXT, samplePorch } from './porch-samples-test-support'

const BEAM_WIDTH_MM = 150
const BEAM_BOTTOM_MM = 2500
const PLATE_MM = 2700
const LOW_WALL_HEIGHT_MM = 800
const LOW_BEAM_BOTTOM_MM = 600
const CLIPPING_PIER_HEIGHT_MM = 1200
const DECIMAL_PLACES = -Math.log10(LENGTH_TOLERANCE_MM)

const SAMPLE_OUTLINE: Point[] = [
  { x: 0, y: 0 },
  { x: 6000, y: 0 },
  { x: 6000, y: 2400 },
  { x: 0, y: 2400 },
]

function levelsOf(porch: Porch, context: PorchContext = SAMPLE_PORCH_CONTEXT) {
  return porchLevels(porch, context)
}

function withoutKey(porch: Porch, key: 'roof' | 'supports' | 'plateHeight'): Porch {
  const copy = { ...porch }
  delete copy[key]
  return copy
}

function expectPoint(actual: Point | undefined, expected: Point): void {
  expect(actual?.x).toBeCloseTo(expected.x, DECIMAL_PLACES)
  expect(actual?.y).toBeCloseTo(expected.y, DECIMAL_PLACES)
}

function beamOn(porch: Porch, edgeId: string) {
  const beam = porchBeams(porch, levelsOf(porch)).find((candidate) => candidate.edgeId === edgeId)
  if (!beam) throw new Error(`expected a beam on ${edgeId}`)
  return beam
}

describe('porchBeams', () => {
  it('runs a beam along each open edge between its end supports at the plate', () => {
    const porch = samplePorch()
    const beams = porchBeams(porch, levelsOf(porch))

    expect(beams.map((beam) => beam.edgeId)).toEqual(['south', 'east', 'west'])
    beams.forEach((beam) => {
      expect(beam.width).toBe(BEAM_WIDTH_MM)
      expect([beam.bottom, beam.top]).toEqual([BEAM_BOTTOM_MM, PLATE_MM])
    })
    const south = beamOn(porch, 'south')
    expectPoint(south.from, { x: 150, y: 150 })
    expectPoint(south.to, { x: 5850, y: 150 })
  })

  it('keeps the same beams when the porch has no roof', () => {
    const roofed = samplePorch()
    const porch = withoutKey(roofed, 'roof')

    expect(porchBeams(porch, levelsOf(porch))).toEqual(porchBeams(roofed, levelsOf(roofed)))
  })

  it('has no beam when the porch has no supports, with a roof or without one', () => {
    const withRoof = withoutKey(samplePorch(), 'supports')
    const withoutRoof = withoutKey(withRoof, 'roof')

    expect(porchBeams(withRoof, levelsOf(withRoof))).toEqual([])
    expect(porchBeams(withoutRoof, levelsOf(withoutRoof))).toEqual([])
  })

  it('runs the side beams to the wall end when the beam bears on a ledger', () => {
    const porch = samplePorch({ wallTie: 'ledger' })
    const east = beamOn(porch, 'east')
    const west = beamOn(porch, 'west')

    expectPoint(east.from, { x: 5850, y: 150 })
    expectPoint(east.to, { x: 5850, y: 2400 })
    expectPoint(west.from, { x: 150, y: 2400 })
    expectPoint(west.to, { x: 150, y: 150 })
  })

  it('stays at the plate where a lowered wall clips every pier and leaves no column', () => {
    const porch = withoutKey(samplePorch(), 'plateHeight')
    porch.supports = {
      shape: 'square',
      columnWidth: BEAM_WIDTH_MM,
      maximumSpacing: 2400,
      pierHeight: CLIPPING_PIER_HEIGHT_MM,
      pierWidth: 300,
    }
    const lowered: PorchContext = {
      ...SAMPLE_PORCH_CONTEXT,
      floor: { ...SAMPLE_PORCH_CONTEXT.floor, defaultCeilingHeight: LOW_WALL_HEIGHT_MM },
    }
    const beams = porchBeams(porch, levelsOf(porch, lowered))

    expect(beams).toHaveLength(3)
    beams.forEach((beam) =>
      expect([beam.bottom, beam.top]).toEqual([LOW_BEAM_BOTTOM_MM, LOW_WALL_HEIGHT_MM]),
    )
  })
})

describe('porchCeiling', () => {
  it('is the porch outline at the plate height', () => {
    const porch = samplePorch()
    const ceiling = porchCeiling(porch, levelsOf(porch))

    expect(ceiling?.height).toBe(PLATE_MM)
    expect(ceiling?.outline).toHaveLength(SAMPLE_OUTLINE.length)
    SAMPLE_OUTLINE.forEach((corner, index) => expectPoint(ceiling?.outline.at(index), corner))
  })

  it('stays under a roof that has no supports', () => {
    const porch = withoutKey(samplePorch(), 'supports')

    expect(porchCeiling(porch, levelsOf(porch))?.height).toBe(PLATE_MM)
  })

  it('is absent when the porch has no roof, an open frame, with or without supports', () => {
    const frame = withoutKey(samplePorch(), 'roof')
    const bare = withoutKey(frame, 'supports')

    expect(porchCeiling(frame, levelsOf(frame))).toBeUndefined()
    expect(porchCeiling(bare, levelsOf(bare))).toBeUndefined()
  })
})
