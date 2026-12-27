import { expect, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import {
  SurfaceSelectionProvider,
  createSurfaceSelectionStore,
  type SurfaceSelectionStore,
} from '../../../bridge'
import {
  createFloor,
  porchSceneNode,
  type Porch,
  type ProjectCommand,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../../../core'
import { SAMPLE_PORCH_CONTEXT, samplePorch } from '../../../core/porch/porch-samples-test-support'
import { PorchFinishSection } from './porch-finish-section'

const floor = createFloor('Ground', { id: 'floor-1', ...SAMPLE_PORCH_CONTEXT.floor })

export function activeStore(active?: SurfaceRef): SurfaceSelectionStore {
  const store = createSurfaceSelectionStore()
  if (active !== undefined) store.select(active)
  return store
}

interface SectionOptions {
  porch?: Porch
  northBearing?: number
  store?: SurfaceSelectionStore
  dispatch?: (command: ProjectCommand) => void
  treatmentFor?: (ref: SurfaceRef) => SurfaceTreatment | undefined
}

export function renderSection({
  porch = samplePorch(),
  northBearing,
  store = createSurfaceSelectionStore(),
  dispatch = vi.fn(),
  treatmentFor = () => undefined,
}: SectionOptions = {}) {
  const node = porchSceneNode(porch, { floor, gradeElevation: SAMPLE_PORCH_CONTEXT.gradeElevation })
  return render(
    <SurfaceSelectionProvider store={store}>
      <PorchFinishSection
        porch={porch}
        node={node}
        northBearing={northBearing}
        treatmentFor={treatmentFor}
        recent={[]}
        dispatch={dispatch}
      />
    </SurfaceSelectionProvider>,
  )
}

type ChoiceGroup = 'Applies to' | 'Roof plane' | 'Flight'

function buttonsOf(group: ChoiceGroup): HTMLElement[] {
  return within(screen.getByRole('group', { name: group })).getAllByRole('button')
}

function labelsOf(group: ChoiceGroup): (string | null)[] {
  return buttonsOf(group).map((button) => button.textContent)
}

function pressedOf(group: ChoiceGroup): (string | null)[] {
  return buttonsOf(group)
    .filter((button) => button.getAttribute('aria-pressed') === 'true')
    .map((button) => button.textContent)
}

function buttonOf(group: ChoiceGroup, name: string): HTMLElement {
  return within(screen.getByRole('group', { name: group })).getByRole('button', { name })
}

export function partLabels(): (string | null)[] {
  return labelsOf('Applies to')
}

export function pressedParts(): (string | null)[] {
  return pressedOf('Applies to')
}

export function partButton(name: string): HTMLElement {
  return buttonOf('Applies to', name)
}

export function expectOneCommand(dispatch: ReturnType<typeof vi.fn>, expected: ProjectCommand) {
  expect(dispatch).toHaveBeenCalledTimes(1)
  const sent = dispatch.mock.calls[0]?.[0] as ProjectCommand
  expect(sent.type).toBe(expected.type)
  expect(sent.params).toEqual(expected.params)
}

export function planeLabels(): (string | null)[] {
  return labelsOf('Roof plane')
}

export function pressedPlanes(): (string | null)[] {
  return pressedOf('Roof plane')
}

export function planeButton(name: string): HTMLElement {
  return buttonOf('Roof plane', name)
}

export function flightLabels(): (string | null)[] {
  return labelsOf('Flight')
}

export function pressedFlights(): (string | null)[] {
  return pressedOf('Flight')
}

export function flightButton(name: string): HTMLElement {
  return buttonOf('Flight', name)
}

export function flightGroup(): HTMLElement | null {
  return screen.queryByRole('group', { name: 'Flight' })
}

export function swatch(of: { name: string }): HTMLElement {
  return screen.getByRole('button', { name: of.name })
}

export function clearButton(): HTMLElement | null {
  return screen.queryByRole('button', { name: /^Same as/ })
}
