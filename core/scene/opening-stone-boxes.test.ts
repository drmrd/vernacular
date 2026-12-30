import { describe, it } from 'vitest'
import {
  LINTEL,
  PLAIN,
  SILL,
  SILL_ONLY,
  beside,
  between,
  neighbor,
  expectStonesOfCase,
  type Case,
} from './opening-stone-boxes-test-support'

const ON_THE_WALL_FACE: readonly Case[] = [
  { name: 'on the right side of the wall', ...PLAIN },
  {
    name: 'on the left side of the wall',
    site: { side: 'left' },
    sill: { ...SILL, across: [50, 90] },
    lintel: { ...LINTEL, across: [50, 70] },
  },
  {
    name: 'on a wall 300 thick',
    opening: { hostThickness: 300 },
    sill: { ...SILL, across: [-190, -150] },
    lintel: { ...LINTEL, across: [-170, -150] },
  },
  {
    name: 'under and over a door',
    opening: { sillHeight: 0, height: 2032 },
    sill: { ...SILL, up: [-135, 0] },
    lintel: { ...LINTEL, up: [2032, 2235] },
  },
  {
    name: 'with a sill of its own three sizes and no lintel',
    choice: { sill: { height: 150, projection: 45, extension: 0 } },
    sill: { along: [-500, 500], up: [750, 900], across: [-95, -50] },
  },
  { name: 'with a sill only', choice: SILL_ONLY, sill: SILL },
  { name: 'with no stone part', choice: {} },
]

const AT_THE_ENDS_OF_THE_FACE: readonly Case[] = [
  {
    name: 'a face that ends inside both extensions',
    site: { reach: { min: -520, max: 3000 } },
    ...between([-520, 550], [-520, 600]),
  },
  {
    name: 'a face that ends at the jamb',
    site: { reach: { min: -3000, max: 500 } },
    ...between([-550, 500], [-600, 500]),
  },
  {
    name: 'a face that ends before the sill begins',
    site: { reach: { min: -3000, max: -570 } },
    lintel: { ...LINTEL, along: [-600, -570] },
  },
]

const UNDER_OR_OVER_ANOTHER_OPENING: readonly Case[] = [
  {
    name: 'a transom in the band of the lintel',
    site: beside(neighbor(0, { sillHeight: 2150, height: 250 })),
    sill: SILL,
  },
  {
    name: 'an opening above that covers only part of the width',
    site: beside(neighbor(700, { sillHeight: 2150, height: 250 })),
    sill: SILL,
  },
  {
    name: 'an opening below, in the band of the sill',
    site: beside(neighbor(400, { width: 400, sillHeight: 500, height: 300 })),
    lintel: LINTEL,
  },
  {
    name: 'an opening below that ends where the band of the sill begins',
    site: beside(neighbor(400, { width: 400, sillHeight: 500, height: 265 })),
    ...PLAIN,
  },
]

const UNDER_THE_WALL_TOP: readonly Case[] = [
  {
    name: 'a wall top that cuts the lintel',
    site: { topMm: 2250 },
    sill: SILL,
    lintel: { ...LINTEL, up: [2100, 2250] },
  },
  {
    name: 'a wall top that leaves half of the lintel',
    site: { topMm: 2201.5 },
    sill: SILL,
    lintel: { ...LINTEL, up: [2100, 2201.5] },
  },
  { name: 'a wall top that leaves less than half', site: { topMm: 2200 }, sill: SILL },
  { name: 'a wall top at the head', site: { topMm: 2100 }, sill: SILL },
]

describe.each([
  ['on the face of the wall', ON_THE_WALL_FACE],
  ['at the ends of the outdoor face', AT_THE_ENDS_OF_THE_FACE],
  ['under or over another opening', UNDER_OR_OVER_ANOTHER_OPENING],
  ['under the top of the wall', UNDER_THE_WALL_TOP],
])('the stones of an opening %s', (_group, cases) => {
  it.each(cases)('are shaped for $name', expectStonesOfCase)
})
