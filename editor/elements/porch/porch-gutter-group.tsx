import type { ReactElement } from 'react'
import {
  porchGutterFit,
  porchGutterSides,
  type PeriodId,
  type Porch,
  type UnitSystem,
} from '../../../core'
import { gutteredEaves, gutterOfPeriod, newGutterLike } from '../roof/guttered-eaves'
import { GutterGroup, type GutterGroupProps } from '../roof/roof-gutter-group'
import { porchRoofSideNames } from './porch-roof-side-names'

export interface PorchGutterGroupProps {
  porch: Porch
  units: UnitSystem
  northBearing?: number | undefined
  period: PeriodId
  onChange: GutterGroupProps['onChange']
}

/** The box gutters of a porch roof. Shows nothing while the roof has no open eave to carry one. */
export function PorchGutterGroup({
  porch,
  units,
  northBearing,
  period,
  onChange,
}: PorchGutterGroupProps): ReactElement | null {
  const eaves = porchGutterSides(porch)
  if (eaves.length === 0) return null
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
