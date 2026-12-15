import { preferencesForUnits, type Roof, type UnitSystem } from '../../../core'
import { Button } from '../../design-system'
import { LengthField } from '../../plan/length-field'

interface RoofPlateHeightProps {
  roof: Roof
  units: UnitSystem
  plateHeight: number
  belowWalls: boolean
  onCommit: (plateHeight: number) => void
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
  const commitUnlessFollowingWalls = (committed: number) => {
    if (roof.plateHeight === undefined && committed === plateHeight) return
    onCommit(committed)
  }
  return (
    <>
      <LengthField
        inputId={`roof-plate-height-${roof.id}`}
        label="Plate height"
        valueMm={plateHeight}
        preferences={preferencesForUnits(units)}
        onCommitMm={commitUnlessFollowingWalls}
      />
      <Button disabled={roof.plateHeight === undefined} onClick={onUseWallHeight}>
        Use wall height
      </Button>
      {belowWalls ? (
        <p role="status">
          The plate height is below the wall height, so the walls show through the roof.
        </p>
      ) : null}
    </>
  )
}
