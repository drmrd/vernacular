import { useId, type ReactElement } from 'react'
import { AngleField } from '../../plan/angle-field'
import { useChimneyToolRotation } from './chimney-tool-rotation'

export function ChimneyToolOptions(): ReactElement {
  const { rotation, setRotation } = useChimneyToolRotation()

  return (
    <AngleField
      inputId={useId()}
      label="Placement angle (deg)"
      rotation={rotation}
      onCommit={setRotation}
      onTypedAngle={setRotation}
    />
  )
}
