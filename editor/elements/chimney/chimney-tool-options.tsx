import { useId, type ReactElement } from 'react'
import { AngleField } from '../../plan/angle-field'
import { useChimneyToolRotation } from './chimney-tool-rotation'

export function ChimneyToolOptions(): ReactElement {
  const { rotation, setRotation } = useChimneyToolRotation()
  // The key reseeds the field when R turns the held rotation, since the field seeds once.
  return (
    <AngleField
      key={rotation}
      inputId={useId()}
      label="Placement angle (deg)"
      rotation={rotation}
      onCommit={setRotation}
    />
  )
}
