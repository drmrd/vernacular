import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { flightGhostPrisms, PORCH_KIND_ID, type Point, type Porch } from '../../../core'
import { CANDIDATE_STEP_MM } from '../../plan/keyboard-candidate'
import { pressEscape } from '../roof/roof-tool-plan-test-support'
import { eastOf, mountPorchWithGround } from './porch-steps-ghost-test-support'
import {
  ghostAt,
  ghostSentence,
  pressOnAddSteps,
  startingPoint,
} from './porch-steps-keyboard-test-support'
import { porchStepsReadyInSceneSentence } from './porch-tool-messages'
import {
  aimInScene,
  candidateForSceneAim,
  groundAimAt,
  heldPlacement,
  sceneGhost,
} from './porch-steps-scene-aim-test-support'
import { sceneNoticeText, sceneStatusText } from './porch-steps-scene-pane-test-support'
import { frontPorchWithNoRoomForAFlight } from './porch-steps-room-test-support'
import {
  activeToolName,
  addStepsButton,
  clickAddSteps,
  switchToView,
} from './porch-steps-test-support'

vi.mock('../../../bridge', async (importOriginal) => {
  const { withStubbedSceneCanvas: stubbed } = await import('./porch-steps-scene-pane-test-support')
  return stubbed(await importOriginal<typeof import('../../../bridge')>())
})

const STEPS_ADDED = 'Steps added'
const OPEN_EDGE = 'Place steps on an open edge of the selected porch'
const ADD_STEPS_COMMAND = 'floor/add-porch-steps'
const JUST_OUTSIDE_MM = 20
const BEYOND_EVERY_SIDE: Point = { x: 4000, y: -5000 }
const KEYS: readonly (readonly [string, string])[] = [
  ['Enter', '{Enter}'],
  ['Space', ' '],
]

/** The porch with the ground under it, the real 3D pane beside the tools, and only the 3D view shown. */
async function mountIn3dOnly(porch?: Porch) {
  const mounted = mountPorchWithGround(porch, { scenePane: true })
  await switchToView('preview')
  return mounted
}

type In3dOnly = Awaited<ReturnType<typeof mountIn3dOnly>>

/** The name of the flight the ghost shows on arming, and the prisms of that ghost. */
function startingGhost(mounted: In3dOnly) {
  const point = startingPoint(mounted)
  const candidate = mounted.candidateAt(point)
  if (candidate?.kind !== 'snapped')
    throw new Error('The ghost does not snap at the starting place')
  return {
    point,
    name: ghostAt(mounted, point).name,
    prisms: flightGhostPrisms(candidate, mounted.context()),
  }
}

function expectToBeArmedWithTheStartingGhost(mounted: In3dOnly): void {
  const starting = startingGhost(mounted)
  expect(mounted.dispatched()).toEqual([])
  expect(activeToolName()).toBe('Add steps')
  expect(sceneGhost(mounted)).toMatchObject({ prisms: starting.prisms, snapped: true })
  expect(sceneNoticeText()).toBeNull()
  expect(sceneStatusText()).toBe(porchStepsReadyInSceneSentence(starting.name))
}

describe('"Add steps" pressed with the pointer in the 3D-only view', () => {
  it('arms the placement with the ghost at the starting place, speaking the sentence with no notice, and adds nothing', async () => {
    const mounted = await mountIn3dOnly()

    await clickAddSteps()

    expectToBeArmedWithTheStartingGhost(mounted)
  })

  it('keeps the 3D-only view, the porch selected, and the button on the screen', async () => {
    const mounted = await mountIn3dOnly()

    await clickAddSteps()

    expect(screen.getByRole('button', { name: '3D view' })).toHaveAttribute('aria-pressed', 'true')
    expect(mounted.selection.getSelectedElements()).toEqual([
      { kind: PORCH_KIND_ID, id: mounted.porch.id },
    ])
    expect(addStepsButton()).toBeInTheDocument()
  })

  it('is not an undo step, since nothing was added', async () => {
    const mounted = await mountIn3dOnly()

    await clickAddSteps()

    act(() => mounted.session.undo())
    expect(mounted.session.canUndo()).toBe(false)
  })
})

describe('Enter or Space on "Add steps" in the 3D-only view', () => {
  it.each(KEYS)('%s arms the same way as the pointer does', async (_key, keys) => {
    const mounted = await mountIn3dOnly()

    await pressOnAddSteps(keys)

    expectToBeArmedWithTheStartingGhost(mounted)
  })
})

describe('the keys after a pointer click armed the placement in the 3D-only view', () => {
  it('move the ghost with an arrow key, saying where it stands in the status region of the 3D pane', async () => {
    const mounted = await mountIn3dOnly()
    await clickAddSteps()
    const moved: Point = {
      x: startingGhost(mounted).point.x + CANDIDATE_STEP_MM,
      y: startingGhost(mounted).point.y,
    }
    const after = ghostAt(mounted, moved)
    const candidate = mounted.candidateAt(moved)
    if (candidate?.kind !== 'snapped') throw new Error('The ghost does not snap after the move')

    await userEvent.keyboard('{ArrowRight}')

    expect(sceneGhost(mounted)).toMatchObject({
      prisms: flightGhostPrisms(candidate, mounted.context()),
      snapped: true,
    })
    expect(sceneStatusText()).toBe(ghostSentence(after.name, after.position))
    expect(sceneNoticeText()).toBeNull()
    expect(mounted.dispatched()).toEqual([])
  })

  it('add the flight of the ghost with Enter, saying "Steps added" in the 3D pane and returning to Select', async () => {
    const mounted = await mountIn3dOnly()
    await clickAddSteps()
    const ghost = ghostAt(mounted, startingGhost(mounted).point).flight

    await userEvent.keyboard('{Enter}')

    expect(mounted.dispatched().map((command) => command.type)).toEqual([ADD_STEPS_COMMAND])
    const added = mounted.storedPorch()?.steps.at(-1)
    expect(added?.edgeId).toBe(ghost.edgeId)
    expect(added?.position).toBeCloseTo(ghost.position, 0)
    expect(sceneStatusText()).toBe(STEPS_ADDED)
    expect(activeToolName()).toBe('Select')
    expect(mounted.scenePlacement().get()).toBeNull()
  })

  it('end with Escape, which returns to Select and takes the placement from the 3D pane', async () => {
    const mounted = await mountIn3dOnly()
    await clickAddSteps()

    await pressEscape()

    await waitFor(() => expect(activeToolName()).toBe('Select'))
    expect(mounted.scenePlacement().get()).toBeNull()
    expect(mounted.dispatched()).toEqual([])
  })
})

describe('the pointer in the 3D pane while the placement is armed in the 3D-only view', () => {
  it('moves the ghost in silence, with no notice', async () => {
    const mounted = await mountIn3dOnly()
    await clickAddSteps()
    const ready = sceneStatusText()
    const aim = groundAimAt(mounted, eastOf(JUST_OUTSIDE_MM))
    const candidate = candidateForSceneAim(mounted, aim)
    expect(candidate.kind).toBe('snapped')

    aimInScene(mounted, aim)

    expect(sceneGhost(mounted)).toMatchObject({
      prisms: flightGhostPrisms(candidate, mounted.context()),
      snapped: true,
    })
    expect(sceneGhost(mounted)?.prisms).not.toEqual(startingGhost(mounted).prisms)
    expect(sceneNoticeText()).toBeNull()
    expect(sceneStatusText()).toBe(ready)
  })

  it('refuses a click on a floating aim with the notice in the 3D pane, adding nothing and staying armed', async () => {
    const mounted = await mountIn3dOnly()
    await clickAddSteps()
    const aim = groundAimAt(mounted, BEYOND_EVERY_SIDE)
    aimInScene(mounted, aim)

    act(() => heldPlacement(mounted).onPlace(aim))

    expect(sceneNoticeText()).toBe(OPEN_EDGE)
    expect(sceneStatusText()).toBe(OPEN_EDGE)
    expect(mounted.dispatched()).toEqual([])
    expect(activeToolName()).toBe('Add steps')
  })

  it('adds the flight of a click on a snapping aim, saying "Steps added" in the 3D pane', async () => {
    const mounted = await mountIn3dOnly()
    await clickAddSteps()
    const aim = groundAimAt(mounted, eastOf(JUST_OUTSIDE_MM))

    act(() => heldPlacement(mounted).onPlace(aim))

    expect(mounted.dispatched().map((command) => command.type)).toEqual([ADD_STEPS_COMMAND])
    expect(sceneStatusText()).toBe(STEPS_ADDED)
    expect(activeToolName()).toBe('Select')
  })
})

describe('"Add steps" in the 3D-only view on a porch with no room on any open side', () => {
  it('is unavailable with its reason, and a pointer click arms nothing', async () => {
    const mounted = await mountIn3dOnly(frontPorchWithNoRoomForAFlight())

    await clickAddSteps()

    expect(addStepsButton()).toHaveAttribute('aria-disabled', 'true')
    expect(addStepsButton()).toHaveAccessibleDescription('No open edge has room for steps')
    expect(activeToolName()).toBe('Select')
    expect(mounted.scenePlacement().get()).toBeNull()
    expect(mounted.dispatched()).toEqual([])
  })
})

describe('what the 3D pane is told of the armed placement', () => {
  it('names what a click in it places, which is steps', async () => {
    const mounted = await mountIn3dOnly()

    await clickAddSteps()

    expect(heldPlacement(mounted).placedName).toBe('steps')
  })
})

describe('"Add steps" in the 3D-only view on a porch with room', () => {
  it('is available, with no reason given', async () => {
    await mountIn3dOnly()

    expect(addStepsButton()).not.toHaveAttribute('aria-disabled', 'true')
    expect(addStepsButton()).not.toHaveAccessibleDescription()
  })
})
