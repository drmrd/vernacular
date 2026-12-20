import fc from 'fast-check'
import { distance } from '../geometry/point'
import type { Roof, RoofEdge, RoofEdgeKind } from '../model/roof'
import { acceptedRoof, checkedRoof } from './roof-rules'

/**
 * The roof property blocks run slowly under coverage on CI, and a slow runner can take twice as
 * long, so this limit leaves room for both. The 5 s default is too short.
 */
export const SLOW_PROPERTY_TIMEOUT_MS = 60_000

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

const MIN_BREAK_HEIGHT_MM = 100
const MAX_BREAK_HEIGHT_MM = 8000
const MIN_UPPER_PITCH_SHARE = 0.05
const MAX_UPPER_PITCH_SHARE = 0.95

const MIN_BEND_MM = 0.002
const MAX_BEND_MM = 10
const MIN_BENDS = 2
const MAX_BENDS = 4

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

const breakAboveArbitrary = fc.record({
  roof: roofArbitrary,
  height: fc.integer({ min: MIN_BREAK_HEIGHT_MM, max: MAX_BREAK_HEIGHT_MM }),
  upperPitchShare: fc.double({
    min: MIN_UPPER_PITCH_SHARE,
    max: MAX_UPPER_PITCH_SHARE,
    noNaN: true,
  }),
})

/**
 * Roofs like `roofArbitrary` with one break of a profile, at a height from 100 mm to 8 m, above a
 * pitch that is 5 to 95 percent of the roof pitch, so it is never a deck and never as steep as
 * the pitch below. Some breaks lie above the highest point of the roof, so no upper face appears.
 * Edges that are gables make gambrels, and edges that are eaves make mansards.
 */
export const twoPlaneRoofArbitrary: fc.Arbitrary<Roof> = breakAboveArbitrary
  .map(({ roof, height, upperPitchShare }) => ({
    ...roof,
    profile: { breaks: [{ height, pitchAbove: roof.pitch * upperPitchShare }] },
  }))
  .filter((roof) => acceptedRoof(roof) !== undefined)

/**
 * Roofs like `twoPlaneRoofArbitrary` whose break has a pitch above of 0, so a level deck lies over
 * every part of the roof that rises above the break. Some breaks lie above the highest point of
 * the roof, so no deck face appears.
 */
export const deckRoofArbitrary: fc.Arbitrary<Roof> = breakAboveArbitrary
  .map(({ roof, height }) => ({ ...roof, profile: { breaks: [{ height, pitchAbove: 0 }] } }))
  .filter((roof) => acceptedRoof(roof) !== undefined)

function isAccepted(roof: Roof): boolean {
  try {
    checkedRoof(roof)
    return true
  } catch {
    return false
  }
}

/** The roof with one eave edge cut in two by a corner `bendMm` outside the straight line. */
function withBentEave(roof: Roof, eavePick: number, bendMm: number): Roof {
  const eaves = roof.outline.flatMap((edge, index) => (edge.kind === 'eave' ? [index] : []))
  const at = eaves[eavePick % eaves.length] ?? 0
  const edge = roof.outline[at]
  const next = roof.outline[(at + 1) % roof.outline.length]
  if (edge === undefined || next === undefined) return roof
  const length = distance(edge.start, next.start)
  const middle = {
    x: (edge.start.x + next.start.x) / 2 + (bendMm * (next.start.y - edge.start.y)) / length,
    y: (edge.start.y + next.start.y) / 2 - (bendMm * (next.start.x - edge.start.x)) / length,
  }
  const taken = new Set(roof.outline.map(({ id }) => id))
  const id = taken.has(`${edge.id}-second`)
    ? `${edge.id}-second-${taken.size}`
    : `${edge.id}-second`
  const second: RoofEdge = { id, start: middle, kind: 'eave' }
  const outline = [...roof.outline.slice(0, at + 1), second, ...roof.outline.slice(at + 1)]
  return { ...roof, outline }
}

/**
 * Roofs like `roofArbitrary` where one eave is split by a corner 0.002 to 10 mm off the straight
 * line, so two eaves meet at a near-straight corner that `checkedRoof` still accepts.
 */
export const nearStraightEaveRoofArbitrary: fc.Arbitrary<Roof> = fc
  .record({
    roof: roofArbitrary,
    eavePick: fc.nat(),
    bendMm: fc.double({ min: MIN_BEND_MM, max: MAX_BEND_MM, noNaN: true }),
  })
  .map(({ roof, eavePick, bendMm }) => withBentEave(roof, eavePick, bendMm))
  .filter(isAccepted)

/**
 * Roofs like `nearStraightEaveRoofArbitrary` with two to four bends, each cutting an eave in two,
 * possibly one already cut, so several near-straight corners can land close together.
 */
export const multiBentEaveRoofArbitrary: fc.Arbitrary<Roof> = fc
  .record({
    roof: roofArbitrary,
    bends: fc.array(
      fc.record({
        eavePick: fc.nat(),
        bendMm: fc.double({ min: MIN_BEND_MM, max: MAX_BEND_MM, noNaN: true }),
      }),
      { minLength: MIN_BENDS, maxLength: MAX_BENDS },
    ),
  })
  .map(({ roof, bends }) =>
    bends.reduce((bent, { eavePick, bendMm }) => withBentEave(bent, eavePick, bendMm), roof),
  )
  .filter(isAccepted)
