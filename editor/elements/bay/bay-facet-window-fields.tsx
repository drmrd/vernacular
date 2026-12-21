import { useState, type ReactElement } from 'react'
import type {
  Bay,
  BayFace,
  BayFacetWindow,
  FacetWindowChange,
  UnitPreferences,
} from '../../../core'
import { Field } from '../../design-system'
import { LengthField } from '../../plan/length-field'
import type { CommitOutcome } from '../../plan/rejection-message'
import { groupedOpeningTypes, openingTypeLabel } from '../../plan/opening-type-options'
import { defaultFacetWindow } from './bay-default-glazing'
import { facetsFromTheLeft } from './bay-facet-names'
import { windowOffset, windowPosition, type FacetAtFace } from './bay-window-position'

export interface BayFacetWindowFieldsProps {
  bay: Bay
  /** The effective thickness of the host wall. */
  hostThickness: number
  /** The face of the walls that the window position is read along. */
  face: BayFace
  preferences: UnitPreferences
  /** A refused change gives back its rejection, and the field shows the message of the rule. */
  onWindowChange: (change: FacetWindowChange) => CommitOutcome
}

interface FacetPickerProps {
  bay: Bay
  picked: number
  onPick: (facet: number) => void
}

function FacetPicker({ bay, picked, onPick }: FacetPickerProps): ReactElement {
  const selectId = `bay-facet-${bay.id}`
  return (
    <Field htmlFor={selectId} label="Facet">
      <select id={selectId} value={picked} onChange={(event) => onPick(Number(event.target.value))}>
        {facetsFromTheLeft(bay).map(({ index, name }) => (
          <option key={index} value={index}>
            {name}
          </option>
        ))}
      </select>
    </Field>
  )
}

export interface WindowTypeFieldProps {
  inputId: string
  label: string
  type: string
  onChoose: (type: string) => void
}

export function WindowTypeField({
  inputId,
  label,
  type,
  onChoose,
}: WindowTypeFieldProps): ReactElement {
  return (
    <Field htmlFor={inputId} label={label}>
      <select id={inputId} value={type} onChange={(event) => onChoose(event.target.value)}>
        {groupedOpeningTypes().windows.map((windowType) => (
          <option key={windowType.id} value={windowType.id}>
            {openingTypeLabel(windowType)}
          </option>
        ))}
      </select>
    </Field>
  )
}

interface FacetWindowSettingsProps {
  at: FacetAtFace
  window: BayFacetWindow
  preferences: UnitPreferences
  onWindow: (window: BayFacetWindow) => CommitOutcome
}

function FacetWindowSettings({ at, window, preferences, onWindow }: FacetWindowSettingsProps) {
  const inputId = (name: string) => `bay-window-${name}-${at.bay.id}`
  const length = (name: string, label: string, valueMm: number | undefined) => ({
    inputId: inputId(name),
    label,
    valueMm,
    preferences,
  })
  const { width, ...withoutWidth } = window
  return (
    <>
      <WindowTypeField
        inputId={inputId('type')}
        label="Window type"
        type={window.type}
        onChoose={(type) => onWindow({ ...window, type })}
      />
      <LengthField
        {...length('width', 'Window width', width)}
        onCommitMm={(committed) => onWindow({ ...window, width: committed })}
        onClear={() => onWindow(withoutWidth)}
      />
      <LengthField
        {...length('height', 'Window height', window.height)}
        onCommitMm={(height) => onWindow({ ...window, height })}
      />
      <LengthField
        {...length('sill-height', 'Sill height', window.sillHeight)}
        onCommitMm={(sillHeight) => onWindow({ ...window, sillHeight })}
      />
      <LengthField
        {...length('position', 'Window position', windowPosition(at, window))}
        onCommitMm={(position) =>
          onWindow({ ...window, offset: windowOffset(at, window, position) })
        }
      />
    </>
  )
}

/** The window of one facet of a bay, picked by the name of the facet. */
export function BayFacetWindowFields(props: BayFacetWindowFieldsProps): ReactElement {
  const { bay, hostThickness, face, preferences, onWindowChange } = props
  const [picked, setPicked] = useState(() => (facetsFromTheLeft(bay)[0] as { index: number }).index)
  const window = bay.facets?.[picked]?.window
  const onWindow = (changed: BayFacetWindow) => onWindowChange({ facet: picked, window: changed })
  return (
    <>
      <FacetPicker bay={bay} picked={picked} onPick={setPicked} />
      <label>
        <input
          type="checkbox"
          checked={window !== undefined}
          onChange={(event) =>
            onWindowChange(
              event.target.checked
                ? { facet: picked, window: defaultFacetWindow(bay) }
                : { facet: picked },
            )
          }
        />
        Window
      </label>
      {window === undefined ? null : (
        <FacetWindowSettings
          at={{ bay, hostThickness, face, facet: picked }}
          window={window}
          preferences={preferences}
          onWindow={onWindow}
        />
      )}
    </>
  )
}
