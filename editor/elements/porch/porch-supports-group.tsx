import type { ReactElement } from 'react'
import {
  DEFAULT_PORCH_SUPPORTS,
  porchParametersOf,
  porchParametersWithout,
  preferencesForUnits,
  type PorchSupports,
} from '../../../core'
import { Segmented, Stack } from '../../design-system'
import { LengthField } from '../../plan/length-field'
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
    const shape = SHAPE_OPTIONS.find((option) => option.value === value)?.value
    if (shape === undefined || shape === supports.shape) return
    onPress({ ...stored, supports: { ...supports, shape } })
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
        <LengthField
          key={key}
          inputId={`porch-${idPart}-${porch.id}`}
          label={label}
          valueMm={supports[key]}
          preferences={preferencesForUnits(units)}
          onCommitMm={(value) => onCommit({ ...stored, supports: { ...supports, [key]: value } })}
        />
      ))}
    </>
  )
}

export function PorchSupportsGroup(props: PorchPartProps): ReactElement {
  const { porch, onPress } = props
  const { supports } = porch
  const toggle = () =>
    onPress(
      supports === undefined
        ? { ...porchParametersOf(porch), supports: DEFAULT_PORCH_SUPPORTS }
        : porchParametersWithout(porch, 'supports'),
    )
  return (
    <div role="group" aria-label="Supports">
      <Stack gap="space-2">
        <label>
          <input type="checkbox" checked={supports !== undefined} onChange={toggle} />
          Supports
        </label>
        {supports !== undefined && <SupportsFields {...props} supports={supports} />}
      </Stack>
    </div>
  )
}
