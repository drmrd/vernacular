import type { ReactNode } from 'react'

// Plain form controls for the fade-by-distance try-out panel (issue #744, a local spike).
// Native radios and range inputs inside labelled fieldsets, so every control is reachable
// with the keyboard and named for assistive technology without extra wiring.

export interface Choice<T extends string> {
  value: T
  label: string
}

interface ChoiceGroupProps<T extends string> {
  legend: string
  name: string
  choices: readonly Choice<T>[]
  value: T
  onChange: (value: T) => void
}

const FIELDSET_STYLE = { border: '1px solid #bbb', margin: '6px 0', padding: '4px 8px' }
const ROW_STYLE = { display: 'block', margin: '2px 0' }

/** A labelled group of radio buttons, one per choice. */
export function ChoiceGroup<T extends string>(props: ChoiceGroupProps<T>) {
  const { legend, name, choices, value, onChange } = props
  return (
    <fieldset style={FIELDSET_STYLE}>
      <legend>{legend}</legend>
      {choices.map((choice) => (
        <label key={choice.value} style={ROW_STYLE}>
          <input
            type="radio"
            name={name}
            value={choice.value}
            checked={value === choice.value}
            onChange={() => onChange(choice.value)}
          />{' '}
          {choice.label}
        </label>
      ))}
    </fieldset>
  )
}

/** The range and step of the sliders in one scale, and how a value reads. */
export interface SliderScale {
  max: number
  step: number
  format: (value: number) => string
}

interface DistanceSliderProps {
  label: string
  value: number
  scale: SliderScale
  onChange: (value: number) => void
}

const SLIDER_STYLE = { width: '100%' }
const VALUE_STYLE = { fontVariantNumeric: 'tabular-nums', fontWeight: 600 }

/** A labelled slider with its present value written beside the label. */
export function DistanceSlider({ label, value, scale, onChange }: DistanceSliderProps) {
  return (
    <label style={ROW_STYLE}>
      {label}: <span style={VALUE_STYLE}>{scale.format(value)}</span>
      <input
        type="range"
        min={0}
        max={scale.max}
        step={scale.step}
        value={value}
        aria-valuetext={scale.format(value)}
        onChange={(event) => onChange(Number(event.target.value))}
        style={SLIDER_STYLE}
      />
    </label>
  )
}

/** A titled block of plain text in the panel. */
export function Note({ title, children }: { title: string; children: ReactNode }) {
  return (
    <p style={{ margin: '6px 0' }}>
      <strong>{title}:</strong> {children}
    </p>
  )
}
