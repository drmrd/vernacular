import { useRef, type MouseEvent, type ReactElement } from 'react'
import './length-field.css'
import type { AssumedUnit, UnitPreferences, UnitSystem } from '../../core'
import { Field, Segmented, type SegmentedOption } from '../design-system'
import type { CommitOutcome } from './rejection-message'
import { ENTRY_UNITS, useLengthEntry } from './use-length-entry'
import { useLiveEdit, type ApplyCommand, type LiveEdit } from './use-live-edit'
import type { LiveEntryEdit } from './use-live-entry'

function entryOptions(system: UnitSystem): SegmentedOption[] {
  return ENTRY_UNITS[system].map((unit) => ({ value: unit, label: unit }))
}

interface UnitPickerProps {
  label: string
  system: UnitSystem
  entryUnit: AssumedUnit
  onSelect: (unit: AssumedUnit) => void
  onPress: (event: MouseEvent) => void
}

// The entry-unit picker. Naming the group through `title` keeps it out of label-text
// queries that target the input.
export function UnitPicker({
  label,
  system,
  entryUnit,
  onSelect,
  onPress,
}: UnitPickerProps): ReactElement {
  return (
    <span className="length-field__unit" onMouseDown={onPress}>
      <Segmented
        title={`${label} unit`}
        options={entryOptions(system)}
        value={entryUnit}
        // The options are the entry units, so a selected value is one of them.
        onSelect={(unit) => onSelect(unit as AssumedUnit)}
      />
    </span>
  )
}

export interface LengthFieldProps {
  inputId: string
  label: string
  /** Absent shows an empty field, for an optional value that is not set. */
  valueMm: number | undefined
  preferences: UnitPreferences
  /** The unit the field starts in for each system. Absent means feet and meters. */
  startUnits?: Record<UnitSystem, AssumedUnit>
  onCommitMm: (mm: number) => CommitOutcome
  /**
   * Offered when emptying the field is meaningful, such as removing an optional value.
   * An empty commit (empty or spaces only, on Enter or blur) then calls it once and never
   * `onCommitMm`; without it, an empty commit is a rejected entry.
   */
  onClear?: (() => CommitOutcome) | undefined
  /**
   * An explanation of the accepted value from the field's owner, such as a limit
   * the owner applies. It is not a validation failure, so it never marks the
   * control invalid, and a rejected entry takes the hint slot away from it.
   */
  notice?: string
  /**
   * Applies the value through `onCommitMm` while it is typed, as one edit that this ends. Such a
   * field has no use for `onClear`.
   */
  liveEdit?: LiveEntryEdit | undefined
  /** A value that the field shows and that cannot be typed. The field still takes focus. */
  readOnly?: boolean
}

/**
 * A unit-aware length input whose entry unit is user-selectable via a segmented
 * picker, decoupled from how values are displayed elsewhere. The text holds a bare
 * magnitude in the chosen entry unit; an unparseable entry dispatches nothing and
 * keeps its text. Shared by the opening, furniture, wall, and room inspectors, the floor heights
 * section, and the site panel's ground level field. The text follows `valueMm` unless it holds an uncommitted edit.
 */
export function LengthField(props: LengthFieldProps): ReactElement {
  const { inputId, label, valueMm, preferences, notice, readOnly } = props
  const entry = useLengthEntry(preferences.system, valueMm, props)
  const inputRef = useRef<HTMLInputElement>(null)

  // A press on the units must not take the focus from the input: that blur would apply the entry
  // before the unit changes. In a live field that blur is harmless: it applies what the field still
  // holds back and ends the edit.
  function keepInputFocus(event: MouseEvent): void {
    const inputHasFocus = document.activeElement === inputRef.current
    if (!props.liveEdit && inputHasFocus) event.preventDefault()
  }

  return (
    <div className="length-field">
      {/* A rejection wins the hint slot while it lasts, because an entry the field
          cannot use is more urgent than an explanation of one it can. Only the
          rejection marks the control invalid; a noticed value is still accepted. */}
      <Field
        htmlFor={inputId}
        label={label}
        hint={entry.error ?? notice}
        hintRole={entry.errorRole}
      >
        <input
          ref={inputRef}
          id={inputId}
          type="text"
          value={entry.text}
          readOnly={readOnly}
          aria-invalid={entry.error ? 'true' : undefined}
          {...entry.inputHandlers}
        />
      </Field>
      <UnitPicker
        label={label}
        system={preferences.system}
        entryUnit={entry.entryUnit}
        onSelect={entry.changeUnit}
        onPress={keepInputFocus}
      />
    </div>
  )
}

export type LiveLengthFieldProps = Omit<
  LengthFieldProps,
  'onCommitMm' | 'onClear' | 'liveEdit' | 'readOnly'
> & {
  /** Sends the command for a value through `apply`, as the content of this field's own edit. */
  onApplyMm: (mm: number, apply: ApplyCommand) => CommitOutcome
  /**
   * Runs after Enter, a blur, a press on the unit picker, or Escape ended the edit. It does not run
   * for a refused Enter, which leaves the edit open, nor when an unmount or another write ends the
   * edit.
   */
  onEditEnd?: ((end: EditEnd) => void) | undefined
}

/** How a live edit ended: as one undo step, or discarded by Escape. */
export type EditEnd = 'committed' | 'canceled'

function reportingEnd(
  liveEdit: LiveEdit,
  onEditEnd: LiveLengthFieldProps['onEditEnd'],
): LiveEntryEdit {
  return {
    commit() {
      const outcome = liveEdit.commit()
      onEditEnd?.('committed')
      return outcome
    },
    cancel() {
      liveEdit.cancel()
      onEditEnd?.('canceled')
    },
  }
}

/** A length field that holds its own live edit, so the project follows the value while it is typed. */
export function LiveLengthField({
  onApplyMm,
  onEditEnd,
  ...field
}: LiveLengthFieldProps): ReactElement {
  const liveEdit = useLiveEdit()
  return (
    <LengthField
      {...field}
      liveEdit={reportingEnd(liveEdit, onEditEnd)}
      onCommitMm={(mm) => onApplyMm(mm, liveEdit.apply)}
    />
  )
}
