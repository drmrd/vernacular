import { describe, expect, it } from 'vitest'
import { houseFloor, houseWall, houseWalls, southBay } from '../../core/bay/bay-house-test-support'
import { exteriorRegionRef, facetWallId, type SurfaceRef } from '../../core'
import {
  ACCENT_HEX,
  FINISHES,
  HALF_WALL_MM,
  markedAt,
  markedPlanOf,
  storyCladding,
  stripsIn,
  withWalls,
} from './cladding-on-the-plan-test-support'
import { recordingContext, sampleWall } from './draw-plan-test-fixtures'
import { drawSurfacePaint } from './draw-surface-paint'
import {
  boxesAlongX,
  cornersOf,
  fillsOf,
  ring,
  sorted,
  stripWallsOf,
  strokesOf,
} from './face-strip-test-support'
import { DEFAULT_PLAN_SCALE } from './viewport'

const SCALES = [0.02, 0.08, 0.5]
// How far from a face the finish, the mark of the active surface, and the highlight mark reach.
const FINISH_PX = 4.25
const ACTIVE_PX = 6.25
const HIGHLIGHT_PX = 7.25

/** A distance from the center line of a house wall: its face, and then pixels on the screen. */
const out = (px: number, scale = DEFAULT_PLAN_SCALE): number => HALF_WALL_MM + px / scale

/** The ring along the south wall between two such distances, mitered at both corners. */
const southRing = (near: number, far: number) =>
  ring([-near, -near], [8000 + near, -near], [8000 + far, -far], [-far, -far])

/** The middle of the light mark at the middle of each wall of the house, which both marks cover. */
const MARK_MID = out((FINISH_PX + ACTIVE_PX) / 2)
const MARK_PLACES = {
  south: { x: 4000, y: -MARK_MID },
  east: { x: 8000 + MARK_MID, y: 3000 },
  north: { x: 4000, y: 6000 + MARK_MID },
  west: { x: -MARK_MID, y: 3000 },
}

const SOUTH_REGION = exteriorRegionRef('south', 'right')
const SOUTH_SIDE: SurfaceRef = { kind: 'wall-face', wallId: 'south', side: 'right' }
const GROUND_STORY: SurfaceRef = { kind: 'story-exterior', floorId: 'ground' }
const CLAD = [storyCladding(FINISHES.stucco)]

describe('the brass mark of an active face on the plan', () => {
  it.each(SCALES)('lies past the finish, which keeps its width, at %f px per mm', (scale) => {
    const plan = markedPlanOf(houseFloor(), { entries: CLAD, active: SOUTH_REGION, scale })

    expect(sorted(fillsOf(plan, ACCENT_HEX, { scale }))).toEqual(
      sorted([southRing(out(FINISH_PX, scale), out(ACTIVE_PX, scale))]),
    )
    expect(sorted(stripsIn(plan, FINISHES.stucco, { scale }))).toContainEqual(
      cornersOf(southRing(HALF_WALL_MM, out(FINISH_PX, scale))),
    )
  })

  it('stands at the same distance from a face with no finish', () => {
    const plan = markedPlanOf(houseFloor(), { active: SOUTH_REGION })

    expect(sorted(fillsOf(plan, ACCENT_HEX, { scale: DEFAULT_PLAN_SCALE }))).toEqual(
      sorted([southRing(out(FINISH_PX), out(ACTIVE_PX))]),
    )
  })

  it('draws no line along the center of the wall of an exterior region', () => {
    const plan = markedPlanOf(houseFloor(), { entries: CLAD, active: SOUTH_REGION })

    expect(strokesOf(plan, ACCENT_HEX, { scale: DEFAULT_PLAN_SCALE })).toEqual([])
  })

  it('stays the center line alone for an active whole side', () => {
    const plan = markedPlanOf(houseFloor(), { entries: CLAD, active: SOUTH_SIDE })

    expect(fillsOf(plan, ACCENT_HEX, { scale: DEFAULT_PLAN_SCALE })).toEqual([])
    expect(plan.strokes.filter(({ style }) => style === ACCENT_HEX)).toEqual([
      { style: ACCENT_HEX, width: 2 },
    ])
  })

  it('runs along every outdoor face of the story for an active story', () => {
    const garden = houseWall('garden', { x: 1000, y: 9000 }, { x: 5000, y: 9000 })
    const partition = houseWall('partition', { x: 3000, y: 0 }, { x: 3000, y: 6000 })

    const plan = markedPlanOf(withWalls(garden, partition), { active: GROUND_STORY })

    const places = {
      ...MARK_PLACES,
      gardenSouth: { x: 3000, y: 9000 - MARK_MID },
      gardenNorth: { x: 3000, y: 9000 + MARK_MID },
      besideThePartition: { x: 3000 + MARK_MID, y: 4000 },
      inTheRoom: { x: 6000, y: MARK_MID },
    }
    expect(markedAt(plan, places)).toEqual([
      'south',
      'east',
      'north',
      'west',
      'gardenSouth',
      'gardenNorth',
    ])
    expect(strokesOf(plan, ACCENT_HEX, { scale: DEFAULT_PLAN_SCALE })).toEqual([])
  })

  it('marks one facet of a bay for the region of that facet', () => {
    const bay = southBay({ facets: [{}, {}, {}] })
    const front = exteriorRegionRef(facetWallId(bay.id, 1), 'right')
    const slant = MARK_MID * Math.SQRT1_2

    const plan = markedPlanOf(houseFloor([bay]), { active: front })

    const places = {
      west: { x: 3100 - slant, y: -300 - slant },
      front: { x: 4000, y: -600 - MARK_MID },
      east: { x: 4900 + slant, y: -300 - slant },
      wallWestOfTheBay: { x: 1000, y: -MARK_MID },
      wallEastOfTheBay: { x: 7000, y: -MARK_MID },
    }
    expect(markedAt(plan, places)).toEqual(['front'])
  })

  it('stops at the jambs of an opening', () => {
    const recorder = recordingContext()
    const viewport = { scale: DEFAULT_PLAN_SCALE }
    const layer = {
      walls: [sampleWall],
      stripWalls: stripWallsOf([sampleWall], [{ wallId: 'a', from: 300, to: 700 }]),
      treatmentForFace: () => undefined,
      activeSurface: exteriorRegionRef('a', 'right'),
      viewport,
      outdoor: {
        floorId: 'ground',
        faces: [{ wallId: 'a', side: 'right' as const, fromMm: 0, toMm: 1000 }],
      },
    }

    drawSurfacePaint(recorder.ctx, layer)

    const face = -sampleWall.thickness / 2
    const near = face - FINISH_PX / viewport.scale
    const far = face - ACTIVE_PX / viewport.scale
    expect(boxesAlongX(fillsOf(recorder, ACCENT_HEX, viewport))).toEqual([
      { from: 0, to: 300, near, far },
      { from: 700, to: 1000, near, far },
    ])
  })
})

describe('the brass mark of a highlighted face on the plan', () => {
  it.each(SCALES)('reaches three pixels past the finish at %f px per mm', (scale) => {
    const plan = markedPlanOf(houseFloor(), { entries: CLAD, highlighted: SOUTH_REGION, scale })

    expect(sorted(fillsOf(plan, ACCENT_HEX, { scale }))).toEqual(
      sorted([southRing(out(FINISH_PX, scale), out(HIGHLIGHT_PX, scale))]),
    )
    expect(strokesOf(plan, ACCENT_HEX, { scale })).toEqual([])
  })

  it('is drawn last, over the light marks of an active story', () => {
    const plan = markedPlanOf(houseFloor(), {
      entries: CLAD,
      active: GROUND_STORY,
      highlighted: SOUTH_REGION,
    })

    const marks = fillsOf(plan, ACCENT_HEX, { scale: DEFAULT_PLAN_SCALE })
    expect(cornersOf(marks.at(-1) ?? [])).toEqual(
      cornersOf(southRing(out(FINISH_PX), out(HIGHLIGHT_PX))),
    )
    expect(markedAt(plan, MARK_PLACES)).toEqual(['south', 'east', 'north', 'west'])
  })

  it.each<[string, SurfaceRef, string[]]>([
    ['a whole side', { kind: 'wall-face', wallId: 'south', side: 'left' }, ['besideTheRoom']],
    ['its exterior region', exteriorRegionRef('south', 'left'), ['pastTheCorner']],
  ])('keeps to its own part of a side that is partly outdoor: %s', (_, highlighted, parts) => {
    const past = houseWall('south', { x: 0, y: 0 }, { x: 10_000, y: 0 })
    const floor = houseFloor([], { walls: [past, ...houseWalls().slice(1)] })

    const plan = markedPlanOf(floor, { highlighted })

    const places = {
      besideTheRoom: { x: 4000, y: MARK_MID },
      pastTheCorner: { x: 9000, y: MARK_MID },
      front: { x: 4000, y: -MARK_MID },
    }
    expect(markedAt(plan, places)).toEqual(parts)
  })
})

describe('the marks of a plan with no outdoor faces in its layer', () => {
  it.each([
    ['an active exterior region', { active: SOUTH_REGION }],
    ['an active story', { active: GROUND_STORY }],
    ['a highlighted exterior region', { highlighted: SOUTH_REGION }],
    ['a highlighted story', { highlighted: GROUND_STORY }],
  ])('are none for %s', (_, surfaces) => {
    const plan = markedPlanOf(houseFloor(), { ...surfaces, withoutFaces: true })

    expect(plan.paintedPaths.filter(({ style }) => style === ACCENT_HEX)).toEqual([])
  })

  it('cover the whole side for a highlighted whole side', () => {
    const plan = markedPlanOf(houseFloor(), { highlighted: SOUTH_SIDE, withoutFaces: true })

    expect(sorted(fillsOf(plan, ACCENT_HEX, { scale: DEFAULT_PLAN_SCALE }))).toEqual(
      sorted([southRing(out(FINISH_PX), out(HIGHLIGHT_PX))]),
    )
  })
})
