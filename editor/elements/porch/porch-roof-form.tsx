import type { ReactElement } from 'react'
import {
  porchOutlineForForm,
  porchRoofFormOf,
  porchRoofForms,
  type Porch,
  type PorchEdge,
} from '../../../core'
import { RoofFormButtons } from '../roof/roof-form-buttons'

interface PorchRoofFormProps {
  porch: Porch
  /** A press with the outline it gives. A refused press shows the rule's sentence. */
  onPressOutline: (outline: PorchEdge[]) => void
}

export function PorchRoofForm({ porch, onPressOutline }: PorchRoofFormProps): ReactElement {
  const currentForm = porchRoofFormOf(porch)
  return (
    <RoofFormButtons
      label="Roof form"
      shapes={porchRoofForms(porch)}
      currentShape={currentForm}
      onChoose={(form) => {
        if (form !== currentForm) onPressOutline(porchOutlineForForm(porch, form))
      }}
    />
  )
}
