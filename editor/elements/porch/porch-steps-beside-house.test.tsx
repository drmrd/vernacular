import { act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import {
  addBay,
  addChimney,
  addPorchSteps,
  candidateFlight,
  flightGhostPrisms,
  stepsInTheWaySentence,
  type Chimney,
  type Porch,
} from '../../../core'
import { liveRegionText } from '../roof/roof-tool-plan-test-support'
import { GROUND_FLOOR_ID, planNotice, UPPER_FLOOR_ID } from '../roof/roof-tool-test-support'
import * as house from './porch-steps-beside-house-test-support'
import { listenTo, planLiveRegion } from './porch-steps-changed-while-armed-test-support'
import { mountArmedPorch, mountPorchWithGround } from './porch-steps-ghost-test-support'
import { OUT_OF_REACH_SENTENCE, pressOnAddSteps } from './porch-steps-keyboard-test-support'
import {
  aimInScene,
  candidateForSceneAim,
  groundAimAt,
  sceneGhost,
} from './porch-steps-scene-aim-test-support'
import {
  activeToolName,
  addStepsButton,
  clickAddSteps,
  normalizedSides,
  switchToView,
} from './porch-steps-test-support'

const ADD_STEPS_COMMAND = 'floor/add-porch-steps'
const OPEN_EDGE = 'Place steps on an open edge of the selected porch'
const NO_ROOM_BESIDE_A_BAY = 'No open edge has room for steps beside a bay window'
const EVERY_SIDE = normalizedSides([house.SOUTH_SIDE, house.EAST_SIDE, house.WEST_SIDE])

/** Covers the whole east side of the porch. */
const WIDE_CHIMNEY: Chimney = {
  id: 'chimney',
  position: { x: 4305, y: -1000 },
  width: 610,
  depth: 1800,
  rotation: 0,
  baseFloorId: GROUND_FLOOR_ID,
  heightAboveRoof: 900,
}

const eastOnlyPorch = (): Porch => house.openToTheEastOnly(house.porchWestOfTheBay())

describe('the ghost of new steps beside a bay window', () => {
  it('stands at the free place, and a press adds the flight there and returns to Select', async () => {
    const porch = house.porchWestOfTheBay()
    const mounted = await mountArmedPorch(porch, { bays: [house.SHALLOW_BAY] })

    mounted.moveTo(house.BY_THE_BAY)
    mounted.expectGhostToShow(mounted.drawnAt(house.BY_THE_BAY))
    mounted.tapAt(house.BY_THE_BAY)

    expect(mounted.dispatched().map((command) => command.type)).toEqual([ADD_STEPS_COMMAND])
    const added = mounted.current().steps[0]
    expect(added?.edgeId).toBe(house.eastSideOf(porch))
    expect(added?.position).toBeCloseTo(house.FREE_PLACE_BESIDE_THE_SHALLOW_BAY_MM, 0)
    expect(activeToolName()).toBe('Select')
  })

  it('is the same for an aim in the 3D pane', async () => {
    const porch = house.porchWestOfTheBay()
    const mounted = await mountArmedPorch(porch, { bays: [house.SHALLOW_BAY] })
    await switchToView('split')
    const aim = groundAimAt(mounted, house.BY_THE_BAY)
    const candidate = candidateForSceneAim(mounted, aim)
    expect(candidate).toMatchObject({
      kind: 'snapped',
      place: { edgeId: house.eastSideOf(porch) },
    })

    aimInScene(mounted, aim)

    mounted.expectGhostToShow(candidateFlight(candidate))
    expect(sceneGhost(mounted)).toMatchObject({
      prisms: flightGhostPrisms(candidate, mounted.context()),
      snapped: true,
    })
  })
})

describe('an edge that a bay window leaves no place', () => {
  const beside = { bays: [house.DEEP_BAY] }

  it('has no mark', async () => {
    const { markedSides } = await mountArmedPorch(house.porchWestOfTheBay(), beside)

    expect(markedSides()).toEqual(house.SIDES_BUT_THE_EAST)
  })

  it('refuses a press with the sentence of the bay, and a press far off as before', async () => {
    const mounted = await mountArmedPorch(house.porchWestOfTheBay(), beside)

    mounted.pressAt(house.AT_THE_EAST_SIDE)

    expect(planNotice()).toBe(stepsInTheWaySentence('bay'))
    expect(mounted.markedSides()).toEqual(house.SIDES_BUT_THE_EAST)
    expect(mounted.dispatched()).toEqual([])
    expect(activeToolName()).toBe('Add steps')

    mounted.pressAt(house.FAR_FROM_THE_PORCH)

    expect(planNotice()).toBe(OPEN_EDGE)
  })

  it('is announced with the sentence of the bay when an arrow key brings the ghost to it', async () => {
    const mounted = await mountArmedPorch(house.porchWestOfTheBay(), beside)
    mounted.moveTo(house.AT_THE_EAST_SIDE)

    await pressOnAddSteps('{ArrowUp}')

    expect(liveRegionText()).toBe(stepsInTheWaySentence('bay'))
    expect(mounted.markedSides()).toEqual(house.SIDES_BUT_THE_EAST)

    mounted.moveTo(house.FAR_FROM_THE_PORCH)
    await userEvent.keyboard('{ArrowUp}')

    expect(liveRegionText()).toBe(OUT_OF_REACH_SENTENCE)
  })

  it('is not where Enter on "Add steps" starts', async () => {
    const porch = house.narrowPorchEastOfTheBay()
    const mounted = mountPorchWithGround(porch, beside)

    await pressOnAddSteps('{Enter}')
    mounted.expectGhostToShow(mounted.drawnAt(house.EAST_MIDDLE_OF_THE_NARROW_PORCH))
    await pressOnAddSteps('{Enter}')

    expect(mounted.current().steps.map(({ edgeId }) => edgeId)).toEqual([
      house.eastSideOfTheNarrowPorch(porch),
    ])
  })
})

describe('"Add steps" when a bay window blocks every open edge', () => {
  it('is unavailable and says that no edge has room beside a bay window', () => {
    mountPorchWithGround(eastOnlyPorch(), { bays: [house.DEEP_BAY] })

    expect(addStepsButton()).toHaveAttribute('aria-disabled', 'true')
    expect(addStepsButton()).toHaveAccessibleDescription(NO_ROOM_BESIDE_A_BAY)
  })

  it('keeps the reason of today when flights fill every open edge', () => {
    const porch = eastOnlyPorch()
    const full = { id: 'full', edgeId: house.eastSideOf(porch), position: 1200 }
    const steps = [{ ...full, width: 2400, treadDepth: 280 }]

    mountPorchWithGround({ ...porch, steps }, { bays: [house.DEEP_BAY] })

    expect(addStepsButton()).toHaveAccessibleDescription('No open edge has room for steps')
  })
})

describe('a change of the house while "Add steps" is armed', () => {
  it.each([
    { label: 'only shortens', bay: house.SHALLOW_BAY, marks: EVERY_SIDE, floats: false },
    { label: 'takes', bay: house.DEEP_BAY, marks: house.SIDES_BUT_THE_EAST, floats: true },
  ])(
    'redraws the marks and the ghost in silence for a bay that $label the room of a side',
    async ({ bay, marks, floats }) => {
      const mounted = await mountArmedPorch(house.porchWestOfTheBay())
      mounted.moveTo(house.BY_THE_BAY)
      const live = listenTo(planLiveRegion)

      act(() => mounted.session.dispatch(addBay(GROUND_FLOOR_ID, bay)))

      expect(mounted.markedSides()).toEqual(marks)
      mounted.expectGhostToShow(mounted.drawnAt(house.BY_THE_BAY))
      expect(mounted.ghostFloats()).toBe(floats)
      expect(live.spoken()).toEqual([])
      expect(planNotice()).toBeNull()
    },
  )

  it('redraws the marks and the ghost in silence when an undo takes a chimney away', async () => {
    const mounted = mountPorchWithGround(house.porchWestOfTheBay())
    act(() => mounted.session.dispatch(addChimney(WIDE_CHIMNEY)))
    await clickAddSteps()
    mounted.moveTo(house.BY_THE_BAY)
    expect(mounted.markedSides()).toEqual(house.SIDES_BUT_THE_EAST)
    expect(mounted.ghostFloats()).toBe(true)
    const live = listenTo(planLiveRegion)

    act(() => void mounted.session.undo())

    expect(mounted.markedSides()).toEqual(EVERY_SIDE)
    mounted.expectGhostToShow(mounted.drawnAt(house.BY_THE_BAY))
    expect(mounted.ghostFloats()).toBe(false)
    expect(live.spoken()).toEqual([])
  })

  it('redraws in silence for a bay added and undone on the floor below an upper porch', async () => {
    const mounted = await mountArmedPorch(house.porchWestOfTheBay(), {
      porchFloorId: UPPER_FLOOR_ID,
    })
    mounted.moveTo(house.AT_THE_EAST_SIDE)
    expect(mounted.markedSides()).toEqual(EVERY_SIDE)
    const live = listenTo(planLiveRegion)

    act(() => mounted.session.dispatch(addBay(GROUND_FLOOR_ID, house.DEEP_BAY)))

    expect(mounted.markedSides()).toEqual(house.SIDES_BUT_THE_EAST)
    mounted.expectGhostToShow(mounted.drawnAt(house.AT_THE_EAST_SIDE))

    act(() => void mounted.session.undo())

    expect(mounted.markedSides()).toEqual(EVERY_SIDE)
    mounted.expectGhostToShow(mounted.drawnAt(house.AT_THE_EAST_SIDE))
    expect(live.spoken()).toEqual([])
    expect(planNotice()).toBeNull()
  })

  it('takes the ghost and the marks away for a bay on the last free edge, and says why', async () => {
    const mounted = await mountArmedPorch(eastOnlyPorch())
    mounted.moveTo(house.AT_THE_EAST_SIDE)

    act(() => mounted.session.dispatch(addBay(GROUND_FLOOR_ID, house.DEEP_BAY)))

    expect(mounted.ghostTreads()).toEqual([])
    expect(mounted.ghostLines()).toEqual([])
    expect(mounted.markedSides()).toEqual([])

    await pressOnAddSteps('{ArrowUp}')
    expect(liveRegionText()).toBe(NO_ROOM_BESIDE_A_BAY)
    mounted.pressAt(house.AT_THE_EAST_SIDE)
    expect(planNotice()).toBe(NO_ROOM_BESIDE_A_BAY)
    expect(mounted.dispatched().map((command) => command.type)).toEqual(['floor/add-bay'])
    expect(activeToolName()).toBe('Add steps')
  })

  it('keeps the sentences of today when flights have filled every open edge', async () => {
    const porch = eastOnlyPorch()
    const mounted = await mountArmedPorch(porch)
    const full = { id: 'full', edgeId: house.eastSideOf(porch), position: 1200 }
    const flight = { ...full, width: 2400, treadDepth: 280 }
    act(() => mounted.session.dispatch(addPorchSteps(GROUND_FLOOR_ID, porch.id, flight)))
    act(() => mounted.session.dispatch(addBay(GROUND_FLOOR_ID, house.DEEP_BAY)))
    mounted.moveTo(house.AT_THE_EAST_SIDE)

    await pressOnAddSteps('{ArrowUp}')
    expect(liveRegionText()).toBe(OUT_OF_REACH_SENTENCE)
    mounted.pressAt(house.AT_THE_EAST_SIDE)
    expect(planNotice()).toBe(OPEN_EDGE)
    expect(activeToolName()).toBe('Add steps')
  })
})
