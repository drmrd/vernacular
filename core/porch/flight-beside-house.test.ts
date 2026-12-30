import { describe, expect, it } from 'vitest'
import { southBay, UPPER_FLOOR_ID } from '../bay/bay-house-test-support'
import { sampleBowBay } from '../bay/bay-test-support'
import type { PorchSteps } from '../model/porch'
import { createChimney } from '../model/factories'
import type { Project } from '../model/types'
import { settledFlight, solidMetByFlight } from './flight-beside-house'
import {
  BESIDE,
  block,
  boxBay,
  cheekWalls,
  contextOf,
  contextWith,
  flight,
  house,
  houseOverCellar,
  houseWithWing,
  IN_FRONT,
  porchOf,
  SIDE_STEPS,
  twoStories,
  upperBay,
  type PorchSides,
} from './flight-beside-house-test-support'
import type { HouseSolidKind } from './house-solids'

interface Arrangement {
  label: string
  project: Project
  sides?: PorchSides
  asked?: PorchSteps
  floorId?: string
  deckDrop?: number
}

function arranged({ project, sides = BESIDE, asked = SIDE_STEPS, floorId, deckDrop }: Arrangement) {
  const porch = porchOf(sides, [asked], deckDrop)
  return { porch, asked, context: contextOf(project, floorId) }
}

const STACK = createChimney({
  id: 'stack',
  position: { x: 2800, y: -380 },
  width: 610,
  depth: 610,
  baseFloorId: 'ground',
})

const STONE_BETWEEN_LEVEL_WALLS = flight('east', 1400, {
  material: 'stone',
  cheekWalls: cheekWalls('level', 300),
})

const FRONT_STEPS = flight('south', 3000)
const PAST_THE_WING: PorchSides = [0, 3000, -6000, -75]

describe('a flight of porch steps that runs into the house', () => {
  it.each<Arrangement & { place: number; kind: HouseSolidKind }>([
    { label: 'a canted bay', project: house([southBay()]), place: 1049.93, kind: 'bay' },
    { label: 'a box bay', project: house([boxBay()]), place: 950, kind: 'bay' },
    {
      label: 'a bow window',
      project: house([sampleBowBay({ side: 'negative' })]),
      place: 1179.4,
      kind: 'bay',
    },
    {
      label: 'a bay, from a low porch',
      project: house([southBay({ position: 3500 })], -500),
      place: 1109.93,
      kind: 'bay',
    },
    {
      label: 'a bay over a cellar',
      project: houseOverCellar([southBay()]),
      place: 1049.93,
      kind: 'bay',
    },
    {
      label: 'a bay, in stone between cheek walls',
      project: house([southBay()]),
      asked: STONE_BETWEEN_LEVEL_WALLS,
      place: 1049.93,
      kind: 'bay',
    },
    {
      label: 'a bay that comes through the front edge, as near on both sides',
      project: house([boxBay({ position: 4000, depth: 1500 })]),
      sides: IN_FRONT,
      asked: FRONT_STEPS,
      place: 1425,
      kind: 'bay',
    },
    {
      label: 'a wide deep bay in front of the steps',
      project: house([boxBay({ position: 4000, width: 3000, depth: 2600 })]),
      sides: IN_FRONT,
      asked: FRONT_STEPS,
      place: 825,
      kind: 'bay',
    },
    {
      label: 'a ground-floor bay, from an upper porch',
      project: twoStories([southBay({ position: 5000 })]),
      floorId: UPPER_FLOOR_ID,
      place: 800,
      kind: 'bay',
    },
    {
      label: 'a chimney stack',
      project: { ...house(), chimneys: [STACK] },
      place: 790,
      kind: 'chimney',
    },
    {
      label: 'the wall of a wing that the edge reaches past',
      project: houseWithWing(),
      sides: PAST_THE_WING,
      asked: flight('east', 5000),
      place: 1325,
      kind: 'wall',
    },
  ])('moves clear of $label', (arrangement) => {
    const { porch, asked, context } = arranged(arrangement)

    const settled = settledFlight(porch, asked, context)

    expect(settled.met?.kind).toBe(arrangement.kind)
    expect(settled.flight).toEqual({
      ...asked,
      position: expect.closeTo(arrangement.place, 2) as number,
    })
    expect(solidMetByFlight(porch, asked, context)?.kind).toBe(arrangement.kind)
    expect(solidMetByFlight(porch, settled.flight as PorchSteps, context)).toBeUndefined()
  })

  it.each<Arrangement & { kind: HouseSolidKind }>([
    {
      label: 'a deep bay beside a shallow porch',
      project: house([boxBay({ depth: 900 })]),
      sides: [0, 2000, -1575, -75],
      asked: flight('east', 900),
      kind: 'bay',
    },
    {
      label: 'the wall of a wing in front of the whole edge',
      project: houseWithWing(),
      sides: [0, 3000, -2075, -75],
      asked: flight('east', 1000),
      kind: 'wall',
    },
  ])('has no free place with $label', (arrangement) => {
    const { porch, asked, context } = arranged(arrangement)

    const settled = settledFlight(porch, asked, context)

    expect(settled.flight).toBeUndefined()
    expect(settled.met?.kind).toBe(arrangement.kind)
  })
})

describe('a flight of porch steps that shares no room with the house', () => {
  it.each<Arrangement>([
    { label: 'ends short of a bay', project: house([southBay({ position: 4600 })]) },
    { label: 'is too short to reach a bay', project: house([southBay()], -300) },
    {
      label: 'passes under a bay on brackets',
      project: house([southBay({ support: 'bracket' })]),
    },
    {
      label: 'passes under a bay on brackets from a low deck',
      project: house([southBay({ support: 'bracket' })]),
      deckDrop: 300,
    },
    {
      label: 'passes under a bay over a raised cellar',
      project: houseOverCellar([southBay()], -1700),
    },
    { label: 'passes under a bay of the upper floor', project: twoStories([], [upperBay()]) },
    {
      label: 'passes under an upper bay on brackets',
      project: twoStories([], [upperBay({ support: 'bracket' })]),
    },
    {
      label: 'comes down from an upper porch under an upper bay',
      project: twoStories([], [upperBay()]),
      floorId: UPPER_FLOOR_ID,
    },
    {
      label: 'runs from the front away from a bay',
      project: house([southBay()]),
      asked: flight('south', 1400),
    },
    { label: 'has no tread', project: house([southBay()], 0) },
  ])('stays where it is when it $label', (arrangement) => {
    const { porch, asked, context } = arranged(arrangement)

    const settled = settledFlight(porch, asked, context)

    expect(settled.flight).toBe(asked)
    expect(settled.met).toBeUndefined()
    expect(solidMetByFlight(porch, asked, context)).toBeUndefined()
  })

  it('stays where it is in a context that names no solids', () => {
    const context = contextOf(house([southBay()]))
    delete context.solids

    const settled = settledFlight(porchOf(BESIDE, [SIDE_STEPS]), SIDE_STEPS, context)

    expect(settled.flight).toBe(SIDE_STEPS)
    expect(settled.met).toBeUndefined()
  })
})

describe('a flight on an edge that the porch no longer has', () => {
  it('gets no place, with nothing named as being in the way', () => {
    const context = contextWith(block([2500, 3000, -700, -500]))

    const gone = flight('gone', 400)

    const settled = settledFlight(porchOf(BESIDE), gone, context)

    expect(settled).toStrictEqual({ flight: undefined })
    expect(solidMetByFlight(porchOf(BESIDE), gone, context)).toBeUndefined()
  })
})
