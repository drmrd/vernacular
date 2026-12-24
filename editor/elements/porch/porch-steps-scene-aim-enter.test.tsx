import { describe, expect, it } from 'vitest'
import { worldToPlan, type FlightCandidate, type Point, type SceneAim } from '../../../core'
import { liveRegionText } from '../roof/roof-tool-plan-test-support'
import { planNotice } from '../roof/roof-tool-test-support'
import {
  typeOnTheFarFlight,
  WIDTH_THAT_LEAVES_ROOM_MM,
  WIDTH_THAT_TAKES_THE_ROOM_MM,
} from './porch-steps-changed-while-armed-test-support'
import { eastOf, mountArmedPorch, ON_THE_SOUTH_SIDE } from './porch-steps-ghost-test-support'
import { ghostAt, pressOnAddSteps } from './porch-steps-keyboard-test-support'
import { frontPorchWithAFlightOnEveryOpenSide } from './porch-steps-room-test-support'
import {
  aimInScene,
  candidateForSceneAim,
  groundAimAt,
  sceneGhost,
} from './porch-steps-scene-aim-test-support'
import { activeToolName, switchToView } from './porch-steps-test-support'

const STEPS_ADDED = 'Steps added'
const OPEN_EDGE = 'Place steps on an open edge of the selected porch'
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
async function mountArmedInSplit(porch?: Parameters<typeof mountArmedPorch>[0]): Promise<Mounted> {
  const mounted = await mountArmedPorch(porch)
  await switchToView('split')
  return mounted
}

/**
 * The first ground aim outward from the porch along `outward`, east of it unless told otherwise,
 * from a camera whose pixels are `pixelSpread` wide, where the 3D pane shows a candidate of the
 * kind `inScene` and the plan, at the same point, one of the kind `inPlan`.
 */
function aimWhereTheRadiiDisagree(
  mounted: Mounted,
  pixelSpread: number,
  {
    inScene,
    inPlan,
    outward = eastOf,
  }: { inScene: Kind; inPlan: Kind; outward?: (distanceMm: number) => Point },
): SceneAim {
  for (let distance = 0; distance < SEARCH_LIMIT_MM; distance += SEARCH_STEP_MM) {
    const point = outward(distance)
    const aim = { ...groundAimAt(mounted, point), pixelSpread }
    if (
      candidateForSceneAim(mounted, aim).kind === inScene &&
      mounted.candidateAt(point)?.kind === inPlan
    )
      return aim
  }
  throw new Error(`No aim outward from the porch floats or snaps as asked`)
}

const southOfTheSouthSide = (distanceMm: number): Point => ({
  x: ON_THE_SOUTH_SIDE.x,
  y: ON_THE_SOUTH_SIDE.y - distanceMm,
})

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
    expect(planNotice()).toBe(OPEN_EDGE)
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

  it('shows the ghost of the plan once typed widths took away the ghost of the aim, and the next Enter adds that flight', async () => {
    const mounted = await mountArmedInSplit(frontPorchWithAFlightOnEveryOpenSide())
    const aim = aimWhereTheRadiiDisagree(mounted, NARROW_PIXEL_SPREAD, {
      inScene: 'floating',
      inPlan: 'snapped',
      outward: southOfTheSouthSide,
    })
    const aimedAt = worldToPlan(aim.hit!.point)
    aimInScene(mounted, aim)
    await typeOnTheFarFlight(mounted, 'width', WIDTH_THAT_TAKES_THE_ROOM_MM)
    await typeOnTheFarFlight(mounted, 'width', WIDTH_THAT_LEAVES_ROOM_MM)
    expect(mounted.ghostTreads()).toEqual([])
    const flights = mounted.current().steps.length
    const { flight } = ghostAt(mounted, aimedAt)

    await pressOnAddSteps('{Enter}')
    mounted.expectGhostToShow(mounted.drawnAt(aimedAt))
    expect(mounted.current().steps).toHaveLength(flights)
    await pressOnAddSteps('{Enter}')

    expect(mounted.current().steps).toHaveLength(flights + 1)
    expect({ ...mounted.current().steps.at(-1), id: '' }).toEqual({ ...flight, id: '' })
  })
})
