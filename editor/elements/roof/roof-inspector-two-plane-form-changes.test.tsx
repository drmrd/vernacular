import { describe, it, expect, afterEach } from 'vitest'
import { act, cleanup, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  assignSurfaceTreatment,
  surfaceKey,
  twoPlaneRoofPresetFor,
  type SurfaceRef,
} from '../../../core'
import { GABLE_KINDS, sampleRoof } from '../../../core/roof/roof-samples-test-support'
import {
  mansardDeckRoof,
  mansardRoof,
} from '../../../core/roof/two-plane-roof-samples-test-support'
import { SLATE } from './roof-finish-section-two-plane-test-support'
import { formGroup, renderRoofInspector, storedRoof } from './roof-inspector-two-plane-test-support'

afterEach(cleanup)

const PROJECT_PERIOD = 'postwar'
const FLOOR_PERIOD = 'victorian'

async function choose(name: string) {
  const user = userEvent.setup()
  await user.click(within(formGroup()).getByRole('button', { name }))
}

describe('Roof inspector change of form on a floor with a period of its own', () => {
  it.each([
    { name: 'Mansard', shape: 'mansard', roof: sampleRoof() },
    { name: 'Gambrel', shape: 'gambrel', roof: sampleRoof(GABLE_KINDS) },
  ] as const)(
    'gives $name the preset of the period of the floor, not that of the project',
    async ({ name, shape, roof }) => {
      const ofFloor = twoPlaneRoofPresetFor(FLOOR_PERIOD, shape)
      const ofProject = twoPlaneRoofPresetFor(PROJECT_PERIOD, shape)
      expect(ofFloor).not.toEqual(ofProject)
      const { session } = renderRoofInspector(roof, {
        period: PROJECT_PERIOD,
        floorPeriod: FLOOR_PERIOD,
      })

      await choose(name)

      const stored = storedRoof(session.getProject())
      expect(stored?.pitch).toBe(ofFloor.pitch)
      expect(stored?.profile).toEqual(ofFloor.profile)
    },
  )
})

describe('Roof inspector two changes of form in a row', () => {
  it('are two undo steps, the first of which gives back the roof of the first change', async () => {
    const roof = sampleRoof()
    const { session } = renderRoofInspector(roof)
    await choose('Mansard')
    const afterMansard = storedRoof(session.getProject())
    await choose('Gambrel')
    expect(storedRoof(session.getProject())).not.toEqual(afterMansard)

    act(() => session.undo())

    expect(storedRoof(session.getProject())).toEqual(afterMansard)
    expect(session.canUndo()).toBe(true)
    act(() => session.undo())
    expect(storedRoof(session.getProject())).toEqual(roof)
    expect(session.canUndo()).toBe(false)
  })
})

describe('Roof inspector finish of the deck and of an upper plane through a change of form', () => {
  it.each([
    {
      name: 'the deck',
      roof: mansardDeckRoof(),
      surface: { kind: 'roof-deck', roofId: 'mansard-deck' } satisfies SurfaceRef,
    },
    {
      name: 'an upper plane',
      roof: mansardRoof(),
      surface: {
        kind: 'roof-plane',
        roofId: 'mansard',
        edgeId: 'south',
        tier: 1,
      } satisfies SurfaceRef,
    },
  ])(
    'keeps the finish of $name through Hip and has it again after Mansard',
    async ({ roof, surface }) => {
      const { session } = renderRoofInspector(roof)
      act(() => session.dispatch(assignSurfaceTreatment(surface, SLATE)))

      await choose('Hip')
      expect(session.getProject().paint?.[surfaceKey(surface)]).toEqual(SLATE)
      await choose('Mansard')

      expect(session.getProject().paint?.[surfaceKey(surface)]).toEqual(SLATE)
    },
  )
})
