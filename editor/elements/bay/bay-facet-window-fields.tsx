import { useState, type ReactElement } from 'react'
import {
  BAY_MESSAGES,
  builtinElementTypes,
  bayRejection,
  defaultFacetWindow,
  facetLengths,
  getEntry,
  openingTypeProjects,
  type Bay,
  type BayFace,
  type BayFacetWindow,
  type ElementType,
  type FacetWindowChange,
  type UnitPreferences,
} from '../../../core'
import { Field, UnknownOption } from '../../design-system'
import { LengthField } from '../../plan/length-field'
import type { CommitOutcome } from '../../plan/rejection-message'
import { groupedOpeningTypes, openingTypeLabel } from '../../plan/opening-type-options'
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
  /** A refused press leaves the bay as it was, and the inspector shows the message of the rule. */
  onWindowPress: (change: FacetWindowChange) => void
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

/** A window type that projects from its wall, such as a garden window, has no place on a facet. */
function fitsInAFacet(windowType: ElementType): boolean {
  return !openingTypeProjects(windowType)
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
  const windowTypes = groupedOpeningTypes().windows.filter(fitsInAFacet)
  const storedType = getEntry(builtinElementTypes, type)
  return (
    <Field htmlFor={inputId} label={label}>
      <select id={inputId} value={type} onChange={(event) => onChoose(event.target.value)}>
        {windowTypes.map((windowType) => (
          <option key={windowType.id} value={windowType.id}>
            {openingTypeLabel(windowType)}
          </option>
        ))}
        <UnknownOption
          value={type}
          known={windowTypes.some((windowType) => windowType.id === type)}
          {...(storedType === undefined ? {} : { label: openingTypeLabel(storedType) })}
        />
      </select>
    </Field>
  )
}

/** The window with no width and no offset of its own, so that it fills its facet. */
function fillingItsFacet(window: BayFacetWindow): BayFacetWindow {
  const filling = { ...window }
  delete filling.width
  delete filling.offset
  return filling
}

interface FacetWindowSettingsProps {
  at: FacetAtFace
  window: BayFacetWindow
  preferences: UnitPreferences
  onWindow: (window: BayFacetWindow) => CommitOutcome
  onPressWindow: (window: BayFacetWindow) => void
}

type WindowMove = Pick<FacetWindowSettingsProps, 'at' | 'window' | 'onWindow'>

/**
 * Moves the drawn window to a typed position. A stored offset can already be too large, and the
 * rules of the bay then let any smaller one pass, so the place is judged here.
 */
function moveWindowTo({ at, window, onWindow }: WindowMove, position: number): CommitOutcome {
  const offset = windowOffset(at, window, position)
  return offset === undefined
    ? { status: 'rejected', rejection: bayRejection(BAY_MESSAGES.windowOffTheFacet) }
    : onWindow({ ...window, offset })
}

function FacetWindowSettings(props: FacetWindowSettingsProps) {
  const { at, window, preferences, onWindow, onPressWindow } = props
  const inputId = (name: string) => `bay-window-${name}-${at.bay.id}`
  const length = (name: string, label: string, valueMm: number | undefined) => ({
    inputId: inputId(name),
    label,
    valueMm,
    preferences,
  })
  const { width } = window
  return (
    <>
      <WindowTypeField
        inputId={inputId('type')}
        label="Window type"
        type={window.type}
        onChoose={(type) => onPressWindow({ ...window, type })}
      />
      <LengthField
        {...length('width', 'Window width', width)}
        onCommitMm={(committed) => onWindow({ ...window, width: committed })}
        onClear={() => onWindow(fillingItsFacet(window))}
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
        onCommitMm={(position) => moveWindowTo(props, position)}
      />
    </>
  )
}

/** The window of one facet of a bay, picked by the name of the facet. */
export function BayFacetWindowFields(props: BayFacetWindowFieldsProps): ReactElement {
  const { bay, hostThickness, face, preferences, onWindowChange, onWindowPress } = props
  const [chosen, setChosen] = useState(() => (facetsFromTheLeft(bay)[0] as { index: number }).index)
  // A change of the count or the type can take the chosen facet away.
  const picked = Math.min(chosen, facetLengths(bay).length - 1)
  const window = bay.facets?.[picked]?.window
  const onWindow = (changed: BayFacetWindow) => onWindowChange({ facet: picked, window: changed })
  const onPressWindow = (changed: BayFacetWindow) =>
    onWindowPress({ facet: picked, window: changed })
  return (
    <>
      <FacetPicker bay={bay} picked={picked} onPick={setChosen} />
      <label>
        <input
          type="checkbox"
          checked={window !== undefined}
          onChange={(event) =>
            onWindowPress(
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
          onPressWindow={onPressWindow}
        />
      )}
    </>
  )
}
