import type { ReactElement } from 'react'
import type { BayFace } from '../../../core'
import { Segmented, type SegmentedOption } from '../../design-system'
import { chooseBayMeasureFace, useBayMeasureFace } from './bay-measure-face-store'

const FACE_OPTIONS: SegmentedOption[] = [
  { value: 'outer', label: 'Outer face' },
  { value: 'inner', label: 'Inner face' },
]

/** Picks the outer or the inner face of the walls of a bay for its lengths. */
export function BayMeasureFaceChoice(): ReactElement {
  const face = useBayMeasureFace()
  return (
    <Segmented
      label="Measure at"
      options={FACE_OPTIONS}
      value={face}
      onSelect={(value) => chooseBayMeasureFace(value as BayFace)}
    />
  )
}
