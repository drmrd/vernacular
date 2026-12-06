import fc from 'fast-check'
import type { Roof, RoofEdge, RoofEdgeKind } from '../model/roof'

const MIN_CORNERS = 3
const MAX_CORNERS = 8
const MIN_GAP_DEGREES = 25
const FULL_TURN_DEGREES = 360
const HALF_TURN_DEGREES = 180
const MIN_RADIUS_MM = 2000
const MAX_RADIUS_MM = 20000
const MAX_CENTER_OFFSET_MM = 50000
const MAX_OVERHANG_MM = 2000
const MIN_PLATE_HEIGHT_MM = 2000
const MAX_PLATE_HEIGHT_MM = 4000
const MIN_PITCH = 0.05
const MAX_PITCH = 5

const KINDS: readonly RoofEdgeKind[] = ['eave', 'gable', 'abutting']

function anglesFrom(startDegrees: number, weights: readonly number[]): number[] {
  const slack = FULL_TURN_DEGREES - MIN_GAP_DEGREES * weights.length
  const total = weights.reduce((sum, weight) => sum + weight, 0)
  let angle = startDegrees
  return weights.map((weight) => {
    const current = angle
    angle += MIN_GAP_DEGREES + (slack * weight) / total
    return (current * Math.PI) / HALF_TURN_DEGREES
  })
}

const outlineArbitrary: fc.Arbitrary<RoofEdge[]> = fc
  .integer({ min: MIN_CORNERS, max: MAX_CORNERS })
  .chain((count) =>
    fc.record({
      weights: fc.array(fc.double({ min: 0.01, max: 1, noNaN: true }), {
        minLength: count,
        maxLength: count,
      }),
      kinds: fc.array(fc.constantFrom(...KINDS), { minLength: count - 1, maxLength: count - 1 }),
      start: fc.double({ min: 0, max: FULL_TURN_DEGREES, noNaN: true }),
      radius: fc.double({ min: MIN_RADIUS_MM, max: MAX_RADIUS_MM, noNaN: true }),
      centerX: fc.double({ min: -MAX_CENTER_OFFSET_MM, max: MAX_CENTER_OFFSET_MM, noNaN: true }),
      centerY: fc.double({ min: -MAX_CENTER_OFFSET_MM, max: MAX_CENTER_OFFSET_MM, noNaN: true }),
    }),
  )
  .map(({ weights, kinds, start, radius, centerX, centerY }) =>
    anglesFrom(start, weights).map((angle, index) => ({
      id: `edge-${index}`,
      start: {
        x: centerX + radius * Math.cos(angle),
        y: centerY + radius * Math.sin(angle),
      },
      kind: index === 0 ? 'eave' : (kinds[index - 1] ?? 'eave'),
    })),
  )

/** Convex roofs with 3 to 8 edges, the first an eave, with whole-number overhangs. */
export const roofArbitrary: fc.Arbitrary<Roof> = fc
  .record({
    outline: outlineArbitrary,
    pitch: fc.double({ min: MIN_PITCH, max: MAX_PITCH, noNaN: true }),
    overhang: fc.integer({ min: 0, max: MAX_OVERHANG_MM }),
    rakeOverhang: fc.integer({ min: 0, max: MAX_OVERHANG_MM }),
    plateHeight: fc.integer({ min: MIN_PLATE_HEIGHT_MM, max: MAX_PLATE_HEIGHT_MM }),
  })
  .map((fields) => ({ id: 'roof-random', ...fields }))
