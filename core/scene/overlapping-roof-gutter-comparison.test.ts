import { describe, expect, it } from 'vitest'
import type { Roof, RoofGutter } from '../model/roof'
import { roofOfCorners } from '../roof/joined-roof-samples-test-support'
import { sameOverlapping, type OverlappingBody } from './overlapping-roof-bodies'

const GUTTER: RoofGutter = { kind: 'box', width: 200, depth: 125, liner: 'terne' }

/** A rectangular roof, built anew on each call, with a copy of the gutter on its south eave. */
function roofWithSouthGutter(gutter: RoofGutter | undefined): Roof {
  const roof = roofOfCorners('roof-near', [
    { point: { x: 0, y: 0 }, kind: 'eave' },
    { point: { x: 6000, y: 0 }, kind: 'eave' },
    { point: { x: 6000, y: 4000 }, kind: 'eave' },
    { point: { x: 0, y: 4000 }, kind: 'eave' },
  ])
  if (gutter === undefined) return roof
  const outline = roof.outline.map((edge) =>
    edge.id === 'south' ? { ...edge, gutter: { ...gutter } } : edge,
  )
  return { ...roof, outline }
}

/** The one body a neighboring roof reads, placed the same way whatever its gutter. */
function overlapping(gutter: RoofGutter | undefined): OverlappingBody[] {
  return [{ roof: roofWithSouthGutter(gutter), precedes: true, elevation: 0, plateHeight: 3000 }]
}

const DIFFERENCES: ReadonlyArray<
  readonly [string, RoofGutter | undefined, RoofGutter | undefined]
> = [
  ['is wider', GUTTER, { ...GUTTER, width: 250 }],
  ['is deeper', GUTTER, { ...GUTTER, depth: 150 }],
  ['has another liner', GUTTER, { ...GUTTER, liner: 'copper' }],
  ['is added', undefined, GUTTER],
  ['is taken away', GUTTER, undefined],
]

describe('reusing a roof node joined to a neighbor with a box gutter', () => {
  it.each(DIFFERENCES)(
    'does not take the neighbor for the same when the gutter of one edge %s',
    (_difference, before, after) => {
      expect(sameOverlapping(overlapping(before), overlapping(after))).toBe(false)
    },
  )

  it('takes the neighbor for the same when an equal gutter is in new objects', () => {
    expect(sameOverlapping(overlapping(GUTTER), overlapping(GUTTER))).toBe(true)
  })
})
