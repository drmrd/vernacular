import { useRef, useState, type MouseEvent, type ReactElement } from 'react'
import type { AssumedUnit, UnitSystem } from '../../core'
import { Field, isComposingKey } from '../design-system'
import { entryUnitOf, inUnit, readKnownDistance, type KnownDistance } from './known-distance'
import { UnitPicker } from './length-field'

const LABEL = 'Known distance'
const HINT = 'Set a known distance to scale the image'

export interface KnownDistanceEntry {
  value: KnownDistance
  units: UnitSystem
  onChange: (next: KnownDistance) => void
}

// A typed text stands for itself, so the exact length behind the old text goes.
function withText({ pickedUnit }: KnownDistance, text: string): KnownDistance {
  return { text, ...(pickedUnit && { pickedUnit }) }
}

/**
 * The known distance of a calibration. Unlike a `LengthField` it holds each entry as it stands, also
 * a refused one, so that the plan never calibrates with a distance that the field no longer shows.
 */
export function KnownDistanceField(props: KnownDistanceEntry & { inputId: string }): ReactElement {
  const { inputId, value, units, onChange } = props
  const inputRef = useRef<HTMLInputElement>(null)
  const [checked, setChecked] = useState(false)
  const reading = readKnownDistance(value, units)
  const refusal = checked && reading.status === 'refused' ? reading.sentence : undefined

  // The blur would check the entry before its unit changes.
  function keepInputFocus(event: MouseEvent): void {
    if (document.activeElement === inputRef.current) event.preventDefault()
  }

  function typeText(text: string): void {
    setChecked(false)
    onChange(withText(value, text))
  }

  return (
    <div className="length-field">
      <Field htmlFor={inputId} label={LABEL} hint={refusal ?? HINT}>
        <input
          ref={inputRef}
          id={inputId}
          type="text"
          value={value.text}
          aria-invalid={refusal ? 'true' : undefined}
          onChange={(event) => typeText(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !isComposingKey(event)) setChecked(true)
          }}
          onBlur={() => setChecked(true)}
        />
      </Field>
      <UnitPicker
        label={LABEL}
        system={units}
        entryUnit={entryUnitOf(value, units)}
        onSelect={(unit) => onChange(inUnit(value, units, unit as AssumedUnit))}
        onPress={keepInputFocus}
      />
    </div>
  )
}
