import { describe, expect, it } from 'vitest'
import * as core from '../index'
import type { Porch } from '../model/porch'
import type { RoofEdge, RoofGutter } from '../model/roof'
import { porchGutterSides, porchWithGutters } from './porch-gutters'
import {
  PORCH_GUTTER,
  withPorchGutters,
  withStoredValues,
} from './porch-gutter-samples-test-support'
import { entryBayPorch, entryBayWithoutRoof } from './porch-inside-corner-samples-test-support'
import { clockwiseForm, porchWithoutRoof, samplePorch } from './porch-samples-test-support'

const OTHER_GUTTER: RoofGutter = { kind: 'box', width: 200, depth: 125, liner: 'copper' }
const FRONT_WEST = 'front-west'
const FRONT_EAST = 'front-east'
const BAY_FRONT = 'bay-front'
const ENTRY_BAY_SIDES = ['front-west', 'bay-west', 'bay-front', 'bay-east', 'east-end', 'west-end']

function idsOf(edges: readonly { id: string }[]): string[] {
  return edges.map((edge) => edge.id)
}

function eaveOver(porch: Porch, edgeId: string, gutter?: RoofGutter): RoofEdge {
  const edge = porch.outline.find((candidate) => candidate.id === edgeId)
  if (edge === undefined) throw new Error(`The porch has no edge ${edgeId}`)
  const eave: RoofEdge = { id: edgeId, start: edge.start, kind: 'eave' }
  return gutter === undefined ? eave : { ...eave, gutter }
}

/** The edges that the write returned as new objects. */
function changedEdgesOf(before: Porch, after: Porch): string[] {
  return idsOf(after.outline.filter((edge, index) => edge !== before.outline[index]))
}

function guttersOf(porch: Porch): Record<string, RoofGutter> {
  return Object.fromEntries(
    porch.outline.flatMap((edge) => ('gutter' in edge ? [[edge.id, edge.gutter]] : [])),
  )
}

describe('the eave sides of a porch roof that can have a gutter', () => {
  it('are exported from the core entry point with the write of their gutters', () => {
    expect(core.porchGutterSides).toBe(porchGutterSides)
    expect(core.porchWithGutters).toBe(porchWithGutters)
  })

  it('are one eave for each open side, each with the gutter it stores or with none', () => {
    const porch = withPorchGutters(samplePorch(), { south: PORCH_GUTTER, east: OTHER_GUTTER })

    expect(porchGutterSides(porch)).toStrictEqual([
      eaveOver(porch, 'south', PORCH_GUTTER),
      eaveOver(porch, 'east', OTHER_GUTTER),
      eaveOver(porch, 'west'),
    ])
  })

  it('leave out a gable side', () => {
    const porch = withStoredValues(samplePorch(), ['east'], { roofEdge: 'gable' })

    expect(idsOf(porchGutterSides(porch))).toEqual(['south', 'west'])
  })

  it('leave out an attached edge that stores the roof edge kind of an eave', () => {
    const porch = withStoredValues(samplePorch(), ['north'], { roofEdge: 'eave' })

    expect(idsOf(porchGutterSides(porch))).toEqual(['south', 'east', 'west'])
  })

  it('name a side of two edges under one slope by its first edge only', () => {
    expect(idsOf(porchGutterSides(entryBayPorch()))).toEqual(ENTRY_BAY_SIDES)
  })

  it('take the gutter of the first edge of a side whose edges store different gutters', () => {
    const porch = withPorchGutters(entryBayPorch(), {
      [FRONT_WEST]: PORCH_GUTTER,
      [FRONT_EAST]: OTHER_GUTTER,
    })

    const front = porchGutterSides(porch).filter(({ id }) => id.startsWith('front-'))

    expect(front).toStrictEqual([eaveOver(porch, FRONT_WEST, PORCH_GUTTER)])
  })

  it.each([
    { label: 'the sample porch', porch: samplePorch() },
    { label: 'a porch with a bay', porch: entryBayPorch() },
  ])('are the same for $label stored clockwise', ({ porch }) => {
    expect(porchGutterSides(clockwiseForm(porch))).toStrictEqual(porchGutterSides(porch))
  })

  it.each([
    { label: 'the sample porch', withRoof: samplePorch(), withoutRoof: porchWithoutRoof() },
    { label: 'a porch with a bay', withRoof: entryBayPorch(), withoutRoof: entryBayWithoutRoof() },
  ])('are the same while the roof of $label is off', ({ withRoof, withoutRoof }) => {
    expect(porchGutterSides(withoutRoof)).toStrictEqual(porchGutterSides(withRoof))
  })
})

describe('the porch with the gutters of named sides', () => {
  it('writes each gutter to every edge of its side and returns the other edges as they were', () => {
    const porch = entryBayPorch()

    const written = porchWithGutters(porch, {
      [FRONT_WEST]: PORCH_GUTTER,
      [BAY_FRONT]: OTHER_GUTTER,
    })

    expect(guttersOf(written)).toStrictEqual({
      [FRONT_WEST]: PORCH_GUTTER,
      [BAY_FRONT]: OTHER_GUTTER,
      [FRONT_EAST]: PORCH_GUTTER,
    })
    expect(changedEdgesOf(porch, written)).toEqual(['front-west', 'bay-front', 'front-east'])
  })

  it('takes the gutter off every edge of a side given null', () => {
    const porch = withPorchGutters(entryBayPorch(), {
      [FRONT_WEST]: PORCH_GUTTER,
      [FRONT_EAST]: PORCH_GUTTER,
      [BAY_FRONT]: PORCH_GUTTER,
    })

    const written = porchWithGutters(porch, { [FRONT_WEST]: null })

    expect(guttersOf(written)).toStrictEqual({ [BAY_FRONT]: PORCH_GUTTER })
    expect(changedEdgesOf(porch, written)).toEqual(['front-west', 'front-east'])
  })

  it('writes to every edge of a side while the roof is off', () => {
    const written = porchWithGutters(entryBayWithoutRoof(), { [FRONT_WEST]: PORCH_GUTTER })

    expect(guttersOf(written)).toStrictEqual({
      [FRONT_WEST]: PORCH_GUTTER,
      [FRONT_EAST]: PORCH_GUTTER,
    })
  })
})
