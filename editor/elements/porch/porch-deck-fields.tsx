import type { ReactElement } from 'react'
import {
  porchParametersOf,
  porchParametersWithout,
  preferencesForUnits,
  type PorchWallTie,
} from '../../../core'
import { Segmented } from '../../design-system'
import { LiveLengthField } from '../../plan/length-field'
import { LivePlateHeightField } from '../plate-height-field'
import { changedChoice } from './porch-option-choice'
import type { PorchPartProps } from './porch-part-props'

export interface PorchDeckFieldsProps extends PorchPartProps {
  /** The stored plate height, or the wall height of the floor. */
  plateHeight: number
}

const WALL_TIE_OPTIONS: { value: PorchWallTie; label: string }[] = [
  { value: 'column', label: 'Column' },
  { value: 'ledger', label: 'Ledger' },
]

export function PorchDeckFields({
  porch,
  units,
  plateHeight,
  onCommit,
  onPress,
}: PorchDeckFieldsProps): ReactElement {
  const stored = porchParametersOf(porch)
  const currentTie = porch.wallTie ?? 'column'
  const chooseTie = (value: string) => {
    const wallTie = changedChoice(WALL_TIE_OPTIONS, value, currentTie)
    if (wallTie !== undefined) onPress({ ...stored, wallTie })
  }
  return (
    <>
      <LiveLengthField
        inputId={`porch-deck-drop-${porch.id}`}
        label="Deck drop"
        valueMm={porch.deckDrop}
        preferences={preferencesForUnits(units)}
        onApplyMm={(deckDrop, apply) => onCommit({ ...stored, deckDrop }, apply)}
      />
      <LivePlateHeightField
        inputId={`porch-plate-height-${porch.id}`}
        units={units}
        plateHeight={plateHeight}
        followsWalls={porch.plateHeight === undefined}
        onApply={(typed, apply) => onCommit({ ...stored, plateHeight: typed }, apply)}
        onUseWallHeight={() => onPress(porchParametersWithout(porch, 'plateHeight'))}
      />
      <Segmented
        label="Wall tie"
        options={WALL_TIE_OPTIONS}
        value={currentTie}
        onSelect={chooseTie}
      />
    </>
  )
}
