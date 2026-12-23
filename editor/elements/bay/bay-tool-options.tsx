import { useId, type ReactElement } from 'react'
import { builtinBayTypes, bayTypeNamed } from '../../../core'
import { Field, Stack } from '../../design-system'
import { chooseBayToolPreset, chooseBayToolType, useBayToolChoice } from './bay-tool-choice'

/** The type and the preset of the next bay the Bay window tool places. */
export function BayToolOptions(): ReactElement {
  const { type, preset } = useBayToolChoice()
  const typeId = useId()
  const presetId = useId()
  return (
    <Stack>
      <Field htmlFor={typeId} label="Bay type">
        <select
          id={typeId}
          value={type}
          onChange={(event) => chooseBayToolType(event.target.value)}
        >
          {Object.values(builtinBayTypes.entries).map((bayType) => (
            <option key={bayType.id} value={bayType.id}>
              {bayType.label}
            </option>
          ))}
        </select>
      </Field>
      <Field htmlFor={presetId} label="Bay preset">
        <select
          id={presetId}
          value={preset}
          onChange={(event) => chooseBayToolPreset(event.target.value)}
        >
          {bayTypeNamed(type).presets.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </select>
      </Field>
    </Stack>
  )
}
