import { describe, expect, it } from 'vitest'
import type { FlightCandidate, SceneAim } from '../../../core'
import { liveRegionText } from '../roof/roof-tool-plan-test-support'
import { planNotice } from '../roof/roof-tool-test-support'
import { eastOf, mountArmedPorch } from './porch-steps-ghost-test-support'
import { pressOnAddSteps } from './porch-steps-keyboard-test-support'
import {
  aimInScene,
  candidateForSceneAim,
  groundAimAt,
  sceneGhost,
} from './porch-steps-scene-aim-test-support'
import { activeToolName, switchToView } from './porch-steps-test-support'

const STEPS_ADDED = 'Steps added'
const OPEN_SIDE = 'Steps go on an open side'
const ADD_STEPS_COMMAND = 'floor/add-porch-steps'
/** A pixel this narrow gives the 3D pane a snap radius far below that of the plan. */
const NARROW_PIXEL_SPREAD = 0.0001
/** A pixel this wide gives the 3D pane a snap radius far beyond that of the plan. */
const WIDE_PIXEL_SPREAD = 0.01
const SEARCH_STEP_MM = 5
const SEARCH_LIMIT_MM = 3000

type Mounted = Awaited<ReturnType<typeof mountArmedPorch>>
type Kind = FlightCandidate['kind']

/** "Add steps" armed by a pointer click, in the view that shows the plan beside the 3D pane. */
async function mountArmedInSplit(): Promise<Mounted> {
  const mounted = await mountArmedPorch()
  await switchToView('split')
  return mounted
}

/**
 * The first ground aim east of the porch, from a camera whose pixels are `pixelSpread` wide, where
 * the 3D pane shows a candidate of the kind `inScene` and the plan, at the same point, one of the
 * kind `inPlan`.
 */
function aimWhereTheRadiiDisagree(
  mounted: Mounted,
  pixelSpread: number,
  { inScene, inPlan }: { inScene: Kind; inPlan: Kind },
): SceneAim {
  for (let distance = 0; distance < SEARCH_LIMIT_MM; distance += SEARCH_STEP_MM) {
    const point = eastOf(distance)
    const aim = { ...groundAimAt(mounted, point), pixelSpread }
    if (
      candidateForSceneAim(mounted, aim).kind === inScene &&
      mounted.candidateAt(point)?.kind === inPlan
    )
      return aim
  }
  throw new Error(`No aim east of the porch floats or snaps as asked`)
}

describe('Enter after an aim in the 3D pane', () => {
  it('adds nothing and says where steps go when the ghost of the aim floats, though the plan would snap there', async () => {
    const mounted = await mountArmedInSplit()
    const aim = aimWhereTheRadiiDisagree(mounted, NARROW_PIXEL_SPREAD, {
      inScene: 'floating',
      inPlan: 'snapped',
    })
    aimInScene(mounted, aim)
    expect(sceneGhost(mounted)).toMatchObject({ snapped: false })

    await pressOnAddSteps('{Enter}')

    expect(mounted.dispatched()).toEqual([])
    expect(planNotice()).toBe(OPEN_SIDE)
    expect(activeToolName()).toBe('Add steps')
  })

  it('adds the flight of the snapped ghost of the aim, though the plan would float there', async () => {
    const mounted = await mountArmedInSplit()
    const aim = aimWhereTheRadiiDisagree(mounted, WIDE_PIXEL_SPREAD, {
      inScene: 'snapped',
      inPlan: 'floating',
    })
    const candidate = candidateForSceneAim(mounted, aim)
    if (candidate.kind !== 'snapped') throw new Error('Expected the aim to snap')
    aimInScene(mounted, aim)

    await pressOnAddSteps('{Enter}')

    expect(mounted.dispatched().map((command) => command.type)).toEqual([ADD_STEPS_COMMAND])
    expect({ ...mounted.storedPorch()?.steps.at(-1), id: '' }).toEqual({
      ...candidate.preview.flight,
      id: '',
    })
    expect(liveRegionText()).toBe(STEPS_ADDED)
    expect(activeToolName()).toBe('Select')
  })
})
