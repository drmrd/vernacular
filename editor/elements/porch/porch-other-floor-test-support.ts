import { act } from '@testing-library/react'
import { PORCH_KIND_ID, type Porch } from '../../../core'
import { UPPER_FLOOR_ID } from '../roof/roof-tool-test-support'
import type { mountSelectedPorch } from './porch-steps-test-support'

type Mounted = Pick<
  ReturnType<typeof mountSelectedPorch>,
  'changeActiveFloor' | 'selection' | 'porch'
>

/** A selection of that porch and nothing else. */
export function onlyThePorch(porch: Porch) {
  return [{ kind: PORCH_KIND_ID, id: porch.id }]
}

/**
 * Shows the upper floor and selects the porch of the ground floor again, as a pick of it in the 3D
 * view does.
 */
export function selectThePorchFromTheUpperFloor({
  changeActiveFloor,
  selection,
  porch,
}: Mounted): void {
  changeActiveFloor(UPPER_FLOOR_ID)
  act(() => selection.setSelection(onlyThePorch(porch)))
}
