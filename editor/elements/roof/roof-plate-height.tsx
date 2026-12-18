import type { Roof, UnitSystem } from '../../../core'
import { PlateHeightField } from '../plate-height-field'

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
  return (
    <>
      <PlateHeightField
        inputId={`roof-plate-height-${roof.id}`}
        units={units}
        plateHeight={plateHeight}
        followsWalls={roof.plateHeight === undefined}
        onCommit={onCommit}
        onUseWallHeight={onUseWallHeight}
      />
      {belowWalls ? (
        <p role="status">
          The plate height is below the wall height, so the walls show through the roof.
        </p>
      ) : null}
    </>
  )
}
