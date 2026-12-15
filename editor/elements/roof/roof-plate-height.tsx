import { preferencesForUnits, type Roof, type UnitSystem } from '../../../core'
import { Button } from '../../design-system'
import { LengthField } from '../../plan/length-field'

interface RoofPlateHeightProps {
  roof: Roof
  units: UnitSystem
  wallHeight: number
  onCommit: (plateHeight: number) => void
  onUseWallHeight: () => void
}

export function RoofPlateHeight({
  roof,
  units,
  wallHeight,
  onCommit,
  onUseWallHeight,
}: RoofPlateHeightProps) {
  const plateHeight = roof.plateHeight ?? wallHeight
  return (
    <>
      <LengthField
        inputId={`roof-plate-height-${roof.id}`}
        label="Plate height"
        valueMm={plateHeight}
        preferences={preferencesForUnits(units)}
        onCommitMm={onCommit}
      />
      <Button disabled={roof.plateHeight === undefined} onClick={onUseWallHeight}>
        Use wall height
      </Button>
      {plateHeight < wallHeight ? (
        <p role="status">
          The plate height is below the wall height, so the walls show through the roof.
        </p>
      ) : null}
    </>
  )
}
