import { describe, expect, it } from 'vitest'
import {
  builtinBrickSizes,
  builtinSurfacePatterns,
  colorFromHex,
  DEFAULT_BRICK_SIZE,
  drawnMotif,
  getEntry,
  inBrickSize,
  laidBrickOf,
  namedBrickSizeOf,
  patternInColor,
  rasterPattern,
  solidTreatment,
  tiledImageTreatment,
  treatmentForPattern,
  treatmentInPattern,
} from '../index'
import type { BrickSize, NamedBrickSize, PatternFinish, SurfaceTreatment } from '../index'

const BRICK_RED = colorFromHex('#9c4a35')
const LIME_MORTAR = colorFromHex('#d8d2c4')
const OWN_COLORS = [colorFromHex('#5b3327'), colorFromHex('#1f1d1b')]
const MODULAR_COURSE_MM = 67.7

const BOND_IDS = [
  'brick-running-bond',
  'brick-one-third-running-bond',
  'brick-common-bond',
  'brick-english-bond',
  'brick-flemish-bond',
  'brick-stack-bond',
]
const NOT_BONDS = ['clapboard', 'coursed-stone', 'slate', 'plank']
const SIZE_IDS = Object.keys(builtinBrickSizes.entries)

function patternOf(id: string) {
  return getEntry(builtinSurfacePatterns, id)!
}

function sizeOf(id: string): NamedBrickSize {
  return getEntry(builtinBrickSizes, id)!
}

function finish(patternId: string, scale: number, brick?: BrickSize): PatternFinish {
  const colors = [BRICK_RED, LIME_MORTAR]
  return { kind: 'pattern', patternId, scale, colors, ...(brick && { brick }) }
}

function inSize(patternId: string, sizeId: string): PatternFinish {
  const { courseHeight, brick } = sizeOf(sizeId)
  return finish(patternId, courseHeight, brick)
}

describe('treatmentForPattern', () => {
  it.each(BOND_IDS)('lays %s in the modular brick, in courses of 67.7 mm', (patternId) => {
    const { colors } = patternOf(patternId)

    expect(treatmentForPattern(patternOf(patternId))).toStrictEqual({
      kind: 'pattern',
      patternId,
      scale: MODULAR_COURSE_MM,
      colors,
      brick: DEFAULT_BRICK_SIZE.brick,
    })
  })

  it.each(NOT_BONDS)('stores no brick with %s', (patternId) => {
    expect(treatmentForPattern(patternOf(patternId))).not.toHaveProperty('brick')
  })
})

describe('laidBrickOf', () => {
  const roman = sizeOf('roman-1889').brick

  it('gives the stored brick, in courses of the scale', () => {
    const laid = laidBrickOf(finish('brick-common-bond', 81, roman))

    expect(laid).toEqual({ brick: roman, courseHeight: 81 })
  })

  it('gives the default brick for a bond that stores none, in courses of the scale', () => {
    const laid = laidBrickOf(finish('brick-common-bond', 81))

    expect(laid).toEqual({ brick: DEFAULT_BRICK_SIZE.brick, courseHeight: 81 })
  })

  describe.each(['length', 'width', 'joint'] as const)('with a stored %s', (side) => {
    it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])('of %s mm', (mm) => {
      const laid = laidBrickOf(finish('brick-common-bond', 81, { ...roman, [side]: mm }))

      expect(laid).toEqual({ brick: DEFAULT_BRICK_SIZE.brick, courseHeight: 81 })
    })
  })

  it.each(['coursed-stone', 'no-such-pattern'])(
    'gives nothing for %s, which is no bond, also with a brick',
    (patternId) => {
      expect(laidBrickOf(finish(patternId, MODULAR_COURSE_MM, roman))).toBeUndefined()
    },
  )
})

describe('namedBrickSizeOf', () => {
  it.each(SIZE_IDS)('finds %s from its own numbers', (sizeId) => {
    expect(namedBrickSizeOf(inSize('brick-running-bond', sizeId))).toEqual(sizeOf(sizeId))
  })

  it.each([
    ['us-common-1889 from its exact inches', 'us-common-1889', 209.55, 6.35, 63.5],
    ['us-face-1900 from its inches to two decimals', 'us-face-1900', 212.85, 4.83, 65.02],
  ])('finds %s', (_name, sizeId, ...lengths) => {
    const [length, joint, course] = lengths
    const brick = { length, width: sizeOf(sizeId).brick.width, joint }

    expect(namedBrickSizeOf(finish('brick-flemish-bond', course, brick))?.id).toBe(sizeId)
  })

  it('takes no notice of the width', () => {
    const narrow = { ...DEFAULT_BRICK_SIZE.brick, width: 50 }

    expect(namedBrickSizeOf(finish('brick-running-bond', MODULAR_COURSE_MM, narrow))?.id).toBe(
      'modular',
    )
  })

  it('takes a bond with no brick at the default course for the default size', () => {
    expect(namedBrickSizeOf(finish('brick-running-bond', MODULAR_COURSE_MM))?.id).toBe('modular')
  })

  describe.each([1, -1, 0.3])('for numbers %s mm off a listed size', (off) => {
    it.each(['length', 'joint'] as const)('gives nothing for such a %s', (side) => {
      const { brick } = DEFAULT_BRICK_SIZE
      const typed = { ...brick, [side]: brick[side] + off }

      expect(
        namedBrickSizeOf(finish('brick-running-bond', MODULAR_COURSE_MM, typed)),
      ).toBeUndefined()
    })

    it('gives nothing for such a course', () => {
      const typed = finish('brick-running-bond', MODULAR_COURSE_MM + off, DEFAULT_BRICK_SIZE.brick)

      expect(namedBrickSizeOf(typed)).toBeUndefined()
    })
  })

  it('gives nothing for a pattern that is no bond', () => {
    expect(
      namedBrickSizeOf(finish('coursed-stone', MODULAR_COURSE_MM, DEFAULT_BRICK_SIZE.brick)),
    ).toBeUndefined()
  })
})

describe.each(['brick-running-bond', 'brick-one-third-running-bond'])('inBrickSize on %s', (id) => {
  it.each(SIZE_IDS)('changes the brick and the course to %s and nothing else', (sizeId) => {
    const before: PatternFinish = { ...inSize(id, 'roman-1889'), colors: OWN_COLORS }
    const given = structuredClone(before)
    const { brick, courseHeight } = sizeOf(sizeId)

    const after = inBrickSize(before, sizeOf(sizeId))

    expect(after).toStrictEqual({ ...given, scale: courseHeight, brick })
    expect(before).toStrictEqual(given)
  })
})

describe('treatmentInPattern', () => {
  function chosen(patternId: string, present: SurfaceTreatment | undefined) {
    return treatmentInPattern(patternOf(patternId), present)
  }

  it('changes only the id from one bond to another', () => {
    const present = { ...inSize('brick-flemish-bond', 'roman-1889'), colors: OWN_COLORS }

    expect(chosen('brick-common-bond', present)).toStrictEqual({
      ...present,
      patternId: 'brick-common-bond',
    })
  })

  it('keeps a long brick from running bond to one-third running bond and back', () => {
    const present = inSize('brick-running-bond', 'norman')

    const third = chosen('brick-one-third-running-bond', present)

    expect(third).toStrictEqual({ ...present, patternId: 'brick-one-third-running-bond' })
    expect(chosen('brick-running-bond', third)).toStrictEqual(present)
  })

  it('lays a bond with no brick as before in the new bond', () => {
    const present = { ...finish('brick-flemish-bond', 81), colors: OWN_COLORS }

    const after = chosen('brick-common-bond', present) as PatternFinish

    expect(after).toMatchObject({ patternId: 'brick-common-bond', colors: OWN_COLORS })
    expect(laidBrickOf(after)).toEqual({ brick: DEFAULT_BRICK_SIZE.brick, courseHeight: 81 })
  })

  it.each([
    ['slate', finish('slate', 200)],
    ['a slate that holds a brick', finish('slate', 200, DEFAULT_BRICK_SIZE.brick)],
    ['a solid color', solidTreatment(BRICK_RED, 'matte')],
    [
      'an image',
      tiledImageTreatment({ scope: 'project', contentHash: 'deadbeef' }, { tint: BRICK_RED }),
    ],
    ['nothing', undefined],
  ])('starts a bond anew over %s', (_name, present) => {
    expect(chosen('brick-english-bond', present)).toStrictEqual(
      treatmentForPattern(patternOf('brick-english-bond')),
    )
  })

  it('drops the brick from a bond to stucco', () => {
    const after = chosen('stucco', inSize('brick-flemish-bond', 'norman'))

    expect(after).toStrictEqual(treatmentForPattern(patternOf('stucco')))
    expect(after).not.toHaveProperty('brick')
  })
})

describe('drawnMotif', () => {
  it('draws a bond at its stored size', () => {
    const flemish = patternOf('brick-flemish-bond')

    const drawn = drawnMotif(flemish, inSize('brick-flemish-bond', 'norman'))

    expect(drawn).toMatchObject({
      kind: 'bond',
      stretcherModule: expect.closeTo(304.8, 5),
      headersPerStretcher: 3,
      courseHeight: MODULAR_COURSE_MM,
      jointWidth: 9.5,
      courses: flemish.motif.kind === 'bond' ? flemish.motif.courses : [],
    })
  })

  it('gives the motif of the entry for a slate', () => {
    const slate = patternOf('slate')

    expect(drawnMotif(slate, finish('slate', 250))).toBe(slate.motif)
  })
})

describe.each([0, -5, Number.NaN, Number.POSITIVE_INFINITY])('a course of %s mm', (mm) => {
  it('is drawn as a default course of the stored brick', () => {
    const present = { ...inSize('brick-flemish-bond', 'norman'), scale: mm }

    const drawn = drawnMotif(patternOf('brick-flemish-bond'), present)

    expect(drawn).toMatchObject({
      courseHeight: DEFAULT_BRICK_SIZE.courseHeight,
      stretcherModule: expect.closeTo(304.8, 5),
    })
    expect(() => rasterPattern(drawn, present.colors)).not.toThrow()
  })

  it('stays the course of the laid brick, which no listed size has', () => {
    const present = finish('brick-running-bond', mm, DEFAULT_BRICK_SIZE.brick)

    expect(laidBrickOf(present)?.courseHeight).toBe(mm)
    expect(namedBrickSizeOf(present)).toBeUndefined()
  })
})

describe('patternInColor on a bond', () => {
  it('keeps the brick', () => {
    const present = inSize('brick-flemish-bond', 'roman-1889')
    const chosenColor = colorFromHex('#3b6f9d', 'Harbor')

    expect(patternInColor(present, chosenColor)).toStrictEqual({
      ...present,
      colors: [chosenColor, LIME_MORTAR],
    })
  })
})
