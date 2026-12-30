import { describe, expect, it } from 'vitest'
import {
  colorFromHex,
  exteriorRegionRef,
  outdoorFaceDrawList,
  solidTreatment,
  storyExteriorRef,
  surfaceKey,
  type GableWallNode,
  type OutdoorFace,
  type SurfaceEntryChange,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../../core'
import { withoutOwnFinish } from './without-own-finish'

const FLOOR_ID = 'g'
const SIDE = { wallId: 'south', side: 'right' } as const
const OTHER_SIDE = { wallId: 'north', side: 'left' } as const
const WHOLE: SurfaceRef = { kind: 'wall-face', ...SIDE }
const EXTERIOR = exteriorRegionRef(SIDE.wallId, SIDE.side)
const OWN = solidTreatment(colorFromHex('#8a3b2e'), 'satin')
const CLADDING = solidTreatment(colorFromHex('#2f5d50'), 'matte')
const OUTDOORS: OutdoorFace = { ...SIDE, fromMm: 0, toMm: 1000 }

const GABLE: SurfaceRef = { kind: 'gable-wall', roofId: 'main', edgeId: 'east', side: 'outside' }

/** A gable over this side of a wall, which draws after its own finish what an outdoor face would. */
function gableOver({ wallId, side }: Pick<OutdoorFace, 'wallId' | 'side'>): GableWallNode {
  const outsideFallbacks: readonly SurfaceRef[] = outdoorFaceDrawList(wallId, side, FLOOR_ID)
  return { outside: GABLE, outsideFallbacks } as GableWallNode
}

function story(
  entries: [SurfaceRef, SurfaceTreatment][],
  outdoorFaces: readonly OutdoorFace[] = [],
  gableWalls: readonly GableWallNode[] = [],
) {
  const paint = Object.fromEntries(
    entries.map(([surface, treatment]) => [surfaceKey(surface), treatment]),
  )
  return { paint, floorId: FLOOR_ID, outdoorFaces, gableWalls }
}

/** Each change as its key and what it stores, with null for a removal, in the order of the keys. */
function changesByKey(changes: readonly SurfaceEntryChange[]) {
  return changes
    .map(({ surface, treatment }) => [surfaceKey(surface), treatment ?? null] as const)
    .sort(([one], [other]) => one.localeCompare(other))
}

const REMOVAL = [surfaceKey(WHOLE), null]

describe('taking the own finish off a whole side', () => {
  it('removes the entry of a side with no outdoor face', () => {
    const changes = withoutOwnFinish([SIDE], story([[WHOLE, OWN]]))

    expect(changesByKey(changes)).toEqual([REMOVAL])
  })

  it('keeps the look of an outdoor face that draws it, as the cladding of the wall', () => {
    const changes = withoutOwnFinish([SIDE], story([[WHOLE, OWN]], [OUTDOORS]))

    expect(changesByKey(changes)).toEqual([REMOVAL, [surfaceKey(EXTERIOR), OWN]])
  })

  it('stores that look once for a side with two outdoor stretches', () => {
    const second = { ...SIDE, fromMm: 2000, toMm: 3000 }

    const changes = withoutOwnFinish([SIDE], story([[WHOLE, OWN]], [OUTDOORS, second]))

    expect(changes).toHaveLength(2)
  })

  it.each([
    ['its own cladding', EXTERIOR],
    ['the cladding of its story', storyExteriorRef(FLOOR_ID)],
  ])('only removes where the outdoor face draws %s', (_, cladding) => {
    const paint = story(
      [
        [WHOLE, OWN],
        [cladding, CLADDING],
      ],
      [OUTDOORS],
    )

    expect(changesByKey(withoutOwnFinish([SIDE], paint))).toEqual([REMOVAL])
  })

  it('only removes where the outdoor face is on the other side of the wall', () => {
    const behind: OutdoorFace = { ...OUTDOORS, side: 'left' }

    const changes = withoutOwnFinish([SIDE], story([[WHOLE, OWN]], [behind]))

    expect(changesByKey(changes)).toEqual([REMOVAL])
  })

  it('changes nothing for a side with no entry', () => {
    expect(withoutOwnFinish([SIDE], story([], [OUTDOORS]))).toEqual([])
  })

  it('takes each side by its own entry and its own outdoor face', () => {
    const otherWhole: SurfaceRef = { kind: 'wall-face', ...OTHER_SIDE }
    const paint = story(
      [
        [WHOLE, OWN],
        [otherWhole, CLADDING],
      ],
      [OUTDOORS],
    )

    const changes = withoutOwnFinish([SIDE, OTHER_SIDE], paint)

    expect(changesByKey(changes)).toEqual([
      [surfaceKey(otherWhole), null],
      REMOVAL,
      [surfaceKey(EXTERIOR), OWN],
    ])
  })
})

describe('taking the own finish off a side that a gable draws', () => {
  it('keeps the look of the gable, as the cladding of the wall with no outdoor face', () => {
    const changes = withoutOwnFinish([SIDE], story([[WHOLE, OWN]], [], [gableOver(SIDE)]))

    expect(changesByKey(changes)).toEqual([REMOVAL, [surfaceKey(EXTERIOR), OWN]])
  })

  it.each([
    ['its own finish', GABLE],
    ["its wall's cladding", EXTERIOR],
    ['the cladding of its story', storyExteriorRef(FLOOR_ID)],
  ])('only removes where the gable draws %s', (_, drawn) => {
    const paint = story(
      [
        [WHOLE, OWN],
        [drawn, CLADDING],
      ],
      [],
      [gableOver(SIDE)],
    )

    expect(changesByKey(withoutOwnFinish([SIDE], paint))).toEqual([REMOVAL])
  })

  it('keeps the look of a gable that is not the first one of the story', () => {
    const gables = [gableOver(OTHER_SIDE), gableOver(SIDE)]

    const changes = withoutOwnFinish([SIDE], story([[WHOLE, OWN]], [], gables))

    expect(changesByKey(changes)).toEqual([REMOVAL, [surfaceKey(EXTERIOR), OWN]])
  })

  it('keeps the look of an outdoor face under a gable that has its own finish', () => {
    const paint = story(
      [
        [WHOLE, OWN],
        [GABLE, CLADDING],
      ],
      [OUTDOORS],
      [gableOver(SIDE)],
    )

    const changes = withoutOwnFinish([SIDE], paint)

    expect(changesByKey(changes)).toEqual([REMOVAL, [surfaceKey(EXTERIOR), OWN]])
  })

  it('only removes where the gable stands over the other side of the wall', () => {
    const behind = gableOver({ ...SIDE, side: 'left' })

    const changes = withoutOwnFinish([SIDE], story([[WHOLE, OWN]], [], [behind]))

    expect(changesByKey(changes)).toEqual([REMOVAL])
  })
})
