import type { ReactElement, ReactNode } from 'react'
import {
  porchParametersOf,
  porchParametersWithout,
  type Porch,
  type PorchParameters,
  type RemovablePorchParameter,
} from '../../../core'
import { Stack } from '../../design-system'

/** The parts of a porch that a checkbox adds and removes, each with a group of fields. */
export type PorchPart = Exclude<RemovablePorchParameter, 'plateHeight'>

export interface PorchPartGroupProps<Part extends PorchPart> {
  porch: Porch
  part: Part
  /** The name of the group and of its checkbox. */
  label: string
  /** The part a checked box adds to the porch. */
  defaultValue: NonNullable<PorchParameters[Part]>
  /** A checkbox press. Never throws. */
  onPress: (parameters: PorchParameters) => void
  /** The fields of the part, shown while the porch has the part. */
  children: ReactNode
}

export function PorchPartGroup<Part extends PorchPart>({
  porch,
  part,
  label,
  defaultValue,
  onPress,
  children,
}: PorchPartGroupProps<Part>): ReactElement {
  const present = porch[part] !== undefined
  const toggle = () =>
    onPress(
      present
        ? porchParametersWithout(porch, part)
        : { ...porchParametersOf(porch), [part]: defaultValue },
    )
  return (
    <div role="group" aria-label={label}>
      <Stack gap="space-2">
        <label>
          <input type="checkbox" checked={present} onChange={toggle} />
          {label}
        </label>
        {present && children}
      </Stack>
    </div>
  )
}
