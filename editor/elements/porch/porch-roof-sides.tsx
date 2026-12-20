import type { ReactElement } from 'react'
import {
  porchOutlineWithSideKind,
  porchRoofSides,
  type Porch,
  type PorchEdge,
  type RoofEdgeKind,
} from '../../../core'
import { Segmented, Stack } from '../../design-system'
import { AGAINST_A_WALL } from '../roof/against-a-wall'
import { changedChoice } from './porch-option-choice'
import { porchRoofSideNames } from './porch-roof-side-names'

const KIND_OPTIONS: { value: RoofEdgeKind; label: string }[] = [
  { value: 'eave', label: 'Eave' },
  { value: 'gable', label: 'Gable' },
  { value: 'abutting', label: AGAINST_A_WALL },
]

interface PorchRoofSidesProps {
  porch: Porch
  northBearing?: number | undefined
  /** A press with the outline it gives. A refused press shows the rule's sentence. */
  onPressOutline: (outline: PorchEdge[]) => void
}

/** One row for each roof side: its name and one button for each roof edge kind. */
export function PorchRoofSides({
  porch,
  northBearing,
  onPressOutline,
}: PorchRoofSidesProps): ReactElement {
  const names = porchRoofSideNames(porch, northBearing)
  return (
    <Stack gap="space-2">
      {porchRoofSides(porch).map((side) => {
        const [firstEdgeId = ''] = side.edgeIds
        const name = names.get(firstEdgeId) ?? ''
        return (
          <Stack key={firstEdgeId} gap="space-1">
            {/* Hidden from assistive tech: the Segmented group already has the same name. */}
            <span aria-hidden="true">{name}</span>
            <Segmented
              label={name}
              wrap
              options={KIND_OPTIONS}
              value={side.kind}
              onSelect={(value) => {
                const kind = changedChoice(KIND_OPTIONS, value, side.kind)
                if (kind !== undefined) onPressOutline(porchOutlineWithSideKind(porch, side, kind))
              }}
            />
          </Stack>
        )
      })}
    </Stack>
  )
}
