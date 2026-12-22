import { act } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import {
  candidateFlight,
  flightAimFromScene,
  flightCandidate,
  flightGhostPrisms,
  PORCH_KIND_ID,
  type FlightCandidate,
  type Point,
  type SceneAim,
} from '../../../core'
import { SNAP_PIXEL_TOLERANCE } from '../../plan/snap'
import { liveRegionText } from '../roof/roof-tool-plan-test-support'
import { planNotice } from '../roof/roof-tool-test-support'
import { eastOf, mountArmedPorch, mountPorchWithGround } from './porch-steps-ghost-test-support'
import { aimAtGround, aimAtSky } from './porch-steps-scene-aim-test-support'
import { activeToolName, clickAddSteps, switchToView } from './porch-steps-test-support'

const STEPS_ADDED = 'Steps added'
const OPEN_SIDE = 'Steps go on an open side'
const ARMED_SENTENCE = 'Click an open side of the porch to add steps'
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

/** The candidate the core makes for an aim in the 3D pane, with the snap radius the tool is to use. */
function candidateOf(mounted: Mounted, aim: SceneAim): FlightCandidate {
  const porch = mounted.current()
  const context = mounted.context()
  const flightAim = flightAimFromScene(aim, { porch, context, pixelRadius: SNAP_PIXEL_TOLERANCE })
  const candidate = flightCandidate(porch, flightAim, context)
  if (candidate === undefined) throw new Error('The porch has no open side with room')
  return candidate
}

function groundAim(mounted: Mounted, point: Point): SceneAim {
  return aimAtGround(point, mounted.context().gradeElevation)
}

function placement(mounted: Mounted) {
  const held = mounted.scenePlacement().get()
  if (held === null) throw new Error('the 3D pane holds no placement')
  return held
}

function aimAt(mounted: Mounted, aim: SceneAim): void {
  act(() => placement(mounted).onAim(aim))
}

function storeGhost(mounted: Mounted) {
  return mounted.scenePlacement().get()?.ghost
}

describe('the 3D pane placement while "Add steps" is armed', () => {
  it('holds a placement, with no ghost before an aim', async () => {
    const mounted = await mountArmedInSplit()

    expect(mounted.scenePlacement().get()).not.toBeNull()
    expect(storeGhost(mounted)).toBeNull()
  })

  it('holds none under Select', () => {
    const mounted = mountPorchWithGround()

    expect(mounted.scenePlacement().get()).toBeNull()
  })
})

describe('an aim in the 3D pane', () => {
  it('shows the snapped flight in both views when it meets the ground beside an open side', async () => {
    const mounted = await mountArmedInSplit()
    const aim = groundAim(mounted, eastOf(JUST_OUTSIDE_MM))
    const candidate = candidateOf(mounted, aim)
    expect(candidate.kind).toBe('snapped')

    aimAt(mounted, aim)

    mounted.expectGhostToShow(candidateFlight(candidate))
    expect(mounted.ghostFloats()).toBe(false)
    expect(storeGhost(mounted)).toMatchObject({
      prisms: flightGhostPrisms(candidate, mounted.context()),
      snapped: true,
    })
  })

  it('shows the flight floating in both views when it meets the ground far from every open side', async () => {
    const mounted = await mountArmedInSplit()
    const aim = groundAim(mounted, BEYOND_EVERY_SIDE)
    const candidate = candidateOf(mounted, aim)
    expect(candidate.kind).toBe('floating')

    aimAt(mounted, aim)

    mounted.expectGhostToShow(candidateFlight(candidate))
    expect(mounted.ghostFloats()).toBe(true)
    expect(storeGhost(mounted)).toMatchObject({
      prisms: flightGhostPrisms(candidate, mounted.context()),
      snapped: false,
    })
  })

  it('floats the flight above the ground when it meets nothing', async () => {
    const mounted = await mountArmedInSplit()
    const aim = aimAtSky(eastOf(0), LEVEL_AND_RISING)
    const candidate = candidateOf(mounted, aim)
    expect(candidateFlight(candidate).lift).toBeGreaterThan(0)

    aimAt(mounted, aim)

    expect(mounted.ghostFloats()).toBe(true)
    expect(storeGhost(mounted)).toMatchObject({
      prisms: flightGhostPrisms(candidate, mounted.context()),
      snapped: false,
    })
  })

  it('dispatches no command and leaves what is spoken as it was', async () => {
    const mounted = await mountArmedInSplit()
    const before = liveRegionText()
    expect(before).toBe(ARMED_SENTENCE)

    aimAt(mounted, groundAim(mounted, eastOf(JUST_OUTSIDE_MM)))

    expect(mounted.dispatched()).toEqual([])
    expect(liveRegionText()).toBe(before)
  })

  it('takes the ghost from both views when the pointer leaves the 3D pane', async () => {
    const mounted = await mountArmedInSplit()
    aimAt(mounted, groundAim(mounted, eastOf(JUST_OUTSIDE_MM)))
    expect(mounted.ghostTreads().length).toBeGreaterThan(0)

    act(() => placement(mounted).onLeave())

    expect(mounted.ghostTreads()).toEqual([])
    expect(storeGhost(mounted)).toBeNull()
  })
})

describe('a pointer move in the plan while the 3D pane is held', () => {
  it('shows the same candidate in the ghost of the 3D pane', async () => {
    const mounted = await mountArmedInSplit()
    const point = eastOf(JUST_OUTSIDE_MM)
    const candidate = mounted.candidateAt(point)
    if (candidate?.kind !== 'snapped') throw new Error('Expected the ghost to snap')

    mounted.moveTo(point)

    expect(storeGhost(mounted)).toMatchObject({
      prisms: flightGhostPrisms(candidate, mounted.context()),
      snapped: true,
    })
  })

  it('takes the ghost from the 3D pane when the pointer leaves the plan', async () => {
    const mounted = await mountArmedInSplit()
    mounted.moveTo(eastOf(JUST_OUTSIDE_MM))
    expect(storeGhost(mounted)).not.toBeNull()

    mounted.leavePlan()

    expect(storeGhost(mounted)).toBeNull()
  })
})

describe('a click in the 3D pane while the aim snaps', () => {
  it('adds the flight of the candidate with one command, says so, and returns to Select with the porch selected', async () => {
    const mounted = await mountArmedInSplit()
    const aim = groundAim(mounted, eastOf(JUST_OUTSIDE_MM))
    const candidate = candidateOf(mounted, aim)
    if (candidate.kind !== 'snapped') throw new Error('Expected the aim to snap')

    act(() => placement(mounted).onPlace(aim))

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

    act(() => placement(mounted).onPlace(groundAim(mounted, eastOf(JUST_OUTSIDE_MM))))
    expect(mounted.storedPorch()?.steps).toHaveLength(mounted.porch.steps.length + 1)
    act(() => mounted.session.undo())

    expect(mounted.storedPorch()).toStrictEqual(mounted.porch)
  })

  it('puts a second flight flush beside the first when armed and clicked again at the same point', async () => {
    const mounted = await mountArmedInSplit()
    const nearOneEnd = { ...eastOf(JUST_OUTSIDE_MM), y: NEAR_SOUTH_END_Y_MM }
    const aim = groundAim(mounted, nearOneEnd)
    act(() => placement(mounted).onPlace(aim))
    const first = mounted.storedPorch()!.steps.at(-1)!
    await clickAddSteps()

    act(() => placement(mounted).onPlace(aim))

    const second = mounted.storedPorch()!.steps.at(-1)!
    expect(mounted.storedPorch()?.steps).toHaveLength(mounted.porch.steps.length + 2)
    expect(second.edgeId).toBe(first.edgeId)
    expect(Math.abs(second.position - first.position)).toBeCloseTo(
      first.width,
      FLUSH_DECIMAL_DIGITS,
    )
  })
})

describe('a click in the 3D pane while the aim floats', () => {
  it('adds nothing, says where steps go, and stays armed with the placement held', async () => {
    const mounted = await mountArmedInSplit()
    const aim = groundAim(mounted, BEYOND_EVERY_SIDE)
    aimAt(mounted, aim)

    act(() => placement(mounted).onPlace(aim))

    expect(planNotice()).toBe(OPEN_SIDE)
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
