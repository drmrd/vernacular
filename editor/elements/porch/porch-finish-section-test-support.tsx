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

function partButtons(): HTMLElement[] {
  return within(screen.getByRole('group', { name: 'Applies to' })).getAllByRole('button')
}

export function partLabels(): (string | null)[] {
  return partButtons().map((button) => button.textContent)
}

export function pressedParts(): (string | null)[] {
  return partButtons()
    .filter((button) => button.getAttribute('aria-pressed') === 'true')
    .map((button) => button.textContent)
}

export function partButton(name: string): HTMLElement {
  return within(screen.getByRole('group', { name: 'Applies to' })).getByRole('button', { name })
}

export function expectOneCommand(dispatch: ReturnType<typeof vi.fn>, expected: ProjectCommand) {
  expect(dispatch).toHaveBeenCalledTimes(1)
  const sent = dispatch.mock.calls[0]?.[0] as ProjectCommand
  expect(sent.type).toBe(expected.type)
  expect(sent.params).toEqual(expected.params)
}

function planeButtons(): HTMLElement[] {
  return within(screen.getByRole('group', { name: 'Roof plane' })).getAllByRole('button')
}

export function planeLabels(): (string | null)[] {
  return planeButtons().map((button) => button.textContent)
}

export function pressedPlanes(): (string | null)[] {
  return planeButtons()
    .filter((button) => button.getAttribute('aria-pressed') === 'true')
    .map((button) => button.textContent)
}

export function planeButton(name: string): HTMLElement {
  return within(screen.getByRole('group', { name: 'Roof plane' })).getByRole('button', { name })
}
