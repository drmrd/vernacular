import type { ReactElement } from 'react'
import {
  porchRoofFormChange,
  porchRoofShapeOf,
  porchRoofShapes,
  type PeriodId,
  type Porch,
  type PorchRoofFormChange,
} from '../../../core'
import { RoofFormButtons } from '../roof/roof-form-buttons'

interface PorchRoofFormProps {
  porch: Porch
  /** The period whose starting values a press on a shape gives. */
  period: PeriodId
  /** A press with the edge kinds and the roof it gives. A refused press shows the rule's sentence. */
  onPressForm: (change: PorchRoofFormChange) => void
}

export function PorchRoofForm({ porch, period, onPressForm }: PorchRoofFormProps): ReactElement {
  const currentShape = porchRoofShapeOf(porch)
  return (
    <RoofFormButtons
      label="Roof form"
      shapes={porchRoofShapes(porch)}
      currentShape={currentShape}
      onChoose={(shape) => {
        if (shape !== currentShape) onPressForm(porchRoofFormChange(porch, shape, period))
      }}
    />
  )
}
