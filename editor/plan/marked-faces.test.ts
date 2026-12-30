import { describe, expect, it } from 'vitest'
import {
  UPPER_FLOOR_ID,
  houseFloor,
  houseWall,
  houseWalls,
  upperWalls,
} from '../../core/bay/bay-house-test-support'
import {
  deriveFloorPlanGeometry,
  drawnIndoorFaces,
  exteriorRegionRef,
  outdoorFaces,
  roomSurfaceRef,
  type SurfaceRef,
} from '../../core'
import { markOf } from './marked-faces'
import type { StoryWallFaces as StoryOutdoorFaces } from './wall-face-finish'
import type { FacePlace } from './wall-face-strips'

// The south wall runs 2000 mm past the corner of its room, and a garden wall stands alone.
const FLOOR = houseFloor([], {
  walls: [
    houseWall('south', { x: 0, y: 0 }, { x: 10_000, y: 0 }),
    ...houseWalls().slice(1),
    houseWall('garden', { x: 1000, y: 9000 }, { x: 5000, y: 9000 }),
  ],
})
const GEOMETRY = deriveFloorPlanGeometry(FLOOR)
const OUTDOOR: StoryOutdoorFaces = {
  floorId: 'ground',
  faces: outdoorFaces(GEOMETRY),
  indoor: drawnIndoorFaces(GEOMETRY, undefined),
}

const roomWallsOf = (floor: typeof FLOOR): SurfaceRef => {
  const [face] = drawnIndoorFaces(deriveFloorPlanGeometry(floor), undefined)
  return roomSurfaceRef('room-walls', face!.room)
}
const UPPER = houseFloor([], { id: UPPER_FLOOR_ID, walls: upperWalls() })

const PLACES: Record<string, FacePlace> = {
  besideTheRoom: { wallId: 'south', side: 'left', alongMm: 4000 },
  pastTheCorner: { wallId: 'south', side: 'left', alongMm: 9000 },
  front: { wallId: 'south', side: 'right', alongMm: 4000 },
  northInTheRoom: { wallId: 'north', side: 'left', alongMm: 4000 },
  northOutside: { wallId: 'north', side: 'right', alongMm: 4000 },
  gardenLeft: { wallId: 'garden', side: 'left', alongMm: 2000 },
  gardenRight: { wallId: 'garden', side: 'right', alongMm: 2000 },
}

const ROLES = ['active', 'highlighted'] as const

/** The names of the places that the surface marks, or null when it marks no strip at all. */
function marked(
  surface: SurfaceRef | null | undefined,
  role: (typeof ROLES)[number],
  outdoor: StoryOutdoorFaces | null = OUTDOOR,
): string[] | null {
  const mark = markOf(surface, outdoor, role)
  return mark === null ? null : Object.keys(PLACES).filter((name) => mark(PLACES[name]!))
}

const story = (floorId: string): SurfaceRef => ({ kind: 'story-exterior', floorId })
const wholeSide = (side: 'left' | 'right'): SurfaceRef => ({
  kind: 'wall-face',
  wallId: 'south',
  side,
})

describe.each(ROLES)('the faces that an %s exterior region marks', (role) => {
  it('are the outdoor ones of its wall and side', () => {
    expect(marked(exteriorRegionRef('south', 'left'), role)).toEqual(['pastTheCorner'])
    expect(marked(exteriorRegionRef('south', 'right'), role)).toEqual(['front'])
  })

  it('are none with no outdoor faces to go by', () => {
    expect(markOf(exteriorRegionRef('south', 'right'), null, role)).toBeNull()
  })
})

describe('the faces that a story marks', () => {
  it('are every outdoor face of the story while it is active', () => {
    expect(marked(story('ground'), 'active')).toEqual([
      'pastTheCorner',
      'front',
      'northOutside',
      'gardenLeft',
      'gardenRight',
    ])
  })

  it('are none with no outdoor faces to go by', () => {
    expect(markOf(story('ground'), null, 'active')).toBeNull()
  })

  it.each(ROLES)('are none for the story of another floor, %s', (role) => {
    expect(marked(story('upper'), role) ?? []).toEqual([])
  })

  it('are none while it is highlighted, since a pointer names one face', () => {
    expect(markOf(story('ground'), OUTDOOR, 'highlighted')).toBeNull()
  })
})

describe.each<[string, SurfaceRef, SurfaceRef]>([
  ['a room', roomWallsOf(FLOOR), roomWallsOf(UPPER)],
  [
    'the story',
    { kind: 'story-walls', floorId: 'ground' },
    { kind: 'story-walls', floorId: UPPER_FLOOR_ID },
  ],
])('the faces that the walls of %s mark', (_, walls, wallsUpstairs) => {
  it('are none while they are highlighted, since a pointer names one face', () => {
    expect(markOf(walls, OUTDOOR, 'highlighted')).toBeNull()
  })

  it('are none while they are active with no outdoor faces to go by', () => {
    expect(marked(walls, 'active', null) ?? []).toEqual([])
  })

  it('are none while the ones of another floor are active', () => {
    expect(marked(wallsUpstairs, 'active') ?? []).toEqual([])
  })
})

describe('the faces that a whole side marks', () => {
  it.each(['left', 'right'] as const)('are none while its %s side is active', (side) => {
    expect(markOf(wholeSide(side), OUTDOOR, 'active')).toBeNull()
    expect(markOf(wholeSide(side), null, 'active')).toBeNull()
  })

  it('are the parts of it that are not outdoor while it is highlighted', () => {
    expect(marked(wholeSide('left'), 'highlighted')).toEqual(['besideTheRoom'])
    expect(marked(wholeSide('right'), 'highlighted') ?? []).toEqual([])
  })

  it('are all of it while it is highlighted with no outdoor faces to go by', () => {
    expect(marked(wholeSide('left'), 'highlighted', null)).toEqual([
      'besideTheRoom',
      'pastTheCorner',
    ])
  })
})

describe.each(ROLES)('the faces that another %s surface marks', (role) => {
  it.each<[string, SurfaceRef | null | undefined]>([
    ['a floor', { kind: 'floor', floorId: 'ground' }],
    ['a roof plane', { kind: 'roof-plane', roofId: 'roof-1' }],
    ['no surface', null],
    ['an absent surface', undefined],
  ])('are none for %s', (_, surface) => {
    expect(markOf(surface, OUTDOOR, role)).toBeNull()
  })
})
