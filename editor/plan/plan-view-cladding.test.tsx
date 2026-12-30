import { act, cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  createFloor,
  deriveFloorPlanGeometry,
  outdoorFaces,
  pointInPolygon,
  roomTarget,
  setRoomPurpose,
  surfaceKey,
  type Project,
  type SurfaceRef,
} from '../../core'
import {
  STOREY_MM,
  UPPER_FLOOR_ID,
  houseFloor,
  houseProject,
  houseWithUpperFloor,
  southBay,
} from '../../core/bay/bay-house-test-support'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import { BAY_REF } from '../elements/bay/bay-inspector-test-support'
import {
  FINISHES,
  HALF_WALL_MM,
  INDOORS,
  MID,
  OUTDOORS,
  onEveryWall,
  withWalls,
  yardWalls,
} from './cladding-on-the-plan-test-support'
import { mountCladPlan } from './live-cladding-test-support'

vi.mock('../../core', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../core')>()
  return { ...actual, outdoorFaces: vi.fn(actual.outdoorFaces) }
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const GROUND_STORY: SurfaceRef = { kind: 'story-exterior', floorId: 'ground' }
const UPPER_STORY: SurfaceRef = { kind: 'story-exterior', floorId: UPPER_FLOOR_ID }

describe('the cladding on the live plan', () => {
  it('shows a story cladding once it is assigned and drops it on undo', () => {
    const plan = mountCladPlan(houseProject(houseFloor()))
    expect(plan.strips()).toEqual([])

    plan.paint(GROUND_STORY, FINISHES.stucco)

    expect(plan.finishesAt(OUTDOORS)).toEqual(onEveryWall('stucco'))
    expect(plan.finishesAt(INDOORS)).toEqual(onEveryWall())

    plan.undo()

    expect(plan.strips()).toEqual([])
  })

  it('clads the walls of a yard once its room is given the courtyard purpose', () => {
    const floor = withWalls(...yardWalls())
    const yard = deriveFloorPlanGeometry(floor).rooms.find((room) =>
      pointInPolygon({ x: 4000, y: 7500 }, room.polygon),
    )!
    const plan = mountCladPlan(houseProject(floor))
    plan.paint(GROUND_STORY, FINISHES.stucco)
    const places = {
      houseInTheYard: OUTDOORS.north,
      yardInside: { x: 8000 - MID, y: 7500 },
      yardOutside: { x: 8000 + MID, y: 7500 },
    }
    expect(plan.finishesAt(places)).toEqual({
      houseInTheYard: [],
      yardInside: [],
      yardOutside: ['stucco'],
    })

    act(() => {
      plan.session.dispatch(setRoomPurpose(roomTarget(yard), 'courtyard'))
    })

    expect(plan.finishesAt(places)).toEqual({
      houseInTheYard: ['stucco'],
      yardInside: ['stucco'],
      yardOutside: ['stucco'],
    })
  })
})

describe('the work of the live clad plan', () => {
  it('looks for the outdoor faces again for a change of rooms, not for a zoom, hover, or paint', () => {
    const floor = houseFloor()
    const room = deriveFloorPlanGeometry(floor).rooms[0]!
    const paint = { [surfaceKey(GROUND_STORY)]: FINISHES.stucco }
    const plan = mountCladPlan({ ...houseProject(floor), paint })
    act(() => plan.selection.setSelection([elementRefOf('wall:south')]))
    vi.mocked(outdoorFaces).mockClear()

    plan.zoomTo(0.1)
    const drawingsBeforeHover = plan.drawings()
    plan.moveTo({ x: 4000, y: HALF_WALL_MM })
    expect(plan.drawings()).toBeGreaterThan(drawingsBeforeHover)
    plan.paint(GROUND_STORY, FINISHES.clapboard)

    expect(plan.finishesAt(OUTDOORS)).toEqual(onEveryWall('clapboard'))
    expect(outdoorFaces).not.toHaveBeenCalled()

    act(() => {
      plan.session.dispatch(setRoomPurpose(roomTarget(room), 'courtyard'))
    })

    expect(outdoorFaces).toHaveBeenCalled()
  })
})

describe('the cladding on the live plan of another floor', () => {
  it('follows the active floor to the cladding of the other story', () => {
    const paint = {
      [surfaceKey(GROUND_STORY)]: FINISHES.stucco,
      [surfaceKey(UPPER_STORY)]: FINISHES.clapboard,
    }
    const plan = mountCladPlan({ ...houseWithUpperFloor(), paint })
    expect(plan.finishesAt(OUTDOORS)).toEqual(onEveryWall('stucco'))

    plan.changeActiveFloor(UPPER_FLOOR_ID)

    expect(plan.finishesAt(OUTDOORS)).toEqual(onEveryWall('clapboard'))
  })

  it('draws no strip on a floor with no walls, before and after a floor with cladding', () => {
    const empty = createFloor('Upper', { id: UPPER_FLOOR_ID, elevation: STOREY_MM })
    const paint = { [surfaceKey(GROUND_STORY)]: FINISHES.stucco }
    const project = { ...houseProject(houseFloor(), empty), paint }
    const plan = mountCladPlan(project, UPPER_FLOOR_ID)
    expect(plan.strips()).toEqual([])

    plan.changeActiveFloor('ground')

    expect(plan.finishesAt(OUTDOORS)).toEqual(onEveryWall('stucco'))

    plan.changeActiveFloor(UPPER_FLOOR_ID)

    expect(plan.strips()).toEqual([])
  })
})

// A mark reaches 6.25 px from its face for the active surface and 7.25 px for the highlighted one.
const MARK_PX = 5.25
const HEAVY_MARK_ONLY_PX = 6.75
// The plan of these tests shows this many pixels for a millimeter.
const MOUNTED_SCALE = 0.08

/**
 * Places this far outside the sample bay, one by each facet and one by the wall west of it. Each is
 * beside the wall between the end of a face and the window of its facet.
 */
function besideTheBay(px: number) {
  const out = px / MOUNTED_SCALE
  const slant = out / Math.SQRT2
  return {
    rightSide: { x: 2811 - slant, y: -117 - slant },
    front: { x: 3500, y: -675 - out },
    leftSide: { x: 5189 + slant, y: -117 - slant },
    southWall: { x: 1400, y: -HALF_WALL_MM - out },
  }
}

/** The app's plan and inspector over the sample house, with its bay selected. */
function selectTheBay(paint: Project['paint'] = {}) {
  const project = { ...houseProject(houseFloor([southBay()])), paint }
  const plan = mountCladPlan(project, 'ground', { withInspector: true })
  act(() => plan.selection.setSelection([BAY_REF]))
  return plan
}

describe('the live plan while the Finish section of a bay is open', () => {
  it('keeps the heavy mark on the shown facet after a visit by the pointer, on the story', () => {
    const plan = selectTheBay()

    plan.moveTo({ x: 1400, y: -HALF_WALL_MM })
    plan.leave()

    expect(plan.markedAt(besideTheBay(MARK_PX))).toEqual([
      'rightSide',
      'front',
      'leftSide',
      'southWall',
    ])
    expect(plan.markedAt(besideTheBay(HEAVY_MARK_ONLY_PX))).toEqual(['rightSide'])
  })

  it('marks the shown facet alone on a clad story, until the bay is no longer selected', () => {
    const plan = selectTheBay({ [surfaceKey(GROUND_STORY)]: FINISHES.stucco })

    expect(plan.markedAt(besideTheBay(MARK_PX))).toEqual(['rightSide'])
    expect(plan.markedAt(besideTheBay(HEAVY_MARK_ONLY_PX))).toEqual(['rightSide'])

    act(() => plan.selection.setSelection([]))

    expect(plan.markedAt(besideTheBay(MARK_PX))).toEqual([])
  })
})
