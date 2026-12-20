import { useId, useState, type ReactElement } from 'react'
import { AngleField } from '../../plan/angle-field'
import { useChimneyToolRotation } from './chimney-tool-rotation'

export function ChimneyToolOptions(): ReactElement {
  const { rotation, setRotation } = useChimneyToolRotation()
  const [field, setField] = useState({ rotation, seeding: 0 })
  if (field.rotation !== rotation) setField({ rotation, seeding: field.seeding + 1 })

  function hold(typed: number): void {
    setField({ ...field, rotation: typed })
    setRotation(typed)
  }

  // The field seeds once, so a turn with R remounts it. A typed angle does not, which keeps its focus.
  return (
    <AngleField
      key={field.seeding}
      inputId={useId()}
      label="Placement angle (deg)"
      rotation={rotation}
      onCommit={hold}
      onTypedAngle={hold}
    />
  )
}
