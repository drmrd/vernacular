import { useEffect, useRef } from 'react'
import {
  removeUnderlay,
  setUnderlayOpacity,
  setUnderlayVisibility,
  UNDERLAY_OPACITY_RANGE,
  type ProjectCommand,
  type Underlay,
} from '../../core'
import { Button, Field } from '../design-system'
import { useLiveEdit } from './use-live-edit'

const OPACITY_STEP = 0.05
const PERCENT = 100

export interface UnderlayPanelProps {
  floorId: string
  underlays: readonly Underlay[]
  dispatch: (command: ProjectCommand) => void
  onLoadImage: () => void
  onCalibrate: (underlayId: string) => void
  armedUnderlayId?: string | null
  knownDistance?: string
  onKnownDistanceChange?: (value: string) => void
}

export interface UnderlayRowProps {
  floorId: string
  underlay: Underlay
  label: string
  dispatch: (command: ProjectCommand) => void
  onCalibrate: (underlayId: string) => void
  calibrating?: boolean
  knownDistance?: string
  onKnownDistanceChange?: (value: string) => void
}

export function UnderlayRow(props: UnderlayRowProps) {
  const { floorId, underlay, label, dispatch, onCalibrate, calibrating, ...calibration } = props
  const opacityInputId = `underlay-opacity-${underlay.id}`
  const visibleInputId = `underlay-visible-${underlay.id}`
  return (
    <fieldset>
      <legend>{label}</legend>
      <Field htmlFor={opacityInputId} label="Opacity">
        <OpacitySlider id={opacityInputId} floorId={floorId} underlay={underlay} />
        <span aria-hidden="true">{Math.round(underlay.opacity * PERCENT)}%</span>
      </Field>
      <Field htmlFor={visibleInputId} label="Visible">
        <input
          id={visibleInputId}
          type="checkbox"
          checked={underlay.visible}
          onChange={() => dispatch(setUnderlayVisibility(floorId, underlay.id, !underlay.visible))}
        />
      </Field>
      <Button onClick={() => onCalibrate(underlay.id)}>Calibrate</Button>
      {calibrating ? <CalibrationDistanceEntry underlay={underlay} {...calibration} /> : null}
      <Button onClick={() => dispatch(removeUnderlay(floorId, underlay.id))}>Remove</Button>
    </fieldset>
  )
}

type OpacitySliderProps = Pick<UnderlayRowProps, 'floorId' | 'underlay'> & { id: string }

function OpacitySlider({ id, floorId, underlay }: OpacitySliderProps) {
  const liveEdit = useLiveEdit()
  const slider = useRef<HTMLInputElement>(null)
  // React's onChange follows `input`. Only the native `change` event marks the end of a drag.
  useEffect(() => {
    const input = slider.current
    const commit = () => liveEdit.commit()
    input?.addEventListener('change', commit)
    return () => input?.removeEventListener('change', commit)
  }, [liveEdit])
  return (
    <input
      ref={slider}
      id={id}
      type="range"
      min={UNDERLAY_OPACITY_RANGE.min}
      max={UNDERLAY_OPACITY_RANGE.max}
      step={OPACITY_STEP}
      value={underlay.opacity}
      onChange={(event) =>
        liveEdit.apply(setUnderlayOpacity(floorId, underlay.id, Number(event.target.value)))
      }
      onBlur={() => liveEdit.commit()}
    />
  )
}

type CalibrationDistanceEntryProps = Pick<
  UnderlayRowProps,
  'underlay' | 'knownDistance' | 'onKnownDistanceChange'
>

function CalibrationDistanceEntry({
  underlay,
  knownDistance,
  onKnownDistanceChange,
}: CalibrationDistanceEntryProps) {
  const distanceInputId = `underlay-distance-${underlay.id}`

  return (
    <Field
      htmlFor={distanceInputId}
      label="Known distance"
      hint="Set a known distance to scale the image"
    >
      <input
        id={distanceInputId}
        type="text"
        value={knownDistance ?? ''}
        onChange={(event) => onKnownDistanceChange?.(event.target.value)}
      />
    </Field>
  )
}
