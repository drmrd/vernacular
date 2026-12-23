import type { ReactElement } from 'react'
import {
  DEFAULT_PORCH_SUPPORTS,
  porchParametersOf,
  preferencesForUnits,
  type PorchSupports,
} from '../../../core'
import { Segmented } from '../../design-system'
import { LiveLengthField } from '../../plan/length-field'
import { changedChoice } from './porch-option-choice'
import { PorchPartGroup } from './porch-part-group'
import type { PorchPartProps } from './porch-part-props'

type SupportsLengthKey = 'columnWidth' | 'maximumSpacing' | 'pierHeight' | 'pierWidth'

const SUPPORTS_LENGTH_FIELDS: { key: SupportsLengthKey; label: string; idPart: string }[] = [
  { key: 'columnWidth', label: 'Column width', idPart: 'column-width' },
  { key: 'maximumSpacing', label: 'Largest spacing', idPart: 'largest-spacing' },
  { key: 'pierHeight', label: 'Pier height', idPart: 'pier-height' },
  { key: 'pierWidth', label: 'Pier width', idPart: 'pier-width' },
]

const SHAPE_OPTIONS: { value: PorchSupports['shape']; label: string }[] = [
  { value: 'round', label: 'Round' },
  { value: 'square', label: 'Square' },
]

interface SupportsFieldsProps extends PorchPartProps {
  supports: PorchSupports
}

function SupportsFields({ porch, units, supports, onCommit, onPress }: SupportsFieldsProps) {
  const stored = porchParametersOf(porch)
  const chooseShape = (value: string) => {
    const shape = changedChoice(SHAPE_OPTIONS, value, supports.shape)
    if (shape !== undefined) onPress({ ...stored, supports: { ...supports, shape } })
  }
  return (
    <>
      <Segmented
        label="Shape"
        options={SHAPE_OPTIONS}
        value={supports.shape}
        onSelect={chooseShape}
      />
      {SUPPORTS_LENGTH_FIELDS.map(({ key, label, idPart }) => (
        <LiveLengthField
          key={key}
          inputId={`porch-${idPart}-${porch.id}`}
          label={label}
          valueMm={supports[key]}
          preferences={preferencesForUnits(units)}
          onApplyMm={(value, apply) =>
            onCommit({ ...stored, supports: { ...supports, [key]: value } }, apply)
          }
        />
      ))}
    </>
  )
}

export function PorchSupportsGroup(props: PorchPartProps): ReactElement {
  const { porch, onPress } = props
  const { supports } = porch
  return (
    <PorchPartGroup
      porch={porch}
      part="supports"
      label="Supports"
      defaultValue={DEFAULT_PORCH_SUPPORTS}
      onPress={onPress}
    >
      {supports !== undefined && <SupportsFields {...props} supports={supports} />}
    </PorchPartGroup>
  )
}
