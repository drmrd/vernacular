import { describe, expect, it } from 'vitest'
import { openingStoneChoice, openingTakesLintel, stoneSizesFor } from '../index'
import type { OpeningStoneChoice, StoneSize } from '../index'
import type { SillOrLintelSetting } from '../model/opening-sill-and-lintel'
import type { SillOrLintelPart } from '../registries/sills-and-lintels'
import { builtinElementTypes } from '../registries/element-types'

function registrySize(part: SillOrLintelPart): StoneSize {
  const { height, projection, extension } = stoneSizesFor(part)
  return { height, projection, extension }
}

const SILL = registrySize('sill')
const LINTEL = registrySize('lintel')

const WINDOW = 'double-hung-window'
const DOOR = 'single-swing-door'
const CASED_OPENING = 'cased-opening'
const UNKNOWN_TYPE = 'a-type-of-a-later-version'
const CURVED_TYPES = ['arched-window', 'lancet-window', 'round-top-window']

const NONE: SillOrLintelSetting = { kind: 'none' }
const STONE: SillOrLintelSetting = { kind: 'stone' }
const TALL_SILL: SillOrLintelSetting = { kind: 'stone', height: 150 }
const OWN_LINTEL = { height: 250, projection: 30, extension: 0 }

interface Asked {
  type: string
  sill?: SillOrLintelSetting
  lintel?: SillOrLintelSetting
  masonry: boolean
}

type Case = readonly [string, Asked, OpeningStoneChoice]

function inMasonry(type: string, stored: Partial<Asked> = {}): Asked {
  return { type, masonry: true, ...stored }
}

function notInMasonry(type: string, stored: Partial<Asked> = {}): Asked {
  return { type, masonry: false, ...stored }
}

const BY_DEFAULT: readonly Case[] = [
  ['a window in masonry', inMasonry(WINDOW), { sill: SILL, lintel: LINTEL }],
  ['a window in another cladding', notInMasonry(WINDOW), {}],
  ['a door in masonry', inMasonry(DOOR), { lintel: LINTEL }],
  ['a cased opening in masonry', inMasonry(CASED_OPENING), { lintel: LINTEL }],
  ['a type the registry does not know', inMasonry(UNKNOWN_TYPE), { sill: SILL, lintel: LINTEL }],
]

const FROM_THE_SETTING: readonly Case[] = [
  ['a window with no sill, in masonry', inMasonry(WINDOW, { sill: NONE }), { lintel: LINTEL }],
  ['a window with no lintel, in masonry', inMasonry(WINDOW, { lintel: NONE }), { sill: SILL }],
  ['a stone sill outside masonry', notInMasonry(WINDOW, { sill: STONE }), { sill: SILL }],
  ['a stone lintel outside masonry', notInMasonry(WINDOW, { lintel: STONE }), { lintel: LINTEL }],
  [
    'a stone sill of its own height',
    notInMasonry(WINDOW, { sill: TALL_SILL }),
    { sill: { ...SILL, height: 150 } },
  ],
  [
    'a stone lintel of its own three sizes',
    inMasonry(WINDOW, { lintel: { kind: 'stone', ...OWN_LINTEL } }),
    { sill: SILL, lintel: OWN_LINTEL },
  ],
  ['a door with a stone sill', notInMasonry(DOOR, { sill: STONE }), { sill: SILL }],
]

const UNDER_A_CURVED_HEAD: readonly Case[] = [
  ...CURVED_TYPES.map((type): Case => [`${type} in masonry`, inMasonry(type), { sill: SILL }]),
  [
    'an arched window with a stored stone lintel',
    inMasonry('arched-window', { lintel: STONE }),
    { sill: SILL },
  ],
]

describe.each([
  ['with nothing stored', BY_DEFAULT],
  ['with a stored setting', FROM_THE_SETTING],
  ['under a curved head', UNDER_A_CURVED_HEAD],
])('the stone parts of an opening %s', (_group, cases) => {
  it.each(cases)('are decided for %s', (_name, { masonry, ...opening }, expected) => {
    expect(openingStoneChoice(opening, masonry)).toStrictEqual(expected)
  })
})

describe('the openings that take a lintel', () => {
  it.each([WINDOW, DOOR, CASED_OPENING, UNKNOWN_TYPE])('include %s', (type) => {
    expect(openingTakesLintel(type)).toBe(true)
  })

  it('leave out exactly the built-in types with a curved head', () => {
    const refused = Object.values(builtinElementTypes.entries)
      .filter((type) => type.category === 'opening' && !openingTakesLintel(type.id))
      .map((type) => type.id)

    expect(refused.sort()).toEqual(CURVED_TYPES)
  })
})
