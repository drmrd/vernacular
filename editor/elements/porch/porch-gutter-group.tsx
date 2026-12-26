import type { ReactElement } from 'react'
import {
  porchGutterFit,
  porchGutterSides,
  type PeriodId,
  type Porch,
  type RoofGutter,
  type UnitSystem,
} from '../../../core'
import type { CommitOutcome } from '../../plan/rejection-message'
import type { ApplyCommand } from '../../plan/use-live-edit'
import { gutteredEaves, gutterOfPeriod, newGutterLike } from '../roof/guttered-eaves'
import { GutterGroup } from '../roof/roof-gutter-group'
import { porchRoofSideNames } from './porch-roof-side-names'

export interface PorchGutterGroupProps {
  porch: Porch
  units: UnitSystem
  northBearing?: number | undefined
  period: PeriodId
  /** Changes a size through `apply`, the live edit of its field. A press has no `apply`. */
  onChange: (gutters: Record<string, RoofGutter | null>, apply?: ApplyCommand) => CommitOutcome
}

/** The box gutters of a porch roof. */
export function PorchGutterGroup({
  porch,
  units,
  northBearing,
  period,
  onChange,
}: PorchGutterGroupProps): ReactElement {
  const eaves = porchGutterSides(porch)
  return (
    <GutterGroup
      ownerId={porch.id}
      eaves={eaves}
      names={porchRoofSideNames(porch, northBearing)}
      fit={porchGutterFit(porch)}
      units={units}
      newGutter={newGutterLike(gutteredEaves(eaves), gutterOfPeriod(period))}
      onChange={onChange}
    />
  )
}
