import type { Roof, UnitSystem } from '../../../core'
import { LivePlateHeightField } from '../plate-height-field'
import type { CommitOutcome } from '../../plan/rejection-message'
import type { ApplyCommand } from '../../plan/use-live-edit'

interface RoofPlateHeightProps {
  roof: Roof
  units: UnitSystem
  plateHeight: number
  belowWalls: boolean
  onCommit: (plateHeight: number, apply: ApplyCommand) => CommitOutcome
  onUseWallHeight: () => void
}

export function RoofPlateHeight({
  roof,
  units,
  plateHeight,
  belowWalls,
  onCommit,
  onUseWallHeight,
}: RoofPlateHeightProps) {
  return (
    <>
      <LivePlateHeightField
        inputId={`roof-plate-height-${roof.id}`}
        units={units}
        plateHeight={plateHeight}
        followsWalls={roof.plateHeight === undefined}
        onApply={onCommit}
        onUseWallHeight={onUseWallHeight}
      />
      {belowWalls ? (
        <p role="status">
          The plate height is below the wall height, so the roof cuts the walls off below their full
          height.
        </p>
      ) : null}
    </>
  )
}
