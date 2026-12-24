import { act } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { candidateFlight, flightGhostPrisms, PORCH_KIND_ID, type Point } from '../../../core'
import { liveRegionText } from '../roof/roof-tool-plan-test-support'
import { planNotice } from '../roof/roof-tool-test-support'
import { eastOf, mountArmedPorch, mountPorchWithGround } from './porch-steps-ghost-test-support'
import {
  aimAtSky,
  aimInScene,
  candidateForSceneAim,
  groundAimAt,
  heldPlacement,
  sceneGhost,
} from './porch-steps-scene-aim-test-support'
import { activeToolName, clickAddSteps, switchToView } from './porch-steps-test-support'

const STEPS_ADDED = 'Steps added'
const OPEN_EDGE = 'Place steps on an open edge of the selected porch'
const ARMED_SENTENCE = 'Click an open edge of the porch to add steps'
const ADD_STEPS_COMMAND = 'floor/add-porch-steps'
const JUST_OUTSIDE_MM = 20
const BEYOND_EVERY_SIDE: Point = { x: 4000, y: -5000 }
const LEVEL_AND_RISING = { x: -1, y: 0.2, z: 0 }
// The digits after the point that `toBeCloseTo` compares: flush to within 0.05 mm.
const FLUSH_DECIMAL_DIGITS = 1
const NEAR_SOUTH_END_Y_MM = -1900

type Mounted = Awaited<ReturnType<typeof mountArmedPorch>>

/** The ghost-reading mount with "Add steps" armed, in the view that shows the plan beside the 3D pane. */
async function mountArmedInSplit(): Promise<Mounted> {
  const mounted = await mountArmedPorch()
  await switchToView('split')
  expect(activeToolName()).toBe('Add steps')
  return mounted
}

describe('the 3D pane placement while "Add steps" is armed', () => {
  it('holds a placement, with no ghost before an aim', async () => {
    const mounted = await mountArmedInSplit()

    expect(mounted.scenePlacement().get()).not.toBeNull()
    expect(sceneGhost(mounted)).toBeNull()
  })

  it('hands the 3D pane an aim handler, a place handler, and the name of what it places, and none for a pointer that leaves', async () => {
    const mounted = await mountArmedInSplit()

    expect(Object.keys(heldPlacement(mounted)).sort()).toEqual([
      'ghost',
      'onAim',
      'onPlace',
      'placedName',
    ])
  })

  it('holds none under Select', () => {
    const mounted = mountPorchWithGround()

    expect(mounted.scenePlacement().get()).toBeNull()
  })
})

describe('an aim in the 3D pane', () => {
  it('shows the snapped flight in both views when it meets the ground beside an open side', async () => {
    const mounted = await mountArmedInSplit()
    const aim = groundAimAt(mounted, eastOf(JUST_OUTSIDE_MM))
    const candidate = candidateForSceneAim(mounted, aim)
    expect(candidate.kind).toBe('snapped')

    aimInScene(mounted, aim)

    mounted.expectGhostToShow(candidateFlight(candidate))
    expect(mounted.ghostFloats()).toBe(false)
    expect(sceneGhost(mounted)).toMatchObject({
      prisms: flightGhostPrisms(candidate, mounted.context()),
      snapped: true,
    })
  })

  it('shows the flight floating in both views when it meets the ground far from every open side', async () => {
    const mounted = await mountArmedInSplit()
    const aim = groundAimAt(mounted, BEYOND_EVERY_SIDE)
    const candidate = candidateForSceneAim(mounted, aim)
    expect(candidate.kind).toBe('floating')

    aimInScene(mounted, aim)

    mounted.expectGhostToShow(candidateFlight(candidate))
    expect(mounted.ghostFloats()).toBe(true)
    expect(sceneGhost(mounted)).toMatchObject({
      prisms: flightGhostPrisms(candidate, mounted.context()),
      snapped: false,
    })
  })

  it('floats the flight above the ground when it meets nothing', async () => {
    const mounted = await mountArmedInSplit()
    const aim = aimAtSky(eastOf(0), LEVEL_AND_RISING)
    const candidate = candidateForSceneAim(mounted, aim)
    expect(candidateFlight(candidate).lift).toBeGreaterThan(0)

    aimInScene(mounted, aim)

    expect(mounted.ghostFloats()).toBe(true)
    expect(sceneGhost(mounted)).toMatchObject({
      prisms: flightGhostPrisms(candidate, mounted.context()),
      snapped: false,
    })
  })

  it('dispatches no command and leaves what is spoken as it was', async () => {
    const mounted = await mountArmedInSplit()
    const before = liveRegionText()
    expect(before).toBe(ARMED_SENTENCE)

    aimInScene(mounted, groundAimAt(mounted, eastOf(JUST_OUTSIDE_MM)))

    expect(mounted.dispatched()).toEqual([])
    expect(liveRegionText()).toBe(before)
  })
})

describe('a pointer move in the plan while the 3D pane is held', () => {
  it('shows the same candidate in the ghost of the 3D pane', async () => {
    const mounted = await mountArmedInSplit()
    const point = eastOf(JUST_OUTSIDE_MM)
    const candidate = mounted.candidateAt(point)
    if (candidate?.kind !== 'snapped') throw new Error('Expected the ghost to snap')

    mounted.moveTo(point)

    expect(sceneGhost(mounted)).toMatchObject({
      prisms: flightGhostPrisms(candidate, mounted.context()),
      snapped: true,
    })
  })

  it('takes the ghost from the 3D pane when the pointer leaves the plan', async () => {
    const mounted = await mountArmedInSplit()
    mounted.moveTo(eastOf(JUST_OUTSIDE_MM))
    expect(sceneGhost(mounted)).not.toBeNull()

    mounted.leavePlan()

    expect(sceneGhost(mounted)).toBeNull()
  })
})

describe('a click in the 3D pane while the aim snaps', () => {
  it('adds the flight of the candidate with one command, says so, and returns to Select with the porch selected', async () => {
    const mounted = await mountArmedInSplit()
    const aim = groundAimAt(mounted, eastOf(JUST_OUTSIDE_MM))
    const candidate = candidateForSceneAim(mounted, aim)
    if (candidate.kind !== 'snapped') throw new Error('Expected the aim to snap')

    act(() => heldPlacement(mounted).onPlace(aim))

    expect(mounted.dispatched().map((command) => command.type)).toEqual([ADD_STEPS_COMMAND])
    expect({ ...mounted.storedPorch()?.steps.at(-1), id: '' }).toEqual({
      ...candidate.preview.flight,
      id: '',
    })
    expect(liveRegionText()).toBe(STEPS_ADDED)
    expect(activeToolName()).toBe('Select')
    expect(mounted.selection.getSelectedElements()).toEqual([
      { kind: PORCH_KIND_ID, id: mounted.porch.id },
    ])
    expect(mounted.scenePlacement().get()).toBeNull()
  })

  it('is one undo step', async () => {
    const mounted = await mountArmedInSplit()

    act(() => heldPlacement(mounted).onPlace(groundAimAt(mounted, eastOf(JUST_OUTSIDE_MM))))
    expect(mounted.storedPorch()?.steps).toHaveLength(mounted.porch.steps.length + 1)
    act(() => mounted.session.undo())

    expect(mounted.storedPorch()).toStrictEqual(mounted.porch)
  })

  it('puts a second flight flush beside the first when armed and clicked again at the same point', async () => {
    const mounted = await mountArmedInSplit()
    const nearOneEnd = { ...eastOf(JUST_OUTSIDE_MM), y: NEAR_SOUTH_END_Y_MM }
    const aim = groundAimAt(mounted, nearOneEnd)
    act(() => heldPlacement(mounted).onPlace(aim))
    const first = mounted.storedPorch()!.steps.at(-1)!
    await clickAddSteps()

    act(() => heldPlacement(mounted).onPlace(aim))

    const second = mounted.storedPorch()!.steps.at(-1)!
    expect(mounted.storedPorch()?.steps).toHaveLength(mounted.porch.steps.length + 2)
    expect(second.edgeId).toBe(first.edgeId)
    expect(Math.abs(second.position - first.position)).toBeCloseTo(
      first.width,
      FLUSH_DECIMAL_DIGITS,
    )
  })
})

describe('a press and release in the 3D pane after an undo took back the flight beside the ghost', () => {
  it('keep the ghost at the aim over the porch as the undo left it, and the release adds that flight', async () => {
    const mounted = await mountArmedInSplit()
    act(() => heldPlacement(mounted).onPlace(groundAimAt(mounted, eastOf(JUST_OUTSIDE_MM))))
    await clickAddSteps()
    const aim = groundAimAt(mounted, eastOf(JUST_OUTSIDE_MM))
    aimInScene(mounted, aim)
    act(() => mounted.session.undo())
    const candidate = candidateForSceneAim(mounted, aim)
    if (candidate.kind !== 'snapped') throw new Error('Expected the aim to snap')
    const ghost = { prisms: flightGhostPrisms(candidate, mounted.context()), snapped: true }
    expect(sceneGhost(mounted)).toMatchObject(ghost)

    aimInScene(mounted, aim)
    expect(sceneGhost(mounted)).toMatchObject(ghost)
    act(() => heldPlacement(mounted).onPlace(aim))

    expect({ ...mounted.storedPorch()?.steps.at(-1), id: '' }).toEqual({
      ...candidate.preview.flight,
      id: '',
    })
  })
})

describe('a click in the 3D pane while the aim floats', () => {
  it('adds nothing, says where steps go, and stays armed with the placement held', async () => {
    const mounted = await mountArmedInSplit()
    const aim = groundAimAt(mounted, BEYOND_EVERY_SIDE)
    aimInScene(mounted, aim)

    act(() => heldPlacement(mounted).onPlace(aim))

    expect(planNotice()).toBe(OPEN_EDGE)
    expect(mounted.dispatched()).toEqual([])
    expect(mounted.storedPorch()).toStrictEqual(mounted.porch)
    expect(activeToolName()).toBe('Add steps')
    expect(mounted.scenePlacement().get()).not.toBeNull()
  })
})

describe('the selection leaving the porch while armed', () => {
  it('returns to Select and takes the placement from the 3D pane', async () => {
    const mounted = await mountArmedInSplit()
    expect(mounted.scenePlacement().get()).not.toBeNull()

    act(() => mounted.selection.setSelection([]))

    expect(activeToolName()).toBe('Select')
    expect(mounted.scenePlacement().get()).toBeNull()
  })
})
