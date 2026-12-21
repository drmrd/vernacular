import type { ReactElement } from 'react'
import type { RoofShape } from '../../../core'
import { Segmented, Stack } from '../../design-system'
import type { RoofShapeChoice } from './roof-shape-change'

const SHAPE_LABELS: Record<RoofShapeChoice, string> = {
  hip: 'Hip',
  mansard: 'Mansard',
  gable: 'Gable',
  gambrel: 'Gambrel',
  shed: 'Shed',
}

interface RoofFormButtonsProps<Shape extends RoofShapeChoice> {
  /** The name of the group, on the page and for assistive tech. */
  label: string
  shapes: readonly Shape[]
  currentShape: RoofShape
  onChoose: (shape: Shape) => void
}

/** One button for each shape a roof can take, and "Mixed" beside them when it has none of them. */
export function RoofFormButtons<Shape extends RoofShapeChoice>({
  label,
  shapes,
  currentShape,
  onChoose,
}: RoofFormButtonsProps<Shape>): ReactElement {
  return (
    <div role="group" aria-label={label}>
      <Stack direction="horizontal" gap="space-2">
        <span aria-hidden="true">{label}</span>
        <Segmented
          wrap
          asGroup={false}
          options={shapes.map((shape) => ({ value: shape, label: SHAPE_LABELS[shape] }))}
          value={currentShape}
          onSelect={(value) => {
            const shape = shapes.find((candidate) => candidate === value)
            if (shape !== undefined) onChoose(shape)
          }}
        />
        {currentShape === 'mixed' ? <span>Mixed</span> : null}
      </Stack>
    </div>
  )
}
